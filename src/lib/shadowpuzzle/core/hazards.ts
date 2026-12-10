/**
 * Pure, deterministic, pooled falling-object hazard scheduler (Levels 15–30).
 * Zero React or Three.js dependencies; zero per-frame allocations.
 */
import type { FallingHazardKind, HazardSpawnerDef } from "./types";

export type HazardPhase = "cooldown" | "warning" | "falling" | "impact";

export interface HazardInstance {
  id: string;
  kind: FallingHazardKind;
  x: number;
  y: number;
  spawnY: number;
  vy: number;
  rotX: number;
  rotZ: number;
  phase: HazardPhase;
  timer: number;
  warningSec: number;
  intervalSec: number;
  fallSpeed: number;
  radius: number;
  warningProgress: number; // 0..1 while warning
  impactAge: number;
}

export interface HazardStepEvents {
  warningStarted: Array<{ id: string; x: number }>;
  impacts: Array<{ id: string; x: number; y: number; kind: FallingHazardKind }>;
  hitPlayer: boolean;
  activeWarningCount: number;
}

export function createHazardInstances(
  spawners: HazardSpawnerDef[] | undefined
): HazardInstance[] {
  if (!spawners || spawners.length === 0) return [];
  return spawners.map((s) => ({
    id: s.id,
    kind: s.kind,
    x: s.x,
    y: s.spawnY,
    spawnY: s.spawnY,
    vy: 0,
    rotX: 0,
    rotZ: 0,
    phase: "cooldown",
    timer: Math.max(0.25, s.initialDelaySec),
    warningSec: s.warningSec,
    intervalSec: s.intervalSec,
    fallSpeed: s.fallSpeed,
    radius: s.radius,
    warningProgress: 0,
    impactAge: 0,
  }));
}

/** Resets falling hazards cleanly after checkpoint respawn so the player is never spawn-trapped */
export function resetHazardsForRespawn(
  instances: HazardInstance[],
  spawners: HazardSpawnerDef[] | undefined
): void {
  if (!spawners) return;
  for (let i = 0; i < instances.length; i++) {
    const inst = instances[i];
    const sp = spawners[i];
    if (!sp) continue;
    inst.phase = "cooldown";
    inst.timer = Math.max(1.1, sp.initialDelaySec * 0.7);
    inst.y = sp.spawnY;
    inst.vy = 0;
    inst.warningProgress = 0;
    inst.impactAge = 0;
  }
}

/**
 * Advances all falling hazards by `dt` seconds and tests non-graphic AABB/circle
 * collision against the player character `(charX, charY + 0.32)`.
 */
export function stepHazards(
  instances: HazardInstance[],
  dt: number,
  charX: number,
  charY: number,
  playerInvulnerable: boolean
): HazardStepEvents {
  const events: HazardStepEvents = {
    warningStarted: [],
    impacts: [],
    hitPlayer: false,
    activeWarningCount: 0,
  };

  const charCenterY = charY + 0.34;
  const charHitRadius = 0.24;

  for (let i = 0; i < instances.length; i++) {
    const h = instances[i];

    if (h.phase === "cooldown") {
      h.timer -= dt;
      h.warningProgress = 0;
      if (h.timer <= 0) {
        h.phase = "warning";
        h.timer = h.warningSec;
        h.y = h.spawnY;
        h.vy = 0;
        events.warningStarted.push({ id: h.id, x: h.x });
      }
    } else if (h.phase === "warning") {
      h.timer -= dt;
      h.warningProgress = Math.max(
        0,
        Math.min(1, 1 - h.timer / Math.max(0.1, h.warningSec))
      );
      events.activeWarningCount += 1;
      if (h.timer <= 0) {
        h.phase = "falling";
        h.vy = -h.fallSpeed * 0.45;
        h.warningProgress = 1;
      }
    } else if (h.phase === "falling") {
      events.activeWarningCount += 1;
      // Accelerate under gravity up to terminal fallSpeed
      h.vy = Math.max(-h.fallSpeed * 1.45, h.vy - 18 * dt);
      h.y += h.vy * dt;
      h.rotX += dt * 3.2;
      h.rotZ += dt * 2.1;

      // Player collision check
      if (!playerInvulnerable && !events.hitPlayer) {
        const dx = h.x - charX;
        const dy = h.y - charCenterY;
        const hitR = h.radius + charHitRadius;
        if (dx * dx + dy * dy <= hitR * hitR) {
          events.hitPlayer = true;
          h.phase = "impact";
          h.impactAge = 0;
          events.impacts.push({ id: h.id, x: h.x, y: h.y, kind: h.kind });
          continue;
        }
      }

      // Floor impact (y <= 0.25)
      if (h.y <= 0.25) {
        h.y = 0.25;
        h.phase = "impact";
        h.impactAge = 0;
        events.impacts.push({ id: h.id, x: h.x, y: 0.25, kind: h.kind });
      }
    } else if (h.phase === "impact") {
      h.impactAge += dt;
      if (h.impactAge >= 0.45) {
        h.phase = "cooldown";
        h.timer = h.intervalSec;
        h.y = h.spawnY;
        h.vy = 0;
        h.warningProgress = 0;
      }
    }
  }

  return events;
}
