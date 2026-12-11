import type {
  BigBlade,
  BigLaser,
  GuardRobot,
  LagstepBigMap,
  MovingWall,
} from "./maps";
import type {
  CompactPlayerSnapshot,
  HazardIntensity,
  LagDelaySeconds,
  LagstepCharacterId,
  LagstepMatchResultRow,
  LagstepMatchResults,
  LagstepMatchSnapshot,
  LagstepMultiplayerMode,
} from "./protocol";

export const MP_SIM_HZ = 60;
export const MP_SIM_DT = 1 / MP_SIM_HZ;
export const MP_ORB_SPEED = 5.4; // brisker for 42x42–48x48 rooms
const ACTOR_RADIUS = 0.34;
const RUNNER_HIT_RADIUS = 0.28;
const BLADE_HIT_RADIUS = 0.62;
const KEY_RADIUS = 0.82;
const TELEPORT_COOLDOWN_SEC = 1.6;
export const HAZARD_PENALTY_SEC = 3.0;

export interface OrbTrailSample {
  x: number;
  z: number;
  yaw: number;
  moving: boolean;
}

export interface MpPlayerSim {
  playerId: string;
  nickname: string;
  characterId: LagstepCharacterId;
  connected: boolean;
  ox: number;
  oz: number;
  ovx: number;
  ovz: number;
  oyaw: number;
  rx: number;
  rz: number;
  ryaw: number;
  anim: "Idle" | "Run" | "Hit_Laser" | "Hit_Blade" | "PickUp_Key" | "Victory";
  trail: OrbTrailSample[];
  keys: string[];
  checkpointIdx: number;
  penalties: number;
  penaltyTimeSec: number;
  finished: boolean;
  finishTimeSec: number | null;
  lastAckSeq: number;
  teleportCooldown: number;
  invulnTimer: number;
  pickupTimer: number;
  hitReason: string | null;
  hitReasonTimer: number;
  inputX: number;
  inputZ: number;
}

export interface MpSimWorld {
  map: LagstepBigMap;
  mode: LagstepMultiplayerMode;
  lagDelay: LagDelaySeconds;
  intensity: HazardIntensity;
  lagTicks: number;
  tick: number;
  elapsedSec: number;
  startedAtMs: number;
  players: MpPlayerSim[];
  platesPressed: string[];
  sharedKeys: string[];
  doorUnlocked: boolean;
  teamPenaltySec: number;
  completed: boolean;
}

export function intensityMultiplier(intensity: HazardIntensity): number {
  if (intensity === "chill") return 0.72;
  if (intensity === "hard") return 1.32;
  return 1.0;
}

export function computeLaserSegment(
  laser: BigLaser,
  time: number,
  intensity: HazardIntensity
): { active: boolean; x1: number; z1: number; x2: number; z2: number } {
  const mult = intensityMultiplier(intensity);
  if (laser.mode === "sweeping") {
    const len = Math.hypot(laser.x2 - laser.x1, laser.z2 - laser.z1);
    const baseAngle = Math.atan2(laser.z2 - laser.z1, laser.x2 - laser.x1);
    const sweep =
      Math.sin(time * (laser.sweepSpeed ?? 0.9) * mult + laser.phaseOffset) *
      (laser.sweepAngle ?? 0.8);
    const a = baseAngle + sweep;
    return {
      active: true,
      x1: laser.x1,
      z1: laser.z1,
      x2: laser.x1 + Math.cos(a) * len,
      z2: laser.z1 + Math.sin(a) * len,
    };
  }
  if (laser.mode === "fixed") {
    return { active: true, x1: laser.x1, z1: laser.z1, x2: laser.x2, z2: laser.z2 };
  }
  const onDur = laser.onDuration * (intensity === "hard" ? 1.15 : intensity === "chill" ? 0.82 : 1.0);
  const offDur = laser.offDuration * (intensity === "hard" ? 0.82 : intensity === "chill" ? 1.25 : 1.0);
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
  blade: BigBlade,
  time: number,
  intensity: HazardIntensity
): { x: number; z: number } {
  if (blade.patrolX === undefined || blade.patrolZ === undefined || !blade.speed) {
    return { x: blade.x, z: blade.z };
  }
  const dx = blade.patrolX - blade.x;
  const dz = blade.patrolZ - blade.z;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = blade.speed * intensityMultiplier(intensity);
  const phase = (time * speed) / dist + (blade.phaseOffset ?? 0);
  const u = 0.5 - 0.5 * Math.cos(phase * Math.PI);
  return { x: blade.x + dx * u, z: blade.z + dz * u };
}

export function computeMovingWallPosition(
  mw: MovingWall,
  time: number,
  intensity: HazardIntensity
): { x: number; z: number } {
  const dx = mw.x2 - mw.x1;
  const dz = mw.z2 - mw.z1;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = mw.speed * intensityMultiplier(intensity);
  const phase = (time * speed) / dist + mw.phaseOffset;
  const u = 0.5 - 0.5 * Math.cos(phase * Math.PI);
  return { x: mw.x1 + dx * u, z: mw.z1 + dz * u };
}

export function computeGuardPose(
  guard: GuardRobot,
  time: number,
  intensity: HazardIntensity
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

  const distTraveled = (time * guard.speed * intensityMultiplier(intensity)) % totalLen;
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

export function createMpSimWorld(params: {
  map: LagstepBigMap;
  mode: LagstepMultiplayerMode;
  lagDelay: LagDelaySeconds;
  intensity: HazardIntensity;
  startedAtMs: number;
  players: Array<{
    playerId: string;
    nickname: string;
    characterId: LagstepCharacterId;
  }>;
}): MpSimWorld {
  const lagTicks = Math.max(30, Math.round(params.lagDelay * MP_SIM_HZ));
  const simPlayers: MpPlayerSim[] = params.players.map((p, idx) => {
    const spawn = params.map.spawns[idx % params.map.spawns.length];
    const initSample: OrbTrailSample = {
      x: spawn.x,
      z: spawn.z,
      yaw: Math.PI,
      moving: false,
    };
    return {
      playerId: p.playerId,
      nickname: p.nickname,
      characterId: p.characterId,
      connected: true,
      ox: spawn.x,
      oz: spawn.z,
      ovx: 0,
      ovz: 0,
      oyaw: Math.PI,
      rx: spawn.x,
      rz: spawn.z,
      ryaw: Math.PI,
      anim: "Idle",
      trail: Array.from({ length: lagTicks }, () => ({ ...initSample })),
      keys: [],
      checkpointIdx: 0,
      penalties: 0,
      penaltyTimeSec: 0,
      finished: false,
      finishTimeSec: null,
      lastAckSeq: 0,
      teleportCooldown: 0,
      invulnTimer: 1.2,
      pickupTimer: 0,
      hitReason: null,
      hitReasonTimer: 0,
      inputX: 0,
      inputZ: 0,
    };
  });

  return {
    map: params.map,
    mode: params.mode,
    lagDelay: params.lagDelay,
    intensity: params.intensity,
    lagTicks,
    tick: 0,
    elapsedSec: 0,
    startedAtMs: params.startedAtMs,
    players: simPlayers,
    platesPressed: [],
    sharedKeys: [],
    doorUnlocked: params.map.keys.length === 0,
    teamPenaltySec: 0,
    completed: false,
  };
}

function resolveBoxCollision(
  x: number,
  z: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  radius: number
): { x: number; z: number } {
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
      return { x: x + (dx / dist) * push, z: z + (dz / dist) * push };
    }
    // Center inside box — push out along nearest axis
    const penX = halfW + radius - Math.abs(x - bx);
    const penZ = halfD + radius - Math.abs(z - bz);
    if (penX < penZ) {
      return { x: x + (x >= bx ? penX : -penX), z };
    }
    return { x, z: z + (z >= bz ? penZ : -penZ) };
  }
  return { x, z };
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

function respawnRunnerAtCheckpoint(p: MpPlayerSim, world: MpSimWorld, reason: string, anim: "Hit_Laser" | "Hit_Blade") {
  const cp = world.map.checkpoints[p.checkpointIdx] ?? world.map.spawns[0];
  p.penalties += 1;
  p.penaltyTimeSec += HAZARD_PENALTY_SEC;
  if (world.mode === "coop") {
    world.teamPenaltySec += HAZARD_PENALTY_SEC;
  }
  p.hitReason = reason;
  p.hitReasonTimer = 2.6;
  p.anim = anim;
  p.invulnTimer = 2.2;
  // Reset orb + runner smoothly to checkpoint so trail stays valid
  p.ox = cp.x;
  p.oz = cp.z;
  p.ovx = 0;
  p.ovz = 0;
  p.rx = cp.x;
  p.rz = cp.z;
  for (let i = 0; i < p.trail.length; i++) {
    p.trail[i] = { x: cp.x, z: cp.z, yaw: p.ryaw, moving: false };
  }
}

/**
 * Steps the entire deterministic multiplayer simulation by 1 tick (1/60 s).
 * Server calls this twice per 30 Hz broadcast; clients call it at 60 Hz for prediction.
 */
export function stepMpSimTick(world: MpSimWorld): void {
  world.tick += 1;
  world.elapsedSec = world.tick * MP_SIM_DT;
  const map = world.map;
  const halfW = map.width / 2 - 0.55;
  const halfH = map.height / 2 - 0.55;

  // 1. Evaluate pressure plates (held by any orb or runner)
  const pressedSet = new Set<string>();
  for (const plate of map.plates) {
    for (const p of world.players) {
      if (p.finished) continue;
      const dOrb = Math.hypot(p.ox - plate.x, p.oz - plate.z);
      const dRun = Math.hypot(p.rx - plate.x, p.rz - plate.z);
      if (dOrb <= plate.radius || dRun <= plate.radius) {
        pressedSet.add(plate.id);
        break;
      }
    }
  }
  world.platesPressed = Array.from(pressedSet);

  // Determine open linked doors
  const closedDoors = map.linkedDoors.filter((door) => {
    if (world.mode === "race") {
      // In Race, stepping on ANY one linked plate opens the door
      return !door.requiredPlateIds.some((pid) => pressedSet.has(pid));
    }
    // In Co-op, ALL required plates must be held simultaneously
    return !door.requiredPlateIds.every((pid) => pressedSet.has(pid));
  });

  // Precompute moving wall positions & hazard states for this tick
  const movingWallBoxes = map.movingWalls.map((mw) => ({
    ...mw,
    ...computeMovingWallPosition(mw, world.elapsedSec, world.intensity),
  }));
  const laserSegments = map.lasers.map((l) => computeLaserSegment(l, world.elapsedSec, world.intensity));
  const bladePosList = map.blades.map((b) => computeBladePosition(b, world.elapsedSec, world.intensity));
  const guardPoses = map.guards.map((g) => ({
    guard: g,
    ...computeGuardPose(g, world.elapsedSec, world.intensity),
  }));

  // 2. Step each player's Orb and Runner
  for (const p of world.players) {
    if (p.hitReasonTimer > 0) {
      p.hitReasonTimer = Math.max(0, p.hitReasonTimer - MP_SIM_DT);
      if (p.hitReasonTimer === 0) p.hitReason = null;
    }
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - MP_SIM_DT);
    if (p.pickupTimer > 0) p.pickupTimer = Math.max(0, p.pickupTimer - MP_SIM_DT);
    if (p.teleportCooldown > 0) p.teleportCooldown = Math.max(0, p.teleportCooldown - MP_SIM_DT);

    if (p.finished) {
      p.anim = "Victory";
      continue;
    }

    // Check floor patches at orb
    let speedMult = 1.0;
    let slippery = false;
    for (const fp of map.floorPatches) {
      if (
        Math.abs(p.ox - fp.x) <= fp.w / 2 &&
        Math.abs(p.oz - fp.z) <= fp.d / 2
      ) {
        if (fp.kind === "slow") speedMult = 0.62;
        if (fp.kind === "slippery") slippery = true;
      }
    }

    // Disconnected player: orb stops, runner continues along recorded trail!
    const rawIx = p.connected ? p.inputX : 0;
    const rawIz = p.connected ? p.inputZ : 0;
    const mag = Math.hypot(rawIx, rawIz);
    const targetVx = mag > 0.05 ? (rawIx / Math.max(1, mag)) * MP_ORB_SPEED * speedMult : 0;
    const targetVz = mag > 0.05 ? (rawIz / Math.max(1, mag)) * MP_ORB_SPEED * speedMult : 0;

    // Conveyor belt push on orb
    let convX = 0;
    let convZ = 0;
    for (const cv of map.conveyors) {
      if (Math.abs(p.ox - cv.x) <= cv.w / 2 && Math.abs(p.oz - cv.z) <= cv.d / 2) {
        convX += cv.dirX * cv.strength;
        convZ += cv.dirZ * cv.strength;
      }
    }

    const blend = slippery ? 0.08 : 0.45;
    p.ovx += (targetVx + convX - p.ovx) * blend;
    p.ovz += (targetVz + convZ - p.ovz) * blend;

    let nx = Math.max(-halfW, Math.min(halfW, p.ox + p.ovx * MP_SIM_DT));
    let nz = Math.max(-halfH, Math.min(halfH, p.oz + p.ovz * MP_SIM_DT));

    // Resolve static walls, moving walls, and closed linked doors
    for (const w of map.walls) {
      const res = resolveBoxCollision(nx, nz, w.x, w.z, w.w, w.d, ACTOR_RADIUS);
      nx = res.x;
      nz = res.z;
    }
    for (const mw of movingWallBoxes) {
      const res = resolveBoxCollision(nx, nz, mw.x, mw.z, mw.w, mw.d, ACTOR_RADIUS);
      nx = res.x;
      nz = res.z;
    }
    for (const door of closedDoors) {
      const res = resolveBoxCollision(nx, nz, door.x, door.z, door.w, door.d, ACTOR_RADIUS);
      nx = res.x;
      nz = res.z;
    }

    // Teleporter check for Orb
    if (p.teleportCooldown <= 0) {
      for (const tp of map.teleporters) {
        if (Math.hypot(nx - tp.ax, nz - tp.az) <= 0.85) {
          nx = tp.bx;
          nz = tp.bz;
          p.teleportCooldown = TELEPORT_COOLDOWN_SEC;
          break;
        } else if (Math.hypot(nx - tp.bx, nz - tp.bz) <= 0.85) {
          nx = tp.ax;
          nz = tp.az;
          p.teleportCooldown = TELEPORT_COOLDOWN_SEC;
          break;
        }
      }
    }

    const moved = Math.hypot(nx - p.ox, nz - p.oz);
    const moving = moved > 0.003;
    if (moving) {
      p.oyaw = Math.atan2(nx - p.ox, nz - p.oz);
    }
    p.ox = nx;
    p.oz = nz;

    // Push Orb position into lag buffer, pop Runner target
    p.trail.push({ x: p.ox, z: p.oz, yaw: p.oyaw, moving });
    const runnerSample = p.trail.shift()!;
    p.rx = runnerSample.x;
    p.rz = runnerSample.z;
    p.ryaw = runnerSample.yaw;

    // Checkpoint unlock (when Runner passes checkpoint)
    for (let cIdx = 0; cIdx < map.checkpoints.length; cIdx++) {
      const cp = map.checkpoints[cIdx];
      if (cIdx > p.checkpointIdx && Math.hypot(p.rx - cp.x, p.rz - cp.z) <= cp.radius) {
        p.checkpointIdx = cIdx;
      }
    }

    // Key pickup (by Runner)
    for (const key of map.keys) {
      const hasKey =
        world.mode === "coop"
          ? world.sharedKeys.includes(key.id)
          : p.keys.includes(key.id);
      if (!hasKey && Math.hypot(p.rx - key.x, p.rz - key.z) <= KEY_RADIUS) {
        p.pickupTimer = 0.5;
        if (world.mode === "coop") {
          world.sharedKeys.push(key.id);
          if (world.sharedKeys.length >= map.keys.length) {
            world.doorUnlocked = true;
          }
        } else {
          p.keys.push(key.id);
        }
      }
    }

    // Hazard checks (Runner ONLY — Orb is immune!)
    if (p.invulnTimer <= 0) {
      let hit = false;
      for (const ls of laserSegments) {
        if (!ls.active) continue;
        const dSq = pointToSegmentDistSq(p.rx, p.rz, ls.x1, ls.z1, ls.x2, ls.z2);
        if (dSq <= RUNNER_HIT_RADIUS * RUNNER_HIT_RADIUS) {
          respawnRunnerAtCheckpoint(p, world, "Laser was on when your runner arrived", "Hit_Laser");
          hit = true;
          break;
        }
      }
      if (!hit) {
        for (const bp of bladePosList) {
          if (Math.hypot(p.rx - bp.x, p.rz - bp.z) <= BLADE_HIT_RADIUS) {
            respawnRunnerAtCheckpoint(p, world, "Spinning blade crossed your runner's path", "Hit_Blade");
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const gp of guardPoses) {
          const dx = p.rx - gp.x;
          const dz = p.rz - gp.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= gp.guard.visionRange) {
            const angleToRunner = Math.atan2(dx, dz);
            let diff = angleToRunner - gp.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (Math.abs(diff) <= gp.guard.visionHalfAngle) {
              respawnRunnerAtCheckpoint(p, world, "Guard robot spotted your runner", "Hit_Laser");
              hit = true;
              break;
            }
          }
        }
      }
      if (hit) continue;
    }

    // Exit check
    const playerHasKeys =
      world.mode === "coop"
        ? world.sharedKeys.length >= map.keys.length
        : p.keys.length >= 1; // In Race, collecting at least 1 key unlocks your exit!
    if (playerHasKeys && Math.hypot(p.rx - map.exit.x, p.rz - map.exit.z) <= map.exit.radius) {
      p.finished = true;
      p.finishTimeSec = world.elapsedSec;
      p.anim = "Victory";
      continue;
    }

    // Runner animation state
    if (p.pickupTimer > 0) {
      p.anim = "PickUp_Key";
    } else {
      p.anim = runnerSample.moving ? "Run" : "Idle";
    }
  }

  // Check match completion
  const activePlayers = world.players.filter((p) => p.connected || p.finished);
  if (activePlayers.length > 0 && activePlayers.every((p) => p.finished)) {
    world.completed = true;
  }
}

function q(n: number): number {
  return Math.round(n * 100) / 100;
}

export function serializeSnapshot(world: MpSimWorld, nowMs: number): LagstepMatchSnapshot {
  const players: CompactPlayerSnapshot[] = world.players.map((p) => ({
    id: p.playerId,
    ox: q(p.ox),
    oz: q(p.oz),
    oyaw: q(p.oyaw),
    rx: q(p.rx),
    rz: q(p.rz),
    ryaw: q(p.ryaw),
    anim: p.anim,
    keys: p.keys,
    checkpointIdx: p.checkpointIdx,
    penalties: p.penalties,
    penaltyTimeSec: q(p.penaltyTimeSec),
    finished: p.finished,
    finishTimeSec: p.finishTimeSec !== null ? q(p.finishTimeSec) : null,
    lastAckSeq: p.lastAckSeq,
    hitReason: p.hitReason,
  }));

  return {
    tick: world.tick,
    serverTimeMs: nowMs,
    matchElapsedSec: q(world.elapsedSec),
    platesPressed: world.platesPressed,
    sharedKeys: world.sharedKeys,
    doorUnlocked: world.doorUnlocked,
    teamPenaltySec: q(world.teamPenaltySec),
    players,
  };
}

export function buildMatchResults(world: MpSimWorld): LagstepMatchResults {
  const rows: LagstepMatchResultRow[] = world.players
    .map((p) => ({
      rank: 0,
      playerId: p.playerId,
      nickname: p.nickname,
      characterId: p.characterId,
      finished: p.finished,
      finishTimeSec: p.finishTimeSec !== null ? q(p.finishTimeSec) : null,
      penalties: p.penalties,
      effectiveTimeSec:
        p.finishTimeSec !== null
          ? q(p.finishTimeSec + p.penaltyTimeSec)
          : 9999 + p.penaltyTimeSec,
    }))
    .sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return a.effectiveTimeSec - b.effectiveTimeSec;
    })
    .map((row, idx) => ({ ...row, rank: idx + 1 }));

  const allFinished = world.players.length > 0 && world.players.every((p) => p.finished);
  const teamTimeSec = allFinished
    ? q(world.elapsedSec + world.teamPenaltySec)
    : null;

  return {
    mode: world.mode,
    mapId: world.map.id,
    seed: world.map.seed,
    teamTimeSec,
    teamWon: world.mode === "coop" && allFinished,
    rankings: rows,
  };
}
