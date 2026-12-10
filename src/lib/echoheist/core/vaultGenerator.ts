import { SeededPRNG } from "./prng";
import {
  CELL_FLOOR,
  CELL_THIN_WALL,
  CELL_WALL,
  TILE_SIZE,
  type PowerUpType,
  type VaultGrid,
  type VaultThemeId,
  type Vec2,
} from "./types";

const POWERUP_ROTATION: readonly PowerUpType[] = ["smoke", "decoy", "phase"];
const VAULT_THEMES: readonly VaultThemeId[] = [
  "obsidian",
  "cobalt",
  "crimson-wire",
];

function idx(x: number, y: number, w: number): number {
  return y * w + x;
}

/** BFS shortest-path distances from `origin` over open floor tiles */
export function computeDistanceMap(
  cells: Uint8Array,
  width: number,
  height: number,
  origin: Vec2
): Int16Array {
  const dist = new Int16Array(width * height);
  dist.fill(-1);

  if (
    origin.x < 0 ||
    origin.y < 0 ||
    origin.x >= width ||
    origin.y >= height ||
    cells[idx(origin.x, origin.y, width)] !== CELL_FLOOR
  ) {
    return dist;
  }

  const queueX = new Int16Array(width * height);
  const queueY = new Int16Array(width * height);
  let head = 0;
  let tail = 0;

  dist[idx(origin.x, origin.y, width)] = 0;
  queueX[tail] = origin.x;
  queueY[tail] = origin.y;
  tail += 1;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (head < tail) {
    const cx = queueX[head];
    const cy = queueY[head];
    head += 1;
    const nextDist = dist[idx(cx, cy, width)] + 1;

    for (let d = 0; d < 4; d++) {
      const nx = cx + dirs[d][0];
      const ny = cy + dirs[d][1];
      if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) continue;
      const nIdx = idx(nx, ny, width);
      if (cells[nIdx] !== CELL_FLOOR || dist[nIdx] !== -1) continue;
      dist[nIdx] = nextDist;
      queueX[tail] = nx;
      queueY[tail] = ny;
      tail += 1;
    }
  }

  return dist;
}

/**
 * Validates that every loot item, power-up, and the exit are reachable from
 * startTile with open floor corridors.
 */
export function validateVaultSolvability(vault: VaultGrid): boolean {
  const dist = computeDistanceMap(
    vault.cells,
    vault.width,
    vault.height,
    vault.startTile
  );

  if (dist[idx(vault.exitTile.x, vault.exitTile.y, vault.width)] < 3) {
    return false;
  }

  if (vault.lootSpawns.length === 0) return false;
  for (const loot of vault.lootSpawns) {
    if (dist[idx(loot.x, loot.y, vault.width)] < 1) {
      return false;
    }
  }

  if (vault.powerUpSpawn) {
    const p = vault.powerUpSpawn.pos;
    if (dist[idx(p.x, p.y, vault.width)] < 1) {
      return false;
    }
  }

  return true;
}

/** Difficulty curve: vault size and loot count scale modestly per round */
export function getVaultDimensionsForRound(round: number): {
  width: number;
  height: number;
  lootCount: number;
} {
  if (round <= 1) return { width: 11, height: 9, lootCount: 3 };
  if (round === 2) return { width: 13, height: 9, lootCount: 4 };
  if (round <= 4) return { width: 13, height: 11, lootCount: 4 + (round - 3) };
  return {
    width: 15,
    height: 11,
    lootCount: Math.min(7, 5 + Math.floor((round - 4) / 2)),
  };
}

/**
 * Handcrafted deterministic compact vault for the 5-step interactive tutorial:
 * - Easy movement lane to first gem
 * - Clear central cover wall to duck behind from Echo #1's vision cone
 * - Smoke Bomb placed directly along the stealth route
 */
export function generateTutorialVault(seed = 4201): VaultGrid {
  const width = 11;
  const height = 7;
  const cells = new Uint8Array(width * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        cells[idx(x, y, width)] = CELL_WALL;
      } else {
        cells[idx(x, y, width)] = CELL_FLOOR;
      }
    }
  }

  // Two symmetric stealth cover pillars (thin walls for hiding & Phase Step)
  const coverTiles: Vec2[] = [
    { x: 4, y: 2 },
    { x: 4, y: 3 },
    { x: 4, y: 4 },
    { x: 7, y: 2 },
    { x: 7, y: 4 },
  ];
  for (const t of coverTiles) {
    cells[idx(t.x, t.y, width)] = CELL_THIN_WALL;
  }

  return {
    seed,
    round: 1,
    width,
    height,
    tileSize: TILE_SIZE,
    cells,
    startTile: { x: 1, y: 3 },
    exitTile: { x: 9, y: 3 },
    lootSpawns: [{ x: 3, y: 1 }],
    powerUpSpawn: { pos: { x: 2, y: 5 }, type: "smoke" },
    themeId: "obsidian",
  };
}

/**
 * Generates a procedural grid-based stealth vault with rooms, corridors, cover walls,
 * loot gems, one power-up, and guaranteed BFS solvability.
 */
export function generateVault(
  baseSeed: number,
  round: number,
  overrideTheme?: VaultThemeId
): VaultGrid {
  const { width, height, lootCount } = getVaultDimensionsForRound(round);
  const themeId =
    overrideTheme ?? VAULT_THEMES[(round - 1) % VAULT_THEMES.length];

  for (let attempt = 0; attempt < 40; attempt++) {
    const attemptSeed = (baseSeed + Math.imul(round, 7919) + Math.imul(attempt, 104729)) >>> 0;
    const rng = new SeededPRNG(attemptSeed);
    const cells = new Uint8Array(width * height);

    // 1. Perimeter solid walls
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        cells[idx(x, y, width)] =
          x === 0 || y === 0 || x === width - 1 || y === height - 1
            ? CELL_WALL
            : CELL_FLOOR;
      }
    }

    const startTile: Vec2 = { x: 1, y: Math.floor(height / 2) };
    const exitTile: Vec2 = { x: width - 2, y: Math.floor(height / 2) };

    const isProtected = (x: number, y: number): boolean => {
      if (Math.abs(x - startTile.x) <= 1 && Math.abs(y - startTile.y) <= 1) {
        return true;
      }
      if (Math.abs(x - exitTile.x) <= 1 && Math.abs(y - exitTile.y) <= 1) {
        return true;
      }
      return false;
    };

    // 2. Place stealth cover structures: room dividers, pillars & L-shaped baffles (thin walls)
    const numPillars = Math.floor((width * height) / 14);
    for (let p = 0; p < numPillars; p++) {
      const px = rng.int(2, width - 3);
      const py = rng.int(2, height - 3);
      if (isProtected(px, py)) continue;
      cells[idx(px, py, width)] = CELL_THIN_WALL;

      // Optionally extend into a 2-tile or L-shape cover baffle for stealth sightline breaks
      if (rng.next() < 0.65) {
        const horiz = rng.next() < 0.5;
        const dx = horiz ? (rng.next() < 0.5 ? 1 : -1) : 0;
        const dy = horiz ? 0 : rng.next() < 0.5 ? 1 : -1;
        const nx = px + dx;
        const ny = py + dy;
        if (
          nx >= 2 &&
          nx <= width - 3 &&
          ny >= 2 &&
          ny <= height - 3 &&
          !isProtected(nx, ny)
        ) {
          cells[idx(nx, ny, width)] = CELL_THIN_WALL;
        }
      }
    }

    // Ensure top & bottom outer lanes remain open enough for stealth flanking loops
    for (let x = 2; x <= width - 3; x++) {
      if (rng.next() < 0.7) cells[idx(x, 1, width)] = CELL_FLOOR;
      if (rng.next() < 0.7) cells[idx(x, height - 2, width)] = CELL_FLOOR;
    }

    // 3. Validate reachability & pick well-distributed loot + power-up tiles
    const dist = computeDistanceMap(cells, width, height, startTile);
    if (dist[idx(exitTile.x, exitTile.y, width)] < Math.floor(width * 0.6)) {
      continue;
    }

    const candidates: Vec2[] = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (cells[idx(x, y, width)] !== CELL_FLOOR) continue;
        if (dist[idx(x, y, width)] < 2) continue;
        if (x === startTile.x && y === startTile.y) continue;
        if (x === exitTile.x && y === exitTile.y) continue;
        candidates.push({ x, y });
      }
    }

    if (candidates.length < lootCount + 2) continue;

    rng.shuffle(candidates);

    const lootSpawns: Vec2[] = [];
    for (const c of candidates) {
      if (lootSpawns.length >= lootCount) break;
      const farEnough = lootSpawns.every(
        (existing) => Math.hypot(existing.x - c.x, existing.y - c.y) >= 2.2
      );
      if (farEnough) {
        lootSpawns.push(c);
      }
    }

    // Fill remaining loot if strict spacing was tight
    if (lootSpawns.length < lootCount) {
      for (const c of candidates) {
        if (lootSpawns.length >= lootCount) break;
        if (!lootSpawns.some((e) => e.x === c.x && e.y === c.y)) {
          lootSpawns.push(c);
        }
      }
    }

    // Place 1 power-up per round on a distinct reachable floor tile
    const powerCandidate = candidates.find(
      (c) => !lootSpawns.some((l) => l.x === c.x && l.y === c.y)
    );
    const powerUpType =
      POWERUP_ROTATION[(round - 1 + rng.int(0, 2)) % POWERUP_ROTATION.length];

    const vault: VaultGrid = {
      seed: attemptSeed,
      round,
      width,
      height,
      tileSize: TILE_SIZE,
      cells,
      startTile,
      exitTile,
      lootSpawns,
      powerUpSpawn: powerCandidate
        ? { pos: powerCandidate, type: powerUpType }
        : null,
      themeId,
    };

    if (validateVaultSolvability(vault)) {
      return vault;
    }
  }

  // Guaranteed solvable fallback vault
  const fallback = generateTutorialVault(baseSeed);
  return {
    ...fallback,
    round,
    themeId,
  };
}
