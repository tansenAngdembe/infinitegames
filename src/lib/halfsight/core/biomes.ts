/**
 * Deterministic Visual Biomes & Modular Architectural Environment Dressing.
 * Pure, framework-free module shared by client and unit tests — derived solely
 * from `(level.seed, level.tier, level.grid)` so every client in Co-op/Versus
 * renders the exact same architecture, lamps, pipes, fans, and warning decals.
 * Zero impact on physics colliders or level generation!
 */
import { cellToWorld, WALL_HEIGHT } from "./generator";
import { createMulberry32 } from "./prng";
import type { LevelDef } from "./types";

export type BiomeId = "industrial-lab" | "flooded-archive" | "glass-vault";

export interface BiomePalette {
  id: BiomeId;
  name: string;
  subtitle: string;
  architectBg: string;
  architectFog: string;
  architectWallTint: string;
  architectFloorTint: string;
  architectEdgeGlow: string;
  architectKeyLight: string;
  oracleBg: string;
  oracleFog: string;
  oracleFloorTint: string;
  oracleKeyLight: string;
  trimMetalColor: string;
  lampColor: string;
  dustColor: string;
  floorRoughness: number;
  floorMetalness: number;
  surfaceType: "concrete" | "tile" | "metal";
}

export const BIOMES: Record<BiomeId, BiomePalette> = {
  "industrial-lab": {
    id: "industrial-lab",
    name: "Industrial Lab",
    subtitle: "Brushed steel bulkheads & blueprint concrete",
    architectBg: "#07101F",
    architectFog: "#091428",
    architectWallTint: "#2A3E5C",
    architectFloorTint: "#1E2D45",
    architectEdgeGlow: "#38BDF8",
    architectKeyLight: "#CBE8FF",
    oracleBg: "#16070B",
    oracleFog: "#1C080F",
    oracleFloorTint: "#2C161D",
    oracleKeyLight: "#FF9E7D",
    trimMetalColor: "#475569",
    lampColor: "#7DD3FC",
    dustColor: "#BAE6FD",
    floorRoughness: 0.68,
    floorMetalness: 0.22,
    surfaceType: "concrete",
  },
  "flooded-archive": {
    id: "flooded-archive",
    name: "Flooded Archive",
    subtitle: "Damp slate masonry & reflective wet tiles",
    architectBg: "#06151C",
    architectFog: "#081C26",
    architectWallTint: "#1F3B4A",
    architectFloorTint: "#152D3B",
    architectEdgeGlow: "#2DD4BF",
    architectKeyLight: "#A7F3D0",
    oracleBg: "#170908",
    oracleFog: "#1F0C0A",
    oracleFloorTint: "#2B1814",
    oracleKeyLight: "#FDBA74",
    trimMetalColor: "#334155",
    lampColor: "#5EEAD4",
    dustColor: "#99F6E4",
    floorRoughness: 0.24,
    floorMetalness: 0.35,
    surfaceType: "tile",
  },
  "glass-vault": {
    id: "glass-vault",
    name: "Glass & Steel Vault",
    subtitle: "High-security titanium corridors & cobalt sheen",
    architectBg: "#090C20",
    architectFog: "#0D112B",
    architectWallTint: "#2B3258",
    architectFloorTint: "#1A203D",
    architectEdgeGlow: "#818CF8",
    architectKeyLight: "#E0E7FF",
    oracleBg: "#190612",
    oracleFog: "#210818",
    oracleFloorTint: "#2E1225",
    oracleKeyLight: "#FB7185",
    trimMetalColor: "#64748B",
    lampColor: "#A5B4FC",
    dustColor: "#C7D2FE",
    floorRoughness: 0.38,
    floorMetalness: 0.52,
    surfaceType: "metal",
  },
};

const BIOME_ORDER: readonly BiomeId[] = [
  "industrial-lab",
  "flooded-archive",
  "glass-vault",
];

/** Deterministically selects a biome from `(seed, tier)`. */
export function selectBiomeForLevel(level: Pick<LevelDef, "seed" | "tier">): BiomePalette {
  const tierOffset = level.tier === "small" ? 0 : level.tier === "medium" ? 1 : 2;
  const idx = ((level.seed >>> 0) + tierOffset) % BIOME_ORDER.length;
  return BIOMES[BIOME_ORDER[idx]!]!;
}

export interface LampProp {
  id: string;
  x: number;
  y: number;
  z: number;
  flickerPhase: number;
  flickers: boolean;
}

export interface PipeProp {
  id: string;
  x: number;
  y: number;
  z: number;
  length: number;
  axis: "x" | "z";
}

export interface FanProp {
  id: string;
  x: number;
  y: number;
  z: number;
  speed: number;
}

export interface FloorDecalProp {
  id: string;
  x: number;
  z: number;
  size: number;
  rotY: number;
  kind: "warning" | "scuff";
}

export interface LevelDressing {
  biome: BiomePalette;
  lamps: LampProp[];
  pipes: PipeProp[];
  fans: FanProp[];
  decals: FloorDecalProp[];
}

/**
 * Generates deterministic architectural dressing props (overhead lamps with
 * light cones, wall-mounted conduit pipes, slowly rotating ceiling fans, and
 * hazard warning/scuff floor decals) strictly for visual detail.
 */
export function generateLevelDressing(level: LevelDef): LevelDressing {
  const biome = selectBiomeForLevel(level);
  const rng = createMulberry32((level.seed ^ 0x9e3779b9) >>> 0);

  const lamps: LampProp[] = [];
  const pipes: PipeProp[] = [];
  const fans: FanProp[] = [];
  const decals: FloorDecalProp[] = [];

  const idx = (gx: number, gz: number) => gz * level.cols + gx;

  // 1. Overhead corridor lamps & occasional slow-rotating ceiling fans
  let lampCounter = 0;
  let fanCounter = 0;
  for (let gz = 1; gz < level.rows - 1; gz += 3) {
    for (let gx = 1; gx < level.cols - 1; gx += 3) {
      if (level.grid[idx(gx, gz)] !== 0) continue;
      const pos = cellToWorld(gx, gz, level.cols, level.rows, level.tileSize);
      if (lamps.length < 18) {
        lampCounter++;
        lamps.push({
          id: `lamp-${lampCounter}`,
          x: pos.x,
          y: WALL_HEIGHT + 0.35,
          z: pos.z,
          flickerPhase: Number(rng.range(0, 6.28).toFixed(2)),
          flickers: rng.next() < 0.25,
        });
      }
      if (fans.length < 8 && rng.next() < 0.32) {
        fanCounter++;
        fans.push({
          id: `fan-${fanCounter}`,
          x: pos.x,
          y: WALL_HEIGHT + 0.55,
          z: pos.z,
          speed: Number(rng.range(0.8, 1.8).toFixed(2)),
        });
      }
    }
  }

  // 2. Overhead metallic conduit pipes along selected walls
  let pipeCounter = 0;
  for (const w of level.walls) {
    if (pipes.length >= 24) break;
    if (w.w >= level.tileSize * 2 && rng.next() < 0.45) {
      pipeCounter++;
      pipes.push({
        id: `pipe-${pipeCounter}`,
        x: w.x,
        y: WALL_HEIGHT - 0.32,
        z: w.z,
        length: Math.max(level.tileSize, w.w - 0.3),
        axis: "x",
      });
    }
  }

  // 3. Floor decals: hazard warning frames (Oracle-only) + subtle concrete scuffs (Architect)
  let decalCounter = 0;
  for (const h of level.hazards) {
    decalCounter++;
    decals.push({
      id: `dec-warn-${decalCounter}`,
      x: h.x,
      z: h.z,
      size: Math.max(h.halfW, h.halfD) * 2.15,
      rotY: 0,
      kind: "warning",
    });
  }

  for (let gz = 1; gz < level.rows - 1; gz += 2) {
    for (let gx = 1; gx < level.cols - 1; gx += 2) {
      if (decals.length >= 90) break;
      if (level.grid[idx(gx, gz)] !== 0 || rng.next() > 0.28) continue;
      const pos = cellToWorld(gx, gz, level.cols, level.rows, level.tileSize);
      decalCounter++;
      decals.push({
        id: `dec-scuff-${decalCounter}`,
        x: pos.x + rng.range(-0.6, 0.6),
        z: pos.z + rng.range(-0.6, 0.6),
        size: rng.range(1.1, 1.8),
        rotY: Number(rng.range(0, Math.PI * 2).toFixed(2)),
        kind: "scuff",
      });
    }
  }

  return { biome, lamps, pipes, fans, decals };
}
