/**
 * 2.5D tile-based character controller operating on the wall plane (x, y).
 * Fixed-timestep and fully deterministic — the solver runs this exact code.
 */
import type { CharacterInput, CharacterState, CollisionWorld } from "./types";

export const FIXED_DT = 1 / 60;

export interface CharacterParams {
  halfW: number;
  height: number;
  walkSpeed: number;
  groundAccel: number;
  airAccel: number;
  gravity: number;
  jumpVelocity: number;
  jumpCutMultiplier: number;
  maxFall: number;
  stepUp: number;
  snapDown: number;
  coyoteTime: number;
  jumpBuffer: number;
  killY: number;
}

export const DEFAULT_CHARACTER: CharacterParams = {
  halfW: 0.2,
  height: 0.62,
  walkSpeed: 3.4,
  groundAccel: 40,
  airAccel: 26,
  gravity: 32,
  jumpVelocity: 10.8,
  jumpCutMultiplier: 0.5,
  maxFall: 16,
  stepUp: 0.27,
  snapDown: 0.3,
  coyoteTime: 0.09,
  jumpBuffer: 0.12,
  killY: -0.6,
};

export interface StepEvents {
  jumped: boolean;
  landed: boolean;
  landingSpeed: number;
  popped: boolean;
  dead: boolean;
}

export function createCharacter(x: number, y: number): CharacterState {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    grounded: false,
    coyote: 0,
    jumpBuffer: 0,
    jumpCutApplied: false,
    facing: 1,
    airTime: 0,
  };
}

export function cloneCharacter(s: CharacterState): CharacterState {
  return { ...s };
}

export function isSolidCell(world: CollisionWorld, c: number, r: number): boolean {
  if (c < 0 || c >= world.cols) return true; // side walls of the play area
  if (r < 0 || r >= world.rows) return false;
  return world.solid[r * world.cols + c] === 1;
}

export function overlapsSolid(world: CollisionWorld, x: number, y: number, p: CharacterParams): boolean {
  const eps = 0.001;
  const cell = world.cell;
  const c0 = Math.floor((x - p.halfW + eps) / cell);
  const c1 = Math.floor((x + p.halfW - eps) / cell);
  const r0 = Math.floor((y + eps) / cell);
  const r1 = Math.floor((y + p.height - eps) / cell);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (isSolidCell(world, c, r)) return true;
    }
  }
  return false;
}

/** If shadows moved onto the character, lift it to the nearest free spot above. */
export function resolveEmbedding(s: CharacterState, world: CollisionWorld, p: CharacterParams): boolean {
  if (!overlapsSolid(world, s.x, s.y, p)) return false;
  const cell = world.cell;
  const baseY = Math.ceil(s.y / cell - 1e-6) * cell;
  for (let i = 0; i <= world.rows + 4; i++) {
    const ty = baseY + i * cell;
    if (!overlapsSolid(world, s.x, ty, p)) {
      s.y = ty;
      s.vy = 0;
      s.grounded = overlapsSolid(world, s.x, ty - 0.02, p);
      return true;
    }
  }
  return false;
}

function approach(v: number, target: number, maxDelta: number): number {
  if (v < target) return Math.min(target, v + maxDelta);
  if (v > target) return Math.max(target, v - maxDelta);
  return v;
}

export function stepCharacter(
  s: CharacterState,
  input: CharacterInput,
  world: CollisionWorld,
  p: CharacterParams = DEFAULT_CHARACTER,
  dt: number = FIXED_DT
): StepEvents {
  const ev: StepEvents = { jumped: false, landed: false, landingSpeed: 0, popped: false, dead: false };
  const move = input.move > 0.2 ? 1 : input.move < -0.2 ? -1 : 0;

  ev.popped = resolveEmbedding(s, world, p);

  // Horizontal velocity
  const target = move * p.walkSpeed;
  const accel = s.grounded ? (move === 0 ? p.groundAccel * 1.5 : p.groundAccel) : p.airAccel;
  s.vx = approach(s.vx, target, accel * dt);
  if (move !== 0) s.facing = move > 0 ? 1 : -1;

  // Jump buffering + coyote time
  if (input.jumpPressed) s.jumpBuffer = p.jumpBuffer;
  else s.jumpBuffer = Math.max(0, s.jumpBuffer - dt);
  if (s.grounded) s.coyote = p.coyoteTime;
  else s.coyote = Math.max(0, s.coyote - dt);

  if (s.jumpBuffer > 0 && s.coyote > 0) {
    s.vy = p.jumpVelocity;
    s.grounded = false;
    s.coyote = 0;
    s.jumpBuffer = 0;
    s.jumpCutApplied = false;
    ev.jumped = true;
  }
  if (!input.jumpHeld && s.vy > 0 && !s.jumpCutApplied) {
    s.vy *= p.jumpCutMultiplier;
    s.jumpCutApplied = true;
  }

  if (!s.grounded) {
    s.vy = Math.max(-p.maxFall, s.vy - p.gravity * dt);
    s.airTime += dt;
  }

  const wasGrounded = s.grounded;

  // ---- X axis ----
  const dx = s.vx * dt;
  if (dx !== 0) {
    const nx = s.x + dx;
    if (!overlapsSolid(world, nx, s.y, p)) {
      s.x = nx;
    } else {
      let stepped = false;
      if (wasGrounded) {
        const lifts = [world.cell * 0.5, world.cell, p.stepUp];
        for (const lift of lifts) {
          if (lift > p.stepUp + 1e-6) continue;
          if (!overlapsSolid(world, nx, s.y + lift, p)) {
            s.x = nx;
            s.y += lift;
            stepped = true;
            break;
          }
        }
      }
      if (!stepped) {
        let lo = 0;
        let hi = 1;
        for (let i = 0; i < 10; i++) {
          const mid = (lo + hi) / 2;
          if (!overlapsSolid(world, s.x + dx * mid, s.y, p)) lo = mid;
          else hi = mid;
        }
        s.x += dx * lo;
        s.vx = 0;
      }
    }
  }

  // ---- Y axis ----
  if (!s.grounded || s.vy > 0) {
    const dy = s.vy * dt;
    const ny = s.y + dy;
    if (!overlapsSolid(world, s.x, ny, p)) {
      s.y = ny;
    } else {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        if (!overlapsSolid(world, s.x, s.y + dy * mid, p)) lo = mid;
        else hi = mid;
      }
      s.y += dy * lo;
      if (dy < 0) {
        const snapped = Math.round(s.y / world.cell) * world.cell;
        if (Math.abs(snapped - s.y) < 0.03 && !overlapsSolid(world, s.x, snapped, p)) s.y = snapped;
        ev.landed = true;
        ev.landingSpeed = -s.vy;
        s.vy = 0;
        s.grounded = true;
        s.airTime = 0;
      } else {
        s.vy = 0;
      }
    }
  }

  // ---- Ground probe / snap-down for walking down stairs ----
  if (s.vy <= 0) {
    if (overlapsSolid(world, s.x, s.y - 0.02, p)) {
      if (!s.grounded) {
        ev.landed = true;
        ev.landingSpeed = -s.vy;
        s.airTime = 0;
      }
      s.grounded = true;
      s.vy = 0;
    } else if (wasGrounded) {
      if (overlapsSolid(world, s.x, s.y - p.snapDown, p)) {
        let lo = 0;
        let hi = p.snapDown;
        for (let i = 0; i < 10; i++) {
          const mid = (lo + hi) / 2;
          if (!overlapsSolid(world, s.x, s.y - mid, p)) lo = mid;
          else hi = mid;
        }
        s.y -= lo;
        const snapped = Math.round(s.y / world.cell) * world.cell;
        if (Math.abs(snapped - s.y) < 0.03 && !overlapsSolid(world, s.x, snapped, p)) s.y = snapped;
        s.grounded = true;
        s.vy = 0;
      } else {
        s.grounded = false;
      }
    } else {
      s.grounded = false;
    }
  } else {
    s.grounded = false;
  }

  if (s.y < p.killY) ev.dead = true;
  return ev;
}

export function overlapsRect(s: CharacterState, p: CharacterParams, rect: { x: number; y: number; w: number; h: number }): boolean {
  return s.x + p.halfW > rect.x && s.x - p.halfW < rect.x + rect.w && s.y + p.height > rect.y && s.y < rect.y + rect.h;
}
