import {
  ADJACENCY,
  BOARD_NODES,
  formatNodeCoord,
  INITIAL_TIGER_NODES,
  JUMPS,
} from "./board";

export type BaghChalSide = "goat" | "tiger";
export type PieceKind = "T" | "G" | null;
export type BaghChalPhase = "placement" | "movement";

export type BaghChalMove =
  | { type: "place"; to: number }
  | { type: "move"; from: number; to: number }
  | { type: "capture"; from: number; over: number; to: number };

export interface BaghChalMoveRecord {
  moveNumber: number;
  side: BaghChalSide;
  move: BaghChalMove;
  notation: string;
}

export interface BaghChalState {
  board: PieceKind[];
  turn: BaghChalSide;
  phase: BaghChalPhase;
  goatsPlaced: number;
  goatsCaptured: number;
  moveCount: number;
  winner: BaghChalSide | "draw" | null;
  winReason: string | null;
  lastMove: BaghChalMove | null;
  history: BaghChalMoveRecord[];
  positionCounts: Record<string, number>;
}

export const TOTAL_GOATS = 20;
export const CAPTURES_TO_WIN = 5;
export const MAX_TURNS_DRAW = 220;

export function serializePositionKey(state: Pick<BaghChalState, "board" | "turn" | "phase">): string {
  return `${state.turn[0]}|${state.phase[0]}|${state.board.map((c) => c ?? ".").join("")}`;
}

export function createInitialBaghChalState(): BaghChalState {
  const board: PieceKind[] = Array(BOARD_NODES).fill(null);
  for (const corner of INITIAL_TIGER_NODES) {
    board[corner] = "T";
  }
  const state: BaghChalState = {
    board,
    turn: "goat", // Goats always place first in traditional Bagh-Chal
    phase: "placement",
    goatsPlaced: 0,
    goatsCaptured: 0,
    moveCount: 0,
    winner: null,
    winReason: null,
    lastMove: null,
    history: [],
    positionCounts: {},
  };
  const key = serializePositionKey(state);
  state.positionCounts[key] = 1;
  return state;
}

export function cloneBaghChalState(s: BaghChalState): BaghChalState {
  return {
    board: [...s.board],
    turn: s.turn,
    phase: s.phase,
    goatsPlaced: s.goatsPlaced,
    goatsCaptured: s.goatsCaptured,
    moveCount: s.moveCount,
    winner: s.winner,
    winReason: s.winReason,
    lastMove: s.lastMove ? { ...s.lastMove } : null,
    history: [...s.history],
    positionCounts: { ...s.positionCounts },
  };
}

export function getTigerLegalMoves(board: PieceKind[]): BaghChalMove[] {
  const moves: BaghChalMove[] = [];
  for (let i = 0; i < BOARD_NODES; i++) {
    if (board[i] !== "T") continue;
    // Captures
    for (const j of JUMPS[i]) {
      if (board[j.over] === "G" && board[j.to] === null) {
        moves.push({ type: "capture", from: j.from, over: j.over, to: j.to });
      }
    }
    // Simple slides
    for (const to of ADJACENCY[i]) {
      if (board[to] === null) {
        moves.push({ type: "move", from: i, to });
      }
    }
  }
  return moves;
}

export function getGoatLegalMoves(board: PieceKind[], phase: BaghChalPhase): BaghChalMove[] {
  const moves: BaghChalMove[] = [];
  if (phase === "placement") {
    for (let i = 0; i < BOARD_NODES; i++) {
      if (board[i] === null) {
        moves.push({ type: "place", to: i });
      }
    }
    return moves;
  }

  for (let i = 0; i < BOARD_NODES; i++) {
    if (board[i] !== "G") continue;
    for (const to of ADJACENCY[i]) {
      if (board[to] === null) {
        moves.push({ type: "move", from: i, to });
      }
    }
  }
  return moves;
}

export function getLegalMoves(state: BaghChalState): BaghChalMove[] {
  if (state.winner !== null) return [];
  return state.turn === "tiger"
    ? getTigerLegalMoves(state.board)
    : getGoatLegalMoves(state.board, state.phase);
}

export function getLegalMovesFromNode(state: BaghChalState, from: number): BaghChalMove[] {
  if (state.winner !== null) return [];
  return getLegalMoves(state).filter(
    (m) => m.type !== "place" && m.from === from
  );
}

export function movesEqual(a: BaghChalMove, b: BaghChalMove): boolean {
  if (a.type !== b.type) return false;
  if (a.type === "place" && b.type === "place") return a.to === b.to;
  if (a.type === "move" && b.type === "move") return a.from === b.from && a.to === b.to;
  if (a.type === "capture" && b.type === "capture") {
    return a.from === b.from && a.over === b.over && a.to === b.to;
  }
  return false;
}

export function isMoveLegal(state: BaghChalState, move: BaghChalMove): boolean {
  return getLegalMoves(state).some((m) => movesEqual(m, move));
}

export function formatMoveNotation(side: BaghChalSide, move: BaghChalMove): string {
  const prefix = side === "tiger" ? "Tiger" : "Goat";
  if (move.type === "place") return `${prefix} places at ${formatNodeCoord(move.to)}`;
  if (move.type === "capture") {
    return `${prefix} ${formatNodeCoord(move.from)}×${formatNodeCoord(move.to)} (captures ${formatNodeCoord(move.over)})`;
  }
  return `${prefix} ${formatNodeCoord(move.from)}→${formatNodeCoord(move.to)}`;
}

export function countTrappedTigers(board: PieceKind[]): number {
  let trapped = 0;
  for (let i = 0; i < BOARD_NODES; i++) {
    if (board[i] !== "T") continue;
    let canMove = false;
    for (const to of ADJACENCY[i]) {
      if (board[to] === null) {
        canMove = true;
        break;
      }
    }
    if (!canMove) {
      for (const j of JUMPS[i]) {
        if (board[j.over] === "G" && board[j.to] === null) {
          canMove = true;
          break;
        }
      }
    }
    if (!canMove) trapped++;
  }
  return trapped;
}

export function applyBaghChalMove(
  state: BaghChalState,
  move: BaghChalMove
): { ok: true; next: BaghChalState } | { ok: false; reason: string } {
  if (state.winner !== null) {
    return { ok: false, reason: "Match is already finished." };
  }
  if (!isMoveLegal(state, move)) {
    return { ok: false, reason: "Illegal move for current turn and board topology." };
  }

  const next = cloneBaghChalState(state);
  const actingSide = next.turn;

  if (move.type === "place") {
    next.board[move.to] = "G";
    next.goatsPlaced += 1;
    if (next.goatsPlaced >= TOTAL_GOATS) {
      next.phase = "movement";
    }
  } else if (move.type === "move") {
    const piece = next.board[move.from];
    next.board[move.from] = null;
    next.board[move.to] = piece;
  } else if (move.type === "capture") {
    next.board[move.from] = null;
    next.board[move.over] = null;
    next.board[move.to] = "T";
    next.goatsCaptured += 1;
  }

  next.moveCount += 1;
  next.lastMove = move;
  next.history.push({
    moveNumber: next.moveCount,
    side: actingSide,
    move,
    notation: formatMoveNotation(actingSide, move),
  });
  next.turn = actingSide === "goat" ? "tiger" : "goat";

  // 1. Tiger victory: 5 goats captured
  if (next.goatsCaptured >= CAPTURES_TO_WIN) {
    next.winner = "tiger";
    next.winReason = "Tigers captured 5 goats!";
    return { ok: true, next };
  }

  // 2. Goat victory: all 4 tigers immobilized (0 legal tiger moves)
  if (getTigerLegalMoves(next.board).length === 0) {
    next.winner = "goat";
    next.winReason = "All 4 tigers are trapped with no legal moves!";
    return { ok: true, next };
  }

  // 3. No legal moves for active goat player (rare stalemate -> tiger wins or draw)
  if (next.turn === "goat" && getGoatLegalMoves(next.board, next.phase).length === 0) {
    next.winner = "draw";
    next.winReason = "Goats have no legal moves left (Draw).";
    return { ok: true, next };
  }

  // 4. Threefold repetition draw & max-turn safety draw (movement phase only)
  if (next.phase === "movement") {
    const key = serializePositionKey(next);
    const count = (next.positionCounts[key] ?? 0) + 1;
    next.positionCounts[key] = count;
    if (count >= 3) {
      next.winner = "draw";
      next.winReason = "Draw by threefold repetition.";
      return { ok: true, next };
    }
  }

  if (next.moveCount >= MAX_TURNS_DRAW) {
    next.winner = "draw";
    next.winReason = `Draw after ${MAX_TURNS_DRAW} moves.`;
  }

  return { ok: true, next };
}
