/**
 * Deterministic macro-action BFS reachability solver using the REAL
 * 2.5D character controller (`stepCharacter`).
 * Used to prove every level's solution is genuinely walkable/jumpable
 * and that the initial puzzle state cannot bypass the shadow puzzle.
 */
import {
  cloneCharacter,
  createCharacter,
  DEFAULT_CHARACTER,
  FIXED_DT,
  overlapsRect,
  resolveEmbedding,
  stepCharacter,
} from "./character";
import { evaluateLevelShadow } from "./mechanisms";
import type {
  CharacterState,
  CollisionWorld,
  LevelDef,
  PoseMap,
  Vec3,
} from "./types";

export const EXIT_HALF_W = 0.52;
export const EXIT_HEIGHT = 1.25;

export function getExitRect(level: LevelDef) {
  return {
    x: level.exit.x - EXIT_HALF_W,
    y: level.exit.y,
    w: EXIT_HALF_W * 2,
    h: EXIT_HEIGHT,
  };
}

interface MacroAction {
  move: -1 | 0 | 1;
  jump: boolean;
  holdTicks: number;
  maxTicks: number;
}

const MACRO_ACTIONS: MacroAction[] = [
  { move: 1, jump: false, holdTicks: 0, maxTicks: 18 },
  { move: -1, jump: false, holdTicks: 0, maxTicks: 18 },
  { move: 1, jump: true, holdTicks: 24, maxTicks: 54 },
  { move: -1, jump: true, holdTicks: 24, maxTicks: 54 },
  { move: 1, jump: true, holdTicks: 10, maxTicks: 38 },
  { move: -1, jump: true, holdTicks: 10, maxTicks: 38 },
  { move: 0, jump: true, holdTicks: 22, maxTicks: 48 },
];

function stateKey(x: number, y: number): string {
  const gx = Math.round(x * 3); // ~0.33 unit horizontal bucket
  const gy = Math.round(y * 3);
  return `${gx},${gy}`;
}

export interface SolveResult {
  reachable: boolean;
  visitedStates: number;
  maxXReached: number;
  maxYReached: number;
}

/**
 * Runs a bounded BFS of macro character actions over `world` starting from `level.start`
 * to check whether `level.exit` is genuinely reachable by walking and jumping.
 */
export function testReachability(
  level: LevelDef,
  world: CollisionWorld,
  maxExpansions = 450
): SolveResult {
  const exitRect = getExitRect(level);
  const start = createCharacter(level.start.x, level.start.y);
  resolveEmbedding(start, world, DEFAULT_CHARACTER);

  // Settle onto starting surface
  for (let i = 0; i < 30; i++) {
    const ev = stepCharacter(
      start,
      { move: 0, jumpPressed: false, jumpHeld: false },
      world,
      DEFAULT_CHARACTER,
      FIXED_DT
    );
    if (ev.dead) {
      return {
        reachable: false,
        visitedStates: 0,
        maxXReached: start.x,
        maxYReached: start.y,
      };
    }
    if (start.grounded) break;
  }

  if (overlapsRect(start, DEFAULT_CHARACTER, exitRect)) {
    return {
      reachable: true,
      visitedStates: 1,
      maxXReached: start.x,
      maxYReached: start.y,
    };
  }

  const visited = new Set<string>([stateKey(start.x, start.y)]);
  const queue: CharacterState[] = [start];
  let maxX = start.x;
  let maxY = start.y;
  let expansions = 0;

  while (queue.length > 0 && expansions < maxExpansions) {
    const cur = queue.shift()!;
    expansions++;

    for (const action of MACRO_ACTIONS) {
      const sim = cloneCharacter(cur);
      let died = false;
      for (let t = 0; t < action.maxTicks; t++) {
        const ev = stepCharacter(
          sim,
          {
            move: action.move,
            jumpPressed: action.jump && t === 0,
            jumpHeld: action.jump && t < action.holdTicks,
          },
          world,
          DEFAULT_CHARACTER,
          FIXED_DT
        );
        if (sim.x > maxX) maxX = sim.x;
        if (sim.y > maxY) maxY = sim.y;
        if (overlapsRect(sim, DEFAULT_CHARACTER, exitRect)) {
          return {
            reachable: true,
            visitedStates: visited.size,
            maxXReached: maxX,
            maxYReached: maxY,
          };
        }
        if (ev.dead) {
          died = true;
          break;
        }
        // Record intermediate grounded states so walks can branch into jumps cleanly
        if (t >= 6 && sim.grounded) {
          const k = stateKey(sim.x, sim.y);
          if (!visited.has(k)) {
            visited.add(k);
            queue.push(cloneCharacter(sim));
          }
          if (action.jump && t > 10) break;
        }
      }
      if (!died && sim.grounded) {
        const k = stateKey(sim.x, sim.y);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push(sim);
        }
      }
    }
  }

  return {
    reachable: false,
    visitedStates: visited.size,
    maxXReached: maxX,
    maxYReached: maxY,
  };
}

export function canReachExitWithPoses(
  level: LevelDef,
  poses: PoseMap,
  overrideLight?: Vec3
): SolveResult {
  const { world } = evaluateLevelShadow(level, poses, overrideLight);
  return testReachability(level, world);
}
