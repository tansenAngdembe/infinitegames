import type { LagstepMapId } from "./protocol";

export interface RectWall {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  kind: "wall" | "pillar" | "crate";
}

export interface BigLaser {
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

export interface BigBlade {
  id: string;
  x: number;
  z: number;
  patrolX?: number;
  patrolZ?: number;
  speed?: number;
  phaseOffset?: number;
  radius?: number;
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

export interface PressurePlate {
  id: string;
  x: number;
  z: number;
  radius: number;
  linkedDoorId: string;
  color: string;
}

export interface LinkedDoor {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  requiredPlateIds: string[];
  requiredKeyColor?: string;
  color: string;
}

export interface TeleporterPair {
  id: string;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  color: string;
}

export interface FloorPatch {
  id: string;
  kind: "slow" | "slippery";
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface GuardRobot {
  id: string;
  waypoints: Array<{ x: number; z: number }>;
  speed: number;
  visionRange: number;
  visionHalfAngle: number;
}

export interface MapKeyItem {
  id: string;
  x: number;
  z: number;
  color: string;
}

export interface MapCheckpoint {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface MapZoneLabel {
  name: string;
  x: number;
  z: number;
}

export interface LagstepBigMap {
  id: LagstepMapId;
  name: string;
  subtitle: string;
  description: string;
  width: number;
  height: number;
  seed: number;
  spawns: Array<{ x: number; z: number }>;
  exit: { x: number; z: number; radius: number };
  walls: RectWall[];
  lasers: BigLaser[];
  blades: BigBlade[];
  movingWalls: MovingWall[];
  conveyors: ConveyorBelt[];
  plates: PressurePlate[];
  linkedDoors: LinkedDoor[];
  teleporters: TeleporterPair[];
  floorPatches: FloorPatch[];
  guards: GuardRobot[];
  keys: MapKeyItem[];
  checkpoints: MapCheckpoint[];
  zones: MapZoneLabel[];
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

export const MAP_METADATA: ReadonlyArray<{
  id: LagstepMapId;
  name: string;
  sizeLabel: string;
  difficulty: string;
  description: string;
  highlights: string[];
}> = [
  {
    id: "neon-courtyard",
    name: "Neon Courtyard",
    sizeLabel: "42 × 42 Tiles",
    difficulty: "Balanced",
    description:
      "A grand neo-noir compound with dual flanking routes: brave the Laser Corridor on the west or the Blade Garden and Conveyor Hall on the east to unlock the northern Final Gate.",
    highlights: [
      "Symmetric 4-player Start Courtyard",
      "Pulsing & sweeping laser wing + Blade Garden",
      "Conveyor Hall, Teleporter shortcut & Patrol Guard",
    ],
  },
  {
    id: "switch-foundry",
    name: "Switch Foundry",
    sizeLabel: "44 × 44 Tiles",
    difficulty: "Tactical Co-op & Race",
    description:
      "Built around a dual Pressure-Plate Switch Vault, sliding bulkhead doors, slippery cryo-patches, and twin rail blades guarding the golden vault keys.",
    highlights: [
      "Dual Pressure Plates linked to security gates",
      "Moving sliding walls & slow-gel floor patches",
      "Patrolling security bots with 3D vision cones",
    ],
  },
  {
    id: "prism-spire",
    name: "Prism Spire",
    sizeLabel: "48 × 48 Tiles",
    difficulty: "Expert",
    description:
      "Our largest handcrafted arena featuring three interconnected wings, teleporter hops, sweeping laser prisms, high-speed conveyors, and dual guard patrols.",
    highlights: [
      "48 × 48 multi-wing vault with 3 alternate routes",
      "Sweeping laser prisms + linked teleporter pairs",
      "3 checkpoints & twin patrol guard bots",
    ],
  },
  {
    id: "procedural",
    name: "Seeded Vault (Procedural)",
    sizeLabel: "42 × 42 Tiles",
    difficulty: "Dynamic",
    description:
      "Deterministically generated from the room seed so every player gets the exact same layout and hazard phases, solver-verified before launch.",
    highlights: [
      "100% deterministic from room seed",
      "Guaranteed solvable via built-in BFS bot solver",
      "Fresh obstacle & hazard combinations every match",
    ],
  },
];

function buildNeonCourtyard(seed: number): LagstepBigMap {
  return {
    id: "neon-courtyard",
    name: "Neon Courtyard",
    subtitle: "Dual-route 42×42 neo-noir arena",
    description: MAP_METADATA[0].description,
    width: 42,
    height: 42,
    seed,
    spawns: [
      { x: -3.5, z: 16.5 },
      { x: -1.2, z: 16.5 },
      { x: 1.2, z: 16.5 },
      { x: 3.5, z: 16.5 },
    ],
    exit: { x: 0, z: -18.5, radius: 1.4 },
    walls: [
      // Central divider between Start Courtyard and inner wings (with 3 wide passages)
      { id: "w1", x: -11, z: 10, w: 10, d: 1.4, kind: "wall" },
      { id: "w2", x: 11, z: 10, w: 10, d: 1.4, kind: "wall" },
      { id: "w3", x: 0, z: 2, w: 2.2, d: 10, kind: "wall" },
      // West Laser Corridor baffles
      { id: "w4", x: -13, z: -2, w: 8, d: 1.4, kind: "wall" },
      { id: "w5", x: -7, z: -8, w: 8, d: 1.4, kind: "wall" },
      // East Blade Garden pillars & crates
      { id: "p1", x: 9, z: 3, w: 1.4, d: 1.4, kind: "pillar" },
      { id: "p2", x: 15, z: 3, w: 1.4, d: 1.4, kind: "pillar" },
      { id: "p3", x: 9, z: -5, w: 1.4, d: 1.4, kind: "pillar" },
      { id: "p4", x: 15, z: -5, w: 1.4, d: 1.4, kind: "pillar" },
      { id: "c1", x: -5, z: 13.5, w: 1.2, d: 1.2, kind: "crate" },
      { id: "c2", x: 5, z: 13.5, w: 1.2, d: 1.2, kind: "crate" },
      // Final Gate wing walls
      { id: "w6", x: -9, z: -13, w: 12, d: 1.4, kind: "wall" },
      { id: "w7", x: 9, z: -13, w: 12, d: 1.4, kind: "wall" },
    ],
    lasers: [
      { id: "l1", mode: "pulsing", x1: -19, z1: 5, x2: -4, z2: 5, onDuration: 2.2, offDuration: 2.3, phaseOffset: 0 },
      { id: "l2", mode: "pulsing", x1: -19, z1: -5, x2: -3, z2: -5, onDuration: 2.0, offDuration: 2.4, phaseOffset: 1.2 },
      { id: "l3", mode: "sweeping", x1: 0, z1: -9.5, x2: 0, z2: -3.5, onDuration: 99, offDuration: 0, phaseOffset: 0, sweepAngle: 0.75, sweepSpeed: 0.9 },
      { id: "l4", mode: "pulsing", x1: -4, z1: -15.5, x2: 4, z2: -15.5, onDuration: 1.8, offDuration: 2.4, phaseOffset: 0.6 },
    ],
    blades: [
      { id: "b1", x: 7, z: 6, patrolX: 16, patrolZ: 6, speed: 2.6, phaseOffset: 0 },
      { id: "b2", x: 16, z: -1, patrolX: 7, patrolZ: -1, speed: 2.8, phaseOffset: 1.1 },
      { id: "b3", x: -11, z: -11, patrolX: -3, patrolZ: -11, speed: 2.4, phaseOffset: 0.4 },
    ],
    movingWalls: [
      { id: "mw1", x1: -3.5, z1: 10, x2: 3.5, z2: 10, w: 3.2, d: 1.1, speed: 1.6, phaseOffset: 0 },
    ],
    conveyors: [
      { id: "cv1", x: 12, z: -9, w: 5, d: 4.5, dirX: -1, dirZ: 0, strength: 1.6 },
      { id: "cv2", x: -12, z: 1.5, w: 4.5, d: 4, dirX: 0, dirZ: -1, strength: 1.5 },
    ],
    plates: [
      { id: "pl1", x: -3.8, z: -11.2, radius: 1.15, linkedDoorId: "ld1", color: "#38BDF8" },
      { id: "pl2", x: 3.8, z: -11.2, radius: 1.15, linkedDoorId: "ld1", color: "#A855F7" },
    ],
    linkedDoors: [
      { id: "ld1", x: 0, z: -13, w: 5.4, d: 1.1, requiredPlateIds: ["pl1"], color: "#38BDF8" },
    ],
    teleporters: [
      { id: "tp1", ax: -17, az: 14, bx: -17, bz: -16, color: "#06B6D4" },
    ],
    floorPatches: [
      { id: "fp1", kind: "slippery", x: 12, z: 13, w: 6, d: 4.5 },
      { id: "fp2", kind: "slow", x: 0, z: -6, w: 5, d: 3.5 },
    ],
    guards: [
      {
        id: "g1",
        waypoints: [
          { x: -15, z: -10 },
          { x: -6, z: -10 },
          { x: -6, z: -16 },
          { x: -15, z: -16 },
        ],
        speed: 2.1,
        visionRange: 5.5,
        visionHalfAngle: 0.48,
      },
    ],
    keys: [
      { id: "k_gold", x: -15.5, z: -1.5, color: "#FACC15" },
      { id: "k_cyan", x: 15.5, z: -1.5, color: "#38BDF8" },
    ],
    checkpoints: [
      { id: "cp1", x: 0, z: 13.5, radius: 2.0 },
      { id: "cp2", x: -10, z: 2, radius: 1.8 },
      { id: "cp3", x: 11, z: 2, radius: 1.8 },
      { id: "cp4", x: 0, z: -10.5, radius: 2.0 },
    ],
    zones: [
      { name: "Start Courtyard", x: 0, z: 16 },
      { name: "Laser Corridor", x: -13, z: 0 },
      { name: "Blade Garden", x: 12, z: 1 },
      { name: "Switch Vault", x: 0, z: -11 },
      { name: "Final Gate", x: 0, z: -17.5 },
    ],
  };
}

function buildSwitchFoundry(seed: number): LagstepBigMap {
  return {
    id: "switch-foundry",
    name: "Switch Foundry",
    subtitle: "44×44 cooperative plate & moving-wall foundry",
    description: MAP_METADATA[1].description,
    width: 44,
    height: 44,
    seed,
    spawns: [
      { x: -4.5, z: 18 },
      { x: -1.5, z: 18 },
      { x: 1.5, z: 18 },
      { x: 4.5, z: 18 },
    ],
    exit: { x: 0, z: -19.5, radius: 1.45 },
    walls: [
      { id: "w1", x: -13, z: 11, w: 12, d: 1.5, kind: "wall" },
      { id: "w2", x: 13, z: 11, w: 12, d: 1.5, kind: "wall" },
      { id: "w3", x: -6, z: 0, w: 1.6, d: 12, kind: "wall" },
      { id: "w4", x: 6, z: 0, w: 1.6, d: 12, kind: "wall" },
      { id: "w5", x: -12, z: -12, w: 14, d: 1.5, kind: "wall" },
      { id: "w6", x: 12, z: -12, w: 14, d: 1.5, kind: "wall" },
      { id: "p1", x: 0, z: 5, w: 1.5, d: 1.5, kind: "pillar" },
      { id: "p2", x: 0, z: -5, w: 1.5, d: 1.5, kind: "pillar" },
    ],
    lasers: [
      { id: "l1", mode: "pulsing", x1: -5, z1: 3, x2: 5, z2: 3, onDuration: 2.0, offDuration: 2.2, phaseOffset: 0 },
      { id: "l2", mode: "pulsing", x1: -5, z1: -3, x2: 5, z2: -3, onDuration: 2.0, offDuration: 2.2, phaseOffset: 1.1 },
      { id: "l3", mode: "pulsing", x1: -20, z1: -4, x2: -8, z2: -4, onDuration: 1.9, offDuration: 2.3, phaseOffset: 0.4 },
      { id: "l4", mode: "pulsing", x1: 8, z1: -4, x2: 20, z2: -4, onDuration: 1.9, offDuration: 2.3, phaseOffset: 1.5 },
    ],
    blades: [
      { id: "b1", x: -16, z: 4, patrolX: -9, patrolZ: 4, speed: 2.7, phaseOffset: 0 },
      { id: "b2", x: 9, z: 4, patrolX: 16, patrolZ: 4, speed: 2.7, phaseOffset: 0.8 },
      { id: "b3", x: -4, z: -16, patrolX: 4, patrolZ: -16, speed: 3.0, phaseOffset: 0.2 },
    ],
    movingWalls: [
      { id: "mw1", x1: -3.2, z1: 11, x2: 3.2, z2: 11, w: 3.4, d: 1.2, speed: 1.8, phaseOffset: 0 },
      { id: "mw2", x1: 3.2, z1: -8, x2: -3.2, z2: -8, w: 3.2, d: 1.2, speed: 1.7, phaseOffset: 1.4 },
    ],
    conveyors: [
      { id: "cv1", x: -14, z: -8, w: 5, d: 4, dirX: 1, dirZ: 0, strength: 1.7 },
      { id: "cv2", x: 14, z: -8, w: 5, d: 4, dirX: -1, dirZ: 0, strength: 1.7 },
    ],
    plates: [
      { id: "pl1", x: -12, z: -10, radius: 1.25, linkedDoorId: "ld1", color: "#38BDF8" },
      { id: "pl2", x: 12, z: -10, radius: 1.25, linkedDoorId: "ld1", color: "#F59E0B" },
    ],
    linkedDoors: [
      { id: "ld1", x: 0, z: -12, w: 7.5, d: 1.2, requiredPlateIds: ["pl1", "pl2"], color: "#F59E0B" },
    ],
    teleporters: [
      { id: "tp1", ax: 18, az: 15, bx: 18, bz: -16, color: "#A855F7" },
    ],
    floorPatches: [
      { id: "fp1", kind: "slippery", x: 0, z: 0, w: 8, d: 4 },
      { id: "fp2", kind: "slow", x: -14, z: 0, w: 5, d: 4 },
      { id: "fp3", kind: "slow", x: 14, z: 0, w: 5, d: 4 },
    ],
    guards: [
      {
        id: "g1",
        waypoints: [
          { x: -16, z: -15 },
          { x: -6, z: -15 },
          { x: -6, z: -18 },
          { x: -16, z: -18 },
        ],
        speed: 2.2,
        visionRange: 5.8,
        visionHalfAngle: 0.45,
      },
      {
        id: "g2",
        waypoints: [
          { x: 16, z: -15 },
          { x: 6, z: -15 },
          { x: 6, z: -18 },
          { x: 16, z: -18 },
        ],
        speed: 2.2,
        visionRange: 5.8,
        visionHalfAngle: 0.45,
      },
    ],
    keys: [
      { id: "k_gold", x: -15, z: -1.5, color: "#FACC15" },
      { id: "k_emerald", x: 15, z: -1.5, color: "#34D399" },
    ],
    checkpoints: [
      { id: "cp1", x: 0, z: 14.5, radius: 2.0 },
      { id: "cp2", x: 0, z: 0, radius: 1.8 },
      { id: "cp3", x: 0, z: -10, radius: 2.0 },
    ],
    zones: [
      { name: "Foundry Entry", x: 0, z: 17 },
      { name: "Cryo Core", x: 0, z: 0 },
      { name: "Switch Vault", x: 0, z: -10.5 },
      { name: "Exit Lock", x: 0, z: -18.5 },
    ],
  };
}

function buildPrismSpire(seed: number): LagstepBigMap {
  return {
    id: "prism-spire",
    name: "Prism Spire",
    subtitle: "48×48 expert multi-wing prism vault",
    description: MAP_METADATA[2].description,
    width: 48,
    height: 48,
    seed,
    spawns: [
      { x: -4.5, z: 20 },
      { x: -1.5, z: 20 },
      { x: 1.5, z: 20 },
      { x: 4.5, z: 20 },
    ],
    exit: { x: 0, z: -21, radius: 1.5 },
    walls: [
      { id: "w1", x: -14, z: 12, w: 14, d: 1.5, kind: "wall" },
      { id: "w2", x: 14, z: 12, w: 14, d: 1.5, kind: "wall" },
      { id: "w3", x: -9, z: 1, w: 1.6, d: 14, kind: "wall" },
      { id: "w4", x: 9, z: 1, w: 1.6, d: 14, kind: "wall" },
      { id: "w5", x: -14, z: -13, w: 16, d: 1.5, kind: "wall" },
      { id: "w6", x: 14, z: -13, w: 16, d: 1.5, kind: "wall" },
      { id: "p1", x: -4, z: -4, w: 1.6, d: 1.6, kind: "pillar" },
      { id: "p2", x: 4, z: -4, w: 1.6, d: 1.6, kind: "pillar" },
      { id: "p3", x: -4, z: 5, w: 1.6, d: 1.6, kind: "pillar" },
      { id: "p4", x: 4, z: 5, w: 1.6, d: 1.6, kind: "pillar" },
    ],
    lasers: [
      { id: "l1", mode: "sweeping", x1: 0, z1: 0, x2: 0, z2: 7, onDuration: 99, offDuration: 0, phaseOffset: 0, sweepAngle: 1.2, sweepSpeed: 0.85 },
      { id: "l2", mode: "pulsing", x1: -22, z1: 4, x2: -11, z2: 4, onDuration: 1.8, offDuration: 2.0, phaseOffset: 0.3 },
      { id: "l3", mode: "pulsing", x1: 11, z1: 4, x2: 22, z2: 4, onDuration: 1.8, offDuration: 2.0, phaseOffset: 1.2 },
      { id: "l4", mode: "pulsing", x1: -7, z1: -16, x2: 7, z2: -16, onDuration: 1.7, offDuration: 2.2, phaseOffset: 0.5 },
    ],
    blades: [
      { id: "b1", x: -19, z: -4, patrolX: -12, patrolZ: -4, speed: 3.1, phaseOffset: 0 },
      { id: "b2", x: 12, z: -4, patrolX: 19, patrolZ: -4, speed: 3.1, phaseOffset: 1.0 },
      { id: "b3", x: -6, z: 9, patrolX: 6, patrolZ: 9, speed: 2.9, phaseOffset: 0.4 },
      { id: "b4", x: 6, z: -9, patrolX: -6, patrolZ: -9, speed: 2.9, phaseOffset: 1.5 },
    ],
    movingWalls: [
      { id: "mw1", x1: -3.5, z1: 12, x2: 3.5, z2: 12, w: 3.5, d: 1.2, speed: 1.9, phaseOffset: 0 },
    ],
    conveyors: [
      { id: "cv1", x: -16, z: -9, w: 5, d: 5, dirX: 0, dirZ: -1, strength: 1.8 },
      { id: "cv2", x: 16, z: -9, w: 5, d: 5, dirX: 0, dirZ: -1, strength: 1.8 },
    ],
    plates: [
      { id: "pl1", x: -4.5, z: -11, radius: 1.2, linkedDoorId: "ld1", color: "#32D9F5" },
      { id: "pl2", x: 4.5, z: -11, radius: 1.2, linkedDoorId: "ld1", color: "#A855F7" },
    ],
    linkedDoors: [
      { id: "ld1", x: 0, z: -13, w: 8, d: 1.2, requiredPlateIds: ["pl1"], color: "#32D9F5" },
    ],
    teleporters: [
      { id: "tp1", ax: -20, az: 17, bx: -20, bz: -18, color: "#06B6D4" },
      { id: "tp2", ax: 20, az: 17, bx: 20, bz: -18, color: "#A855F7" },
    ],
    floorPatches: [
      { id: "fp1", kind: "slippery", x: 0, z: 0, w: 7, d: 7 },
      { id: "fp2", kind: "slow", x: 0, z: -18, w: 8, d: 3 },
    ],
    guards: [
      {
        id: "g1",
        waypoints: [
          { x: -18, z: -17 },
          { x: -8, z: -17 },
          { x: -8, z: -20 },
          { x: -18, z: -20 },
        ],
        speed: 2.3,
        visionRange: 6.0,
        visionHalfAngle: 0.48,
      },
      {
        id: "g2",
        waypoints: [
          { x: 18, z: -17 },
          { x: 8, z: -17 },
          { x: 8, z: -20 },
          { x: 18, z: -20 },
        ],
        speed: 2.3,
        visionRange: 6.0,
        visionHalfAngle: 0.48,
      },
    ],
    keys: [
      { id: "k_gold", x: -16, z: 0, color: "#FACC15" },
      { id: "k_violet", x: 16, z: 0, color: "#C084FC" },
    ],
    checkpoints: [
      { id: "cp1", x: 0, z: 16, radius: 2.2 },
      { id: "cp2", x: -15, z: 6, radius: 1.8 },
      { id: "cp3", x: 15, z: 6, radius: 1.8 },
      { id: "cp4", x: 0, z: -11, radius: 2.0 },
    ],
    zones: [
      { name: "Spire Base", x: 0, z: 19 },
      { name: "Prism Core", x: 0, z: 0 },
      { name: "West Wing", x: -16, z: 0 },
      { name: "East Wing", x: 16, z: 0 },
      { name: "Apex Gate", x: 0, z: -20 },
    ],
  };
}

/**
 * Deterministic seeded procedural 42x42 big-room generator.
 * Always validates via validateMapSolvable and retries with derived seed if needed.
 */
export function generateProceduralBigMap(seed: number): LagstepBigMap {
  for (let attempt = 0; attempt < 8; attempt++) {
    const rng = mulberry32(seed + attempt * 7919);
    const width = 42;
    const height = 42;
    const walls: RectWall[] = [
      { id: "w_n1", x: -11, z: -12, w: 12, d: 1.4, kind: "wall" },
      { id: "w_n2", x: 11, z: -12, w: 12, d: 1.4, kind: "wall" },
    ];
    // Symmetric decorative pillars & crates in mid-courtyard
    for (let i = 0; i < 6; i++) {
      const px = Math.round((rng() * 12 + 3) * (i % 2 === 0 ? -1 : 1));
      const pz = Math.round(rng() * 18 - 8);
      walls.push({
        id: `p_${i}`,
        x: px,
        z: pz,
        w: 1.5,
        d: 1.5,
        kind: i % 2 === 0 ? "pillar" : "crate",
      });
    }

    const lasers: BigLaser[] = [
      { id: "pl1", mode: "pulsing", x1: -18, z1: 4, x2: -4, z2: 4, onDuration: 2.0, offDuration: 2.4, phaseOffset: rng() * 2 },
      { id: "pl2", mode: "pulsing", x1: 4, z1: -2, x2: 18, z2: -2, onDuration: 2.0, offDuration: 2.4, phaseOffset: rng() * 2 },
      { id: "pl3", mode: "pulsing", x1: -5, z1: -15, x2: 5, z2: -15, onDuration: 1.8, offDuration: 2.4, phaseOffset: rng() * 2 },
    ];

    const blades: BigBlade[] = [
      { id: "pb1", x: -14, z: -6, patrolX: -4, patrolZ: -6, speed: 2.4 + rng() * 0.6, phaseOffset: rng() * 2 },
      { id: "pb2", x: 4, z: 6, patrolX: 14, patrolZ: 6, speed: 2.4 + rng() * 0.6, phaseOffset: rng() * 2 },
    ];

    const map: LagstepBigMap = {
      id: "procedural",
      name: `Seeded Vault #${seed % 10000}`,
      subtitle: "42×42 deterministic procedural vault",
      description: MAP_METADATA[3].description,
      width,
      height,
      seed,
      spawns: [
        { x: -3.5, z: 16.5 },
        { x: -1.2, z: 16.5 },
        { x: 1.2, z: 16.5 },
        { x: 3.5, z: 16.5 },
      ],
      exit: { x: 0, z: -18.5, radius: 1.4 },
      walls,
      lasers,
      blades,
      movingWalls: [
        { id: "mw1", x1: -3.5, z1: 9, x2: 3.5, z2: 9, w: 3.0, d: 1.1, speed: 1.5, phaseOffset: rng() * 2 },
      ],
      conveyors: [
        { id: "cv1", x: 0, z: 1, w: 5, d: 4, dirX: 0, dirZ: -1, strength: 1.5 },
      ],
      plates: [
        { id: "pl1", x: -3.5, z: -10, radius: 1.2, linkedDoorId: "ld1", color: "#38BDF8" },
      ],
      linkedDoors: [
        { id: "ld1", x: 0, z: -12, w: 6, d: 1.1, requiredPlateIds: ["pl1"], color: "#38BDF8" },
      ],
      teleporters: [
        { id: "tp1", ax: -17, az: 14, bx: -17, bz: -15, color: "#06B6D4" },
      ],
      floorPatches: [
        { id: "fp1", kind: "slippery", x: 12, z: 12, w: 5, d: 4 },
        { id: "fp2", kind: "slow", x: -12, z: 12, w: 5, d: 4 },
      ],
      guards: [
        {
          id: "g1",
          waypoints: [
            { x: -12, z: -15 },
            { x: 12, z: -15 },
          ],
          speed: 2.1,
          visionRange: 5.2,
          visionHalfAngle: 0.45,
        },
      ],
      keys: [
        { id: "k_gold", x: -14, z: 0, color: "#FACC15" },
        { id: "k_cyan", x: 14, z: 0, color: "#38BDF8" },
      ],
      checkpoints: [
        { id: "cp1", x: 0, z: 13.5, radius: 2.0 },
        { id: "cp2", x: 0, z: -9.5, radius: 2.0 },
      ],
      zones: [
        { name: "Start Courtyard", x: 0, z: 16 },
        { name: "Central Vault", x: 0, z: 0 },
        { name: "Final Gate", x: 0, z: -17.5 },
      ],
    };

    if (validateMapSolvable(map).solvable) {
      return map;
    }
  }
  return buildNeonCourtyard(seed);
}

export function getMultiplayerMap(mapId: LagstepMapId, seed = 104729): LagstepBigMap {
  switch (mapId) {
    case "neon-courtyard":
      return buildNeonCourtyard(seed);
    case "switch-foundry":
      return buildSwitchFoundry(seed);
    case "prism-spire":
      return buildPrismSpire(seed);
    case "procedural":
      return generateProceduralBigMap(seed);
  }
}

/**
 * Deterministic Grid BFS Bot Solver:
 * Proves that every spawn point can reach all keys, pressure plates, checkpoints, and the exit
 * without passing through static walls/pillars/crates (and no spawn starts inside a wall).
 */
export function validateMapSolvable(map: LagstepBigMap): {
  solvable: boolean;
  reason?: string;
} {
  const halfW = Math.floor(map.width / 2);
  const halfH = Math.floor(map.height / 2);

  const isBlocked = (gx: number, gz: number): boolean => {
    if (gx <= -halfW || gx >= halfW || gz <= -halfH || gz >= halfH) return true;
    for (const w of map.walls) {
      const pad = 0.35;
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

  const bfsReachable = (sx: number, sz: number): Set<string> => {
    const startX = Math.round(sx);
    const startZ = Math.round(sz);
    const visited = new Set<string>();
    if (isBlocked(startX, startZ)) return visited;
    const queue: Array<[number, number]> = [[startX, startZ]];
    visited.add(`${startX},${startZ}`);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    while (queue.length > 0) {
      const [cx, cz] = queue.shift()!;
      for (const [dx, dz] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        const key = `${nx},${nz}`;
        if (!visited.has(key) && !isBlocked(nx, nz)) {
          visited.add(key);
          queue.push([nx, nz]);
        }
      }
    }
    return visited;
  };

  const targets: Array<{ name: string; x: number; z: number }> = [
    { name: "exit", x: map.exit.x, z: map.exit.z },
    ...map.keys.map((k) => ({ name: `key:${k.id}`, x: k.x, z: k.z })),
    ...map.plates.map((p) => ({ name: `plate:${p.id}`, x: p.x, z: p.z })),
    ...map.checkpoints.map((c) => ({ name: `checkpoint:${c.id}`, x: c.x, z: c.z })),
  ];

  for (let i = 0; i < map.spawns.length; i++) {
    const sp = map.spawns[i];
    const reached = bfsReachable(sp.x, sp.z);
    if (reached.size === 0) {
      return { solvable: false, reason: `Spawn ${i} is blocked` };
    }
    for (const target of targets) {
      const tx = Math.round(target.x);
      const tz = Math.round(target.z);
      // Accept reaching target tile or any adjacent tile within 1m
      const ok =
        reached.has(`${tx},${tz}`) ||
        reached.has(`${tx + 1},${tz}`) ||
        reached.has(`${tx - 1},${tz}`) ||
        reached.has(`${tx},${tz + 1}`) ||
        reached.has(`${tx},${tz - 1}`);
      if (!ok) {
        return { solvable: false, reason: `Spawn ${i} cannot reach ${target.name}` };
      }
    }
  }

  return { solvable: true };
}
