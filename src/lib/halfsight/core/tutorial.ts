/**
 * Three handcrafted guided tutorial levels teaching Halfsight's core mechanics:
 * 1. Architect Lens (walls-only view)
 * 2. Oracle Lens (hazards-only view)
 * 3. Flicker Swap (switching between both lenses with Q / Tab)
 */
import { cellToWorld, DEFAULT_TILE_SIZE, WALL_HEIGHT } from "./generator";
import type { HazardDef, LevelDef, WallDef } from "./types";

function buildWallsFromGrid(
  grid: number[],
  cols: number,
  rows: number,
  tileSize = DEFAULT_TILE_SIZE
): WallDef[] {
  const walls: WallDef[] = [];
  let c = 0;
  for (let gz = 0; gz < rows; gz++) {
    let gx = 0;
    while (gx < cols) {
      if (grid[gz * cols + gx] !== 1) {
        gx++;
        continue;
      }
      const sx = gx;
      while (gx < cols && grid[gz * cols + gx] === 1) gx++;
      const left = cellToWorld(sx, gz, cols, rows, tileSize);
      const right = cellToWorld(gx - 1, gz, cols, rows, tileSize);
      c++;
      walls.push({
        id: `tut-w-${c}`,
        x: (left.x + right.x) * 0.5,
        y: WALL_HEIGHT * 0.5,
        z: left.z,
        w: (gx - sx) * tileSize,
        h: WALL_HEIGHT,
        d: tileSize,
        kind: gx - sx === 1 && gz > 0 && gz < rows - 1 ? "pillar" : "wall",
      });
    }
  }
  return walls;
}

function makeTutorial1(): LevelDef {
  // 9x7 simple winding corridor — Architect lens only, no hazards
  const cols = 9;
  const rows = 7;
  const grid = [
    1, 1, 1, 1, 1, 1, 1, 1, 1,
    1, 0, 0, 0, 1, 0, 0, 0, 1,
    1, 1, 1, 0, 1, 0, 1, 0, 1,
    1, 0, 0, 0, 0, 0, 1, 0, 1,
    1, 0, 1, 1, 1, 0, 0, 0, 1,
    1, 0, 0, 0, 0, 0, 1, 0, 1,
    1, 1, 1, 1, 1, 1, 1, 1, 1,
  ];
  const start = cellToWorld(1, 1, cols, rows);
  const exit = cellToWorld(7, 5, cols, rows);
  return {
    id: "tutorial-1",
    name: "Tutorial 1 · Architect Lens",
    subtitle: "In Architect view, walls and corridors glow blue. Navigate with WASD to the Exit.",
    seed: 1001,
    tier: "small",
    cols,
    rows,
    tileSize: DEFAULT_TILE_SIZE,
    grid,
    start: { x: start.x, y: 0, z: start.z },
    exit: { x: exit.x, y: 0, z: exit.z },
    walls: buildWallsFromGrid(grid, cols, rows),
    movingWalls: [],
    hazards: [],
    checkpoints: [],
    crates: [],
    plates: [],
    lockedLens: "architect",
    parTimeSec: 25,
    parDeaths: 0,
    parSwaps: 0,
  };
}

function makeTutorial2(): LevelDef {
  // 9x5 open hall with timed spikes & a sweeping laser — Oracle lens only
  const cols = 9;
  const rows = 5;
  const grid = [
    1, 1, 1, 1, 1, 1, 1, 1, 1,
    1, 0, 0, 0, 0, 0, 0, 0, 1,
    1, 0, 0, 0, 0, 0, 0, 0, 1,
    1, 0, 0, 0, 0, 0, 0, 0, 1,
    1, 1, 1, 1, 1, 1, 1, 1, 1,
  ];
  const start = cellToWorld(1, 2, cols, rows);
  const exit = cellToWorld(7, 2, cols, rows);
  const h1 = cellToWorld(3, 2, cols, rows);
  const h2 = cellToWorld(5, 2, cols, rows);
  const h3 = cellToWorld(4, 1, cols, rows);

  const hazards: HazardDef[] = [
    {
      id: "tut2-spike-1",
      kind: "spike",
      gx: 3,
      gz: 2,
      x: h1.x,
      z: h1.z,
      halfW: 1.15,
      halfD: 1.15,
      period: 3.2,
      phase: 0,
      duty: 0.42,
    },
    {
      id: "tut2-laser-1",
      kind: "laser",
      gx: 5,
      gz: 2,
      x: h2.x,
      z: h2.z,
      halfW: 1.1,
      halfD: 1.1,
      period: 3.4,
      phase: 1.0,
      duty: 0.6,
      axis: "z",
      span: 2.8,
    },
    {
      id: "tut2-spike-2",
      kind: "spike",
      gx: 4,
      gz: 1,
      x: h3.x,
      z: h3.z,
      halfW: 1.1,
      halfD: 1.1,
      period: 2.8,
      phase: 1.2,
      duty: 0.42,
    },
  ];

  return {
    id: "tutorial-2",
    name: "Tutorial 2 · Oracle Lens",
    subtitle: "In Oracle view, traps glow crimson while walls fade to mist. Time your sprint past spikes and lasers!",
    seed: 1002,
    tier: "small",
    cols,
    rows,
    tileSize: DEFAULT_TILE_SIZE,
    grid,
    start: { x: start.x, y: 0, z: start.z },
    exit: { x: exit.x, y: 0, z: exit.z },
    walls: buildWallsFromGrid(grid, cols, rows),
    movingWalls: [],
    hazards,
    checkpoints: [],
    crates: [],
    plates: [],
    lockedLens: "oracle",
    parTimeSec: 25,
    parDeaths: 0,
    parSwaps: 0,
  };
}

function makeTutorial3(): LevelDef {
  // 9x7 maze with BOTH hidden walls & hidden traps — teaches Q/Tab Flicker swap!
  const cols = 9;
  const rows = 7;
  const grid = [
    1, 1, 1, 1, 1, 1, 1, 1, 1,
    1, 0, 0, 0, 1, 0, 0, 0, 1,
    1, 0, 1, 0, 1, 0, 1, 0, 1,
    1, 0, 1, 0, 0, 0, 1, 0, 1,
    1, 0, 0, 0, 1, 0, 0, 0, 1,
    1, 1, 1, 0, 0, 0, 1, 0, 1,
    1, 1, 1, 1, 1, 1, 1, 1, 1,
  ];
  const start = cellToWorld(1, 1, cols, rows);
  const exit = cellToWorld(7, 5, cols, rows);
  const cp = cellToWorld(4, 3, cols, rows);
  const s1 = cellToWorld(3, 2, cols, rows);
  const s2 = cellToWorld(5, 3, cols, rows);
  const s3 = cellToWorld(7, 3, cols, rows);

  return {
    id: "tutorial-3",
    name: "Tutorial 3 · Master the Flicker",
    subtitle: "Press Q or Tab to swap lenses! Memorize walls in Architect, then switch to Oracle to cross traps.",
    seed: 1003,
    tier: "small",
    cols,
    rows,
    tileSize: DEFAULT_TILE_SIZE,
    grid,
    start: { x: start.x, y: 0, z: start.z },
    exit: { x: exit.x, y: 0, z: exit.z },
    walls: buildWallsFromGrid(grid, cols, rows),
    movingWalls: [],
    hazards: [
      {
        id: "tut3-spike-1",
        kind: "spike",
        gx: 3,
        gz: 2,
        x: s1.x,
        z: s1.z,
        halfW: 1.1,
        halfD: 1.1,
        period: 3.0,
        phase: 0,
        duty: 0.42,
      },
      {
        id: "tut3-sweeper-1",
        kind: "sweeper",
        gx: 5,
        gz: 3,
        x: s2.x,
        z: s2.z,
        halfW: 1.0,
        halfD: 1.0,
        period: 3.2,
        phase: 0.5,
        duty: 0.6,
        axis: "z",
        span: 2.2,
      },
      {
        id: "tut3-collapsing-1",
        kind: "collapsing",
        gx: 7,
        gz: 3,
        x: s3.x,
        z: s3.z,
        halfW: 1.25,
        halfD: 1.25,
        period: 4.0,
        phase: 0,
        duty: 0.5,
      },
    ],
    checkpoints: [
      { id: "tut3-cp-1", index: 1, x: cp.x, z: cp.z, radius: 1.2 },
    ],
    crates: [],
    plates: [],
    parTimeSec: 40,
    parDeaths: 1,
    parSwaps: 6,
  };
}

export const TUTORIAL_LEVELS: readonly LevelDef[] = [
  makeTutorial1(),
  makeTutorial2(),
  makeTutorial3(),
];
