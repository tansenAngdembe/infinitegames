/**
 * Pure deterministic hazard & moving-wall timing functions.
 * Depends ONLY on (seed, def, elapsedSec) so client & server stay 100% in sync
 * without streaming per-frame hazard states.
 */
import type {
  CollapsingTileState,
  HazardDef,
  LevelDef,
  MovingWallDef,
  Vec3,
  WorldDynamicState,
} from "./types";

export const COLLAPSE_DELAY_SEC = 0.55;
export const COLLAPSE_RESPAWN_SEC = 4.2;

/** Deterministic world position of a moving wall at `timeSec`. */
export function evaluateMovingWallPos(wall: MovingWallDef, timeSec: number): Vec3 {
  const omega = (Math.PI * 2) / Math.max(0.5, wall.period);
  const offset = Math.sin(timeSec * omega + wall.phase) * wall.amplitude;
  return {
    x: wall.origin.x + (wall.axis === "x" ? offset : 0),
    y: wall.origin.y,
    z: wall.origin.z + (wall.axis === "z" ? offset : 0),
  };
}

export interface SpikeEval {
  active: boolean;
  /** 0 = retracted, 1 = fully extended. */
  extension: number;
  /** True shortly before extending (telegraph). */
  warning: boolean;
}

/** Deterministic spike-plate state at `timeSec`. */
export function evaluateSpikePlate(hazard: HazardDef, timeSec: number): SpikeEval {
  const period = Math.max(0.8, hazard.period);
  const t = (((timeSec + hazard.phase) % period) + period) % period;
  const frac = t / period;
  const duty = Math.min(0.75, Math.max(0.2, hazard.duty));
  const warnStart = Math.max(0, 1 - duty - 0.14);
  const activeStart = 1 - duty;

  if (frac >= activeStart) {
    const local = (frac - activeStart) / duty;
    // Fast rise, hold, smooth retract
    const ext =
      local < 0.12
        ? local / 0.12
        : local > 0.85
          ? (1 - local) / 0.15
          : 1;
    return { active: ext > 0.35, extension: ext, warning: false };
  }
  return {
    active: false,
    extension: 0,
    warning: frac >= warnStart,
  };
}

export interface LaserEval {
  /** Beam start point (emitter). */
  x1: number;
  z1: number;
  /** Beam end point. */
  x2: number;
  z2: number;
  angle: number;
  active: boolean;
}

/** Deterministic sweeping/rotating laser beam at `timeSec`. */
export function evaluateLaserBeam(hazard: HazardDef, timeSec: number): LaserEval {
  const period = Math.max(1.2, hazard.period);
  const t = (((timeSec + hazard.phase) % period) + period) % period;
  const frac = t / period;
  // Active for 65% of cycle, off for 35% so player always has a fair window
  const active = frac < 0.65;
  const halfSpan = (hazard.span ?? 2.4) * 0.5;
  const sweepAngle =
    Math.sin((timeSec * Math.PI * 2) / period + hazard.phase) * 0.55 +
    (hazard.axis === "z" ? Math.PI / 2 : 0);

  const dx = Math.cos(sweepAngle) * halfSpan;
  const dz = Math.sin(sweepAngle) * halfSpan;
  return {
    x1: hazard.x - dx,
    z1: hazard.z - dz,
    x2: hazard.x + dx,
    z2: hazard.z + dz,
    angle: sweepAngle,
    active,
  };
}

export interface SweeperEval {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

/** Deterministic moving sweeper bar on a rail at `timeSec`. */
export function evaluateSweeper(hazard: HazardDef, timeSec: number): SweeperEval {
  const period = Math.max(1.2, hazard.period);
  const amp = (hazard.span ?? 2.2) * 0.5;
  const offset =
    Math.sin((timeSec * Math.PI * 2) / period + hazard.phase) * amp;
  const isX = hazard.axis !== "z";
  return {
    x: hazard.x + (isX ? offset : 0),
    z: hazard.z + (isX ? 0 : offset),
    halfW: isX ? 0.32 : hazard.halfW,
    halfD: isX ? hazard.halfD : 0.32,
  };
}

/** Distance from point (px, pz) to segment (x1, z1)-(x2, z2). */
export function pointToSegmentDistSq(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number
): number {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) {
    const dx = px - x1;
    const dz = pz - z1;
    return dx * dx + dz * dz;
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / lenSq));
  const cx = x1 + t * vx;
  const cz = z1 + t * vz;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

/**
 * Checks whether a player at (px, py, pz) with radius `playerRadius` is killed
 * by any hazard at `timeSec` (using deterministic hazard state + collapsing tiles).
 * Returns the lethal hazard ID or null if safe.
 */
export function checkHazardCollision(
  level: LevelDef,
  dyn: WorldDynamicState,
  px: number,
  py: number,
  pz: number,
  playerRadius: number,
  timeSec: number
): HazardDef | null {
  // Fell into void / pit
  if (py < -1.2) {
    return (
      level.hazards.find((h) => h.kind === "pit") ?? {
        id: "void-fall",
        kind: "pit",
        gx: 0,
        gz: 0,
        x: px,
        z: pz,
        halfW: 1,
        halfD: 1,
        period: 1,
        phase: 0,
        duty: 1,
      }
    );
  }

  for (const h of level.hazards) {
    if (h.kind === "pit") {
      if (
        py <= 0.18 &&
        Math.abs(px - h.x) < Math.max(0.15, h.halfW - playerRadius * 0.25) &&
        Math.abs(pz - h.z) < Math.max(0.15, h.halfD - playerRadius * 0.25)
      ) {
        return h;
      }
    } else if (h.kind === "spike") {
      if (py > 0.72) continue;
      const ev = evaluateSpikePlate(h, timeSec);
      if (
        ev.active &&
        Math.abs(px - h.x) < h.halfW + playerRadius * 0.45 &&
        Math.abs(pz - h.z) < h.halfD + playerRadius * 0.45
      ) {
        return h;
      }
    } else if (h.kind === "laser") {
      if (py > 1.35) continue;
      const ev = evaluateLaserBeam(h, timeSec);
      if (!ev.active) continue;
      const dSq = pointToSegmentDistSq(px, pz, ev.x1, ev.z1, ev.x2, ev.z2);
      const hitR = playerRadius * 0.65 + 0.12;
      if (dSq <= hitR * hitR) {
        return h;
      }
    } else if (h.kind === "sweeper") {
      if (py > 0.95) continue;
      const ev = evaluateSweeper(h, timeSec);
      if (
        Math.abs(px - ev.x) < ev.halfW + playerRadius * 0.55 &&
        Math.abs(pz - ev.z) < ev.halfD + playerRadius * 0.55
      ) {
        return h;
      }
    } else if (h.kind === "collapsing") {
      const st = dyn.collapsing[h.id];
      if (
        st?.broken &&
        py <= 0.18 &&
        Math.abs(px - h.x) < Math.max(0.15, h.halfW - playerRadius * 0.2) &&
        Math.abs(pz - h.z) < Math.max(0.15, h.halfD - playerRadius * 0.2)
      ) {
        return h;
      }
    }
  }

  return null;
}

/** Creates initial dynamic world state for a level (crates, collapsing tiles, doors). */
export function createInitialDynamicState(level: LevelDef): WorldDynamicState {
  const collapsing: Record<string, CollapsingTileState> = {};
  for (const h of level.hazards) {
    if (h.kind === "collapsing") {
      collapsing[h.id] = { id: h.id, triggeredAt: -1, broken: false };
    }
  }
  const crates: Record<string, { id: string; x: number; z: number }> = {};
  for (const c of level.crates) {
    crates[c.id] = { id: c.id, x: c.x, z: c.z };
  }
  const openDoors: Record<string, boolean> = {};
  for (const p of level.plates) {
    openDoors[p.doorId] = false;
  }
  return { collapsing, crates, openDoors };
}

/** Updates collapsing tile timers and pressure plates for a fixed tick. */
export function stepDynamicWorld(
  level: LevelDef,
  dyn: WorldDynamicState,
  players: ReadonlyArray<{ x: number; y: number; z: number; alive: boolean }>,
  dt: number
): void {
  // 1. Collapsing tiles
  for (const h of level.hazards) {
    if (h.kind !== "collapsing") continue;
    const st = dyn.collapsing[h.id];
    if (!st) continue;

    if (st.triggeredAt < 0) {
      // Trigger when any grounded alive player steps on it
      for (const p of players) {
        if (!p.alive || p.y > 0.25) continue;
        if (Math.abs(p.x - h.x) < h.halfW && Math.abs(p.z - h.z) < h.halfD) {
          st.triggeredAt = 0;
          break;
        }
      }
    } else {
      st.triggeredAt += dt;
      if (!st.broken && st.triggeredAt >= COLLAPSE_DELAY_SEC) {
        st.broken = true;
      } else if (st.triggeredAt >= COLLAPSE_DELAY_SEC + COLLAPSE_RESPAWN_SEC) {
        st.triggeredAt = -1;
        st.broken = false;
      }
    }
  }

  // 2. Pressure plates -> open linked doors
  for (const plate of level.plates) {
    let pressed = false;
    for (const p of players) {
      if (!p.alive) continue;
      if (Math.hypot(p.x - plate.x, p.z - plate.z) <= plate.radius + 0.45) {
        pressed = true;
        break;
      }
    }
    if (!pressed) {
      for (const crate of Object.values(dyn.crates)) {
        if (Math.hypot(crate.x - plate.x, crate.z - plate.z) <= plate.radius + 0.5) {
          pressed = true;
          break;
        }
      }
    }
    dyn.openDoors[plate.doorId] = pressed;
  }
}

/** Returns nearest hazard distance (for subtle Oracle proximity hum). */
export function nearestHazardDistance(
  level: LevelDef,
  px: number,
  pz: number
): number {
  let best = Infinity;
  for (const h of level.hazards) {
    const d = Math.hypot(px - h.x, pz - h.z);
    if (d < best) best = d;
  }
  return best;
}
