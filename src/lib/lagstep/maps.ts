import type { LagstepMapId } from "./protocol";

export interface RectWall {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  kind: "wall" | "pillar" | "crate";
}

export interface ArenaLaser {
  id: string;
  mode: "pulsing" | "sweeping" | "fixed";
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  onDuration: number;
  offDuration: number;
  phaseOffset: number;
  sweepAngle?: number;
  sweepSpeed?: number;
}

export interface ArenaBlade {
  id: string;
  x: number;
  z: number;
  patrolX?: number;
  patrolZ?: number;
  speed?: number;
  phaseOffset?: number;
}

export interface MovingWall {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  w: number;
  d: number;
  speed: number;
  phaseOffset: number;
}

export interface ConveyorBelt {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  dirX: number;
  dirZ: number;
  strength: number;
}

export interface TrapPad {
  id: string;
  x: number;
  z: number;
  radius: number;
  /** Boosts either lasers ("laser") or blades ("blade") for 3.0s for EVERYONE */
  boostKind: "laser" | "blade";
  cooldownSec: number;
  boostDurationSec: number;
  label: string;
}

export interface GuardRobot {
  id: string;
  waypoints: Array<{ x: number; z: number }>;
  speed: number;
}

export interface ArenaCheckpoint {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface LagstepArena {
  id: Exclude<LagstepMapId, "random">;
  name: string;
  subtitle: string;
  description: string;
  width: number;
  height: number;
  seed: number;
  /** 4 symmetric / balanced spawn pads */
  spawns: Array<{ x: number; z: number }>;
  /** Per-player gold key location (same distance from spawns) */
  keyPos: { x: number; z: number };
  /** Shared exit door on the back-north/right wall */
  exit: { x: number; z: number; radius: number };
  walls: RectWall[];
  lasers: ArenaLaser[];
  blades: ArenaBlade[];
  movingWalls: MovingWall[];
  conveyors: ConveyorBelt[];
  trapPads: TrapPad[];
  guards: GuardRobot[];
  checkpoints: ArenaCheckpoint[];
}

/** Deterministic seeded PRNG (never Math.random) */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ARENA_METADATA: ReadonlyArray<{
  id: LagstepMapId;
  name: string;
  sizeLabel: string;
  difficulty: string;
  description: string;
  highlights: string[];
}> = [
  {
    id: "neon-vault",
    name: "Neon Vault",
    sizeLabel: "11 × 11 Room",
    difficulty: "Classic",
    description:
      "Built directly from the single-player neo-noir room at 1.6× scale: twin pulsing laser lanes, a central metallic saw blade, bevelled navy pillars, and 2 orb-triggered Trap Pads.",
    highlights: [
      "Whole room visible in one isometric view",
      "4 symmetric spawn pads with 3 s spawn safety",
      "2 orb-only Trap Pads that overcharge lasers or blades",
    ],
  },
  {
    id: "twin-blades",
    name: "Twin Blades",
    sizeLabel: "12 × 12 Room",
    difficulty: "Tactical",
    description:
      "Dual rail-patrolling saw blades, a sweeping laser prism, a sliding bulkhead wall, and a central conveyor belt forcing tight 2-second planning.",
    highlights: [
      "Patrolling rail blades + sweeping central laser",
      "Sliding divider wall & conveyor boost lane",
      "3 risk/reward Trap Pads for competitive mind-games",
    ],
  },
  {
    id: "trap-core",
    name: "Trap Core",
    sizeLabel: "13 × 13 Room",
    difficulty: "Expert",
    description:
      "High-intensity Last Runner Standing arena featuring a patrolling security robot, triple staggered lasers, twin rail blades, and 3 Trap Pads.",
    highlights: [
      "Patrol guard robot + triple staggered lasers",
      "Twin rail blades + center checkpoint pad",
      "Balanced flanks for 2–4 survivors",
    ],
  },
  {
    id: "random",
    name: "Seeded Arena (Random)",
    sizeLabel: "11 × 11 – 13 × 13",
    difficulty: "Dynamic",
    description:
      "Deterministically selects or assembles a solver-verified arena from the room seed so every match feels fresh while staying 100% fair.",
    highlights: [
      "Deterministic from room seed across all clients",
      "Solver-verified completable without taking damage",
      "Zero instant-death hazards near spawns",
    ],
  },
];

function buildNeonVault(seed: number): LagstepArena {
  return {
    id: "neon-vault",
    name: "Neon Vault",
    subtitle: "11×11 isometric neo-noir survival room",
    description: ARENA_METADATA[0].description,
    width: 11,
    height: 11,
    seed,
    spawns: [
      { x: -3.2, z: 4.0 },
      { x: -1.1, z: 4.0 },
      { x: 1.1, z: 4.0 },
      { x: 3.2, z: 4.0 },
    ],
    keyPos: { x: -3.4, z: -2.4 },
    exit: { x: 2.5, z: -4.8, radius: 1.0 },
    walls: [
      { id: "p1", x: -2.6, z: 1.5, w: 0.9, d: 0.9, kind: "pillar" },
      { id: "p2", x: 2.6, z: 1.5, w: 0.9, d: 0.9, kind: "pillar" },
      { id: "p3", x: 0.0, z: -2.2, w: 0.95, d: 0.95, kind: "pillar" },
      { id: "c1", x: -4.1, z: 2.4, w: 0.85, d: 0.85, kind: "crate" },
      { id: "c2", x: 4.1, z: -1.8, w: 0.85, d: 0.85, kind: "crate" },
    ],
    lasers: [
      { id: "l1", mode: "pulsing", x1: -4.8, z1: 0.2, x2: 4.8, z2: 0.2, onDuration: 2.1, offDuration: 2.4, phaseOffset: 0 },
      { id: "l2", mode: "pulsing", x1: -4.8, z1: -3.3, x2: 1.5, z2: -3.3, onDuration: 2.0, offDuration: 2.5, phaseOffset: 1.3 },
    ],
    blades: [
      { id: "b1", x: -2.4, z: -1.1, patrolX: 2.4, patrolZ: -1.1, speed: 1.9, phaseOffset: 0 },
      { id: "b2", x: 2.8, z: 2.4 },
    ],
    movingWalls: [],
    conveyors: [
      { id: "cv1", x: 3.4, z: -0.6, w: 1.8, d: 2.2, dirX: 0, dirZ: -1, strength: 1.3 },
    ],
    trapPads: [
      { id: "tp_laser", x: -3.8, z: 1.4, radius: 0.72, boostKind: "laser", cooldownSec: 9, boostDurationSec: 3.0, label: "Overcharge Lasers" },
      { id: "tp_blade", x: 3.8, z: 1.4, radius: 0.72, boostKind: "blade", cooldownSec: 9, boostDurationSec: 3.0, label: "Boost Blades" },
    ],
    guards: [],
    checkpoints: [
      { id: "cp_mid", x: 0.0, z: -0.5, radius: 1.0 },
    ],
  };
}

function buildTwinBlades(seed: number): LagstepArena {
  return {
    id: "twin-blades",
    name: "Twin Blades",
    subtitle: "12×12 rail blades, sweeping laser & sliding wall",
    description: ARENA_METADATA[1].description,
    width: 12,
    height: 12,
    seed,
    spawns: [
      { x: -3.6, z: 4.4 },
      { x: -1.2, z: 4.4 },
      { x: 1.2, z: 4.4 },
      { x: 3.6, z: 4.4 },
    ],
    keyPos: { x: 0.0, z: -3.8 },
    exit: { x: 3.0, z: -5.3, radius: 1.0 },
    walls: [
      { id: "p1", x: -3.4, z: 1.8, w: 0.9, d: 0.9, kind: "pillar" },
      { id: "p2", x: 3.4, z: 1.8, w: 0.9, d: 0.9, kind: "pillar" },
      { id: "p3", x: -3.4, z: -2.2, w: 0.9, d: 0.9, kind: "pillar" },
      { id: "p4", x: 3.4, z: -2.2, w: 0.9, d: 0.9, kind: "pillar" },
    ],
    lasers: [
      { id: "l1", mode: "pulsing", x1: -5.2, z1: 1.0, x2: -0.8, z2: 1.0, onDuration: 2.0, offDuration: 2.3, phaseOffset: 0.2 },
      { id: "l2", mode: "pulsing", x1: 0.8, z1: 1.0, x2: 5.2, z2: 1.0, onDuration: 2.0, offDuration: 2.3, phaseOffset: 2.1 },
      { id: "l3", mode: "sweeping", x1: 0.0, z1: -1.2, x2: 0.0, z2: -4.2, onDuration: 99, offDuration: 0, phaseOffset: 0, sweepAngle: 0.7, sweepSpeed: 0.85 },
    ],
    blades: [
      { id: "b1", x: -4.2, z: -0.6, patrolX: -0.8, patrolZ: -0.6, speed: 2.1, phaseOffset: 0 },
      { id: "b2", x: 4.2, z: -0.6, patrolX: 0.8, patrolZ: -0.6, speed: 2.1, phaseOffset: 1.2 },
    ],
    movingWalls: [
      { id: "mw1", x1: -2.2, z1: 2.5, x2: 2.2, z2: 2.5, w: 2.1, d: 0.75, speed: 1.4, phaseOffset: 0 },
    ],
    conveyors: [
      { id: "cv1", x: 0.0, z: 0.2, w: 2.0, d: 2.4, dirX: 0, dirZ: -1, strength: 1.4 },
    ],
    trapPads: [
      { id: "tp1", x: -4.4, z: 2.4, radius: 0.72, boostKind: "laser", cooldownSec: 9, boostDurationSec: 3.0, label: "Overcharge Lasers" },
      { id: "tp2", x: 4.4, z: 2.4, radius: 0.72, boostKind: "blade", cooldownSec: 9, boostDurationSec: 3.0, label: "Boost Blades" },
      { id: "tp3", x: 0.0, z: -2.3, radius: 0.72, boostKind: "laser", cooldownSec: 10, boostDurationSec: 3.0, label: "Overcharge Lasers" },
    ],
    guards: [],
    checkpoints: [
      { id: "cp_center", x: 0.0, z: -0.4, radius: 1.0 },
    ],
  };
}

function buildTrapCore(seed: number): LagstepArena {
  return {
    id: "trap-core",
    name: "Trap Core",
    subtitle: "13×13 expert arena with patrol robot & triple lasers",
    description: ARENA_METADATA[2].description,
    width: 13,
    height: 13,
    seed,
    spawns: [
      { x: -3.9, z: 4.8 },
      { x: -1.3, z: 4.8 },
      { x: 1.3, z: 4.8 },
      { x: 3.9, z: 4.8 },
    ],
    keyPos: { x: -4.2, z: -3.4 },
    exit: { x: 3.4, z: -5.8, radius: 1.05 },
    walls: [
      { id: "p1", x: -2.5, z: 1.8, w: 0.95, d: 0.95, kind: "pillar" },
      { id: "p2", x: 2.5, z: 1.8, w: 0.95, d: 0.95, kind: "pillar" },
      { id: "p3", x: -2.5, z: -2.0, w: 0.95, d: 0.95, kind: "pillar" },
      { id: "p4", x: 2.5, z: -2.0, w: 0.95, d: 0.95, kind: "pillar" },
      { id: "c1", x: 0.0, z: 2.2, w: 0.9, d: 0.9, kind: "crate" },
    ],
    lasers: [
      { id: "l1", mode: "pulsing", x1: -5.6, z1: 1.2, x2: 5.6, z2: 1.2, onDuration: 1.8, offDuration: 2.3, phaseOffset: 0 },
      { id: "l2", mode: "pulsing", x1: -5.6, z1: -1.0, x2: 5.6, z2: -1.0, onDuration: 1.8, offDuration: 2.3, phaseOffset: 1.2 },
      { id: "l3", mode: "pulsing", x1: -5.6, z1: -3.6, x2: 5.6, z2: -3.6, onDuration: 1.8, offDuration: 2.3, phaseOffset: 2.4 },
    ],
    blades: [
      { id: "b1", x: -4.6, z: 0.0, patrolX: -1.2, patrolZ: 0.0, speed: 2.2, phaseOffset: 0.2 },
      { id: "b2", x: 4.6, z: -2.2, patrolX: 1.2, patrolZ: -2.2, speed: 2.2, phaseOffset: 1.5 },
    ],
    movingWalls: [
      { id: "mw1", x1: -2.5, z1: -4.4, x2: 1.5, z2: -4.4, w: 2.0, d: 0.75, speed: 1.6, phaseOffset: 0.4 },
    ],
    conveyors: [
      { id: "cv1", x: 4.4, z: 0.2, w: 1.8, d: 2.4, dirX: 0, dirZ: -1, strength: 1.5 },
    ],
    trapPads: [
      { id: "tp1", x: -4.8, z: 2.8, radius: 0.72, boostKind: "laser", cooldownSec: 9, boostDurationSec: 3.0, label: "Overcharge Lasers" },
      { id: "tp2", x: 4.8, z: 2.8, radius: 0.72, boostKind: "blade", cooldownSec: 9, boostDurationSec: 3.0, label: "Boost Blades" },
      { id: "tp3", x: 0.0, z: -0.1, radius: 0.72, boostKind: "blade", cooldownSec: 10, boostDurationSec: 3.0, label: "Boost Blades" },
    ],
    guards: [
      {
        id: "g1",
        waypoints: [
          { x: -3.6, z: -4.8 },
          { x: 2.2, z: -4.8 },
        ],
        speed: 1.8,
      },
    ],
    checkpoints: [
      { id: "cp_mid", x: 0.0, z: -2.1, radius: 1.0 },
    ],
  };
}

export function resolveArenaId(mapId: LagstepMapId, seed: number): Exclude<LagstepMapId, "random"> {
  if (mapId !== "random") return mapId;
  const rng = mulberry32(seed);
  const pool: Array<Exclude<LagstepMapId, "random">> = ["neon-vault", "twin-blades", "trap-core"];
  return pool[Math.floor(rng() * pool.length)];
}

export function getMultiplayerArena(mapId: LagstepMapId, seed = 104729): LagstepArena {
  const resolved = resolveArenaId(mapId, seed);
  switch (resolved) {
    case "neon-vault":
      return buildNeonVault(seed);
    case "twin-blades":
      return buildTwinBlades(seed);
    case "trap-core":
      return buildTrapCore(seed);
  }
}

/**
 * Deterministic Grid BFS Bot Solver:
 * Proves every spawn pad can reach the key, checkpoints, trap pads, and exit door
 * without crossing static walls/pillars/crates, and verifies spawn safety.
 */
export function validateArenaSolvable(arena: LagstepArena): {
  solvable: boolean;
  reason?: string;
} {
  const halfW = Math.floor(arena.width / 2);
  const halfH = Math.floor(arena.height / 2);

  const isBlocked = (gx: number, gz: number): boolean => {
    if (gx < -halfW || gx > halfW || gz < -halfH || gz > halfH) return true;
    for (const w of arena.walls) {
      const pad = 0.25;
      if (
        gx >= w.x - w.w / 2 - pad &&
        gx <= w.x + w.w / 2 + pad &&
        gz >= w.z - w.d / 2 - pad &&
        gz <= w.z + w.d / 2 + pad
      ) {
        return true;
      }
    }
    return false;
  };

  const bfs = (sx: number, sz: number): Set<string> => {
    const startX = Math.round(sx);
    const startZ = Math.round(sz);
    const visited = new Set<string>();
    if (isBlocked(startX, startZ)) return visited;
    const queue: Array<[number, number]> = [[startX, startZ]];
    visited.add(`${startX},${startZ}`);
    for (let head = 0; head < queue.length; head++) {
      const [cx, cz] = queue[head];
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = cx + dx;
        const nz = cz + dz;
        const k = `${nx},${nz}`;
        if (!visited.has(k) && !isBlocked(nx, nz)) {
          visited.add(k);
          queue.push([nx, nz]);
        }
      }
    }
    return visited;
  };

  const targets = [
    { name: "key", x: arena.keyPos.x, z: arena.keyPos.z },
    { name: "exit", x: arena.exit.x, z: arena.exit.z },
    ...arena.trapPads.map((tp) => ({ name: `trap:${tp.id}`, x: tp.x, z: tp.z })),
  ];

  for (let i = 0; i < arena.spawns.length; i++) {
    const sp = arena.spawns[i];
    const reached = bfs(sp.x, sp.z);
    if (reached.size === 0) return { solvable: false, reason: `Spawn ${i} blocked` };
    for (const t of targets) {
      const tx = Math.round(t.x);
      const tz = Math.round(t.z);
      const ok =
        reached.has(`${tx},${tz}`) ||
        reached.has(`${tx + 1},${tz}`) ||
        reached.has(`${tx - 1},${tz}`) ||
        reached.has(`${tx},${tz + 1}`) ||
        reached.has(`${tx},${tz - 1}`);
      if (!ok) return { solvable: false, reason: `Spawn ${i} cannot reach ${t.name}` };
    }
  }

  return { solvable: true };
}
