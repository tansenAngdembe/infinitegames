/**
 * Pure deterministic 60 Hz hollow-planet vector physics & gameplay simulation.
 * Zero React, Three.js, or Math.random() dependencies.
 *
 * Coordinate convention:
 * - Planet center is (0, 0). Inner walkable shell is a circle of radius `shellRadius`.
 * - Explorer stands on the INSIDE of the shell (r ≈ shellRadius - EXPLORER_HEIGHT_OFFSET).
 * - Local "up" points INWARD toward (0,0); normal gravity pulls OUTWARD toward the shell.
 * - Flipping gravity launches the explorer INWARD across the hollow core; once crossing
 *   the center (or when steered), normal gravity engages toward the far inner shell!
 */
import type {
  ArcPreviewResult,
  ExplorerSimState,
  FailReason,
  FrameInput,
  LandingQuality,
  LevelDef,
  RockDef,
  SimStepEvents,
  SurfacePatchDef,
} from "./types";

export const FIXED_DT = 1 / 60;
export const EXPLORER_RADIUS = 0.55;
export const RUN_SPEED = 7.4;
export const AIR_STEER_ACCEL = 11.5;
export const SHELL_GRAVITY = 15.5;
export const FLIP_LAUNCH_SPEED = 11.2;
export const FLIP_PULL_ACCEL = 13.0;
export const COYOTE_TIME = 0.14;
export const FLIP_BUFFER_TIME = 0.14;
export const STUMBLE_DURATION = 1.1;
export const SEED_MAGNET_RADIUS = 2.4;
export const SEED_COLLECT_RADIUS = 1.25;
export const EXIT_REACH_RADIUS = 1.85;

/** Shortest signed angular difference in [-PI, PI]. */
export function angleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Deterministic sun center position at elapsed time `t`. */
export function getSunPosition(level: LevelDef, t: number): { x: number; y: number } {
  const s = level.sun;
  return {
    x: s.baseX + Math.sin(t * s.orbitSpeed) * s.orbitAmpX,
    y: s.baseY + Math.cos(t * s.orbitSpeed * 0.85) * s.orbitAmpY,
  };
}

/** Deterministic rock position at elapsed time `t`. */
export function getRockPosition(rock: RockDef, t: number): { x: number; y: number } {
  const a = rock.angle + rock.angularSpeed * t;
  return {
    x: Math.cos(a) * rock.orbitR,
    y: Math.sin(a) * rock.orbitR,
  };
}

/** Current effective angle of a surface feature accounting for shell rotation. */
export function getShellFeatureAngle(
  level: LevelDef,
  baseAngle: number,
  t: number
): number {
  return baseAngle + level.shellSpinSpeed * t;
}

/** Evaluates which surface patch (if any) covers `worldAngle` at time `t`. */
export function getPatchAtAngle(
  level: LevelDef,
  worldAngle: number,
  t: number
): SurfacePatchDef | null {
  for (const p of level.patches) {
    const curAngle = getShellFeatureAngle(level, p.angle, t);
    let span = p.halfSpan;
    if (p.kind === "safe" && p.shrinkRate && p.shrinkRate > 0) {
      // Gently oscillates / shrinks down to a fair minimum floor so it's never impossible
      span = Math.max(0.11, p.halfSpan - Math.sin(t * 0.7) * 0.5 * p.shrinkRate * 4);
    }
    if (Math.abs(angleDiff(worldAngle, curAngle)) <= span) {
      return p;
    }
  }
  return null;
}

export function createInitialExplorerState(level: LevelDef): ExplorerSimState {
  const r = level.shellRadius - EXPLORER_RADIUS;
  const x = Math.cos(level.startAngle) * r;
  const y = Math.sin(level.startAngle) * r;
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    grounded: true,
    flipped: false,
    surfaceAngle: level.startAngle,
    facing: 1,
    coyoteTimer: COYOTE_TIME,
    flipBufferTimer: 0,
    stumbleTimer: 0,
    heatProximity: 0,
    checkpointAngle: level.startAngle,
    elapsedSec: 0,
    flipsUsed: 0,
    perfectLandings: 0,
    comboCount: 0,
    collectedSeedIds: [],
    status: "playing",
    failReason: null,
    lastLandingQuality: null,
  };
}

/** Respawns explorer cleanly at their latest safe checkpoint (keeps elapsed time). */
export function respawnAtCheckpoint(
  level: LevelDef,
  state: ExplorerSimState
): void {
  const r = level.shellRadius - EXPLORER_RADIUS;
  const ang = getShellFeatureAngle(level, state.checkpointAngle, state.elapsedSec);
  state.x = Math.cos(ang) * r;
  state.y = Math.sin(ang) * r;
  state.vx = 0;
  state.vy = 0;
  state.grounded = true;
  state.flipped = false;
  state.surfaceAngle = ang;
  state.stumbleTimer = 0;
  state.heatProximity = 0;
  state.status = "playing";
  state.failReason = null;
}

/**
 * Classifies radial impact speed & surface patch into perfect / normal / stumble / fail.
 */
export function classifyLanding(
  radialImpactSpeed: number,
  patch: SurfacePatchDef | null,
  assistMode = false
): LandingQuality {
  if (patch && patch.kind !== "safe") {
    return "fail";
  }
  const failSpeed = assistMode ? 32 : 24;
  const stumbleSpeed = assistMode ? 22 : 17.5;
  const perfectSpeed = assistMode ? 13.5 : 11.2;

  if (radialImpactSpeed >= failSpeed) return "fail";
  if (radialImpactSpeed >= stumbleSpeed) return "stumble";
  if (radialImpactSpeed <= perfectSpeed || patch?.kind === "safe") {
    return "perfect";
  }
  return "normal";
}

/**
 * Advances the deterministic Hollow Orbit simulation by one fixed step (`dt = 1/60`).
 */
export function stepSimulation(
  level: LevelDef,
  state: ExplorerSimState,
  input: FrameInput,
  assistMode = false,
  dt = FIXED_DT
): SimStepEvents {
  const events: SimStepEvents = {
    flipped: false,
    landed: null,
    collectedSeeds: [],
    failed: null,
    won: false,
    nearMiss: false,
  };

  if (state.status !== "playing") return events;

  state.elapsedSec += dt;
  const t = state.elapsedSec;
  const shellR = level.shellRadius - EXPLORER_RADIUS;

  if (state.stumbleTimer > 0) {
    state.stumbleTimer = Math.max(0, state.stumbleTimer - dt);
  }

  if (state.grounded) {
    state.coyoteTimer = COYOTE_TIME;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  if (input.flipPressed) {
    state.flipBufferTimer = FLIP_BUFFER_TIME;
  } else {
    state.flipBufferTimer = Math.max(0, state.flipBufferTimer - dt);
  }

  // Trigger Gravity Flip (from grounded / coyote, or mid-air re-flip!)
  if (state.flipBufferTimer > 0 && state.stumbleTimer <= 0.15) {
    state.flipBufferTimer = 0;
    const curR = Math.hypot(state.x, state.y) || 1;
    const radX = state.x / curR;
    const radY = state.y / curR;

    if (state.grounded || state.coyoteTimer > 0) {
      // Launch cleanly inward toward the opposite side of the hollow planet!
      state.grounded = false;
      state.coyoteTimer = 0;
      state.flipped = true;
      state.flipsUsed += 1;
      // Preserve partial tangential run velocity + launch inward
      const tanX = -radY;
      const tanY = radX;
      const tanSpeed = (state.vx * tanX + state.vy * tanY) * 0.65;
      state.vx = -radX * FLIP_LAUNCH_SPEED + tanX * tanSpeed;
      state.vy = -radY * FLIP_LAUNCH_SPEED + tanY * tanSpeed;
      events.flipped = true;
    } else {
      // Mid-air gravity toggle: reverse radial pull immediately
      state.flipped = !state.flipped;
      state.flipsUsed += 1;
      events.flipped = true;
    }
  }

  // Movement physics
  const rBefore = Math.hypot(state.x, state.y);
  const radX = rBefore > 1e-4 ? state.x / rBefore : Math.cos(state.surfaceAngle);
  const radY = rBefore > 1e-4 ? state.y / rBefore : Math.sin(state.surfaceAngle);
  const tanX = -radY;
  const tanY = radX;

  if (input.steer !== 0) {
    state.facing = input.steer > 0 ? 1 : -1;
  }

  if (state.grounded) {
    // Running along the curved inner surface
    const speedFactor = state.stumbleTimer > 0 ? 0.35 : 1.0;
    const targetTanSpeed = input.steer * RUN_SPEED * speedFactor;
    const curTanSpeed = state.vx * tanX + state.vy * tanY;
    const accel = 16.0 * level.surfaceFriction;
    const nextTanSpeed =
      curTanSpeed + (targetTanSpeed - curTanSpeed) * Math.min(1, accel * dt);

    // Advance angle along inner shell + shell spin
    const angularDelta =
      (nextTanSpeed / Math.max(1, shellR) + level.shellSpinSpeed) * dt;
    state.surfaceAngle += angularDelta;
    state.x = Math.cos(state.surfaceAngle) * shellR;
    state.y = Math.sin(state.surfaceAngle) * shellR;

    const newTanX = -Math.sin(state.surfaceAngle);
    const newTanY = Math.cos(state.surfaceAngle);
    state.vx = newTanX * nextTanSpeed;
    state.vy = newTanY * nextTanSpeed;

    // Check if player walked onto a lethal surface hazard while grounded
    const groundedPatch = getPatchAtAngle(level, state.surfaceAngle, t);
    if (groundedPatch && groundedPatch.kind !== "safe") {
      state.status = "failed";
      state.failReason = "hazard-patch";
      events.failed = "hazard-patch";
      return events;
    }
  } else {
    // Airborne across the hollow core!
    // 1. Check Low-Gravity zones (World 6 Crystal Caverns)
    let gravScale = 1.0;
    for (const lg of level.lowGravZones) {
      if (Math.hypot(state.x - lg.x, state.y - lg.y) <= lg.radius) {
        gravScale = Math.min(gravScale, lg.gravityScale);
      }
    }

    // 2. Gravity vector:
    // While `flipped === true` and moving inward (r > 2.2), pull toward center;
    // Once passing near the center (r <= 2.2), automatically flip to normal outward gravity
    // so the explorer glides smoothly onto the far side!
    const radialVel = state.vx * radX + state.vy * radY;
    if (state.flipped && rBefore <= 2.4 && radialVel <= 0) {
      state.flipped = false;
    }

    const gravAccel = state.flipped
      ? -FLIP_PULL_ACCEL * gravScale
      : SHELL_GRAVITY * gravScale;

    let ax = radX * gravAccel;
    let ay = radY * gravAccel;

    // 3. Light tangential air steering
    ax += tanX * input.steer * AIR_STEER_ACCEL;
    ay += tanY * input.steer * AIR_STEER_ACCEL;

    // 4. Wind zones (Worlds 3 & 7)
    for (const wz of level.windZones) {
      if (Math.hypot(state.x - wz.x, state.y - wz.y) <= wz.radius) {
        const gust =
          wz.gustHz > 0 ? 0.55 + 0.45 * Math.sin(t * wz.gustHz * Math.PI * 2) : 1;
        ax += wz.fx * gust;
        ay += wz.fy * gust;
      }
    }

    // Integrate velocity & gentle air drag
    state.vx = (state.vx + ax * dt) * (1 - 0.18 * dt);
    state.vy = (state.vy + ay * dt) * (1 - 0.18 * dt);
    state.x += state.vx * dt;
    state.y += state.vy * dt;

    // 5. Check inner shell landing!
    const rAfter = Math.hypot(state.x, state.y);
    if (rAfter >= shellR) {
      const landAngle = Math.atan2(state.y, state.x);
      const nX = Math.cos(landAngle);
      const nY = Math.sin(landAngle);
      const impactSpeed = Math.max(0, state.vx * nX + state.vy * nY);
      const patch = getPatchAtAngle(level, landAngle, t);
      const quality = classifyLanding(impactSpeed, patch, assistMode);

      state.x = nX * shellR;
      state.y = nY * shellR;
      state.surfaceAngle = landAngle;
      state.grounded = true;
      state.flipped = false;
      state.lastLandingQuality = quality;
      events.landed = quality;

      // Preserve tangential velocity smoothly on landing
      const lTanX = -nY;
      const lTanY = nX;
      const tanV = (state.vx * lTanX + state.vy * lTanY) * (quality === "stumble" ? 0.3 : 0.72);
      state.vx = lTanX * tanV;
      state.vy = lTanY * tanV;

      if (quality === "fail") {
        const reason: FailReason =
          patch && patch.kind !== "safe" ? "hazard-patch" : "hard-landing";
        state.status = "failed";
        state.failReason = reason;
        events.failed = reason;
        return events;
      }

      if (quality === "stumble") {
        state.stumbleTimer = STUMBLE_DURATION;
        state.comboCount = 0;
      } else {
        // Safe landing updates checkpoint!
        state.checkpointAngle = landAngle - level.shellSpinSpeed * t;
        if (quality === "perfect") {
          state.perfectLandings += 1;
          state.comboCount += 1;
        }
      }
    }
  }

  // 6. Sun Heat Zone check
  const sunPos = getSunPosition(level, t);
  const sunDist = Math.hypot(state.x - sunPos.x, state.y - sunPos.y);
  const warnDist = level.sun.heatRadius + 3.2;
  state.heatProximity =
    sunDist < warnDist
      ? Math.max(0, Math.min(1, 1 - (sunDist - level.sun.heatRadius) / 3.2))
      : 0;
  if (sunDist < level.sun.heatRadius + EXPLORER_RADIUS * 0.65) {
    state.status = "failed";
    state.failReason = "sun-heat";
    events.failed = "sun-heat";
    return events;
  }
  if (!state.grounded && sunDist < level.sun.heatRadius + 1.35) {
    events.nearMiss = true;
  }

  // 7. Drifting Rock hazard checks
  for (const rock of level.rocks) {
    const rp = getRockPosition(rock, t);
    const d = Math.hypot(state.x - rp.x, state.y - rp.y);
    if (d < rock.radius + EXPLORER_RADIUS * 0.75) {
      state.status = "failed";
      state.failReason = "rock-hit";
      events.failed = "rock-hit";
      return events;
    }
    if (!state.grounded && d < rock.radius + EXPLORER_RADIUS + 0.9) {
      events.nearMiss = true;
    }
  }

  // 8. Seed collection (with magnetic pickup radius)
  for (const seed of level.seeds) {
    if (state.collectedSeedIds.includes(seed.id)) continue;
    const sAngle = getShellFeatureAngle(level, seed.angle, t);
    const sx = Math.cos(sAngle) * seed.r;
    const sy = Math.sin(sAngle) * seed.r;
    if (Math.hypot(state.x - sx, state.y - sy) <= SEED_COLLECT_RADIUS) {
      state.collectedSeedIds.push(seed.id);
      events.collectedSeeds.push(seed.id);
    }
  }

  // 9. Exit Gate check (unlocked when requiredSeeds collected)
  const exitUnlocked = state.collectedSeedIds.length >= level.requiredSeeds;
  if (exitUnlocked) {
    const exitAng = getShellFeatureAngle(level, level.exitAngle, t);
    const ex = Math.cos(exitAng) * shellR;
    const ey = Math.sin(exitAng) * shellR;
    if (Math.hypot(state.x - ex, state.y - ey) <= EXIT_REACH_RADIUS) {
      state.status = "won";
      events.won = true;
    }
  }

  return events;
}

/**
 * Predicts the explorer's trajectory arc for the next `durationSec` (1.5s default,
 * 2.2s in Assist Mode) using the exact same deterministic physics step!
 */
export function predictTrajectoryArc(
  level: LevelDef,
  current: ExplorerSimState,
  steer: -1 | 0 | 1,
  assistMode = false,
  previewFlipFromGround = false
): ArcPreviewResult {
  const ghost: ExplorerSimState = {
    ...current,
    collectedSeedIds: [...current.collectedSeedIds],
  };

  const durationSec = assistMode ? 2.2 : 1.5;
  const totalSteps = Math.round(durationSec / FIXED_DT);
  const points: Array<{ x: number; y: number }> = [];
  let landingPoint: { x: number; y: number; angle: number } | null = null;
  let landingSafe = true;

  for (let i = 0; i < totalSteps; i++) {
    const ev = stepSimulation(
      level,
      ghost,
      { steer, flipPressed: i === 0 && previewFlipFromGround },
      assistMode,
      FIXED_DT
    );
    if (i % 3 === 0) {
      points.push({ x: ghost.x, y: ghost.y });
    }
    if (ev.failed) {
      landingPoint = {
        x: ghost.x,
        y: ghost.y,
        angle: Math.atan2(ghost.y, ghost.x),
      };
      landingSafe = false;
      break;
    }
    if (ev.landed) {
      landingPoint = {
        x: ghost.x,
        y: ghost.y,
        angle: ghost.surfaceAngle,
      };
      landingSafe = ev.landed === "perfect" || ev.landed === "normal";
      break;
    }
  }

  return { points, landingPoint, landingSafe };
}
