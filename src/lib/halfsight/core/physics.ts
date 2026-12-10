/**
 * Pure deterministic 3D physics & character controller for Halfsight.
 * Shared identically by client prediction and Node.js server validation.
 * - Capsule player vs static walls, moving walls, and closed doors
 * - Ground detection, gravity, coyote time, jump buffering
 * - Pushable crates
 * - Co-op damped rope-spring constraint (substepped & clamped, never explodes)
 * - Server-side movement & anti-tunneling validation
 */
import { evaluateMovingWallPos } from "./hazards";
import type {
  LevelDef,
  PlayerInputState,
  PlayerSimState,
  WorldDynamicState,
} from "./types";

export const PLAYER_RADIUS = 0.42;
export const PLAYER_HEIGHT = 1.5;
export const WALK_SPEED = 5.4;
export const SPRINT_SPEED = 7.6;
export const GRAVITY = 24.0;
export const JUMP_VELOCITY = 8.4;
export const COYOTE_TIME_SEC = 0.12;
export const JUMP_BUFFER_SEC = 0.12;
export const FIXED_PHYSICS_DT = 1 / 60;

export interface RopeConfig {
  enabled: boolean;
  maxLength: number;
  stiffness: number;
  damping: number;
  maxPullSpeed: number;
}

export const DEFAULT_ROPE_CONFIG: RopeConfig = {
  enabled: true,
  maxLength: 5.5,
  stiffness: 18.0,
  damping: 0.86,
  maxPullSpeed: 9.0,
};

export function createPlayerSim(x: number, z: number, y = 0): PlayerSimState {
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    grounded: true,
    coyoteTimer: COYOTE_TIME_SEC,
    jumpBufferTimer: 0,
  };
}

/** Resolves 2D circle vs axis-aligned box overlap in XZ plane. */
function pushCircleOutOfBox(
  cx: number,
  cz: number,
  r: number,
  bx: number,
  bz: number,
  halfW: number,
  halfD: number
): { x: number; z: number; hit: boolean } {
  const closestX = Math.max(bx - halfW, Math.min(cx, bx + halfW));
  const closestZ = Math.max(bz - halfD, Math.min(cz, bz + halfD));
  const dx = cx - closestX;
  const dz = cz - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= r * r) {
    return { x: cx, z: cz, hit: false };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = r - dist;
    return {
      x: cx + (dx / dist) * push,
      z: cz + (dz / dist) * push,
      hit: true,
    };
  }

  // Center is inside box: push out along shallowest axis
  const penLeft = cx - (bx - halfW);
  const penRight = bx + halfW - cx;
  const penTop = cz - (bz - halfD);
  const penBottom = bz + halfD - cz;
  const minPen = Math.min(penLeft, penRight, penTop, penBottom);

  if (minPen === penLeft) return { x: bx - halfW - r, z: cz, hit: true };
  if (minPen === penRight) return { x: bx + halfW + r, z: cz, hit: true };
  if (minPen === penTop) return { x: cx, z: bz - halfD - r, hit: true };
  return { x: cx, z: bz + halfD + r, hit: true };
}

/** Resolves player capsule against all solid walls, closed doors, moving walls, and crates. */
export function resolveWorldCollisions(
  level: LevelDef,
  dyn: WorldDynamicState,
  p: { x: number; z: number },
  timeSec: number,
  radius = PLAYER_RADIUS
): boolean {
  let anyHit = false;

  // 1. Static walls & closed doors (ALWAYS solid regardless of active lens!)
  for (const w of level.walls) {
    if (w.kind === "door" && dyn.openDoors[w.id]) continue;
    const res = pushCircleOutOfBox(p.x, p.z, radius, w.x, w.z, w.w * 0.5, w.d * 0.5);
    if (res.hit) {
      p.x = res.x;
      p.z = res.z;
      anyHit = true;
    }
  }

  // 2. Moving walls
  for (const mw of level.movingWalls) {
    const pos = evaluateMovingWallPos(mw, timeSec);
    const res = pushCircleOutOfBox(
      p.x,
      p.z,
      radius,
      pos.x,
      pos.z,
      mw.w * 0.5,
      mw.d * 0.5
    );
    if (res.hit) {
      p.x = res.x;
      p.z = res.z;
      anyHit = true;
    }
  }

  // 3. Pushable crates
  for (const def of level.crates) {
    const st = dyn.crates[def.id];
    if (!st) continue;
    const half = def.size * 0.5;
    const res = pushCircleOutOfBox(p.x, p.z, radius, st.x, st.z, half, half);
    if (res.hit) {
      // Gently push crate in opposite direction of player push-out
      const pushX = (p.x - res.x) * 0.45;
      const pushZ = (p.z - res.z) * 0.45;
      const nextCrate = { x: st.x + pushX, z: st.z + pushZ };
      // Keep crate out of static walls
      for (const w of level.walls) {
        if (w.kind === "door" && dyn.openDoors[w.id]) continue;
        const cRes = pushCircleOutOfBox(
          nextCrate.x,
          nextCrate.z,
          half,
          w.x,
          w.z,
          w.w * 0.5,
          w.d * 0.5
        );
        if (cRes.hit) {
          nextCrate.x = cRes.x;
          nextCrate.z = cRes.z;
        }
      }
      st.x = nextCrate.x;
      st.z = nextCrate.z;
      p.x = res.x;
      p.z = res.z;
      anyHit = true;
    }
  }

  // 4. Outer arena bounds clamp
  const halfArenaW = (level.cols * level.tileSize) * 0.5 - radius;
  const halfArenaD = (level.rows * level.tileSize) * 0.5 - radius;
  if (p.x < -halfArenaW) {
    p.x = -halfArenaW;
    anyHit = true;
  } else if (p.x > halfArenaW) {
    p.x = halfArenaW;
    anyHit = true;
  }
  if (p.z < -halfArenaD) {
    p.z = -halfArenaD;
    anyHit = true;
  } else if (p.z > halfArenaD) {
    p.z = halfArenaD;
    anyHit = true;
  }

  return anyHit;
}

/** Checks whether the floor directly beneath (x, z) is solid (not a pit or broken tile). */
function isOverFloorHole(
  level: LevelDef,
  dyn: WorldDynamicState,
  x: number,
  z: number
): boolean {
  for (const h of level.hazards) {
    if (h.kind === "pit") {
      if (Math.abs(x - h.x) < h.halfW * 0.85 && Math.abs(z - h.z) < h.halfD * 0.85) {
        return true;
      }
    } else if (h.kind === "collapsing") {
      if (
        dyn.collapsing[h.id]?.broken &&
        Math.abs(x - h.x) < h.halfW * 0.85 &&
        Math.abs(z - h.z) < h.halfD * 0.85
      ) {
        return true;
      }
    }
  }
  return false;
}

/** Advances one player by a fixed physics step `dt`. */
export function stepPlayerPhysics(
  level: LevelDef,
  dyn: WorldDynamicState,
  p: PlayerSimState,
  input: PlayerInputState,
  timeSec: number,
  dt = FIXED_PHYSICS_DT
): { jumped: boolean; hitWall: boolean } {
  // Camera-relative horizontal movement vector
  const len = Math.hypot(input.moveX, input.moveZ);
  const nx = len > 1e-4 ? input.moveX / Math.max(1, len) : 0;
  const nz = len > 1e-4 ? input.moveZ / Math.max(1, len) : 0;

  const sinY = Math.sin(input.yaw);
  const cosY = Math.cos(input.yaw);
  // Forward is (-sinY, -cosY), Right is (cosY, -sinY)
  const worldDirX = nx * cosY - nz * sinY;
  const worldDirZ = -nx * sinY - nz * cosY;

  const speed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
  const targetVx = worldDirX * speed;
  const targetVz = worldDirZ * speed;

  // Snappy ground acceleration, gentler air control
  const accel = p.grounded ? 18 : 7;
  const blend = Math.min(1, accel * dt);
  p.vx += (targetVx - p.vx) * blend;
  p.vz += (targetVz - p.vz) * blend;

  // Coyote time & jump buffering
  if (p.grounded) {
    p.coyoteTimer = COYOTE_TIME_SEC;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  if (input.jumpPressed) {
    p.jumpBufferTimer = JUMP_BUFFER_SEC;
  } else {
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
  }

  let jumped = false;
  if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
    p.vy = JUMP_VELOCITY;
    p.grounded = false;
    p.coyoteTimer = 0;
    p.jumpBufferTimer = 0;
    jumped = true;
  }

  // Gravity
  p.vy -= GRAVITY * dt;

  // Integrate XZ in 2 substeps to prevent wall tunneling at sprint speed
  let hitWall = false;
  const subDt = dt * 0.5;
  for (let s = 0; s < 2; s++) {
    p.x += p.vx * subDt;
    p.z += p.vz * subDt;
    if (resolveWorldCollisions(level, dyn, p, timeSec)) {
      hitWall = true;
    }
  }

  // Integrate Y & ground check
  p.y += p.vy * dt;
  const overHole = isOverFloorHole(level, dyn, p.x, p.z);
  if (!overHole && p.y <= 0 && p.vy <= 0) {
    p.y = 0;
    p.vy = 0;
    p.grounded = true;
  } else if (overHole && p.y <= 0) {
    p.grounded = false;
  }

  if (Math.hypot(worldDirX, worldDirZ) > 0.08) {
    p.yaw = Math.atan2(worldDirX, worldDirZ);
  }

  return { jumped, hitWall };
}

/**
 * Applies a damped, clamped spring-rope constraint between consecutive alive
 * co-op players, then re-resolves world wall collisions so the rope never
 * pulls a player through a wall or explodes.
 */
export function applyCoopRopeConstraints(
  level: LevelDef,
  dyn: WorldDynamicState,
  players: Array<{ x: number; z: number; vx: number; vz: number; alive: boolean }>,
  cfg: RopeConfig,
  timeSec: number,
  dt: number
): void {
  if (!cfg.enabled || players.length < 2) return;

  for (let i = 0; i < players.length - 1; i++) {
    const a = players[i]!;
    const b = players[i + 1]!;
    if (!a.alive || !b.alive) continue;

    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= cfg.maxLength || dist < 1e-4) continue;

    const stretch = dist - cfg.maxLength;
    const nx = dx / dist;
    const nz = dz / dist;

    // Clamped spring impulse + velocity damping
    const pullMag = Math.min(cfg.maxPullSpeed, stretch * cfg.stiffness * dt);
    const corr = Math.min(0.45, stretch * 0.35);

    a.x += nx * corr;
    a.z += nz * corr;
    b.x -= nx * corr;
    b.z -= nz * corr;

    a.vx = (a.vx + nx * pullMag) * cfg.damping;
    a.vz = (a.vz + nz * pullMag) * cfg.damping;
    b.vx = (b.vx - nx * pullMag) * cfg.damping;
    b.vz = (b.vz - nz * pullMag) * cfg.damping;

    resolveWorldCollisions(level, dyn, a, timeSec);
    resolveWorldCollisions(level, dyn, b, timeSec);
  }
}

/**
 * Server-side authoritative movement validator.
 * Checks speed limits and wall-tunneling via swept segment sampling against
 * the shared LevelDef. Returns corrected position if client drifted or cheated.
 */
export function validateServerMovement(
  level: LevelDef,
  dyn: WorldDynamicState,
  prev: { x: number; y: number; z: number },
  proposed: { x: number; y: number; z: number },
  dtSec: number,
  timeSec: number
): { x: number; y: number; z: number; corrected: boolean } {
  const safeDt = Math.max(0.016, Math.min(0.5, dtSec));
  const maxAllowedDist = (SPRINT_SPEED + 4.5) * safeDt + 0.65;

  let tx = proposed.x;
  let tz = proposed.z;
  let corrected = false;

  const dist = Math.hypot(tx - prev.x, tz - prev.z);
  if (!Number.isFinite(dist) || dist > maxAllowedDist) {
    // Clamp to max plausible travel distance along direction
    const scale = dist > 1e-4 && Number.isFinite(dist) ? maxAllowedDist / dist : 0;
    tx = prev.x + (tx - prev.x) * scale;
    tz = prev.z + (tz - prev.z) * scale;
    corrected = true;
  }

  // Swept anti-tunneling check in steps of ~0.4m
  const steps = Math.max(1, Math.ceil(Math.hypot(tx - prev.x, tz - prev.z) / 0.4));
  const cur = { x: prev.x, z: prev.z };
  for (let i = 1; i <= steps; i++) {
    const f = i / steps;
    cur.x = prev.x + (tx - prev.x) * f;
    cur.z = prev.z + (tz - prev.z) * f;
    if (resolveWorldCollisions(level, dyn, cur, timeSec)) {
      corrected = true;
      break;
    }
  }

  const ty = Math.max(-2.5, Math.min(5.0, Number.isFinite(proposed.y) ? proposed.y : 0));
  return { x: cur.x, y: ty, z: cur.z, corrected };
}
