import { BALL_IDS, getBallDef, type BallExpression, type BallId } from "./characters";
import { COMBAT_WEAPON_IDS, getWeaponDef, type WeaponId } from "./weapons";

export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;
export const BALL_RADIUS = 0.62;
export const DEFAULT_ARENA_RADIUS = 6.2;
export const DEFAULT_HEARTS = 10;
export const INVULN_SECONDS = 0.4;
export const DASH_COOLDOWN = 2.0;
export const SUDDEN_DEATH_START = 40;

export type AiDifficulty = "easy" | "medium" | "hard";
export type ArenaSizePreset = "compact" | "standard" | "large";
export type ItemRatePreset = "low" | "normal" | "chaos";

export interface PlayerInput {
  moveX: number; // -1..1
  moveZ: number; // -1..1
  dash: boolean;
  fire: boolean; // optional manual fire trigger (auto-fire also active)
  aimAngle?: number | null;
}

export interface BallEntity {
  id: string;
  slot: number;
  ballId: BallId;
  name: string;
  isAi: boolean;
  aiDifficulty: AiDifficulty;
  x: number;
  z: number;
  vx: number;
  vz: number;
  spin: number;
  aimAngle: number;
  hearts: number;
  maxHearts: number;
  weapon: WeaponId;
  weaponCooldown: number;
  laserCharge: number; // > 0 while charging laser beam
  laserAimAngle: number;
  swordSwingTimer: number;
  dashCooldown: number;
  invulnTimer: number;
  shieldHp: number;
  magnetTimer: number;
  bootsTimer: number;
  expression: BallExpression;
  expressionTimer: number;
  alive: boolean;
  eliminatedAt: number | null;
  damageDealt: number;
  hitsLanded: number;
  aiDecisionTimer: number;
  aiStrafeSign: number;
}

export interface BulletEntity {
  id: number;
  ownerId: string;
  weapon: WeaponId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  ricochetsLeft: number;
  piercing: boolean;
  splashRadius: number;
  age: number;
  maxAge: number;
  color: string;
  hitIds: string[];
}

export interface PickupEntity {
  id: number;
  weapon: WeaponId;
  x: number;
  z: number;
  age: number;
}

export interface LaserBeamFx {
  ownerId: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  color: string;
  timer: number;
}

export interface DuelEvent {
  type:
    | "bounce_wall"
    | "bounce_ball"
    | "fire"
    | "hit"
    | "shield_block"
    | "shield_break"
    | "pickup"
    | "explosion"
    | "dash"
    | "ko"
    | "sudden_death";
  x: number;
  z: number;
  ballId?: BallId;
  weapon?: WeaponId;
  damage?: number;
  intensity?: number;
  text?: string;
}

export interface MatchConfig {
  seed: number;
  hearts: number;
  arenaSize: ArenaSizePreset;
  itemRate: ItemRatePreset;
  startingWeapon: WeaponId | "random";
  fighters: Array<{
    id: string;
    ballId: BallId;
    name: string;
    isAi: boolean;
    aiDifficulty?: AiDifficulty;
    startingWeapon?: WeaponId;
  }>;
}

export interface DuelState {
  seed: number;
  rngState: number;
  tick: number;
  elapsed: number;
  phase: "intro" | "countdown" | "fighting" | "finished";
  countdownLeft: number;
  arenaRadius: number;
  baseArenaRadius: number;
  itemRate: ItemRatePreset;
  nextEntityId: number;
  itemSpawnTimer: number;
  suddenDeath: boolean;
  hitStopTimer: number;
  shakeIntensity: number;
  slowMoTimer: number;
  balls: BallEntity[];
  bullets: BulletEntity[];
  pickups: PickupEntity[];
  beams: LaserBeamFx[];
  events: DuelEvent[];
  winnerId: string | null;
  winnerBallId: BallId | null;
  winnerName: string | null;
  winnerHeartsLeft: number;
}

/** Deterministic Mulberry32 PRNG (never uses Math.random). */
export function nextRand(state: DuelState): number {
  let a = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function seededPrng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function arenaRadiusFromPreset(preset: ArenaSizePreset): number {
  if (preset === "compact") return 5.2;
  if (preset === "large") return 7.4;
  return DEFAULT_ARENA_RADIUS;
}

function itemIntervalFromPreset(preset: ItemRatePreset, suddenDeath: boolean): number {
  const base = preset === "low" ? 6.5 : preset === "chaos" ? 2.4 : 4.2;
  return suddenDeath ? base * 0.55 : base;
}

export function createDuelState(
  config: MatchConfig,
  skipIntro = false
): DuelState {
  const baseRadius = arenaRadiusFromPreset(config.arenaSize);
  const state: DuelState = {
    seed: config.seed >>> 0,
    rngState: (config.seed >>> 0) || 1337,
    tick: 0,
    elapsed: 0,
    phase: skipIntro ? "fighting" : "countdown",
    countdownLeft: skipIntro ? 0 : 2.6,
    arenaRadius: baseRadius,
    baseArenaRadius: baseRadius,
    itemRate: config.itemRate,
    nextEntityId: 1,
    itemSpawnTimer: 2.2,
    suddenDeath: false,
    hitStopTimer: 0,
    shakeIntensity: 0,
    slowMoTimer: 0,
    balls: [],
    bullets: [],
    pickups: [],
    beams: [],
    events: [],
    winnerId: null,
    winnerBallId: null,
    winnerName: null,
    winnerHeartsLeft: 0,
  };

  const count = config.fighters.length;
  const spawnDist = baseRadius * 0.56;

  config.fighters.forEach((f, idx) => {
    const angle = (idx / count) * Math.PI * 2 + Math.PI;
    const def = getBallDef(f.ballId);
    const chosenWeapon: WeaponId =
      f.startingWeapon ??
      (config.startingWeapon === "random"
        ? COMBAT_WEAPON_IDS[Math.floor(nextRand(state) * COMBAT_WEAPON_IDS.length)]
        : config.startingWeapon);

    // Give each ball a lively deterministic starting bounce impulse
    const kickAngle = angle + Math.PI + (nextRand(state) - 0.5) * 0.9;
    const kickSpeed = 3.2;

    state.balls.push({
      id: f.id,
      slot: idx,
      ballId: f.ballId,
      name: f.name,
      isAi: f.isAi,
      aiDifficulty: f.aiDifficulty ?? "medium",
      x: Math.cos(angle) * spawnDist,
      z: Math.sin(angle) * spawnDist,
      vx: Math.cos(kickAngle) * kickSpeed,
      vz: Math.sin(kickAngle) * kickSpeed,
      spin: (nextRand(state) - 0.5) * 2,
      aimAngle: angle + Math.PI,
      hearts: config.hearts,
      maxHearts: config.hearts,
      weapon: chosenWeapon,
      weaponCooldown: 0.4 + nextRand(state) * 0.3,
      laserCharge: 0,
      laserAimAngle: angle + Math.PI,
      swordSwingTimer: 0,
      dashCooldown: 0,
      invulnTimer: 0,
      shieldHp: 0,
      magnetTimer: 0,
      bootsTimer: 0,
      expression: def.defaultExpression,
      expressionTimer: 0,
      alive: true,
      eliminatedAt: null,
      damageDealt: 0,
      hitsLanded: 0,
      aiDecisionTimer: 0,
      aiStrafeSign: idx % 2 === 0 ? 1 : -1,
    });
  });

  return state;
}

function setExpression(ball: BallEntity, expr: BallExpression, duration: number) {
  if (!ball.alive && expr !== "dizzy" && expr !== "dead") return;
  ball.expression = expr;
  ball.expressionTimer = duration;
}

function applyDamage(
  state: DuelState,
  target: BallEntity,
  attacker: BallEntity | null,
  amount: number,
  knockX: number,
  knockZ: number,
  weapon: WeaponId
): void {
  if (!target.alive || target.invulnTimer > 0) return;

  // Shield absorbs 1 hit cleanly!
  if (target.shieldHp > 0) {
    target.shieldHp -= 1;
    target.invulnTimer = 0.25;
    target.vx += knockX * 0.5;
    target.vz += knockZ * 0.5;
    state.events.push({
      type: target.shieldHp <= 0 ? "shield_break" : "shield_block",
      x: target.x,
      z: target.z,
      ballId: target.ballId,
      weapon,
    });
    return;
  }

  target.hearts = Math.max(0, target.hearts - amount);
  target.invulnTimer = INVULN_SECONDS;
  target.vx += knockX;
  target.vz += knockZ;
  setExpression(target, "hurt", 0.55);

  if (attacker && attacker.id !== target.id) {
    attacker.damageDealt += amount;
    attacker.hitsLanded += 1;
    setExpression(attacker, "smug", 0.6);
  }

  state.events.push({
    type: "hit",
    x: target.x,
    z: target.z,
    ballId: target.ballId,
    weapon,
    damage: amount,
  });

  if (amount >= 2) {
    state.hitStopTimer = 0.065;
    state.shakeIntensity = Math.min(1, state.shakeIntensity + 0.45);
  } else {
    state.shakeIntensity = Math.min(1, state.shakeIntensity + 0.18);
  }

  if (target.hearts <= 0) {
    target.alive = false;
    target.eliminatedAt = state.elapsed;
    target.expression = "dizzy";
    target.expressionTimer = 0.6;
    state.hitStopTimer = 0.085;
    state.slowMoTimer = 0.9;
    state.shakeIntensity = 0.85;
    state.events.push({
      type: "ko",
      x: target.x,
      z: target.z,
      ballId: target.ballId,
      text: `${target.name} knocked out!`,
    });
  }
}

function findNearestEnemy(state: DuelState, self: BallEntity): BallEntity | null {
  let best: BallEntity | null = null;
  let bestDistSq = Infinity;
  for (const other of state.balls) {
    if (!other.alive || other.id === self.id) continue;
    const dx = other.x - self.x;
    const dz = other.z - self.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      best = other;
    }
  }
  return best;
}

function computeAiInput(state: DuelState, ball: BallEntity): PlayerInput {
  const enemy = findNearestEnemy(state, ball);
  if (!enemy) return { moveX: 0, moveZ: 0, dash: false, fire: false };

  ball.aiDecisionTimer -= SIM_DT;
  if (ball.aiDecisionTimer <= 0) {
    ball.aiDecisionTimer = 0.45 + nextRand(state) * 0.55;
    if (nextRand(state) < 0.35) ball.aiStrafeSign *= -1;
  }

  const dx = enemy.x - ball.x;
  const dz = enemy.z - ball.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const nx = dx / dist;
  const nz = dz / dist;

  let moveX = 0;
  let moveZ = 0;
  let dash = false;

  // 1. Seek nearby pickup if one exists and is closer than 5.5u
  let bestPickup: PickupEntity | null = null;
  let bestPickupD = 5.5;
  for (const p of state.pickups) {
    const pd = Math.hypot(p.x - ball.x, p.z - ball.z);
    if (pd < bestPickupD) {
      bestPickupD = pd;
      bestPickup = p;
    }
  }

  // 2. Evade incoming dangerous bullet
  let threatX = 0;
  let threatZ = 0;
  for (const b of state.bullets) {
    if (b.ownerId === ball.id) continue;
    const bx = ball.x - b.x;
    const bz = ball.z - b.z;
    const bd = Math.hypot(bx, bz);
    if (bd < 2.6) {
      const dot = bx * b.vx + bz * b.vz;
      if (dot > 0) {
        // Perpendicular dodge vector
        const bLen = Math.hypot(b.vx, b.vz) || 1;
        const px = -b.vz / bLen;
        const pz = b.vx / bLen;
        const side = px * bx + pz * bz >= 0 ? 1 : -1;
        threatX += px * side;
        threatZ += pz * side;
        if (bd < 1.7 && ball.dashCooldown <= 0 && ball.aiDifficulty !== "easy") {
          dash = true;
        }
      }
    }
  }

  const wDef = getWeaponDef(ball.weapon);
  const idealDist = wDef.kind === "melee" ? 1.15 : wDef.id === "shotgun" ? 2.8 : 4.2;

  if (Math.hypot(threatX, threatZ) > 0.1) {
    moveX = threatX;
    moveZ = threatZ;
  } else if (bestPickup && (ball.hearts <= 5 || bestPickupD < 3.4)) {
    const pdx = bestPickup.x - ball.x;
    const pdz = bestPickup.z - ball.z;
    const pd = Math.hypot(pdx, pdz) || 1;
    moveX = pdx / pd;
    moveZ = pdz / pd;
  } else {
    // Strafe + maintain ideal combat distance (retreat slightly when low HP unless sword)
    const radialBias =
      ball.hearts <= 3 && wDef.kind !== "melee"
        ? -0.65
        : dist > idealDist + 0.6
          ? 0.85
          : dist < idealDist - 0.6
            ? -0.65
            : 0.15;
    const perpX = -nz * ball.aiStrafeSign;
    const perpZ = nx * ball.aiStrafeSign;
    moveX = nx * radialBias + perpX * 0.72;
    moveZ = nz * radialBias + perpZ * 0.72;

    if (wDef.kind === "melee" && dist < 3.0 && dist > 1.5 && ball.dashCooldown <= 0) {
      dash = true;
    }
  }

  // Keep inside shrinking ring during sudden death
  const centerDist = Math.hypot(ball.x, ball.z);
  if (centerDist > state.arenaRadius - 1.3) {
    moveX -= (ball.x / (centerDist || 1)) * 1.4;
    moveZ -= (ball.z / (centerDist || 1)) * 1.4;
  }

  const mLen = Math.hypot(moveX, moveZ);
  if (mLen > 0.001) {
    moveX /= mLen;
    moveZ /= mLen;
  }

  const aimErr =
    ball.aiDifficulty === "easy" ? 0.34 : ball.aiDifficulty === "medium" ? 0.15 : 0.04;
  const aimAngle = Math.atan2(dz, dx) + (nextRand(state) - 0.5) * aimErr;

  return { moveX, moveZ, dash, fire: true, aimAngle };
}

function fireWeapon(state: DuelState, ball: BallEntity, target: BallEntity | null): void {
  const def = getWeaponDef(ball.weapon);
  if (def.isPickupUtility) return;

  const angle = ball.aimAngle;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  // Recoil impulse pushes the ball (or lunges forward for sword)
  ball.vx -= cos * def.recoil;
  ball.vz -= sin * def.recoil;

  state.events.push({
    type: "fire",
    x: ball.x + cos * (BALL_RADIUS + 0.2),
    z: ball.z + sin * (BALL_RADIUS + 0.2),
    ballId: ball.ballId,
    weapon: def.id,
  });

  if (def.kind === "melee") {
    ball.swordSwingTimer = 0.24;
    const range = def.range ?? 2.1;
    // Deflect nearby enemy bullets on swing!
    for (const b of state.bullets) {
      if (b.ownerId === ball.id) continue;
      const bd = Math.hypot(b.x - ball.x, b.z - ball.z);
      if (bd <= range) {
        b.ownerId = ball.id;
        b.vx = -b.vx * 1.15;
        b.vz = -b.vz * 1.15;
      }
    }
    for (const other of state.balls) {
      if (!other.alive || other.id === ball.id) continue;
      const dx = other.x - ball.x;
      const dz = other.z - ball.z;
      const d = Math.hypot(dx, dz);
      if (d <= range + BALL_RADIUS) {
        const nx = dx / (d || 1);
        const nz = dz / (d || 1);
        applyDamage(state, other, ball, def.damage, nx * 6.5, nz * 6.5, def.id);
      }
    }
    return;
  }

  if (def.kind === "beam") {
    const beamRange = def.range ?? 14;
    const x1 = ball.x + cos * (BALL_RADIUS + 0.15);
    const z1 = ball.z + sin * (BALL_RADIUS + 0.15);
    const x2 = ball.x + cos * beamRange;
    const z2 = ball.z + sin * beamRange;

    state.beams.push({
      ownerId: ball.id,
      x1,
      z1,
      x2,
      z2,
      color: def.color,
      timer: 0.22,
    });

    // Ray-circle intersection for all enemies
    for (const other of state.balls) {
      if (!other.alive || other.id === ball.id) continue;
      const ox = other.x - x1;
      const oz = other.z - z1;
      const proj = ox * cos + oz * sin;
      if (proj < 0 || proj > beamRange) continue;
      const perp = Math.abs(ox * -sin + oz * cos);
      if (perp <= BALL_RADIUS + 0.22) {
        applyDamage(state, other, ball, def.damage, cos * 5.8, sin * 5.8, def.id);
      }
    }
    return;
  }

  // Ranged projectiles (pistol, minigun, shotgun, sniper, boomerang, bomb)
  const count = def.projectilesPerShot;
  for (let i = 0; i < count; i++) {
    const spreadOffset =
      count === 1
        ? (nextRand(state) - 0.5) * def.spreadRad
        : ((i / (count - 1)) - 0.5) * def.spreadRad;
    const shotAngle = angle + spreadOffset;
    const sc = Math.cos(shotAngle);
    const ss = Math.sin(shotAngle);

    state.bullets.push({
      id: state.nextEntityId++,
      ownerId: ball.id,
      weapon: def.id,
      x: ball.x + sc * (BALL_RADIUS + 0.25),
      z: ball.z + ss * (BALL_RADIUS + 0.25),
      vx: sc * def.projectileSpeed,
      vz: ss * def.projectileSpeed,
      radius: def.id === "bomb" ? 0.26 : def.id === "boomerang" ? 0.24 : 0.16,
      damage: def.damage,
      ricochetsLeft: def.ricochets,
      piercing: Boolean(def.piercing),
      splashRadius: def.splashRadius ?? 0,
      age: 0,
      maxAge: def.id === "bomb" ? 1.8 : def.id === "boomerang" ? 2.4 : 2.8,
      color: def.color,
      hitIds: [],
    });
  }

  void target;
}

/**
 * Advances the deterministic 60 Hz simulation by exactly 1 tick.
 */
export function stepDuelState(
  state: DuelState,
  inputsByBallId: Record<string, PlayerInput | undefined> = {}
): void {
  state.events.length = 0;
  state.tick += 1;

  // Decay visual timers
  if (state.shakeIntensity > 0) {
    state.shakeIntensity = Math.max(0, state.shakeIntensity - SIM_DT * 2.8);
  }
  if (state.slowMoTimer > 0) {
    state.slowMoTimer = Math.max(0, state.slowMoTimer - SIM_DT);
  }
  for (let i = state.beams.length - 1; i >= 0; i--) {
    state.beams[i].timer -= SIM_DT;
    if (state.beams[i].timer <= 0) state.beams.splice(i, 1);
  }

  // Countdown phase before fight begins
  if (state.phase === "countdown") {
    state.countdownLeft -= SIM_DT;
    if (state.countdownLeft <= 0) {
      state.countdownLeft = 0;
      state.phase = "fighting";
    }
    return;
  }

  if (state.phase !== "fighting") return;

  // Brief hit-stop freeze on strong hits (still decays hitStopTimer)
  if (state.hitStopTimer > 0) {
    state.hitStopTimer = Math.max(0, state.hitStopTimer - SIM_DT);
    return;
  }

  state.elapsed += SIM_DT;

  // Sudden Death after 40s to guarantee zero stalemates
  if (!state.suddenDeath && state.elapsed >= SUDDEN_DEATH_START) {
    state.suddenDeath = true;
    state.events.push({
      type: "sudden_death",
      x: 0,
      z: 0,
      text: "SUDDEN DEATH! Ring shrinking!",
    });
  }
  if (state.suddenDeath) {
    const minRadius = 2.6;
    state.arenaRadius = Math.max(minRadius, state.arenaRadius - SIM_DT * 0.16);
  }

  // Periodic weapon/utility item spawns
  state.itemSpawnTimer -= SIM_DT;
  if (state.itemSpawnTimer <= 0 && state.pickups.length < 3) {
    state.itemSpawnTimer = itemIntervalFromPreset(state.itemRate, state.suddenDeath);
    const pool: WeaponId[] = [
      "minigun",
      "shotgun",
      "sniper",
      "sword",
      "boomerang",
      "bomb",
      "laser",
      "shield",
      "magnet",
      "boots",
    ];
    const w = pool[Math.floor(nextRand(state) * pool.length)];
    const a = nextRand(state) * Math.PI * 2;
    const r = (0.2 + nextRand(state) * 0.55) * state.arenaRadius;
    state.pickups.push({
      id: state.nextEntityId++,
      weapon: w,
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      age: 0,
    });
  }

  // Update each ball: inputs, timers, movement, weapons
  for (const ball of state.balls) {
    if (!ball.alive) {
      if (ball.expressionTimer > 0) {
        ball.expressionTimer -= SIM_DT;
        if (ball.expressionTimer <= 0) ball.expression = "dead";
      }
      continue;
    }

    if (ball.invulnTimer > 0) ball.invulnTimer = Math.max(0, ball.invulnTimer - SIM_DT);
    if (ball.dashCooldown > 0) ball.dashCooldown = Math.max(0, ball.dashCooldown - SIM_DT);
    if (ball.weaponCooldown > 0) ball.weaponCooldown = Math.max(0, ball.weaponCooldown - SIM_DT);
    if (ball.swordSwingTimer > 0) ball.swordSwingTimer = Math.max(0, ball.swordSwingTimer - SIM_DT);
    if (ball.magnetTimer > 0) ball.magnetTimer = Math.max(0, ball.magnetTimer - SIM_DT);
    if (ball.bootsTimer > 0) ball.bootsTimer = Math.max(0, ball.bootsTimer - SIM_DT);

    if (ball.expressionTimer > 0) {
      ball.expressionTimer -= SIM_DT;
    } else {
      // Dynamic default expression based on health & character personality
      if (ball.hearts <= 2) {
        ball.expression = ball.ballId === "purple" ? "angry" : "scared";
      } else if (ball.ballId === "purple" && ball.hearts < ball.maxHearts) {
        ball.expression = "angry";
      } else {
        ball.expression = getBallDef(ball.ballId).defaultExpression;
      }
    }

    const input: PlayerInput = ball.isAi
      ? computeAiInput(state, ball)
      : inputsByBallId[ball.id] ?? { moveX: 0, moveZ: 0, dash: false, fire: true };

    const speedBoost = ball.bootsTimer > 0 ? 1.42 : 1.0;
    const accel = 16.5 * speedBoost;
    const maxSpeed = 6.4 * speedBoost;

    // Normalize move input
    const mLen = Math.hypot(input.moveX, input.moveZ);
    const mx = mLen > 1 ? input.moveX / mLen : input.moveX;
    const mz = mLen > 1 ? input.moveZ / mLen : input.moveZ;

    ball.vx += mx * accel * SIM_DT;
    ball.vz += mz * accel * SIM_DT;

    // Dash impulse
    if (input.dash && ball.dashCooldown <= 0) {
      const dashDirX = mLen > 0.1 ? mx : Math.cos(ball.aimAngle);
      const dashDirZ = mLen > 0.1 ? mz : Math.sin(ball.aimAngle);
      ball.vx += dashDirX * 8.2 * speedBoost;
      ball.vz += dashDirZ * 8.2 * speedBoost;
      ball.dashCooldown = ball.bootsTimer > 0 ? DASH_COOLDOWN * 0.55 : DASH_COOLDOWN;
      state.events.push({
        type: "dash",
        x: ball.x,
        z: ball.z,
        ballId: ball.ballId,
      });
    }

    // Gentle air drag (keeps lively arcade bouncing without stopping dead)
    const drag = Math.exp(-1.55 * SIM_DT);
    ball.vx *= drag;
    ball.vz *= drag;

    // Soft speed cap (allows knockback spikes to decay smoothly)
    const spd = Math.hypot(ball.vx, ball.vz);
    if (spd > maxSpeed * 1.9) {
      const s = (maxSpeed * 1.9) / spd;
      ball.vx *= s;
      ball.vz *= s;
    }

    ball.x += ball.vx * SIM_DT;
    ball.z += ball.vz * SIM_DT;
    ball.spin = (ball.vx * 0.45 - ball.vz * 0.45);

    // Aim at nearest enemy (or manual aim angle if provided)
    const enemy = findNearestEnemy(state, ball);
    if (typeof input.aimAngle === "number") {
      ball.aimAngle = input.aimAngle;
    } else if (enemy) {
      ball.aimAngle = Math.atan2(enemy.z - ball.z, enemy.x - ball.x);
    }

    // Weapon firing / laser charge
    const wDef = getWeaponDef(ball.weapon);
    if (wDef.kind === "beam") {
      if (ball.laserCharge > 0) {
        ball.laserCharge -= SIM_DT;
        if (ball.laserCharge <= 0) {
          ball.aimAngle = ball.laserAimAngle;
          fireWeapon(state, ball, enemy);
          ball.weaponCooldown = wDef.cooldown;
        }
      } else if (ball.weaponCooldown <= 0 && enemy && (ball.isAi || input.fire)) {
        ball.laserCharge = wDef.chargeTime ?? 0.42;
        ball.laserAimAngle = ball.aimAngle;
      }
    } else if (ball.weaponCooldown <= 0 && enemy && (ball.isAi || input.fire)) {
      if (wDef.kind !== "melee" || Math.hypot(enemy.x - ball.x, enemy.z - ball.z) < 2.9) {
        fireWeapon(state, ball, enemy);
        ball.weaponCooldown = wDef.cooldown;
      }
    }

    // Magnet utility pulls nearby pickups & bends enemy bullets slightly away
    if (ball.magnetTimer > 0) {
      for (const p of state.pickups) {
        const pdx = ball.x - p.x;
        const pdz = ball.z - p.z;
        const pd = Math.hypot(pdx, pdz);
        if (pd > 0.1 && pd < 5.0) {
          p.x += (pdx / pd) * 4.5 * SIM_DT;
          p.z += (pdz / pd) * 4.5 * SIM_DT;
        }
      }
      for (const b of state.bullets) {
        if (b.ownerId === ball.id) continue;
        const bdx = b.x - ball.x;
        const bdz = b.z - ball.z;
        const bd = Math.hypot(bdx, bdz);
        if (bd > 0.2 && bd < 2.8) {
          b.vx += (bdx / bd) * 7.5 * SIM_DT;
          b.vz += (bdz / bd) * 7.5 * SIM_DT;
        }
      }
    }
  }

  // Ball-to-Ring Wall Collisions (lively restitution 0.94)
  for (const ball of state.balls) {
    if (!ball.alive) continue;
    const dist = Math.hypot(ball.x, ball.z);
    const maxDist = state.arenaRadius - BALL_RADIUS;
    if (dist > maxDist && dist > 0.0001) {
      const nx = ball.x / dist;
      const nz = ball.z / dist;
      ball.x = nx * maxDist;
      ball.z = nz * maxDist;
      const vn = ball.vx * nx + ball.vz * nz;
      if (vn > 0) {
        ball.vx -= 1.94 * vn * nx;
        ball.vz -= 1.94 * vn * nz;
        state.events.push({
          type: "bounce_wall",
          x: nx * state.arenaRadius,
          z: nz * state.arenaRadius,
          ballId: ball.ballId,
          intensity: Math.min(1, vn / 8),
        });
      }
    }
  }

  // Ball-to-Ball Elastic Collisions
  for (let i = 0; i < state.balls.length; i++) {
    const a = state.balls[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < state.balls.length; j++) {
      const b = state.balls[j];
      if (!b.alive) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      const minDist = BALL_RADIUS * 2;
      if (dist < minDist && dist > 0.0001) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minDist - dist) * 0.52;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const relNorm = rvx * nx + rvz * nz;
        if (relNorm < 0) {
          const impulse = -0.98 * relNorm;
          a.vx -= impulse * nx;
          a.vz -= impulse * nz;
          b.vx += impulse * nx;
          b.vz += impulse * nz;
          state.events.push({
            type: "bounce_ball",
            x: (a.x + b.x) * 0.5,
            z: (a.z + b.z) * 0.5,
            intensity: Math.min(1, Math.abs(relNorm) / 8),
          });
        }
      }
    }
  }

  // Update Pickups & Collection
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const p = state.pickups[i];
    p.age += SIM_DT;
    if (p.age > 14) {
      state.pickups.splice(i, 1);
      continue;
    }
    let collected = false;
    for (const ball of state.balls) {
      if (!ball.alive) continue;
      if (Math.hypot(ball.x - p.x, ball.z - p.z) <= BALL_RADIUS + 0.45) {
        const wDef = getWeaponDef(p.weapon);
        if (p.weapon === "shield") {
          ball.shieldHp = Math.min(2, ball.shieldHp + 1);
        } else if (p.weapon === "magnet") {
          ball.magnetTimer = 7.0;
        } else if (p.weapon === "boots") {
          ball.bootsTimer = 8.0;
        } else {
          ball.weapon = p.weapon;
          ball.weaponCooldown = Math.min(ball.weaponCooldown, 0.25);
          ball.laserCharge = 0;
        }
        state.events.push({
          type: "pickup",
          x: p.x,
          z: p.z,
          ballId: ball.ballId,
          weapon: p.weapon,
          text: `${ball.name} grabbed ${wDef.name}!`,
        });
        collected = true;
        break;
      }
    }
    if (collected) state.pickups.splice(i, 1);
  }

  // Update Bullets, Boomerang Curve, Wall Ricochets, Bombs & Hits
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.age += SIM_DT;

    // Boomerang smoothly curves back toward its owner after 0.55s
    if (b.weapon === "boomerang" && b.age > 0.55) {
      const owner = state.balls.find((x) => x.id === b.ownerId);
      if (owner && owner.alive) {
        const odx = owner.x - b.x;
        const odz = owner.z - b.z;
        const od = Math.hypot(odx, odz) || 1;
        b.vx += (odx / od) * 14 * SIM_DT;
        b.vz += (odz / od) * 14 * SIM_DT;
        if (od < BALL_RADIUS + 0.25 && b.age > 0.85) {
          state.bullets.splice(i, 1);
          continue;
        }
      }
    }

    b.x += b.vx * SIM_DT;
    b.z += b.vz * SIM_DT;

    // Ring wall ricochet
    const dist = Math.hypot(b.x, b.z);
    if (dist > state.arenaRadius - b.radius) {
      if (b.ricochetsLeft > 0) {
        b.ricochetsLeft -= 1;
        const nx = b.x / (dist || 1);
        const nz = b.z / (dist || 1);
        b.x = nx * (state.arenaRadius - b.radius);
        b.z = nz * (state.arenaRadius - b.radius);
        const vn = b.vx * nx + b.vz * nz;
        b.vx -= 2 * vn * nx;
        b.vz -= 2 * vn * nz;
      } else {
        if (b.splashRadius > 0) {
          detonateBomb(state, b);
        }
        state.bullets.splice(i, 1);
        continue;
      }
    }

    if (b.age >= b.maxAge) {
      if (b.splashRadius > 0) detonateBomb(state, b);
      state.bullets.splice(i, 1);
      continue;
    }

    // Bullet-to-Ball Hit Check
    let removeBullet = false;
    const owner = state.balls.find((x) => x.id === b.ownerId) ?? null;
    for (const target of state.balls) {
      if (!target.alive || target.id === b.ownerId) continue;
      if (b.hitIds.includes(target.id)) continue;
      if (Math.hypot(target.x - b.x, target.z - b.z) <= BALL_RADIUS + b.radius) {
        if (b.splashRadius > 0) {
          detonateBomb(state, b);
          removeBullet = true;
          break;
        }
        const bSpd = Math.hypot(b.vx, b.vz) || 1;
        applyDamage(
          state,
          target,
          owner,
          b.damage,
          (b.vx / bSpd) * 4.6,
          (b.vz / bSpd) * 4.6,
          b.weapon
        );
        b.hitIds.push(target.id);
        if (!b.piercing) {
          removeBullet = true;
          break;
        }
      }
    }
    if (removeBullet) state.bullets.splice(i, 1);
  }

  // Check Win Condition (Last Ball Standing)
  const aliveBalls = state.balls.filter((b) => b.alive);
  if (aliveBalls.length <= 1) {
    state.phase = "finished";
    const winner = aliveBalls[0] ?? state.balls[0];
    if (winner) {
      winner.expression = "winning";
      state.winnerId = winner.id;
      state.winnerBallId = winner.ballId;
      state.winnerName = winner.name;
      state.winnerHeartsLeft = winner.hearts;
    }
  }
}

function detonateBomb(state: DuelState, bomb: BulletEntity): void {
  const owner = state.balls.find((x) => x.id === bomb.ownerId) ?? null;
  state.events.push({
    type: "explosion",
    x: bomb.x,
    z: bomb.z,
    weapon: "bomb",
    intensity: 1,
  });
  state.shakeIntensity = Math.min(1, state.shakeIntensity + 0.55);

  for (const target of state.balls) {
    if (!target.alive) continue;
    const dx = target.x - bomb.x;
    const dz = target.z - bomb.z;
    const d = Math.hypot(dx, dz);
    if (d <= bomb.splashRadius + BALL_RADIUS) {
      const nx = dx / (d || 1);
      const nz = dz / (d || 1);
      const dmg = target.id === bomb.ownerId ? 1 : bomb.damage;
      applyDamage(state, target, owner, dmg, nx * 6.5, nz * 6.5, "bomb");
    }
  }
}

/**
 * Evenly spaced arc-length dots for aim/trajectory guide lines
 * (always dotted, even on perfectly straight lines).
 */
export function sampleAimDots(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  spacing = 0.32,
  flowOffset = 0,
  maxDots = 36
): Array<{ x: number; z: number; t: number }> {
  const len = Math.hypot(x2 - x1, z2 - z1);
  if (len < spacing * 0.5) return [];
  const phase = ((flowOffset % spacing) + spacing) % spacing;
  const out: Array<{ x: number; z: number; t: number }> = [];
  for (let d = phase; d < len && out.length < maxDots; d += spacing) {
    const t = d / len;
    out.push({
      x: x1 + (x2 - x1) * t,
      z: z1 + (z2 - z1) * t,
      t,
    });
  }
  return out;
}

/** Deterministic Duel of the Day generator seeded from YYYY-MM-DD. */
export function generateDuelOfTheDay(dateStr: string): {
  duelNumber: number;
  config: MatchConfig;
} {
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const seed = (hash >>> 0) || 424242;
  const rng = seededPrng(seed);
  const duelNumber = (seed % 850) + 150;

  const b1 = BALL_IDS[Math.floor(rng() * BALL_IDS.length)];
  let b2 = BALL_IDS[Math.floor(rng() * BALL_IDS.length)];
  if (b2 === b1) b2 = BALL_IDS[(BALL_IDS.indexOf(b1) + 1) % BALL_IDS.length];

  const w1 = COMBAT_WEAPON_IDS[Math.floor(rng() * COMBAT_WEAPON_IDS.length)];
  const w2 = COMBAT_WEAPON_IDS[Math.floor(rng() * COMBAT_WEAPON_IDS.length)];

  return {
    duelNumber,
    config: {
      seed,
      hearts: DEFAULT_HEARTS,
      arenaSize: "standard",
      itemRate: "normal",
      startingWeapon: "random",
      fighters: [
        {
          id: "f1",
          ballId: b1,
          name: getBallDef(b1).name,
          isAi: true,
          aiDifficulty: "hard",
          startingWeapon: w1,
        },
        {
          id: "f2",
          ballId: b2,
          name: getBallDef(b2).name,
          isAi: true,
          aiDifficulty: "hard",
          startingWeapon: w2,
        },
      ],
    },
  };
}

/** Compact URL-safe share code for exact deterministic Watch & Guess replays. */
export function encodeShareDuel(config: MatchConfig): string {
  const f1 = config.fighters[0];
  const f2 = config.fighters[1];
  if (!f1 || !f2) return "";
  return [
    config.seed.toString(36),
    config.hearts,
    f1.ballId,
    f1.startingWeapon ?? "pistol",
    f2.ballId,
    f2.startingWeapon ?? "pistol",
  ].join("-");
}

export function decodeShareDuel(code: string): MatchConfig | null {
  const parts = code.trim().split("-");
  if (parts.length !== 6) return null;
  const seed = parseInt(parts[0], 36);
  const hearts = Number(parts[1]);
  const b1 = parts[2] as BallId;
  const w1 = parts[3] as WeaponId;
  const b2 = parts[4] as BallId;
  const w2 = parts[5] as WeaponId;
  if (!Number.isFinite(seed) || !Number.isFinite(hearts) || hearts < 1 || hearts > 30) return null;
  if (!BALL_IDS.includes(b1) || !BALL_IDS.includes(b2)) return null;
  if (!COMBAT_WEAPON_IDS.includes(w1) || !COMBAT_WEAPON_IDS.includes(w2)) return null;

  return {
    seed: seed >>> 0,
    hearts,
    arenaSize: "standard",
    itemRate: "normal",
    startingWeapon: "random",
    fighters: [
      {
        id: "f1",
        ballId: b1,
        name: getBallDef(b1).name,
        isAi: true,
        aiDifficulty: "hard",
        startingWeapon: w1,
      },
      {
        id: "f2",
        ballId: b2,
        name: getBallDef(b2).name,
        isAi: true,
        aiDifficulty: "hard",
        startingWeapon: w2,
      },
    ],
  };
}
