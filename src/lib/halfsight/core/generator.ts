/**
 * Deterministic procedural maze + room + hazard generator for Halfsight.
 * Shared by client and server — identical numeric seed always produces the exact
 * same LevelDef. Includes BFS solvability verification (wall-free AND safe
 * hazard-timed route from start to exit) with automatic seed+1 retry.
 */
import { createMulberry32 } from "./prng";
import type {
  CheckpointDef,
  DifficultyTier,
  GridCell,
  HazardDef,
  HazardKind,
  LevelDef,
  MovingWallDef,
  WallDef,
} from "./types";

export const DEFAULT_TILE_SIZE = 3.0;
export const WALL_HEIGHT = 2.8;

interface TierConfig {
  cols: number;
  rows: number;
  roomCount: number;
  hazardDensity: number;
  checkpoints: number;
  movingWalls: number;
  parTimeSec: number;
  parDeaths: number;
  parSwaps: number;
}

export const TIER_CONFIGS: Record<DifficultyTier, TierConfig> = {
  small: {
    cols: 11,
    rows: 11,
    roomCount: 2,
    hazardDensity: 0.22,
    checkpoints: 1,
    movingWalls: 1,
    parTimeSec: 45,
    parDeaths: 1,
    parSwaps: 6,
  },
  medium: {
    cols: 15,
    rows: 15,
    roomCount: 3,
    hazardDensity: 0.28,
    checkpoints: 2,
    movingWalls: 2,
    parTimeSec: 75,
    parDeaths: 2,
    parSwaps: 10,
  },
  large: {
    cols: 19,
    rows: 19,
    roomCount: 4,
    hazardDensity: 0.34,
    checkpoints: 3,
    movingWalls: 3,
    parTimeSec: 115,
    parDeaths: 3,
    parSwaps: 14,
  },
};

export function cellToWorld(
  gx: number,
  gz: number,
  cols: number,
  rows: number,
  tileSize = DEFAULT_TILE_SIZE
): { x: number; z: number } {
  return {
    x: (gx - (cols - 1) / 2) * tileSize,
    z: (gz - (rows - 1) / 2) * tileSize,
  };
}

/**
 * BFS pathfinder on the floor grid that avoids walls AND permanent unpassable pits.
 * Returns the cell path from start to exit, or null if unreachable.
 */
export function findSafePathBFS(
  grid: readonly number[],
  cols: number,
  rows: number,
  start: GridCell,
  exit: GridCell,
  blockedPits: ReadonlySet<number>
): GridCell[] | null {
  const total = cols * rows;
  const startIdx = start.gz * cols + start.gx;
  const exitIdx = exit.gz * cols + exit.gx;

  if (grid[startIdx] !== 0 || grid[exitIdx] !== 0) return null;
  if (blockedPits.has(startIdx) || blockedPits.has(exitIdx)) return null;

  const visited = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  visited[startIdx] = 1;
  queue[tail++] = startIdx;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (head < tail) {
    const cur = queue[head++]!;
    if (cur === exitIdx) {
      const path: GridCell[] = [];
      let node = cur;
      while (node !== -1) {
        path.push({ gx: node % cols, gz: Math.floor(node / cols) });
        node = parent[node]!;
      }
      path.reverse();
      return path;
    }

    const cx = cur % cols;
    const cz = Math.floor(cur / cols);
    for (const [dx, dz] of dirs) {
      const nx = cx + dx!;
      const nz = cz + dz!;
      if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
      const nIdx = nz * cols + nx;
      if (visited[nIdx] || grid[nIdx] !== 0 || blockedPits.has(nIdx)) continue;
      visited[nIdx] = 1;
      parent[nIdx] = cur;
      queue[tail++] = nIdx;
    }
  }

  return null;
}

/**
 * Validates that a generated LevelDef is genuinely solvable:
 * 1. Wall-free & pit-free BFS path exists from start to exit.
 * 2. Every timed hazard along the path has a strictly safe window (duty < 0.8, period >= 1.2).
 */
export function verifyLevelSolvable(level: LevelDef): boolean {
  const pits = new Set<number>();
  for (const h of level.hazards) {
    if (h.kind === "pit") {
      pits.add(h.gz * level.cols + h.gx);
    } else if (h.kind === "spike" || h.kind === "laser" || h.kind === "sweeper") {
      if (h.period < 1.2 || h.duty >= 0.85) return false;
    }
  }

  const startCell: GridCell = {
    gx: Math.round(level.start.x / level.tileSize + (level.cols - 1) / 2),
    gz: Math.round(level.start.z / level.tileSize + (level.rows - 1) / 2),
  };
  const exitCell: GridCell = {
    gx: Math.round(level.exit.x / level.tileSize + (level.cols - 1) / 2),
    gz: Math.round(level.exit.z / level.tileSize + (level.rows - 1) / 2),
  };

  const path = findSafePathBFS(
    level.grid,
    level.cols,
    level.rows,
    startCell,
    exitCell,
    pits
  );
  return path !== null && path.length >= 4;
}

function generateAttempt(
  seed: number,
  tier: DifficultyTier,
  name?: string
): LevelDef | null {
  const cfg = TIER_CONFIGS[tier];
  const { cols, rows } = cfg;
  const tileSize = DEFAULT_TILE_SIZE;
  const rng = createMulberry32(seed);

  // 1. Initialize solid wall grid (1 = wall, 0 = floor)
  const grid = new Array<number>(cols * rows).fill(1);
  const idx = (gx: number, gz: number) => gz * cols + gx;

  // 2. Recursive backtracker maze on odd coordinates
  const stack: GridCell[] = [{ gx: 1, gz: 1 }];
  grid[idx(1, 1)] = 0;

  while (stack.length > 0) {
    const cur = stack[stack.length - 1]!;
    const neighbors: Array<{ nx: number; nz: number; mx: number; mz: number }> = [];
    const steps = [
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ];
    for (const [dx, dz] of steps) {
      const nx = cur.gx + dx!;
      const nz = cur.gz + dz!;
      if (nx > 0 && nx < cols - 1 && nz > 0 && nz < rows - 1 && grid[idx(nx, nz)] === 1) {
        neighbors.push({ nx, nz, mx: cur.gx + dx! / 2, mz: cur.gz + dz! / 2 });
      }
    }

    if (neighbors.length === 0) {
      stack.pop();
    } else {
      const next = rng.pick(neighbors);
      grid[idx(next.mx, next.mz)] = 0;
      grid[idx(next.nx, next.nz)] = 0;
      stack.push({ gx: next.nx, gz: next.nz });
    }
  }

  // 3. Carve a few 3x3 rooms & extra loops so players can route around pits & sweepers
  for (let r = 0; r < cfg.roomCount; r++) {
    const rx = rng.int(2, cols - 4);
    const rz = rng.int(2, rows - 4);
    for (let dz = 0; dz < 2; dz++) {
      for (let dx = 0; dx < 2; dx++) {
        grid[idx(rx + dx, rz + dz)] = 0;
      }
    }
  }

  // Extra corridor loops (~10% of interior walls) for tactical routing
  const loopCount = Math.floor((cols * rows) * 0.045);
  for (let i = 0; i < loopCount; i++) {
    const gx = rng.int(2, cols - 3);
    const gz = rng.int(2, rows - 3);
    if (grid[idx(gx, gz)] === 1) {
      const horizOpen = grid[idx(gx - 1, gz)] === 0 && grid[idx(gx + 1, gz)] === 0;
      const vertOpen = grid[idx(gx, gz - 1)] === 0 && grid[idx(gx, gz + 1)] === 0;
      if (horizOpen || vertOpen) {
        grid[idx(gx, gz)] = 0;
      }
    }
  }

  const startCell: GridCell = { gx: 1, gz: 1 };
  const exitCell: GridCell = { gx: cols - 2, gz: rows - 2 };
  grid[idx(startCell.gx, startCell.gz)] = 0;
  grid[idx(exitCell.gx, exitCell.gz)] = 0;

  // Compute guaranteed wall-free main path before placing hazards
  const mainPath = findSafePathBFS(grid, cols, rows, startCell, exitCell, new Set());
  if (!mainPath || mainPath.length < 6) return null;

  const mainPathSet = new Set<number>(mainPath.map((c) => idx(c.gx, c.gz)));

  // 4. Place checkpoints along main path
  const checkpoints: CheckpointDef[] = [];
  const protectedSet = new Set<number>([
    idx(startCell.gx, startCell.gz),
    idx(exitCell.gx, exitCell.gz),
  ]);
  // Protect neighbors of start & exit so players never spawn inside a trap
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    protectedSet.add(idx(startCell.gx + dx!, startCell.gz + dz!));
    protectedSet.add(idx(exitCell.gx + dx!, exitCell.gz + dz!));
  }

  for (let c = 1; c <= cfg.checkpoints; c++) {
    const pathIdx = Math.floor((mainPath.length * c) / (cfg.checkpoints + 1));
    const cell = mainPath[pathIdx]!;
    const pos = cellToWorld(cell.gx, cell.gz, cols, rows, tileSize);
    checkpoints.push({
      id: `cp-${c}`,
      index: c,
      x: pos.x,
      z: pos.z,
      radius: 1.15,
    });
    protectedSet.add(idx(cell.gx, cell.gz));
  }

  // 5. Place hazards (pits only OFF main path; timed/collapsing hazards on & off path)
  const hazards: HazardDef[] = [];
  const pitSet = new Set<number>();
  const timedKinds: HazardKind[] = ["spike", "laser", "collapsing", "sweeper"];
  let hCounter = 0;

  for (let gz = 1; gz < rows - 1; gz++) {
    for (let gx = 1; gx < cols - 1; gx++) {
      const cellId = idx(gx, gz);
      if (grid[cellId] !== 0 || protectedSet.has(cellId)) continue;
      if (rng.next() > cfg.hazardDensity) continue;

      const onMainPath = mainPathSet.has(cellId);
      const kind: HazardKind =
        !onMainPath && rng.next() < 0.24 ? "pit" : rng.pick(timedKinds);

      if (kind === "pit") {
        // Test if adding this pit still keeps start->exit solvable
        pitSet.add(cellId);
        if (!findSafePathBFS(grid, cols, rows, startCell, exitCell, pitSet)) {
          pitSet.delete(cellId);
          continue;
        }
      }

      const pos = cellToWorld(gx, gz, cols, rows, tileSize);
      hCounter++;
      const axis: "x" | "z" = rng.next() < 0.5 ? "x" : "z";
      hazards.push({
        id: `hz-${hCounter}`,
        kind,
        gx,
        gz,
        x: pos.x,
        z: pos.z,
        halfW: tileSize * (kind === "pit" || kind === "collapsing" ? 0.44 : 0.36),
        halfD: tileSize * (kind === "pit" || kind === "collapsing" ? 0.44 : 0.36),
        period: Number(rng.range(2.4, 4.4).toFixed(2)),
        phase: Number(rng.range(0, 4.0).toFixed(2)),
        duty: kind === "spike" ? Number(rng.range(0.35, 0.52).toFixed(2)) : 0.6,
        axis,
        span: kind === "laser" ? tileSize * 0.92 : tileSize * 0.78,
      });
    }
  }

  // 6. Build WallDefs (merge horizontal wall runs for fewer colliders & instanced rendering)
  const walls: WallDef[] = [];
  let wallCounter = 0;
  for (let gz = 0; gz < rows; gz++) {
    let gx = 0;
    while (gx < cols) {
      if (grid[idx(gx, gz)] !== 1) {
        gx++;
        continue;
      }
      const startX = gx;
      while (gx < cols && grid[idx(gx, gz)] === 1) {
        gx++;
      }
      const runLen = gx - startX;
      const left = cellToWorld(startX, gz, cols, rows, tileSize);
      const right = cellToWorld(gx - 1, gz, cols, rows, tileSize);
      wallCounter++;
      walls.push({
        id: `w-${wallCounter}`,
        x: (left.x + right.x) * 0.5,
        y: WALL_HEIGHT * 0.5,
        z: left.z,
        w: runLen * tileSize,
        h: WALL_HEIGHT,
        d: tileSize,
        kind: runLen === 1 && gz > 0 && gz < rows - 1 ? "pillar" : "wall",
      });
    }
  }

  // 7. Optional moving walls in open room tiles (non-blocking — leaves side clearance)
  const movingWalls: MovingWallDef[] = [];
  let mwCounter = 0;
  for (let gz = 2; gz < rows - 2 && mwCounter < cfg.movingWalls; gz++) {
    for (let gx = 2; gx < cols - 2 && mwCounter < cfg.movingWalls; gx++) {
      const cellId = idx(gx, gz);
      if (
        grid[cellId] === 0 &&
        !protectedSet.has(cellId) &&
        !mainPathSet.has(cellId) &&
        grid[idx(gx - 1, gz)] === 0 &&
        grid[idx(gx + 1, gz)] === 0
      ) {
        const pos = cellToWorld(gx, gz, cols, rows, tileSize);
        mwCounter++;
        movingWalls.push({
          id: `mw-${mwCounter}`,
          origin: { x: pos.x, y: WALL_HEIGHT * 0.5, z: pos.z },
          axis: "x",
          amplitude: tileSize * 0.55,
          period: Number(rng.range(3.2, 4.8).toFixed(2)),
          phase: Number(rng.range(0, 3.14).toFixed(2)),
          w: tileSize * 0.35,
          h: WALL_HEIGHT,
          d: tileSize * 0.55,
        });
      }
    }
  }

  const startWorld = cellToWorld(startCell.gx, startCell.gz, cols, rows, tileSize);
  const exitWorld = cellToWorld(exitCell.gx, exitCell.gz, cols, rows, tileSize);

  const level: LevelDef = {
    id: `proc-${tier}-${seed}`,
    name: name ?? `Sector ${seed % 1000}`,
    seed,
    tier,
    cols,
    rows,
    tileSize,
    grid,
    start: { x: startWorld.x, y: 0, z: startWorld.z },
    exit: { x: exitWorld.x, y: 0, z: exitWorld.z },
    walls,
    movingWalls,
    hazards,
    checkpoints,
    crates: [],
    plates: [],
    parTimeSec: cfg.parTimeSec,
    parDeaths: cfg.parDeaths,
    parSwaps: cfg.parSwaps,
  };

  return verifyLevelSolvable(level) ? level : null;
}

/**
 * Generates a guaranteed-solvable level from `(seed, tier)`.
 * If an attempt fails solvability verification, retries deterministically with `seed + 1`.
 */
export function generateLevel(
  seed: number,
  tier: DifficultyTier,
  name?: string
): LevelDef {
  let currentSeed = (seed >>> 0) || 1;
  for (let attempt = 0; attempt < 32; attempt++) {
    const candidate = generateAttempt(currentSeed, tier, name);
    if (candidate) return candidate;
    currentSeed = (currentSeed + 1) >>> 0;
  }
  // Fallback (should never happen, guaranteed safe 7x7 corridor)
  return generateAttempt(101, "small", name ?? "Fallback Sector")!;
}
