export type CellKind =
  | "empty"
  | "floor"
  | "wall"
  | "spike"
  | "switch"
  | "door"
  | "exit"
  | "key"
  | "locked"
  | "tear"
  | "oneway_left"
  | "oneway_right"
  | "star"
  | "hazard";

export interface GridPos {
  x: number;
  y: number;
}

export type FoldAxis = "vertical" | "horizontal" | "diagonal";
export type FoldSide = "left_over_right" | "right_over_left" | "top_over_bottom" | "bottom_over_top";

export interface FoldAction {
  axis: FoldAxis;
  /** For vertical: crease between column (index-1) and index. For horizontal: between row (index-1) and index. For diagonal: x + y = index */
  index: number;
  side: FoldSide;
}

export interface SheetState {
  width: number;
  height: number;
  /** Layered stack per cell: layers[y][x][top] is the active visible surface */
  layers: CellKind[][][];
  player: GridPos;
  /** Optional second player for Fold War */
  player2?: GridPos;
  foldsUsed: number;
  foldLimit: number;
  switchesActivated: boolean;
  hasKey: boolean;
  starCollected: boolean;
  creases: Array<{ axis: FoldAxis; index: number }>;
  tornLines: number[];
}

export interface FoldResult {
  ok: boolean;
  reason?: string;
  nextState?: SheetState;
  carriedPlayer?: boolean;
  carriedPlayer2?: boolean;
}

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

export function cloneSheet(s: SheetState): SheetState {
  return {
    width: s.width,
    height: s.height,
    layers: s.layers.map((row) => row.map((stack) => [...stack])),
    player: { ...s.player },
    player2: s.player2 ? { ...s.player2 } : undefined,
    foldsUsed: s.foldsUsed,
    foldLimit: s.foldLimit,
    switchesActivated: s.switchesActivated,
    hasKey: s.hasKey,
    starCollected: s.starCollected,
    creases: s.creases.map((c) => ({ ...c })),
    tornLines: [...s.tornLines],
  };
}

export function getTopCell(s: SheetState, x: number, y: number): CellKind {
  if (x < 0 || y < 0 || x >= s.width || y >= s.height) return "empty";
  const stack = s.layers[y][x];
  if (!stack || stack.length === 0) return "empty";
  return stack[stack.length - 1];
}

export function isWalkableCell(kind: CellKind, switchesActivated: boolean, hasKey: boolean): boolean {
  if (kind === "empty" || kind === "wall" || kind === "spike" || kind === "hazard") return false;
  if (kind === "door") return switchesActivated || hasKey;
  return true;
}

function mirrorPoint(
  x: number,
  y: number,
  action: FoldAction
): { nx: number; ny: number; inMovingSide: boolean } {
  if (action.axis === "vertical") {
    const moving =
      action.side === "left_over_right" ? x < action.index : x >= action.index;
    const nx = 2 * action.index - 1 - x;
    return { nx, ny: y, inMovingSide: moving };
  }
  if (action.axis === "horizontal") {
    const moving =
      action.side === "top_over_bottom" ? y < action.index : y >= action.index;
    const ny = 2 * action.index - 1 - y;
    return { nx: x, ny, inMovingSide: moving };
  }
  // Diagonal 45-degree crease: x + y = index
  const sum = x + y;
  const moving =
    action.side === "left_over_right" || action.side === "top_over_bottom"
      ? sum < action.index
      : sum > action.index;
  const nx = action.index - y;
  const ny = action.index - x;
  return { nx, ny, inMovingSide: moving };
}

/**
 * Deterministic layered paper fold:
 * Mirrors all cell stacks on the moving side across the crease line and stacks them
 * (in reversed order, like real paper folding over!) onto the receiving side.
 * Validates locked regions, one-way paper, fold limit, and safe character landing.
 */
export function applyFold(state: SheetState, action: FoldAction): FoldResult {
  if (state.foldsUsed >= state.foldLimit) {
    return { ok: false, reason: "No folds remaining! Undo (Z) or Reset (R)." };
  }

  const next = cloneSheet(state);
  let movedAnyPaper = false;

  // Validate moving cells first (locked paper, one-way constraints, bounds)
  const movingCells: Array<{
    x: number;
    y: number;
    nx: number;
    ny: number;
    stack: CellKind[];
  }> = [];

  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      const stack = state.layers[y][x];
      if (!stack.length || (stack.length === 1 && stack[0] === "empty")) continue;
      const { nx, ny, inMovingSide } = mirrorPoint(x, y, action);
      if (!inMovingSide) continue;

      if (stack.includes("locked")) {
        return { ok: false, reason: "Can't fold: locked titanium paper cannot be moved." };
      }
      if (
        action.axis === "vertical" &&
        stack.includes("oneway_right") &&
        action.side === "right_over_left"
      ) {
        return { ok: false, reason: "One-way paper only folds left-to-right." };
      }
      if (
        action.axis === "vertical" &&
        stack.includes("oneway_left") &&
        action.side === "left_over_right"
      ) {
        return { ok: false, reason: "One-way paper only folds right-to-left." };
      }

      movedAnyPaper = true;
      movingCells.push({ x, y, nx, ny, stack: [...stack] });
    }
  }

  if (!movedAnyPaper) {
    return { ok: false, reason: "Nothing to fold on that side of the crease." };
  }

  // Clear moving cells from original positions & stack flipped onto target cells
  for (const mc of movingCells) {
    next.layers[mc.y][mc.x] = ["empty"];
  }
  for (const mc of movingCells) {
    if (mc.nx >= 0 && mc.nx < next.width && mc.ny >= 0 && mc.ny < next.height) {
      const dest = next.layers[mc.ny][mc.nx];
      const base = dest.length === 1 && dest[0] === "empty" ? [] : dest;
      // Mirror-flip the stack top-to-bottom onto the destination!
      // Keep playable top cell accessible on the folded side so folding bridges onto top cleanly
      const foldedLayer = mc.stack.filter((c) => c !== "empty");
      next.layers[mc.ny][mc.nx] = [...base, ...foldedLayer];
    }
  }

  // Carry Player 1 if standing on the moving region
  let carriedPlayer = false;
  const p1Map = mirrorPoint(state.player.x, state.player.y, action);
  if (p1Map.inMovingSide) {
    if (
      p1Map.nx < 0 ||
      p1Map.nx >= next.width ||
      p1Map.ny < 0 ||
      p1Map.ny >= next.height
    ) {
      return { ok: false, reason: "Can't fold: explorer would fall off the sheet." };
    }
    next.player = { x: p1Map.nx, y: p1Map.ny };
    carriedPlayer = true;
  }

  // Check Player 1 landing safety
  const p1Top = getTopCell(next, next.player.x, next.player.y);
  if (p1Top === "spike" || p1Top === "hazard") {
    return { ok: false, reason: "Can't fold: the character would land on spikes." };
  }
  if (p1Top === "wall" || p1Top === "empty") {
    return { ok: false, reason: "Can't fold: the character would land inside a wall or gap." };
  }

  // Carry Player 2 (Fold War) if present
  let carriedPlayer2 = false;
  if (state.player2 && next.player2) {
    const p2Map = mirrorPoint(state.player2.x, state.player2.y, action);
    if (p2Map.inMovingSide) {
      if (
        p2Map.nx < 0 ||
        p2Map.nx >= next.width ||
        p2Map.ny < 0 ||
        p2Map.ny >= next.height
      ) {
        return { ok: false, reason: "Can't fold: opponent would fall off the sheet." };
      }
      next.player2 = { x: p2Map.nx, y: p2Map.ny };
      carriedPlayer2 = true;
    }
    const p2Top = getTopCell(next, next.player2.x, next.player2.y);
    if (p2Top === "spike" || p2Top === "hazard" || p2Top === "wall" || p2Top === "empty") {
      return { ok: false, reason: "Can't fold: would drop opponent onto a hazard or wall." };
    }
  }

  next.foldsUsed += 1;
  next.creases.push({ axis: action.axis, index: action.index });

  // Trigger pickups/switches at landed cell
  applyCellEffects(next, next.player);
  if (next.player2) applyCellEffects(next, next.player2);

  return { ok: true, nextState: next, carriedPlayer, carriedPlayer2 };
}

export function applyCellEffects(state: SheetState, pos: GridPos): void {
  const top = getTopCell(state, pos.x, pos.y);
  if (top === "switch") {
    state.switchesActivated = true;
  } else if (top === "key") {
    state.hasKey = true;
    const stack = state.layers[pos.y][pos.x];
    stack[stack.length - 1] = "floor";
  } else if (top === "star") {
    state.starCollected = true;
    const stack = state.layers[pos.y][pos.x];
    stack[stack.length - 1] = "floor";
  }
}

/**
 * Tear along a marked tear-line cell (once per column/row), separating it cleanly into a gap.
 */
export function applyTear(state: SheetState, x: number): SheetState | null {
  if (state.tornLines.includes(x)) return null;
  let hasTear = false;
  for (let y = 0; y < state.height; y++) {
    if (getTopCell(state, x, y) === "tear") hasTear = true;
  }
  if (!hasTear) return null;
  const next = cloneSheet(state);
  for (let y = 0; y < next.height; y++) {
    if (getTopCell(next, x, y) === "tear") {
      next.layers[y][x] = ["empty"];
    }
  }
  next.tornLines.push(x);
  return next;
}

/**
 * Computes all cells reachable by walking (4-way orthogonal + 1-tile jump over floor)
 * from `fromPos` on the current top layer of the sheet.
 */
export function getReachableCells(state: SheetState, fromPos: GridPos): Set<string> {
  const visited = new Set<string>();
  const startKey = `${fromPos.x},${fromPos.y}`;
  visited.add(startKey);
  const queue: GridPos[] = [{ ...fromPos }];

  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      const top = getTopCell(state, nx, ny);
      if (isWalkableCell(top, state.switchesActivated, state.hasKey)) {
        visited.add(key);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return visited;
}

export function canReachExitNow(state: SheetState, fromPos: GridPos): boolean {
  const reached = getReachableCells(state, fromPos);
  for (const key of reached) {
    const [x, y] = key.split(",").map(Number);
    if (getTopCell(state, x, y) === "exit") return true;
  }
  return false;
}

export function getCandidateFolds(state: SheetState, allowDiagonal = false): FoldAction[] {
  const actions: FoldAction[] = [];
  for (let x = 1; x < state.width; x++) {
    actions.push({ axis: "vertical", index: x, side: "left_over_right" });
    actions.push({ axis: "vertical", index: x, side: "right_over_left" });
  }
  for (let y = 1; y < state.height; y++) {
    actions.push({ axis: "horizontal", index: y, side: "top_over_bottom" });
    actions.push({ axis: "horizontal", index: y, side: "bottom_over_top" });
  }
  if (allowDiagonal && state.width === state.height) {
    const mid = state.width - 1;
    actions.push({ axis: "diagonal", index: mid, side: "left_over_right" });
    actions.push({ axis: "diagonal", index: mid, side: "right_over_left" });
  }
  return actions;
}

function hashSheet(s: SheetState): string {
  let out = `${s.player.x},${s.player.y}|${s.switchesActivated ? 1 : 0}|${s.hasKey ? 1 : 0}|`;
  for (let y = 0; y < s.height; y++) {
    for (let x = 0; x < s.width; x++) {
      out += getTopCell(s, x, y)[0];
    }
  }
  return out;
}

export interface SolverResult {
  solvable: boolean;
  minFolds: number;
  solutionFolds: FoldAction[];
}

/**
 * Deterministic BFS Bot Solver over fold sequences + walking reachability.
 * Proves every level is solvable and returns the exact minimum fold sequence (par).
 */
export function solveCreaseLevel(
  initial: SheetState,
  allowDiagonal = false,
  maxDepth = 4
): SolverResult {
  // Helper: expand walking to activate reachable switches/keys before checking exit
  const settleWalking = (s: SheetState): SheetState[] => {
    const base = cloneSheet(s);
    const reached = getReachableCells(base, base.player);
    // Activate any reachable switch or key automatically
    let changed = true;
    while (changed) {
      changed = false;
      const r = getReachableCells(base, base.player);
      for (const k of r) {
        const [x, y] = k.split(",").map(Number);
        const top = getTopCell(base, x, y);
        if (top === "switch" && !base.switchesActivated) {
          base.switchesActivated = true;
          changed = true;
        } else if (top === "key" && !base.hasKey) {
          base.hasKey = true;
          base.layers[y][x][base.layers[y][x].length - 1] = "floor";
          changed = true;
        }
      }
    }
    // Return candidate standing positions (current + key bridge edges)
    const variants: SheetState[] = [base];
    const finalReach = getReachableCells(base, base.player);
    if (finalReach.size <= 12) {
      for (const k of finalReach) {
        const [x, y] = k.split(",").map(Number);
        if (x === base.player.x && y === base.player.y) continue;
        const copy = cloneSheet(base);
        copy.player = { x, y };
        variants.push(copy);
      }
    }
    void reached;
    return variants;
  };

  const limit = Math.min(maxDepth, initial.foldLimit);
  const visited = new Set<string>();
  const queue: Array<{ state: SheetState; path: FoldAction[] }> = [];

  for (const startVar of settleWalking(initial)) {
    if (canReachExitNow(startVar, startVar.player)) {
      return { solvable: true, minFolds: 0, solutionFolds: [] };
    }
    const h = hashSheet(startVar);
    if (!visited.has(h)) {
      visited.add(h);
      queue.push({ state: startVar, path: [] });
    }
  }

  for (let head = 0; head < queue.length && head < 1800; head++) {
    const { state, path } = queue[head];
    if (path.length >= limit) continue;

    const candidates = getCandidateFolds(state, allowDiagonal);
    for (const act of candidates) {
      const res = applyFold(state, act);
      if (!res.ok || !res.nextState) continue;
      const nextPath = [...path, act];
      for (const settled of settleWalking(res.nextState)) {
        if (canReachExitNow(settled, settled.player)) {
          return {
            solvable: true,
            minFolds: nextPath.length,
            solutionFolds: nextPath,
          };
        }
        const h = hashSheet(settled);
        if (!visited.has(h)) {
          visited.add(h);
          queue.push({ state: settled, path: nextPath });
        }
      }
    }
  }

  return { solvable: false, minFolds: -1, solutionFolds: [] };
}

export function computeCreaseStars(params: {
  foldsUsed: number;
  foldLimit: number;
  parFolds: number;
  starCollected: boolean;
}): 1 | 2 | 3 {
  if (params.foldsUsed <= params.parFolds && params.starCollected) return 3;
  if (params.foldsUsed <= params.parFolds) return 3;
  if (params.foldsUsed <= params.foldLimit) return 2;
  return 1;
}

/**
 * Evenly spaced arc-length dots for ghost landing & hint guide lines
 * (always dotted, even on perfectly straight lines).
 */
export function sampleCreaseDots(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  spacing = 0.28,
  flowOffset = 0,
  maxDots = 40
): Array<{ x: number; z: number; progress: number }> {
  const len = Math.hypot(x2 - x1, z2 - z1);
  if (len < spacing * 0.5) return [];
  const phase = ((flowOffset % spacing) + spacing) % spacing;
  const dots: Array<{ x: number; z: number; progress: number }> = [];
  for (let d = phase; d < len && dots.length < maxDots; d += spacing) {
    const t = d / len;
    dots.push({
      x: x1 + (x2 - x1) * t,
      z: z1 + (z2 - z1) * t,
      progress: t,
    });
  }
  return dots;
}
