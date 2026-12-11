import type {
  ArenaBlade,
  ArenaLaser,
  GuardRobot,
  LagstepArena,
  MovingWall,
} from "./maps";
import {
  type CompactPlayerSnapshot,
  type HazardIntensity,
  type KillFeedEvent,
  type LagDelaySeconds,
  LAGSTEP_MAX_MATCH_SECONDS,
  LAGSTEP_SUDDEN_DEATH_SECONDS,
  type LagstepCharacterId,
  type LagstepMatchResultRow,
  type LagstepMatchResults,
  type LagstepMatchSnapshot,
  type PlayerMatchStatus,
  type SeriesLength,
} from "./protocol";

export const MP_SIM_HZ = 60;
export const MP_SIM_DT = 1 / MP_SIM_HZ;
export const MP_ORB_SPEED = 4.2;
const ACTOR_RADIUS = 0.32;
const RUNNER_HIT_RADIUS = 0.28;
const BLADE_HIT_RADIUS = 0.56;
const GUARD_HIT_RADIUS = 0.48;
const KEY_RADIUS = 0.72;
export const HIT_INVULN_SEC = 2.0;
export const SPAWN_SAFE_SEC = 3.0;
export const SERIES_POINTS_BY_RANK = [4, 2, 1, 0] as const;

export interface OrbTrailSample {
  x: number;
  z: number;
  yaw: number;
  moving: boolean;
}

export interface LrsPlayerSim {
  playerIndex: number;
  playerId: string;
  nickname: string;
  characterId: LagstepCharacterId;
  connected: boolean;
  ox: number;
  oz: number;
  oyaw: number;
  rx: number;
  rz: number;
  ryaw: number;
  anim: "Idle" | "Run" | "Hit_Laser" | "Hit_Blade" | "PickUp_Key" | "Victory";
  trail: OrbTrailSample[];
  lives: number;
  maxLives: number;
  livesLost: number;
  status: PlayerMatchStatus;
  hasKey: boolean;
  checkpointPos: { x: number; z: number };
  invulnSec: number;
  respawnEpoch: number;
  pickupTimer: number;
  escapePlace: number | null;
  escapeTimeSec: number | null;
  escapeTick: number | null;
  eliminatedTick: number | null;
  eliminatedCause: string | null;
  lastHitTimeSec: number;
  lastAckSeq: number;
  hitReason: string | null;
  hitReasonTimer: number;
  inputX: number;
  inputZ: number;
}

export interface TrapPadRuntime {
  id: string;
  activeSec: number;
  cooldownSec: number;
}

export interface LrsSimWorld {
  arena: LagstepArena;
  lagDelay: LagDelaySeconds;
  intensity: HazardIntensity;
  startingLives: number;
  lagTicks: number;
  tick: number;
  elapsedSec: number;
  startedAtMs: number;
  suddenDeath: boolean;
  players: LrsPlayerSim[];
  trapPads: TrapPadRuntime[];
  nextEscapePlace: number;
  events: KillFeedEvent[];
  eventSeq: number;
  completed: boolean;
}

export function intensityMultiplier(intensity: HazardIntensity, suddenDeath: boolean): number {
  const base = intensity === "chill" ? 0.76 : intensity === "hard" ? 1.28 : 1.0;
  return suddenDeath ? base * 1.32 : base;
}

export function computeLaserSegment(
  laser: ArenaLaser,
  time: number,
  intensity: HazardIntensity,
  suddenDeath = false,
  laserTrapBoosted = false
): { active: boolean; x1: number; z1: number; x2: number; z2: number } {
  const mult = intensityMultiplier(intensity, suddenDeath) * (laserTrapBoosted ? 1.25 : 1.0);
  if (laser.mode === "sweeping") {
    const len = Math.hypot(laser.x2 - laser.x1, laser.z2 - laser.z1);
    const baseAngle = Math.atan2(laser.z2 - laser.z1, laser.x2 - laser.x1);
    const sweep =
      Math.sin(time * (laser.sweepSpeed ?? 0.85) * mult + laser.phaseOffset) *
      (laser.sweepAngle ?? 0.72);
    const a = baseAngle + sweep;
    return {
      active: true,
      x1: laser.x1,
      z1: laser.z1,
      x2: laser.x1 + Math.cos(a) * len,
      z2: laser.z1 + Math.sin(a) * len,
    };
  }
  if (laser.mode === "fixed" || laserTrapBoosted) {
    return { active: true, x1: laser.x1, z1: laser.z1, x2: laser.x2, z2: laser.z2 };
  }
  const onDur =
    laser.onDuration *
    (intensity === "hard" ? 1.15 : intensity === "chill" ? 0.84 : 1.0) *
    (suddenDeath ? 1.28 : 1.0);
  const offDur =
    laser.offDuration *
    (intensity === "hard" ? 0.84 : intensity === "chill" ? 1.22 : 1.0) *
    (suddenDeath ? 0.75 : 1.0);
  const cycle = onDur + offDur;
  const phase = (((time + laser.phaseOffset) % cycle) + cycle) % cycle;
  return {
    active: phase < onDur,
    x1: laser.x1,
    z1: laser.z1,
    x2: laser.x2,
    z2: laser.z2,
  };
}

export function computeBladePosition(
  blade: ArenaBlade,
  time: number,
  intensity: HazardIntensity,
  suddenDeath = false,
  bladeTrapBoosted = false
): { x: number; z: number } {
  if (blade.patrolX === undefined || blade.patrolZ === undefined || !blade.speed) {
    return { x: blade.x, z: blade.z };
  }
  const dx = blade.patrolX - blade.x;
  const dz = blade.patrolZ - blade.z;
  const dist = Math.hypot(dx, dz) || 1;
  const speed =
    blade.speed *
    intensityMultiplier(intensity, suddenDeath) *
    (bladeTrapBoosted ? 1.55 : 1.0);
  const phase = (time * speed) / dist + (blade.phaseOffset ?? 0);
  const u = 0.5 - 0.5 * Math.cos(phase * Math.PI);
  return { x: blade.x + dx * u, z: blade.z + dz * u };
}

export function computeMovingWallPosition(
  mw: MovingWall,
  time: number,
  intensity: HazardIntensity,
  suddenDeath = false
): { x: number; z: number } {
  const dx = mw.x2 - mw.x1;
  const dz = mw.z2 - mw.z1;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = mw.speed * intensityMultiplier(intensity, suddenDeath);
  const phase = (time * speed) / dist + mw.phaseOffset;
  const u = 0.5 - 0.5 * Math.cos(phase * Math.PI);
  return { x: mw.x1 + dx * u, z: mw.z1 + dz * u };
}

export function computeGuardPose(
  guard: GuardRobot,
  time: number,
  intensity: HazardIntensity,
  suddenDeath = false
): { x: number; z: number; yaw: number } {
  const pts = guard.waypoints;
  if (pts.length === 0) return { x: 0, z: 0, yaw: 0 };
  if (pts.length === 1) return { x: pts[0].x, z: pts[0].z, yaw: 0 };
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    segLengths.push(l);
    totalLen += l;
  }
  if (totalLen < 0.01) return { x: pts[0].x, z: pts[0].z, yaw: 0 };
  const distTraveled = (time * guard.speed * intensityMultiplier(intensity, suddenDeath)) % totalLen;
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const segLen = segLengths[i];
    if (distTraveled <= acc + segLen) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const u = segLen > 0.001 ? (distTraveled - acc) / segLen : 0;
      return {
        x: a.x + (b.x - a.x) * u,
        z: a.z + (b.z - a.z) * u,
        yaw: Math.atan2(b.x - a.x, b.z - a.z),
      };
    }
    acc += segLen;
  }
  return { x: pts[0].x, z: pts[0].z, yaw: 0 };
}

export function createLrsSimWorld(params: {
  arena: LagstepArena;
  lagDelay: LagDelaySeconds;
  intensity: HazardIntensity;
  startingLives: number;
  startedAtMs: number;
  players: Array<{
    playerId: string;
    nickname: string;
    characterId: LagstepCharacterId;
  }>;
}): LrsSimWorld {
  const lagTicks = Math.max(30, Math.round(params.lagDelay * MP_SIM_HZ));
  const simPlayers: LrsPlayerSim[] = params.players.map((p, idx) => {
    const spawn = params.arena.spawns[idx % params.arena.spawns.length];
    const initSample: OrbTrailSample = {
      x: spawn.x,
      z: spawn.z,
      yaw: Math.PI,
      moving: false,
    };
    return {
      playerIndex: idx,
      playerId: p.playerId,
      nickname: p.nickname,
      characterId: p.characterId,
      connected: true,
      ox: spawn.x,
      oz: spawn.z,
      oyaw: Math.PI,
      rx: spawn.x,
      rz: spawn.z,
      ryaw: Math.PI,
      anim: "Idle",
      trail: Array.from({ length: lagTicks }, () => ({ ...initSample })),
      lives: params.startingLives,
      maxLives: params.startingLives,
      livesLost: 0,
      status: "alive",
      hasKey: false,
      checkpointPos: { x: spawn.x, z: spawn.z },
      invulnSec: SPAWN_SAFE_SEC, // 3 seconds spawn safety
      respawnEpoch: 0,
      pickupTimer: 0,
      escapePlace: null,
      escapeTimeSec: null,
      escapeTick: null,
      eliminatedTick: null,
      eliminatedCause: null,
      lastHitTimeSec: 0,
      lastAckSeq: 0,
      hitReason: null,
      hitReasonTimer: 0,
      inputX: 0,
      inputZ: 0,
    };
  });

  return {
    arena: params.arena,
    lagDelay: params.lagDelay,
    intensity: params.intensity,
    startingLives: params.startingLives,
    lagTicks,
    tick: 0,
    elapsedSec: 0,
    startedAtMs: params.startedAtMs,
    suddenDeath: false,
    players: simPlayers,
    trapPads: params.arena.trapPads.map((tp) => ({
      id: tp.id,
      activeSec: 0,
      cooldownSec: 0,
    })),
    nextEscapePlace: 1,
    events: [],
    eventSeq: 0,
    completed: false,
  };
}

function pushFeed(
  world: LrsSimWorld,
  text: string,
  kind: KillFeedEvent["kind"]
) {
  world.eventSeq += 1;
  world.events.push({
    id: `ev_${world.eventSeq}`,
    timeSec: Math.round(world.elapsedSec * 10) / 10,
    text,
    kind,
  });
  if (world.events.length > 8) {
    world.events.shift();
  }
}

function resolveBoxCollision(
  x: number,
  z: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  radius: number
): { x: number; z: number; overlapped: boolean } {
  const halfW = bw / 2;
  const halfD = bd / 2;
  const closestX = Math.max(bx - halfW, Math.min(bx + halfW, x));
  const closestZ = Math.max(bz - halfD, Math.min(bz + halfD, z));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq < radius * radius) {
    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      return { x: x + (dx / dist) * push, z: z + (dz / dist) * push, overlapped: true };
    }
    const penX = halfW + radius - Math.abs(x - bx);
    const penZ = halfD + radius - Math.abs(z - bz);
    if (penX < penZ) {
      return { x: x + (x >= bx ? penX : -penX), z, overlapped: true };
    }
    return { x, z: z + (z >= bz ? penZ : -penZ), overlapped: true };
  }
  return { x, z, overlapped: false };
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
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

export function applyRunnerHit(
  p: LrsPlayerSim,
  world: LrsSimWorld,
  cause: "Laser" | "Blade" | "Moving obstacle",
  plainReason: string,
  anim: "Hit_Laser" | "Hit_Blade"
): void {
  if (p.status !== "alive" || !p.connected || p.invulnSec > 0) return;

  p.lives = Math.max(0, p.lives - 1);
  p.livesLost += 1;
  p.lastHitTimeSec = world.elapsedSec;
  p.hitReason = plainReason;
  p.hitReasonTimer = 2.8;
  p.anim = anim;

  if (p.lives <= 0) {
    p.status = "eliminated";
    p.eliminatedTick = world.tick;
    p.eliminatedCause = cause;
    pushFeed(world, `${p.nickname} eliminated by ${cause}`, "eliminated");
    return;
  }

  // Respawn orb + runner together at spawn/checkpoint with key kept & 2.0s invulnerability
  p.respawnEpoch += 1;
  p.invulnSec = HIT_INVULN_SEC;
  p.ox = p.checkpointPos.x;
  p.oz = p.checkpointPos.z;
  p.rx = p.checkpointPos.x;
  p.rz = p.checkpointPos.z;
  for (let i = 0; i < p.trail.length; i++) {
    p.trail[i] = { x: p.checkpointPos.x, z: p.checkpointPos.z, yaw: Math.PI, moving: false };
  }
  pushFeed(world, `${p.nickname} lost a life (${cause})`, "hit");
}

export function eliminateForDisconnect(world: LrsSimWorld, playerId: string): void {
  const p = world.players.find((sp) => sp.playerId === playerId);
  if (!p || p.status !== "alive") return;
  p.connected = false;
  p.lives = 0;
  p.status = "eliminated";
  p.eliminatedTick = world.tick;
  p.eliminatedCause = "disconnected";
  pushFeed(world, `${p.nickname} eliminated (disconnected)`, "eliminated");
  checkMatchCompletion(world);
}

function checkMatchCompletion(world: LrsSimWorld): void {
  if (world.completed) return;
  const alivePlayers = world.players.filter((p) => p.status === "alive");
  const escapedCount = world.players.filter((p) => p.status === "escaped").length;

  // Ends if everyone is escaped/eliminated, OR only 1 survivor left (last survivor takes best remaining place!), OR time limit
  if (
    alivePlayers.length === 0 ||
    (world.players.length >= 2 && alivePlayers.length === 1 && (escapedCount > 0 || world.players.length - alivePlayers.length > 0)) ||
    world.elapsedSec >= LAGSTEP_MAX_MATCH_SECONDS
  ) {
    world.completed = true;
  }
}

/**
 * Deterministic 60 Hz step for Last Runner Standing.
 */
export function stepLrsSimTick(world: LrsSimWorld): void {
  if (world.completed) return;

  world.tick += 1;
  world.elapsedSec = world.tick * MP_SIM_DT;
  const arena = world.arena;
  const halfW = arena.width / 2 - 0.45;
  const halfH = arena.height / 2 - 0.45;

  // Sudden death trigger at 3:30
  if (!world.suddenDeath && world.elapsedSec >= LAGSTEP_SUDDEN_DEATH_SECONDS) {
    world.suddenDeath = true;
    pushFeed(world, "SUDDEN DEATH! Hazards accelerated!", "sudden_death");
  }

  // Update trap pad timers
  let laserTrapBoosted = false;
  let bladeTrapBoosted = false;
  for (let i = 0; i < world.trapPads.length; i++) {
    const rt = world.trapPads[i];
    const def = arena.trapPads[i];
    if (rt.activeSec > 0) {
      rt.activeSec = Math.max(0, rt.activeSec - MP_SIM_DT);
      if (def.boostKind === "laser") laserTrapBoosted = true;
      if (def.boostKind === "blade") bladeTrapBoosted = true;
    }
    if (rt.cooldownSec > 0) {
      rt.cooldownSec = Math.max(0, rt.cooldownSec - MP_SIM_DT);
    }
  }

  // Check if any alive connected player's ORB triggers a ready trap pad
  for (let i = 0; i < arena.trapPads.length; i++) {
    const def = arena.trapPads[i];
    const rt = world.trapPads[i];
    if (rt.cooldownSec > 0 || rt.activeSec > 0) continue;
    for (const p of world.players) {
      if (p.status !== "alive" || !p.connected) continue;
      if (Math.hypot(p.ox - def.x, p.oz - def.z) <= def.radius) {
        rt.activeSec = def.boostDurationSec;
        rt.cooldownSec = def.cooldownSec;
        if (def.boostKind === "laser") laserTrapBoosted = true;
        if (def.boostKind === "blade") bladeTrapBoosted = true;
        pushFeed(world, `${p.nickname} triggered ${def.label}!`, "trap");
        break;
      }
    }
  }

  // Precompute deterministic hazards for this tick
  const laserSegs = arena.lasers.map((l) =>
    computeLaserSegment(l, world.elapsedSec, world.intensity, world.suddenDeath, laserTrapBoosted)
  );
  const bladePosList = arena.blades.map((b) =>
    computeBladePosition(b, world.elapsedSec, world.intensity, world.suddenDeath, bladeTrapBoosted)
  );
  const movingWallBoxes = arena.movingWalls.map((mw) => ({
    ...mw,
    ...computeMovingWallPosition(mw, world.elapsedSec, world.intensity, world.suddenDeath),
  }));
  const guardPoses = arena.guards.map((g) =>
    computeGuardPose(g, world.elapsedSec, world.intensity, world.suddenDeath)
  );

  // Step each player
  for (const p of world.players) {
    if (p.hitReasonTimer > 0) {
      p.hitReasonTimer = Math.max(0, p.hitReasonTimer - MP_SIM_DT);
      if (p.hitReasonTimer === 0) p.hitReason = null;
    }
    if (p.invulnSec > 0) p.invulnSec = Math.max(0, p.invulnSec - MP_SIM_DT);
    if (p.pickupTimer > 0) p.pickupTimer = Math.max(0, p.pickupTimer - MP_SIM_DT);

    if (p.status === "escaped") {
      p.anim = "Victory";
      continue;
    }
    if (p.status === "eliminated") {
      continue;
    }

    // Disconnected player: orb stops, runner stands still ghosted (cannot be hit)
    if (!p.connected) {
      p.anim = "Idle";
      continue;
    }

    // 1. Move Orb
    const mag = Math.hypot(p.inputX, p.inputZ);
    let vx = mag > 0.05 ? (p.inputX / Math.max(1, mag)) * MP_ORB_SPEED : 0;
    let vz = mag > 0.05 ? (p.inputZ / Math.max(1, mag)) * MP_ORB_SPEED : 0;

    // Conveyor push
    for (const cv of arena.conveyors) {
      if (Math.abs(p.ox - cv.x) <= cv.w / 2 && Math.abs(p.oz - cv.z) <= cv.d / 2) {
        vx += cv.dirX * cv.strength;
        vz += cv.dirZ * cv.strength;
      }
    }

    let nx = Math.max(-halfW, Math.min(halfW, p.ox + vx * MP_SIM_DT));
    let nz = Math.max(-halfH, Math.min(halfH, p.oz + vz * MP_SIM_DT));

    // Resolve static pillars/crates/walls
    for (const w of arena.walls) {
      const res = resolveBoxCollision(nx, nz, w.x, w.z, w.w, w.d, ACTOR_RADIUS);
      nx = res.x;
      nz = res.z;
    }

    const moved = Math.hypot(nx - p.ox, nz - p.oz);
    const moving = moved > 0.0025;
    if (moving) {
      p.oyaw = Math.atan2(nx - p.ox, nz - p.oz);
    }
    p.ox = nx;
    p.oz = nz;

    // 2. Push Orb into lag trail, pop Runner sample
    p.trail.push({ x: p.ox, z: p.oz, yaw: p.oyaw, moving });
    const sample = p.trail.shift()!;
    p.rx = sample.x;
    p.rz = sample.z;
    p.ryaw = sample.yaw;

    // 3. Checkpoints
    for (const cp of arena.checkpoints) {
      if (Math.hypot(p.rx - cp.x, p.rz - cp.z) <= cp.radius) {
        p.checkpointPos = { x: cp.x, z: cp.z };
      }
    }

    // 4. Per-player Key pickup
    if (!p.hasKey && Math.hypot(p.rx - arena.keyPos.x, p.rz - arena.keyPos.z) <= KEY_RADIUS) {
      p.hasKey = true;
      p.pickupTimer = 0.5;
    }

    // 5. Hazard hits (Runner ONLY; Orb is 100% immune)
    if (p.invulnSec <= 0) {
      let hit = false;
      for (const ls of laserSegs) {
        if (!ls.active) continue;
        const dSq = pointToSegmentDistSq(p.rx, p.rz, ls.x1, ls.z1, ls.x2, ls.z2);
        if (dSq <= RUNNER_HIT_RADIUS * RUNNER_HIT_RADIUS) {
          applyRunnerHit(
            p,
            world,
            "Laser",
            "The laser was on when your runner arrived",
            "Hit_Laser"
          );
          hit = true;
          break;
        }
      }
      if (!hit) {
        for (const bp of bladePosList) {
          if (Math.hypot(p.rx - bp.x, p.rz - bp.z) <= BLADE_HIT_RADIUS) {
            applyRunnerHit(
              p,
              world,
              "Blade",
              "A spinning blade sliced your runner's path",
              "Hit_Blade"
            );
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const mw of movingWallBoxes) {
          const chk = resolveBoxCollision(p.rx, p.rz, mw.x, mw.z, mw.w, mw.d, RUNNER_HIT_RADIUS);
          if (chk.overlapped) {
            applyRunnerHit(
              p,
              world,
              "Moving obstacle",
              "A sliding wall crushed your runner",
              "Hit_Blade"
            );
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const gp of guardPoses) {
          if (Math.hypot(p.rx - gp.x, p.rz - gp.z) <= GUARD_HIT_RADIUS) {
            applyRunnerHit(
              p,
              world,
              "Moving obstacle",
              "A patrol robot caught your runner",
              "Hit_Laser"
            );
            hit = true;
            break;
          }
        }
      }
      if (hit) continue;
    }

    // 6. Escape Check (Runner reaches shared exit door while holding their key)
    if (p.hasKey && Math.hypot(p.rx - arena.exit.x, p.rz - arena.exit.z) <= arena.exit.radius) {
      p.status = "escaped";
      p.escapePlace = world.nextEscapePlace;
      world.nextEscapePlace += 1;
      p.escapeTimeSec = world.elapsedSec;
      p.escapeTick = world.tick;
      p.anim = "Victory";
      pushFeed(world, `${p.nickname} escaped! (#${p.escapePlace})`, "escaped");
      continue;
    }

    p.anim = p.pickupTimer > 0 ? "PickUp_Key" : sample.moving ? "Run" : "Idle";
  }

  checkMatchCompletion(world);
}

function q(n: number): number {
  return Math.round(n * 100) / 100;
}

export function serializeLrsSnapshot(world: LrsSimWorld, nowMs: number): LagstepMatchSnapshot {
  const players: CompactPlayerSnapshot[] = world.players.map((p) => ({
    id: p.playerId,
    ox: q(p.ox),
    oz: q(p.oz),
    oyaw: q(p.oyaw),
    rx: q(p.rx),
    rz: q(p.rz),
    ryaw: q(p.ryaw),
    anim: p.anim,
    lives: p.lives,
    maxLives: p.maxLives,
    status: p.status,
    hasKey: p.hasKey,
    invulnSec: q(p.invulnSec),
    respawnEpoch: p.respawnEpoch,
    ghosted: !p.connected && p.status === "alive",
    escapePlace: p.escapePlace,
    escapeTimeSec: p.escapeTimeSec !== null ? q(p.escapeTimeSec) : null,
    eliminatedCause: p.eliminatedCause,
    lastAckSeq: p.lastAckSeq,
    hitReason: p.hitReason,
  }));

  return {
    tick: world.tick,
    serverTimeMs: nowMs,
    matchElapsedSec: q(world.elapsedSec),
    suddenDeath: world.suddenDeath,
    trapPads: world.trapPads.map((tp) => ({
      id: tp.id,
      activeSec: q(tp.activeSec),
      cooldownSec: q(tp.cooldownSec),
    })),
    events: world.events,
    players,
  };
}

/**
 * Exact Last Runner Standing placement & tiebreak comparator:
 * 1. Escaped players first (earlier escapeTick; same-tick tiebreak: fewer lives lost, lower playerIndex).
 * 2. Alive survivors next (more lives remaining, key held, later lastHitTimeSec, lower playerIndex).
 * 3. Eliminated players last in REVERSE elimination order (later eliminatedTick = better;
 *    same-tick tiebreak: key held, fewer lives lost, lower playerIndex).
 */
export function rankLrsPlayers(players: LrsPlayerSim[]): LrsPlayerSim[] {
  const tier = (s: PlayerMatchStatus) => (s === "escaped" ? 0 : s === "alive" ? 1 : 2);

  return [...players].sort((a, b) => {
    const ta = tier(a.status);
    const tb = tier(b.status);
    if (ta !== tb) return ta - tb;

    if (a.status === "escaped" && b.status === "escaped") {
      const etA = a.escapeTick ?? Number.MAX_SAFE_INTEGER;
      const etB = b.escapeTick ?? Number.MAX_SAFE_INTEGER;
      if (etA !== etB) return etA - etB;
      if (a.livesLost !== b.livesLost) return a.livesLost - b.livesLost;
      return a.playerIndex - b.playerIndex;
    }

    if (a.status === "alive" && b.status === "alive") {
      if (a.lives !== b.lives) return b.lives - a.lives;
      if (a.hasKey !== b.hasKey) return a.hasKey ? -1 : 1;
      if (a.lastHitTimeSec !== b.lastHitTimeSec) return b.lastHitTimeSec - a.lastHitTimeSec;
      return a.playerIndex - b.playerIndex;
    }

    // Both eliminated: reverse elimination order (later tick = higher rank)
    const elA = a.eliminatedTick ?? -1;
    const elB = b.eliminatedTick ?? -1;
    if (elA !== elB) return elB - elA;
    if (a.hasKey !== b.hasKey) return a.hasKey ? -1 : 1;
    if (a.livesLost !== b.livesLost) return a.livesLost - b.livesLost;
    return a.playerIndex - b.playerIndex;
  });
}

export function buildLrsResults(params: {
  world: LrsSimWorld;
  roundNumber: number;
  seriesLength: SeriesLength;
  seriesTotals: Record<string, { points: number; firsts: number; livesLost: number }>;
}): LagstepMatchResults {
  const ordered = rankLrsPlayers(params.world.players);
  const rankings: LagstepMatchResultRow[] = ordered.map((p, idx) => {
    const roundPoints = SERIES_POINTS_BY_RANK[idx] ?? 0;
    const prev = params.seriesTotals[p.playerId] ?? { points: 0, firsts: 0, livesLost: 0 };
    const newPoints = prev.points + roundPoints;
    return {
      rank: idx + 1,
      playerId: p.playerId,
      nickname: p.nickname,
      characterId: p.characterId,
      status: p.status,
      livesRemaining: p.lives,
      livesLost: p.livesLost,
      hasKey: p.hasKey,
      escapeTimeSec: p.escapeTimeSec !== null ? q(p.escapeTimeSec) : null,
      eliminatedCause: p.eliminatedCause,
      roundPoints,
      seriesPoints: newPoints,
    };
  });

  const seriesComplete = params.roundNumber >= params.seriesLength;
  let seriesWinnerName: string | null = null;
  if (seriesComplete && rankings.length > 0) {
    const bySeries = [...rankings].sort((a, b) => {
      if (a.seriesPoints !== b.seriesPoints) return b.seriesPoints - a.seriesPoints;
      const fa = (params.seriesTotals[a.playerId]?.firsts ?? 0) + (a.rank === 1 ? 1 : 0);
      const fb = (params.seriesTotals[b.playerId]?.firsts ?? 0) + (b.rank === 1 ? 1 : 0);
      if (fa !== fb) return fb - fa;
      const la = (params.seriesTotals[a.playerId]?.livesLost ?? 0) + a.livesLost;
      const lb = (params.seriesTotals[b.playerId]?.livesLost ?? 0) + b.livesLost;
      return la - lb;
    });
    seriesWinnerName = bySeries[0].nickname;
  }

  return {
    mapId: params.world.arena.id,
    seed: params.world.arena.seed,
    roundNumber: params.roundNumber,
    seriesLength: params.seriesLength,
    seriesComplete,
    seriesWinnerName,
    rankings,
  };
}
