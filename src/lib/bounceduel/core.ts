import { BALL_IDS, getBallDef, type BallExpression, type BallId } from "./characters";
import { COMBAT_WEAPON_IDS, getWeaponDef, WEAPON_PICKUP_POOL, type WeaponId } from "./weapons";

export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;
export const BALL_RADIUS = 0.62;
export const DEFAULT_ARENA_RADIUS = 6.2;
export const DEFAULT_HEARTS = 10;
export const INVULN_SECONDS = 0.4;
export const SUDDEN_DEATH_START = 55;

/**
 * Centralized physics & combat tuning configuration for easy balancing.
 * Controlled, slower-paced, tactical spherical arena combat.
 */
export const PHYSICS_CONFIG = {
  maxSpeed: 5.0, // world units / second (4.0 * 1.25)
  acceleration: 10.35, // units / second^2 (9.0 * 1.15)
  groundFriction: 0.94, // per-tick retention (~gentle deceleration on key release)
  wallRestitution: 0.52, // natural, controlled wall rebounds
  ballRestitution: 0.55, // solid ball-to-ball bounce without wild flying
  projectileSpeed: 6.0, // reactable 5–7 u/s pointed energy projectiles
  projectileLifetime: 3.0, // seconds
  fireInterval: 0.35, // 350ms minimum firing interval
  weaponRespawnDelay: 1.4, // short delay after weapon exhaustion before next random weapon spawns
  shieldRespawnDelay: 10.0, // seconds after shield pickup collected
  shieldDuration: 4.0, // active energy barrier duration (seconds)
  shieldCooldown: 8.0, // cooldown between shield activations (seconds)
  pickupRadius: 0.55, // reliable contact overlap radius
} as const;

export type AiDifficulty = "easy" | "medium" | "hard";
export type ArenaSizePreset = "compact" | "standard" | "large";
export type ItemRatePreset = "low" | "normal" | "chaos";

export interface PlayerInput {
  moveX: number; // -1..1
  moveZ: number; // -1..1
  fire: boolean; // Space (Blue) / Enter (Red) — shoot when carrying a gun
  shield: boolean; // Left Shift (Blue) / Right Shift (Red) — activate collected shield
  dash?: boolean; // optional legacy compat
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
  /** null while unarmed; assigned when player collects a weapon pickup */
  weapon: WeaponId | null;
  /** Remaining ammo on the currently held weapon */
  weaponAmmo: number;
  /** Maximum ammo of the currently held weapon */
  weaponMaxAmmo: number;
  weaponCooldown: number;
  laserCharge: number;
  laserAimAngle: number;
  swordSwingTimer: number;
  invulnTimer: number;
  /** Collected shield charges (1 per shield pickup) */
  shieldCharges: number;
  /** Remaining active transparent shield duration (> 0 blocks projectiles!) */
  shieldActiveTimer: number;
  /** Remaining cooldown before next shield activation */
  shieldCooldown: number;
  /** Legacy alias kept > 0 while shieldActiveTimer > 0 for UI/effects compat */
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
  ownerBallId: BallId;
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
  kind: "weapon" | "shield";
  weapon: WeaponId;
  status: "available" | "collected";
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
    | "weapon_exhausted"
    | "weapon_spawned"
    | "shield_activate"
    | "shield_block"
    | "shield_break"
    | "pickup"
    | "explosion"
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
  /** "none" = unarmed start (race for center weapon pickup!), or specific weapon */
  startingWeapon: WeaponId | "random" | "none";
  fighters: Array<{
    id: string;
    ballId: BallId;
    name: string;
    isAi: boolean;
    aiDifficulty?: AiDifficulty;
    startingWeapon?: WeaponId | null;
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
  /** Countdown timers for automatic weapon & shield respawns */
  weaponRespawnTimers: number[];
  shieldRespawnTimers: number[];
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
  if (preset === "compact") return 5.4;
  if (preset === "large") return 7.4;
  return DEFAULT_ARENA_RADIUS;
}

function respawnScaleFromRate(rate: ItemRatePreset): number {
  if (rate === "low") return 1.35;
  if (rate === "chaos") return 0.55;
  return 1.0;
}

/** Finds a valid ground spawn point inside the arena not overlapping balls or pickups. */
function findValidSpawnPoint(state: DuelState): { x: number; z: number } {
  const maxR = Math.max(1.2, state.arenaRadius - 1.35);
  for (let attempt = 0; attempt < 28; attempt++) {
    const a = nextRand(state) * Math.PI * 2;
    const r = (0.18 + nextRand(state) * 0.72) * maxR;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;

    let clear = true;
    for (const b of state.balls) {
      if (b.alive && Math.hypot(b.x - x, b.z - z) < BALL_RADIUS + 1.35) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    for (const p of state.pickups) {
      if (p.status === "available" && Math.hypot(p.x - x, p.z - z) < 1.5) {
        clear = false;
        break;
      }
    }
    if (clear) return { x, z };
  }
  return { x: 0, z: 0 };
}

function spawnWeaponPickup(state: DuelState, fixedPos?: { x: number; z: number }): void {
  // Prevent duplicate weapon pickups on the arena floor
  if (state.pickups.some((p) => p.status === "available" && p.kind === "weapon")) {
    return;
  }
  const pos = fixedPos ?? findValidSpawnPoint(state);
  const weapon: WeaponId =
    WEAPON_PICKUP_POOL[Math.floor(nextRand(state) * WEAPON_PICKUP_POOL.length)];
  state.pickups.push({
    id: state.nextEntityId++,
    kind: "weapon",
    weapon,
    status: "available",
    x: pos.x,
    z: pos.z,
    age: 0,
  });
  if (!fixedPos) {
    state.events.push({
      type: "weapon_spawned",
      x: pos.x,
      z: pos.z,
      weapon,
      text: `NEW ${getWeaponDef(weapon).name.toUpperCase()} SPAWNED!`,
    });
  }
}

function spawnShieldPickup(state: DuelState, fixedPos?: { x: number; z: number }): void {
  const pos = fixedPos ?? findValidSpawnPoint(state);
  state.pickups.push({
    id: state.nextEntityId++,
    kind: "shield",
    weapon: "shield",
    status: "available",
    x: pos.x,
    z: pos.z,
    age: 0,
  });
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
    countdownLeft: skipIntro ? 0 : 2.4,
    arenaRadius: baseRadius,
    baseArenaRadius: baseRadius,
    itemRate: config.itemRate,
    nextEntityId: 1,
    weaponRespawnTimers: [],
    shieldRespawnTimers: [],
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
  const spawnDist = baseRadius * 0.6;

  config.fighters.forEach((f, idx) => {
    // 2 players: Blue spawns cleanly on LEFT (-x, 0), Red spawns cleanly on RIGHT (+x, 0)
    const angle = count === 2 ? (idx === 0 ? Math.PI : 0) : (idx / count) * Math.PI * 2 + Math.PI;
    const def = getBallDef(f.ballId);

    let chosenWeapon: WeaponId | null = null;
    if (f.startingWeapon !== undefined) {
      chosenWeapon = f.startingWeapon;
    } else if (config.startingWeapon === "random") {
      chosenWeapon = COMBAT_WEAPON_IDS[Math.floor(nextRand(state) * COMBAT_WEAPON_IDS.length)];
    } else if (config.startingWeapon !== "none") {
      chosenWeapon = config.startingWeapon;
    }

    state.balls.push({
      id: f.id,
      slot: idx,
      ballId: f.ballId,
      name: f.name,
      isAi: f.isAi,
      aiDifficulty: f.aiDifficulty ?? "medium",
      x: Math.cos(angle) * spawnDist,
      z: Math.sin(angle) * spawnDist,
      vx: 0,
      vz: 0,
      spin: 0,
      aimAngle: angle + Math.PI,
      hearts: config.hearts,
      maxHearts: config.hearts,
      weapon: chosenWeapon,
      weaponAmmo: chosenWeapon ? getWeaponDef(chosenWeapon).maxAmmo : 0,
      weaponMaxAmmo: chosenWeapon ? getWeaponDef(chosenWeapon).maxAmmo : 0,
      weaponCooldown: 0.25,
      laserCharge: 0,
      laserAimAngle: angle + Math.PI,
      swordSwingTimer: 0,
      invulnTimer: 0,
      shieldCharges: 0,
      shieldActiveTimer: 0,
      shieldCooldown: 0,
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

  // 1. Spawn ONE 3D futuristic weapon pickup near the center of the arena
  spawnWeaponPickup(state, { x: 0, z: 0 });

  // 2. Spawn TWO independent 3D shield pickups at separate valid locations
  const shieldOffset = Math.min(2.8, baseRadius * 0.46);
  spawnShieldPickup(state, { x: 0, z: -shieldOffset });
  spawnShieldPickup(state, { x: 0, z: shieldOffset });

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

  // Active energy shield blocks incoming projectiles!
  if (target.shieldActiveTimer > 0) {
    target.vx += knockX * 0.25;
    target.vz += knockZ * 0.25;
    state.events.push({
      type: "shield_block",
      x: target.x,
      z: target.z,
      ballId: target.ballId,
      weapon,
    });
    return;
  }

  target.hearts = Math.max(0, target.hearts - amount);
  target.invulnTimer = INVULN_SECONDS;
  target.vx += knockX * 0.45;
  target.vz += knockZ * 0.45;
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
    state.hitStopTimer = 0.06;
    state.shakeIntensity = Math.min(1, state.shakeIntensity + 0.35);
  } else {
    state.shakeIntensity = Math.min(1, state.shakeIntensity + 0.16);
  }

  if (target.hearts <= 0) {
    target.alive = false;
    target.eliminatedAt = state.elapsed;
    target.expression = "dizzy";
    target.expressionTimer = 0.6;
    state.hitStopTimer = 0.08;
    state.slowMoTimer = 0.85;
    state.shakeIntensity = 0.7;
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
  if (!enemy) return { moveX: 0, moveZ: 0, fire: false, shield: false };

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
  let shield = false;

  // 1. Activate collected shield if an enemy bullet is close!
  for (const b of state.bullets) {
    if (b.ownerId === ball.id) continue;
    const bd = Math.hypot(ball.x - b.x, ball.z - b.z);
    if (bd < 2.2 && ball.shieldCharges > 0 && ball.shieldCooldown <= 0 && ball.shieldActiveTimer <= 0) {
      shield = true;
      break;
    }
  }

  // 2. If unarmed, race straight for the nearest weapon pickup!
  const weaponPickup = state.pickups.find((p) => p.status === "available" && p.kind === "weapon");
  const shieldPickup = state.pickups.find((p) => p.status === "available" && p.kind === "shield");

  if (!ball.weapon && weaponPickup) {
    const pdx = weaponPickup.x - ball.x;
    const pdz = weaponPickup.z - ball.z;
    const pd = Math.hypot(pdx, pdz) || 1;
    moveX = pdx / pd;
    moveZ = pdz / pd;
  } else if (ball.shieldCharges === 0 && shieldPickup && Math.hypot(shieldPickup.x - ball.x, shieldPickup.z - ball.z) < 4.5) {
    const pdx = shieldPickup.x - ball.x;
    const pdz = shieldPickup.z - ball.z;
    const pd = Math.hypot(pdx, pdz) || 1;
    moveX = pdx / pd;
    moveZ = pdz / pd;
  } else {
    const wDef = ball.weapon ? getWeaponDef(ball.weapon) : null;
    const idealDist = wDef?.kind === "melee" ? 1.25 : 3.8;
    const radialBias =
      dist > idealDist + 0.6 ? 0.85 : dist < idealDist - 0.6 ? -0.55 : 0.15;
    const perpX = -nz * ball.aiStrafeSign;
    const perpZ = nx * ball.aiStrafeSign;
    moveX = nx * radialBias + perpX * 0.72;
    moveZ = nz * radialBias + perpZ * 0.72;
  }

  // Keep comfortably inside arena wall
  const centerDist = Math.hypot(ball.x, ball.z);
  if (centerDist > state.arenaRadius - 1.2) {
    moveX -= (ball.x / (centerDist || 1)) * 1.4;
    moveZ -= (ball.z / (centerDist || 1)) * 1.4;
  }

  const mLen = Math.hypot(moveX, moveZ);
  if (mLen > 0.001) {
    moveX /= mLen;
    moveZ /= mLen;
  }

  const aimErr =
    ball.aiDifficulty === "easy" ? 0.3 : ball.aiDifficulty === "medium" ? 0.14 : 0.04;
  const aimAngle = Math.atan2(dz, dx) + (nextRand(state) - 0.5) * aimErr;

  return { moveX, moveZ, fire: Boolean(ball.weapon), shield, aimAngle };
}

function fireWeapon(state: DuelState, ball: BallEntity): boolean {
  if (!ball.weapon || ball.weaponAmmo <= 0) return false;
  const def = getWeaponDef(ball.weapon);
  if (def.isPickupUtility) return false;

  const angle = ball.aimAngle;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  // Decrement ammo strictly on successful shot execution!
  ball.weaponAmmo = Math.max(0, ball.weaponAmmo - 1);

  // Subtle controlled recoil
  ball.vx -= cos * def.recoil * 0.35;
  ball.vz -= sin * def.recoil * 0.35;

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
    for (const other of state.balls) {
      if (!other.alive || other.id === ball.id) continue;
      const dx = other.x - ball.x;
      const dz = other.z - ball.z;
      const d = Math.hypot(dx, dz);
      if (d <= range + BALL_RADIUS) {
        const nx = dx / (d || 1);
        const nz = dz / (d || 1);
        applyDamage(state, other, ball, def.damage, nx * 4.5, nz * 4.5, def.id);
      }
    }
  } else if (def.kind === "beam") {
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

    for (const other of state.balls) {
      if (!other.alive || other.id === ball.id) continue;
      const ox = other.x - x1;
      const oz = other.z - z1;
      const proj = ox * cos + oz * sin;
      if (proj < 0 || proj > beamRange) continue;
      const perp = Math.abs(ox * -sin + oz * cos);
      if (perp <= BALL_RADIUS + 0.22) {
        applyDamage(state, other, ball, def.damage, cos * 4.2, sin * 4.2, def.id);
      }
    }
  } else {
    // Small, pointed, slower reactable projectiles (5-7 u/s), team-colored!
    const count = def.projectilesPerShot;
    const projSpeed = Math.max(5.0, Math.min(7.2, def.projectileSpeed || PHYSICS_CONFIG.projectileSpeed));
    const shooterColor =
      ball.ballId === "blue"
        ? "#38BDF8"
        : ball.ballId === "red"
          ? "#FB7185"
          : getBallDef(ball.ballId).color;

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
        ownerBallId: ball.ballId,
        weapon: def.id,
        x: ball.x + sc * (BALL_RADIUS + 0.28),
        z: ball.z + ss * (BALL_RADIUS + 0.28),
        vx: sc * projSpeed,
        vz: ss * projSpeed,
        radius: def.id === "bomb" ? 0.22 : 0.14,
        damage: def.damage,
        ricochetsLeft: def.ricochets,
        piercing: Boolean(def.piercing),
        splashRadius: def.splashRadius ?? 0,
        age: 0,
        maxAge: PHYSICS_CONFIG.projectileLifetime,
        color: shooterColor,
        hitIds: [],
      });
    }
  }

  // Immediate weapon exhaustion when ammo reaches zero!
  if (ball.weaponAmmo <= 0) {
    const exhaustedName = def.name.toUpperCase();
    ball.weapon = null;
    ball.weaponAmmo = 0;
    ball.weaponMaxAmmo = 0;
    ball.laserCharge = 0;

    state.events.push({
      type: "weapon_exhausted",
      x: ball.x,
      z: ball.z,
      ballId: ball.ballId,
      weapon: def.id,
      text: `${ball.name.toUpperCase()}'S ${exhaustedName} EXHAUSTED!`,
    });

    // Schedule next random weapon spawn only if no weapon pickup is already on the floor or pending
    const hasFloorWeapon = state.pickups.some((p) => p.status === "available" && p.kind === "weapon");
    if (!hasFloorWeapon && state.weaponRespawnTimers.length === 0) {
      state.weaponRespawnTimers.push(PHYSICS_CONFIG.weaponRespawnDelay * respawnScaleFromRate(state.itemRate));
    }
  }

  return true;
}

/**
 * Single authoritative 60 Hz simulation update step.
 */
export function stepDuelState(
  state: DuelState,
  inputsByBallId: Record<string, PlayerInput | undefined> = {}
): void {
  state.events.length = 0;
  state.tick += 1;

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

  // Countdown phase
  if (state.phase === "countdown") {
    state.countdownLeft -= SIM_DT;
    if (state.countdownLeft <= 0) {
      state.countdownLeft = 0;
      state.phase = "fighting";
    }
    return;
  }

  if (state.phase !== "fighting") return;

  if (state.hitStopTimer > 0) {
    state.hitStopTimer = Math.max(0, state.hitStopTimer - SIM_DT);
    return;
  }

  state.elapsed += SIM_DT;

  // Sudden Death ring shrink after SUDDEN_DEATH_START seconds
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
    state.arenaRadius = Math.max(2.8, state.arenaRadius - SIM_DT * 0.12);
  }

  // Automatic Weapon Respawn Timers (8s default)
  for (let i = state.weaponRespawnTimers.length - 1; i >= 0; i--) {
    state.weaponRespawnTimers[i] -= SIM_DT;
    if (state.weaponRespawnTimers[i] <= 0) {
      state.weaponRespawnTimers.splice(i, 1);
      spawnWeaponPickup(state);
    }
  }

  // Automatic Shield Respawn Timers (10s default)
  for (let i = state.shieldRespawnTimers.length - 1; i >= 0; i--) {
    state.shieldRespawnTimers[i] -= SIM_DT;
    if (state.shieldRespawnTimers[i] <= 0) {
      state.shieldRespawnTimers.splice(i, 1);
      spawnShieldPickup(state);
    }
  }

  // Update each ball: timers, controlled movement, shield activation, manual shooting
  for (const ball of state.balls) {
    if (!ball.alive) {
      if (ball.expressionTimer > 0) {
        ball.expressionTimer -= SIM_DT;
        if (ball.expressionTimer <= 0) ball.expression = "dead";
      }
      continue;
    }

    if (ball.invulnTimer > 0) ball.invulnTimer = Math.max(0, ball.invulnTimer - SIM_DT);
    if (ball.weaponCooldown > 0) ball.weaponCooldown = Math.max(0, ball.weaponCooldown - SIM_DT);
    if (ball.swordSwingTimer > 0) ball.swordSwingTimer = Math.max(0, ball.swordSwingTimer - SIM_DT);
    if (ball.shieldCooldown > 0) ball.shieldCooldown = Math.max(0, ball.shieldCooldown - SIM_DT);
    if (ball.shieldActiveTimer > 0) {
      ball.shieldActiveTimer = Math.max(0, ball.shieldActiveTimer - SIM_DT);
    }
    ball.shieldHp = ball.shieldActiveTimer > 0 ? 1 : 0;

    if (ball.expressionTimer > 0) {
      ball.expressionTimer -= SIM_DT;
    } else if (ball.hearts <= 2) {
      ball.expression = ball.ballId === "purple" ? "angry" : "scared";
    } else {
      ball.expression = getBallDef(ball.ballId).defaultExpression;
    }

    const input: PlayerInput = ball.isAi
      ? computeAiInput(state, ball)
      : inputsByBallId[ball.id] ?? { moveX: 0, moveZ: 0, fire: false, shield: false };

    // Controlled, smooth acceleration & gentle deceleration
    const mLen = Math.hypot(input.moveX, input.moveZ);
    const mx = mLen > 1 ? input.moveX / mLen : input.moveX;
    const mz = mLen > 1 ? input.moveZ / mLen : input.moveZ;

    ball.vx += mx * PHYSICS_CONFIG.acceleration * SIM_DT;
    ball.vz += mz * PHYSICS_CONFIG.acceleration * SIM_DT;

    // Gentle ground friction (smooth slowdown when keys are released)
    const frictionFactor = Math.pow(PHYSICS_CONFIG.groundFriction, SIM_DT * 60);
    ball.vx *= frictionFactor;
    ball.vz *= frictionFactor;

    // Strict max speed clamp (4.0 u/s) so movement never gets wildly fast
    const spd = Math.hypot(ball.vx, ball.vz);
    if (spd > PHYSICS_CONFIG.maxSpeed) {
      const s = PHYSICS_CONFIG.maxSpeed / spd;
      ball.vx *= s;
      ball.vz *= s;
    }
    if (spd < 0.02 && mLen < 0.05) {
      ball.vx = 0;
      ball.vz = 0;
    }

    ball.x += ball.vx * SIM_DT;
    ball.z += ball.vz * SIM_DT;
    ball.spin = ball.vx * 0.35 - ball.vz * 0.35;

    // Aim automatically toward nearest opponent
    const enemy = findNearestEnemy(state, ball);
    if (typeof input.aimAngle === "number") {
      ball.aimAngle = input.aimAngle;
    } else if (enemy) {
      ball.aimAngle = Math.atan2(enemy.z - ball.z, enemy.x - ball.x);
    }

    // Shield Activation (Left Shift for Blue, Right Shift for Red)
    if (
      input.shield &&
      ball.shieldCharges > 0 &&
      ball.shieldActiveTimer <= 0 &&
      ball.shieldCooldown <= 0
    ) {
      ball.shieldCharges -= 1;
      ball.shieldActiveTimer = PHYSICS_CONFIG.shieldDuration;
      ball.shieldCooldown = PHYSICS_CONFIG.shieldCooldown;
      ball.shieldHp = 1;
      state.events.push({
        type: "shield_activate",
        x: ball.x,
        z: ball.z,
        ballId: ball.ballId,
        text: `${ball.name.toUpperCase()} ACTIVATED SHIELD!`,
      });
    }

    // Weapon Shooting (Space for Blue, Enter for Red) — only when carrying weapon with ammo > 0!
    if (ball.weapon && ball.weaponAmmo > 0) {
      const wDef = getWeaponDef(ball.weapon);
      const fireInterval = Math.max(PHYSICS_CONFIG.fireInterval, wDef.cooldown);

      if (wDef.kind === "beam") {
        if (ball.laserCharge > 0) {
          ball.laserCharge -= SIM_DT;
          if (ball.laserCharge <= 0) {
            ball.aimAngle = ball.laserAimAngle;
            if (fireWeapon(state, ball)) {
              ball.weaponCooldown = fireInterval;
            }
          }
        } else if (input.fire && ball.weaponCooldown <= 0 && enemy) {
          ball.laserCharge = wDef.chargeTime ?? 0.38;
          ball.laserAimAngle = ball.aimAngle;
        }
      } else if (input.fire && ball.weaponCooldown <= 0 && enemy) {
        if (fireWeapon(state, ball)) {
          ball.weaponCooldown = fireInterval;
        }
      }
    }
  }

  // Circular Arena Wall Collisions (natural, controlled rebound — restitution 0.52)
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
        ball.vx -= (1 + PHYSICS_CONFIG.wallRestitution) * vn * nx;
        ball.vz -= (1 + PHYSICS_CONFIG.wallRestitution) * vn * nz;
        state.events.push({
          type: "bounce_wall",
          x: nx * state.arenaRadius,
          z: nz * state.arenaRadius,
          ballId: ball.ballId,
          intensity: Math.min(1, vn / 4),
        });
      }
    }
  }

  // Ball-to-Ball Collisions (controlled restitution 0.55)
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
          const impulse = -(1 + PHYSICS_CONFIG.ballRestitution) * 0.5 * relNorm;
          a.vx -= impulse * nx;
          a.vz -= impulse * nz;
          b.vx += impulse * nx;
          b.vz += impulse * nz;
          state.events.push({
            type: "bounce_ball",
            x: (a.x + b.x) * 0.5,
            z: (a.z + b.z) * 0.5,
            intensity: Math.min(1, Math.abs(relNorm) / 4),
          });
        }
      }
    }
  }

  // Atomic Single-Owner Weapon & Shield Pickup Collection
  const rateScale = respawnScaleFromRate(state.itemRate);
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const p = state.pickups[i];
    if (p.status !== "available") {
      state.pickups.splice(i, 1);
      continue;
    }
    p.age += SIM_DT;

    // Pick the single closest colliding player so two players can NEVER collect the same pickup!
    let collector: BallEntity | null = null;
    let bestDist = BALL_RADIUS + PHYSICS_CONFIG.pickupRadius;
    for (const ball of state.balls) {
      if (!ball.alive) continue;
      const d = Math.hypot(ball.x - p.x, ball.z - p.z);
      if (d <= bestDist) {
        bestDist = d;
        collector = ball;
      }
    }

    if (collector) {
      p.status = "collected";
      if (p.kind === "weapon") {
        const wDef = getWeaponDef(p.weapon);
        collector.weapon = p.weapon;
        collector.weaponAmmo = wDef.maxAmmo;
        collector.weaponMaxAmmo = wDef.maxAmmo;
        collector.weaponCooldown = 0.15;
        collector.laserCharge = 0;
        // Next weapon will spawn only AFTER this weapon's ammo is exhausted!
        state.events.push({
          type: "pickup",
          x: p.x,
          z: p.z,
          ballId: collector.ballId,
          weapon: p.weapon,
          text: `${collector.name.toUpperCase()} COLLECTED ${wDef.name.toUpperCase()} (${wDef.maxAmmo} AMMO)!`,
        });
      } else {
        collector.shieldCharges += 1;
        state.shieldRespawnTimers.push(PHYSICS_CONFIG.shieldRespawnDelay * rateScale);
        state.events.push({
          type: "pickup",
          x: p.x,
          z: p.z,
          ballId: collector.ballId,
          weapon: "shield",
          text: `${collector.name.toUpperCase()} COLLECTED SHIELD!`,
        });
      }
      state.pickups.splice(i, 1);
    }
  }

  // Update Projectiles, Ricochets, Bombs & Hits
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.age += SIM_DT;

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
        if (b.splashRadius > 0) detonateBomb(state, b);
        state.bullets.splice(i, 1);
        continue;
      }
    }

    if (b.age >= b.maxAge) {
      if (b.splashRadius > 0) detonateBomb(state, b);
      state.bullets.splice(i, 1);
      continue;
    }

    let removeBullet = false;
    const owner = state.balls.find((x) => x.id === b.ownerId) ?? null;
    for (const target of state.balls) {
      if (!target.alive || target.id === b.ownerId) continue;
      if (b.hitIds.includes(target.id)) continue;
      // Active shield intercepts projectiles at the outer energy barrier!
      const effectiveRadius =
        target.shieldActiveTimer > 0 ? BALL_RADIUS + 0.24 : BALL_RADIUS;
      if (Math.hypot(target.x - b.x, target.z - b.z) <= effectiveRadius + b.radius) {
        // Unified Authoritative Shield-First Damage Pipeline
        if (target.shieldActiveTimer > 0) {
          const bSpd = Math.hypot(b.vx, b.vz) || 1;
          applyDamage(
            state,
            target,
            owner,
            b.damage,
            (b.vx / bSpd) * 2.5,
            (b.vz / bSpd) * 2.5,
            b.weapon
          );
          removeBullet = true;
          break;
        }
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
          (b.vx / bSpd) * 3.8,
          (b.vz / bSpd) * 3.8,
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
  state.shakeIntensity = Math.min(1, state.shakeIntensity + 0.45);

  for (const target of state.balls) {
    if (!target.alive) continue;
    const dx = target.x - bomb.x;
    const dz = target.z - bomb.z;
    const d = Math.hypot(dx, dz);
    if (d <= bomb.splashRadius + BALL_RADIUS) {
      const nx = dx / (d || 1);
      const nz = dz / (d || 1);
      const dmg = target.id === bomb.ownerId ? 1 : bomb.damage;
      applyDamage(state, target, owner, dmg, nx * 4.5, nz * 4.5, "bomb");
    }
  }
}

/**
 * Evenly spaced arc-length dots for aim/trajectory guide lines.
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

  return {
    duelNumber,
    config: {
      seed,
      hearts: DEFAULT_HEARTS,
      arenaSize: "standard",
      itemRate: "normal",
      startingWeapon: "none",
      fighters: [
        { id: "f1", ballId: b1, name: getBallDef(b1).name, isAi: true, aiDifficulty: "hard" },
        { id: "f2", ballId: b2, name: getBallDef(b2).name, isAi: true, aiDifficulty: "hard" },
      ],
    },
  };
}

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
    startingWeapon: "none",
    fighters: [
      { id: "f1", ballId: b1, name: getBallDef(b1).name, isAi: true, aiDifficulty: "hard", startingWeapon: w1 },
      { id: "f2", ballId: b2, name: getBallDef(b2).name, isAi: true, aiDifficulty: "hard", startingWeapon: w2 },
    ],
  };
}
