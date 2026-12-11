export interface Vec2 {
  x: number;
  z: number;
}

export interface LagstepObstacle {
  id: string;
  kind: "crate" | "pillar";
  x: number;
  z: number;
  radius: number;
  rotY?: number;
}

export interface LagstepLaser {
  id: string;
  /** Emitter position */
  x1: number;
  z1: number;
  /** Beam end position */
  x2: number;
  z2: number;
  onDuration: number;
  offDuration: number;
  phaseOffset: number;
}

export interface LagstepBlade {
  id: string;
  x: number;
  z: number;
  /** Optional patrol endpoint */
  patrolX?: number;
  patrolZ?: number;
  speed?: number;
  phaseOffset?: number;
}

export interface LagstepKey {
  id: string;
  x: number;
  z: number;
}

export interface LagstepLevel {
  id: number;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  parTime: number;
  start: Vec2;
  exit: Vec2;
  obstacles: LagstepObstacle[];
  lasers: LagstepLaser[];
  blades: LagstepBlade[];
  keys: LagstepKey[];
}

export interface TrailSample {
  x: number;
  z: number;
  yaw: number;
  moving: boolean;
}

export type RunnerAnimState =
  | "Idle"
  | "Run"
  | "Hit_Laser"
  | "Hit_Blade"
  | "PickUp_Key"
  | "Victory";

export type GameStatus = "playing" | "caught_laser" | "caught_blade" | "victory";

export interface LagstepSimState {
  levelId: number;
  tick: number;
  time: number;
  status: GameStatus;
  orb: { x: number; z: number; yaw: number };
  runner: { x: number; z: number; yaw: number; anim: RunnerAnimState; pickupTimer: number };
  /** Ring/FIFO queue of LAG_TICKS samples; index 0 is runner's current target, last is orb */
  trail: TrailSample[];
  collectedKeyIds: string[];
  doorUnlocked: boolean;
  laserActive: boolean[];
  bladePositions: Vec2[];
  /** Events emitted on the last step for audio/UI hooks */
  events: Array<"key" | "doorOpen" | "laserHit" | "bladeHit" | "victory">;
}

export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;
export const LAG_SECONDS = 2.0;
export const LAG_TICKS = Math.round(LAG_SECONDS * SIM_HZ); // 120 ticks = 2.0s
export const ORB_SPEED = 3.6; // meters/sec
const ACTOR_RADIUS = 0.30;
const RUNNER_HAZARD_RADIUS = 0.24;
const BLADE_HIT_RADIUS = 0.54;
const KEY_PICKUP_RADIUS = 0.62;
const EXIT_REACH_RADIUS = 0.68;

export const LAGSTEP_LEVELS: LagstepLevel[] = [
  {
    id: 1,
    name: "Vault 01 — First Echo",
    subtitle: "Steer the cyan Orb. Your Runner follows 2 seconds later.",
    width: 7,
    height: 7,
    parTime: 18,
    start: { x: -1.8, z: 2.0 },
    exit: { x: 1.0, z: -2.8 },
    obstacles: [
      { id: "c1", kind: "crate", x: -2.2, z: 2.2, radius: 0.44, rotY: 0.12 },
      { id: "c2", kind: "crate", x: 2.4, z: -2.0, radius: 0.44, rotY: -0.25 },
      { id: "p1", kind: "pillar", x: -2.4, z: -2.2, radius: 0.36 },
    ],
    lasers: [
      { id: "l1", x1: -3.0, z1: 0.0, x2: 2.0, z2: 0.0, onDuration: 2.2, offDuration: 2.4, phaseOffset: 0 },
    ],
    blades: [],
    keys: [{ id: "k1", x: 1.6, z: -1.2 }],
  },
  {
    id: 2,
    name: "Vault 02 — Twin Sweep",
    subtitle: "Time the laser cycle and steer wide around the spinning floor blade.",
    width: 7,
    height: 7,
    parTime: 20,
    start: { x: -2.0, z: 2.1 },
    exit: { x: 0.0, z: -2.8 },
    obstacles: [
      { id: "p1", kind: "pillar", x: -2.4, z: -2.3, radius: 0.36 },
      { id: "p2", kind: "pillar", x: 2.4, z: -2.3, radius: 0.36 },
      { id: "c1", kind: "crate", x: 2.2, z: 2.2, radius: 0.44, rotY: 0.3 },
    ],
    lasers: [
      { id: "l1", x1: -3.0, z1: -0.2, x2: 3.0, z2: -0.2, onDuration: 2.1, offDuration: 2.2, phaseOffset: 0.5 },
    ],
    blades: [
      { id: "b1", x: 0.4, z: 1.3 },
    ],
    keys: [{ id: "k1", x: -1.8, z: -1.5 }],
  },
  {
    id: 3,
    name: "Vault 03 — The Crossroads",
    subtitle: "Two alternating laser barriers guard the vault key.",
    width: 7,
    height: 7,
    parTime: 24,
    start: { x: -2.1, z: 2.1 },
    exit: { x: 2.0, z: -2.8 },
    obstacles: [
      { id: "p1", kind: "pillar", x: 0.0, z: 0.0, radius: 0.38 },
      { id: "c1", kind: "crate", x: -2.2, z: -2.1, radius: 0.44, rotY: 0.2 },
    ],
    lasers: [
      { id: "l1", x1: -3.0, z1: 0.0, x2: -0.4, z2: 0.0, onDuration: 2.0, offDuration: 2.0, phaseOffset: 0 },
      { id: "l2", x1: 0.4, z1: 0.0, x2: 3.0, z2: 0.0, onDuration: 2.0, offDuration: 2.0, phaseOffset: 2.0 },
    ],
    blades: [
      { id: "b1", x: 1.8, z: 1.6 },
    ],
    keys: [{ id: "k1", x: -1.6, z: -1.2 }],
  },
  {
    id: 4,
    name: "Vault 04 — Razor Track",
    subtitle: "Patrolling floor blades require anticipating their position 2s ahead.",
    width: 7,
    height: 7,
    parTime: 24,
    start: { x: 0.0, z: 2.3 },
    exit: { x: 0.0, z: -2.8 },
    obstacles: [
      { id: "c1", kind: "crate", x: -2.4, z: 2.1, radius: 0.44, rotY: 0.1 },
      { id: "c2", kind: "crate", x: 2.4, z: 2.1, radius: 0.44, rotY: -0.2 },
    ],
    lasers: [
      { id: "l1", x1: -3.0, z1: -1.4, x2: 3.0, z2: -1.4, onDuration: 1.8, offDuration: 2.0, phaseOffset: 0.8 },
    ],
    blades: [
      { id: "b1", x: -2.0, z: 0.6, patrolX: 2.0, patrolZ: 0.6, speed: 1.5, phaseOffset: 0 },
      { id: "b2", x: 2.0, z: -0.4, patrolX: -2.0, patrolZ: -0.4, speed: 1.7, phaseOffset: 1.2 },
    ],
    keys: [{ id: "k1", x: 2.1, z: -2.1 }],
  },
  {
    id: 5,
    name: "Vault 05 — Double Lock",
    subtitle: "Collect both golden keys before the exit portal will unlock.",
    width: 7,
    height: 7,
    parTime: 28,
    start: { x: 0.0, z: 2.2 },
    exit: { x: 0.0, z: -2.8 },
    obstacles: [
      { id: "p1", kind: "pillar", x: -1.4, z: 0.0, radius: 0.36 },
      { id: "p2", kind: "pillar", x: 1.4, z: 0.0, radius: 0.36 },
    ],
    lasers: [
      { id: "l1", x1: -3.0, z1: -0.9, x2: -0.3, z2: -0.9, onDuration: 2.0, offDuration: 2.0, phaseOffset: 0 },
      { id: "l2", x1: 0.3, z1: 0.9, x2: 3.0, z2: 0.9, onDuration: 2.0, offDuration: 2.0, phaseOffset: 1.5 },
    ],
    blades: [
      { id: "b1", x: 0.0, z: 0.0 },
    ],
    keys: [
      { id: "k1", x: -2.2, z: -2.0 },
      { id: "k2", x: 2.2, z: -2.0 },
    ],
  },
  {
    id: 6,
    name: "Vault 06 — Wave Gauntlet",
    subtitle: "Three staggered lasers fire in a rhythmic wave across the vault.",
    width: 7,
    height: 7,
    parTime: 26,
    start: { x: -2.2, z: 2.2 },
    exit: { x: 2.0, z: -2.8 },
    obstacles: [
      { id: "c1", kind: "crate", x: 2.3, z: 2.2, radius: 0.44, rotY: 0.4 },
      { id: "p1", kind: "pillar", x: -2.4, z: -2.3, radius: 0.36 },
    ],
    lasers: [
      { id: "l1", x1: -3.0, z1: 1.1, x2: 3.0, z2: 1.1, onDuration: 1.7, offDuration: 2.3, phaseOffset: 0.0 },
      { id: "l2", x1: -3.0, z1: 0.0, x2: 3.0, z2: 0.0, onDuration: 1.7, offDuration: 2.3, phaseOffset: 1.1 },
      { id: "l3", x1: -3.0, z1: -1.1, x2: 3.0, z2: -1.1, onDuration: 1.7, offDuration: 2.3, phaseOffset: 2.2 },
    ],
    blades: [
      { id: "b1", x: -0.6, z: -2.0, patrolX: 1.2, patrolZ: -2.0, speed: 1.4, phaseOffset: 0.5 },
    ],
    keys: [{ id: "k1", x: -1.5, z: -2.1 }],
  },
  {
    id: 7,
    name: "Vault 07 — Sawtooth Chamber",
    subtitle: "Thread the needle between patrolling blades and cross-lasers.",
    width: 9,
    height: 7,
    parTime: 32,
    start: { x: -3.2, z: 2.1 },
    exit: { x: 3.0, z: -2.8 },
    obstacles: [
      { id: "p1", kind: "pillar", x: -1.4, z: 0.2, radius: 0.36 },
      { id: "p2", kind: "pillar", x: 1.4, z: -0.2, radius: 0.36 },
      { id: "c1", kind: "crate", x: -3.3, z: -2.2, radius: 0.44, rotY: 0.25 },
      { id: "c2", kind: "crate", x: 3.3, z: 2.1, radius: 0.44, rotY: -0.3 },
    ],
    lasers: [
      { id: "l1", x1: -4.0, z1: 0.0, x2: -1.6, z2: 0.0, onDuration: 1.8, offDuration: 2.0, phaseOffset: 0.3 },
      { id: "l2", x1: 1.6, z1: 0.0, x2: 4.0, z2: 0.0, onDuration: 1.8, offDuration: 2.0, phaseOffset: 2.1 },
    ],
    blades: [
      { id: "b1", x: 0.0, z: -2.0, patrolX: 0.0, patrolZ: 2.0, speed: 1.6, phaseOffset: 0 },
      { id: "b2", x: -2.6, z: -1.3, patrolX: -0.8, patrolZ: -1.3, speed: 1.4, phaseOffset: 1.0 },
      { id: "b3", x: 2.6, z: 1.3, patrolX: 0.8, patrolZ: 1.3, speed: 1.4, phaseOffset: 2.2 },
    ],
    keys: [
      { id: "k1", x: -2.2, z: -2.2 },
      { id: "k2", x: 2.2, z: 2.1 },
    ],
  },
  {
    id: 8,
    name: "Vault 08 — Neon Core Finale",
    subtitle: "The master vault: dual keys, triple laser grid, and patrolling blades.",
    width: 9,
    height: 9,
    parTime: 38,
    start: { x: 0.0, z: 3.2 },
    exit: { x: 0.0, z: -3.8 },
    obstacles: [
      { id: "p1", kind: "pillar", x: -2.0, z: 1.2, radius: 0.36 },
      { id: "p2", kind: "pillar", x: 2.0, z: 1.2, radius: 0.36 },
      { id: "p3", kind: "pillar", x: -2.0, z: -1.6, radius: 0.36 },
      { id: "p4", kind: "pillar", x: 2.0, z: -1.6, radius: 0.36 },
      { id: "c1", kind: "crate", x: -3.3, z: 3.1, radius: 0.44, rotY: 0.15 },
      { id: "c2", kind: "crate", x: 3.3, z: 3.1, radius: 0.44, rotY: -0.2 },
    ],
    lasers: [
      { id: "l1", x1: -4.0, z1: 1.8, x2: 4.0, z2: 1.8, onDuration: 1.8, offDuration: 2.2, phaseOffset: 0.0 },
      { id: "l2", x1: -4.0, z1: -0.2, x2: 4.0, z2: -0.2, onDuration: 1.8, offDuration: 2.2, phaseOffset: 1.4 },
      { id: "l3", x1: -4.0, z1: -2.3, x2: 4.0, z2: -2.3, onDuration: 1.8, offDuration: 2.2, phaseOffset: 2.7 },
    ],
    blades: [
      { id: "b1", x: -2.4, z: 0.7, patrolX: 2.4, patrolZ: 0.7, speed: 1.8, phaseOffset: 0.2 },
      { id: "b2", x: 2.4, z: -1.2, patrolX: -2.4, patrolZ: -1.2, speed: 1.9, phaseOffset: 1.7 },
      { id: "b3", x: -1.6, z: -3.0, patrolX: 1.6, patrolZ: -3.0, speed: 1.5, phaseOffset: 0.9 },
    ],
    keys: [
      { id: "k1", x: -3.2, z: -2.9 },
      { id: "k2", x: 3.2, z: -2.9 },
    ],
  },
];

export function getLagstepLevel(id: number): LagstepLevel {
  return LAGSTEP_LEVELS.find((l) => l.id === id) ?? LAGSTEP_LEVELS[0];
}

export function createInitialSimState(level: LagstepLevel): LagstepSimState {
  const initialSample: TrailSample = {
    x: level.start.x,
    z: level.start.z,
    yaw: Math.PI, // facing -Z (north toward exit)
    moving: false,
  };
  const trail: TrailSample[] = Array.from({ length: LAG_TICKS }, () => ({ ...initialSample }));
  return {
    levelId: level.id,
    tick: 0,
    time: 0,
    status: "playing",
    orb: { x: level.start.x, z: level.start.z, yaw: Math.PI },
    runner: {
      x: level.start.x,
      z: level.start.z,
      yaw: Math.PI,
      anim: "Idle",
      pickupTimer: 0,
    },
    trail,
    collectedKeyIds: [],
    doorUnlocked: level.keys.length === 0,
    laserActive: level.lasers.map((l) => isLaserOn(l, 0)),
    bladePositions: level.blades.map((b) => getBladePos(b, 0)),
    events: [],
  };
}

export function isLaserOn(laser: LagstepLaser, time: number): boolean {
  const cycle = laser.onDuration + laser.offDuration;
  if (cycle <= 0) return true;
  const t = (((time + laser.phaseOffset) % cycle) + cycle) % cycle;
  return t < laser.onDuration;
}

export function getBladePos(blade: LagstepBlade, time: number): Vec2 {
  if (blade.patrolX === undefined || blade.patrolZ === undefined || !blade.speed) {
    return { x: blade.x, z: blade.z };
  }
  const dx = blade.patrolX - blade.x;
  const dz = blade.patrolZ - blade.z;
  const dist = Math.hypot(dx, dz) || 1;
  const phase = (time * blade.speed) / dist + (blade.phaseOffset ?? 0);
  // Smooth ping-pong [0, 1]
  const u = 0.5 - 0.5 * Math.cos(phase * Math.PI);
  return {
    x: blade.x + dx * u,
    z: blade.z + dz * u,
  };
}

function pointToSegmentDistSq(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number
): number {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const wx = px - x1;
  const wz = pz - z1;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return wx * wx + wz * wz;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const cx = x1 + t * vx;
  const cz = z1 + t * vz;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

function resolveWallsAndObstacles(
  x: number,
  z: number,
  level: LagstepLevel
): Vec2 {
  const halfW = level.width / 2 - 0.42;
  const halfH = level.height / 2 - 0.42;
  let rx = Math.max(-halfW, Math.min(halfW, x));
  let rz = Math.max(-halfH, Math.min(halfH, z));

  for (const obs of level.obstacles) {
    const dx = rx - obs.x;
    const dz = rz - obs.z;
    const minDist = ACTOR_RADIUS + obs.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist && distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const push = minDist - dist;
      rx += (dx / dist) * push;
      rz += (dz / dist) * push;
    }
  }
  rx = Math.max(-halfW, Math.min(halfW, rx));
  rz = Math.max(-halfH, Math.min(halfH, rz));
  return { x: rx, z: rz };
}

export function stepLagstepSim(
  state: LagstepSimState,
  level: LagstepLevel,
  inputX: number,
  inputZ: number
): void {
  state.events.length = 0;

  // Always update hazards visually even after hit/victory
  state.tick += 1;
  state.time = state.tick * SIM_DT;
  for (let i = 0; i < level.lasers.length; i++) {
    state.laserActive[i] = isLaserOn(level.lasers[i], state.time);
  }
  for (let i = 0; i < level.blades.length; i++) {
    state.bladePositions[i] = getBladePos(level.blades[i], state.time);
  }

  if (state.status !== "playing") {
    return;
  }

  // 1. Move Orb in isometric screen-aligned or world directions
  const len = Math.hypot(inputX, inputZ);
  let moving = false;
  let orbX = state.orb.x;
  let orbZ = state.orb.z;
  let orbYaw = state.orb.yaw;

  if (len > 0.05) {
    const nx = inputX / Math.max(1, len);
    const nz = inputZ / Math.max(1, len);
    const next = resolveWallsAndObstacles(
      orbX + nx * ORB_SPEED * SIM_DT,
      orbZ + nz * ORB_SPEED * SIM_DT,
      level
    );
    const movedDist = Math.hypot(next.x - orbX, next.z - orbZ);
    if (movedDist > 0.002) {
      orbYaw = Math.atan2(next.x - orbX, next.z - orbZ);
      moving = true;
    }
    orbX = next.x;
    orbZ = next.z;
  }
  state.orb.x = orbX;
  state.orb.z = orbZ;
  state.orb.yaw = orbYaw;

  // 2. Push Orb sample into 2-second trail buffer, pop Runner target sample
  state.trail.push({ x: orbX, z: orbZ, yaw: orbYaw, moving });
  const runnerSample = state.trail.shift()!;

  state.runner.x = runnerSample.x;
  state.runner.z = runnerSample.z;
  state.runner.yaw = runnerSample.yaw;

  if (state.runner.pickupTimer > 0) {
    state.runner.pickupTimer = Math.max(0, state.runner.pickupTimer - SIM_DT);
  }

  // 3. Check Gold Key pickup (by Runner)
  for (const key of level.keys) {
    if (state.collectedKeyIds.includes(key.id)) continue;
    const d = Math.hypot(state.runner.x - key.x, state.runner.z - key.z);
    if (d <= KEY_PICKUP_RADIUS) {
      state.collectedKeyIds.push(key.id);
      state.runner.pickupTimer = 0.55;
      state.events.push("key");
      if (state.collectedKeyIds.length >= level.keys.length && !state.doorUnlocked) {
        state.doorUnlocked = true;
        state.events.push("doorOpen");
      }
    }
  }

  // 4. Check Active Laser collision (Runner ONLY — Orb is immune!)
  for (let i = 0; i < level.lasers.length; i++) {
    if (!state.laserActive[i]) continue;
    const laser = level.lasers[i];
    const distSq = pointToSegmentDistSq(
      state.runner.x,
      state.runner.z,
      laser.x1,
      laser.z1,
      laser.x2,
      laser.z2
    );
    if (distSq <= RUNNER_HAZARD_RADIUS * RUNNER_HAZARD_RADIUS) {
      state.status = "caught_laser";
      state.runner.anim = "Hit_Laser";
      state.events.push("laserHit");
      return;
    }
  }

  // 5. Check Spinning Blade collision (Runner ONLY — Orb is immune!)
  for (let i = 0; i < level.blades.length; i++) {
    const bp = state.bladePositions[i];
    const d = Math.hypot(state.runner.x - bp.x, state.runner.z - bp.z);
    if (d <= BLADE_HIT_RADIUS) {
      state.status = "caught_blade";
      state.runner.anim = "Hit_Blade";
      state.events.push("bladeHit");
      return;
    }
  }

  // 6. Check Exit Portal (Runner reaches unlocked door)
  if (state.doorUnlocked) {
    const exitDist = Math.hypot(state.runner.x - level.exit.x, state.runner.z - level.exit.z);
    if (exitDist <= EXIT_REACH_RADIUS) {
      state.status = "victory";
      state.runner.anim = "Victory";
      state.events.push("victory");
      return;
    }
  }

  // 7. Runner locomotion animation
  if (state.runner.pickupTimer > 0) {
    state.runner.anim = "PickUp_Key";
  } else {
    state.runner.anim = runnerSample.moving ? "Run" : "Idle";
  }
}

export function computeStars(timeSec: number, parTime: number, deaths: number): 1 | 2 | 3 {
  if (deaths === 0 && timeSec <= parTime) return 3;
  if (timeSec <= parTime * 1.45 || deaths <= 1) return 2;
  return 1;
}
