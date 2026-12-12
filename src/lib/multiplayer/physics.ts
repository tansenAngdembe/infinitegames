/**
 * Shared deterministic physics & obstacle generation for BOTH Single Player
 * and Multiplayer Flappy modes so every bird character competes under 100%
 * identical physics, hitboxes, 5-level progression, and Fire Flame rules.
 */

import {
  LEVELS_BY_ID,
  type FlappyGameMode,
  type FlappyLevelId,
} from "./gameConfig";

export const MP_FLAPPY_WIDTH = 440;
export const MP_FLAPPY_HEIGHT = 520;
export const MP_GROUND_HEIGHT = 56;
export const MP_BIRD_X = 112;
export const MP_BIRD_RADIUS = 14;
export const MP_PILLAR_WIDTH = 56;

export const MP_GRAVITY = 1280; // px / s^2
export const MP_FLAP_VELOCITY = -385; // px / s
export const MP_MAX_FALL_SPEED = 520;
export const MP_START_BIRD_Y = MP_FLAPPY_HEIGHT * 0.44;

export interface SharedObstacle {
  id: number;
  x: number;
  /** Current top edge of the safe passage (px) */
  gapTop: number;
  /** Safe vertical passage height (px) */
  gapHeight: number;
  /** Whether this obstacle has Fire Flame Mode flames mounted on its rims */
  hasFire: boolean;
  /** Base center top for smooth vertical oscillation */
  baseGapTop: number;
  /** Vertical oscillation amplitude in px (0 = static) */
  moveAmp: number;
  /** Vertical oscillation frequency in rad/s */
  moveFreq: number;
  /** Starting phase in radians */
  movePhase: number;
}

/**
 * Mulberry32 deterministic PRNG so server & client share an exact obstacle stream
 * given a server-generated integer seed.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns authoritative movement & gap tuning for a given level, game mode,
 * and elapsed play time. Fire Flame Mode gently moderates speed so flames
 * remain smooth, readable, and fair.
 */
export function getLevelDifficulty(
  level: FlappyLevelId,
  gameMode: FlappyGameMode,
  elapsedSeconds: number
): {
  scrollSpeed: number;
  gapHeight: number;
  fireGapHeight: number;
  pillarSpacing: number;
  maxVerticalStep: number;
  movingChance: number;
  moveAmplitude: number;
  moveFrequency: number;
  fireChance: number;
} {
  const cfg = LEVELS_BY_ID[level];
  const rawSpeed = Math.min(
    cfg.maxScrollSpeed,
    cfg.baseScrollSpeed + elapsedSeconds * cfg.speedRampPerSec
  );
  // Keep Fire Flame Mode readable and never unrealistically fast
  const scrollSpeed = gameMode === "fire" ? rawSpeed * 0.94 : rawSpeed;
  const gapHeight = Math.round(
    Math.max(cfg.minGapHeight, cfg.baseGapHeight - elapsedSeconds * 0.25)
  );
  // Fire obstacles ALWAYS guarantee a wider safe passage than ordinary obstacles
  const fireGapHeight = Math.max(164, gapHeight + cfg.fireExtraGap);
  const pillarSpacing =
    gameMode === "fire" ? cfg.pillarSpacing + 14 : cfg.pillarSpacing;

  // Classic Mode NEVER generates fire obstacles; Level 1 NEVER generates fire obstacles
  const fireChance =
    gameMode === "fire" && level > 1 ? cfg.fireModeChance : 0;

  return {
    scrollSpeed,
    gapHeight,
    fireGapHeight,
    pillarSpacing,
    maxVerticalStep: cfg.maxVerticalStep,
    movingChance: cfg.movingChance,
    moveAmplitude: cfg.moveAmplitude,
    moveFrequency: cfg.moveFrequency,
    fireChance,
  };
}

/**
 * Backwards-compatible helper (defaults to Level 2 Classic).
 */
export function getMultiplayerDifficulty(elapsedSeconds: number) {
  return getLevelDifficulty(2, "classic", elapsedSeconds);
}

/**
 * Generates a guaranteed-passable obstacle respecting:
 * - Level-specific safe gap & extra clearance for Fire Flame obstacles
 * - Maximum vertical step from previous obstacle so no impossible jump occurs
 * - Safe margins from ceiling and ground (even at full oscillation amplitude)
 */
export function createLevelObstacle(
  id: number,
  x: number,
  level: FlappyLevelId,
  gameMode: FlappyGameMode,
  elapsedSeconds: number,
  rng: () => number,
  previousObstacle?: SharedObstacle | null,
  allowFire = true
): SharedObstacle {
  const diff = getLevelDifficulty(level, gameMode, elapsedSeconds);

  // Never put fire on the very first obstacle so players see the world cleanly first
  const hasFire =
    allowFire &&
    diff.fireChance > 0 &&
    id > 1 &&
    rng() < diff.fireChance;

  const gapHeight = hasFire ? diff.fireGapHeight : diff.gapHeight;

  // Moving obstacles only on Level 3+ (and gentle amplitude on fire obstacles)
  const shouldMove = diff.movingChance > 0 && id > 1 && rng() < diff.movingChance;
  const moveAmp = shouldMove
    ? hasFire
      ? Math.round(diff.moveAmplitude * 0.65)
      : diff.moveAmplitude
    : 0;
  const moveFreq = shouldMove ? diff.moveFrequency : 0;
  const movePhase = shouldMove ? rng() * Math.PI * 2 : 0;

  const playHeight = MP_FLAPPY_HEIGHT - MP_GROUND_HEIGHT;
  const safeMargin = (hasFire ? 72 : 58) + moveAmp;
  const minTop = safeMargin;
  const maxTop = Math.max(minTop + 16, playHeight - gapHeight - safeMargin);

  let gapTop: number;
  if (previousObstacle) {
    const prevCenter =
      previousObstacle.baseGapTop + previousObstacle.gapHeight / 2;
    const minCenter = minTop + gapHeight / 2;
    const maxCenter = maxTop + gapHeight / 2;
    const reachableLow = Math.max(minCenter, prevCenter - diff.maxVerticalStep);
    const reachableHigh = Math.min(maxCenter, prevCenter + diff.maxVerticalStep);
    const chosenCenter =
      reachableLow + rng() * Math.max(4, reachableHigh - reachableLow);
    gapTop = Math.round(
      Math.max(minTop, Math.min(maxTop, chosenCenter - gapHeight / 2))
    );
  } else {
    gapTop = Math.round(minTop + rng() * Math.max(16, maxTop - minTop));
  }

  return {
    id,
    x,
    gapTop,
    gapHeight,
    hasFire,
    baseGapTop: gapTop,
    moveAmp,
    moveFreq,
    movePhase,
  };
}

/**
 * Updates vertical oscillation for moving obstacles cleanly using shared elapsedSeconds.
 */
export function updateObstacleMotion(
  obstacles: SharedObstacle[],
  elapsedSeconds: number
): void {
  const playHeight = MP_FLAPPY_HEIGHT - MP_GROUND_HEIGHT;
  for (const o of obstacles) {
    if (o.moveAmp > 0 && o.moveFreq > 0) {
      const offset = Math.sin(elapsedSeconds * o.moveFreq + o.movePhase) * o.moveAmp;
      const minTop = 48;
      const maxTop = Math.max(minTop + 10, playHeight - o.gapHeight - 48);
      o.gapTop = Math.round(
        Math.max(minTop, Math.min(maxTop, o.baseGapTop + offset))
      );
    }
  }
}

/**
 * Backwards-compatible seeded obstacle factory.
 */
export function createSeededObstacle(
  id: number,
  x: number,
  gapHeight: number,
  rng: () => number
): SharedObstacle {
  const minTop = 64;
  const maxTop = MP_FLAPPY_HEIGHT - MP_GROUND_HEIGHT - gapHeight - 64;
  const gapTop = Math.round(minTop + rng() * Math.max(20, maxTop - minTop));
  return {
    id,
    x,
    gapTop,
    gapHeight: Math.round(gapHeight),
    hasFire: false,
    baseGapTop: gapTop,
    moveAmp: 0,
    moveFreq: 0,
    movePhase: 0,
  };
}

/**
 * Authoritative collision check accounting strictly for bird collision box
 * against ceiling, ground, and obstacle pillars.
 * Fire decorations sit outside the safe passage so the passage between
 * `gapTop` and `gapTop + gapHeight` is 100% clear and fair.
 */
export function checkMultiplayerCollision(
  birdY: number,
  obstacles: SharedObstacle[]
): boolean {
  if (birdY - MP_BIRD_RADIUS <= 0) return true;
  if (birdY + MP_BIRD_RADIUS >= MP_FLAPPY_HEIGHT - MP_GROUND_HEIGHT) return true;

  const hitR = MP_BIRD_RADIUS - 2.5;
  for (const pillar of obstacles) {
    const withinX =
      MP_BIRD_X + hitR > pillar.x &&
      MP_BIRD_X - hitR < pillar.x + MP_PILLAR_WIDTH;
    if (withinX) {
      // Slightly forgiving safe-passage clearance (flames are purely on outer rim, never inside gap)
      const hitsTop = birdY - hitR < pillar.gapTop;
      const hitsBottom = birdY + hitR > pillar.gapTop + pillar.gapHeight;
      if (hitsTop || hitsBottom) return true;
    }
  }
  return false;
}

/**
 * Computes a safe recovery Y position after losing a non-fatal life so the bird
 * immediately recovers inside the safe passage and cannot suffer chain hits.
 */
export function computeSafeRecoveryY(obstacles: SharedObstacle[]): number {
  const nearest = obstacles.find(
    (p) => p.x + MP_PILLAR_WIDTH >= MP_BIRD_X - 30 && p.x <= MP_BIRD_X + 160
  );
  if (nearest) {
    return Math.round(nearest.gapTop + nearest.gapHeight / 2);
  }
  return Math.round(MP_START_BIRD_Y);
}
