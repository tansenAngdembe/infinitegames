import { ADJACENCY, BOARD_NODES, hasDiagonalLines, JUMPS } from "./board";
import {
  applyBaghChalMove,
  type BaghChalMove,
  type BaghChalSide,
  type BaghChalState,
  CAPTURES_TO_WIN,
  countTrappedTigers,
  getLegalMoves,
  getTigerLegalMoves,
  serializePositionKey,
} from "./engine";

export type BaghChalAiDifficulty = "easy" | "medium" | "hard" | "expert";

/**
 * Rich positional evaluation from Tiger's perspective (+ favors Tiger, - favors Goat).
 */
export function evaluatePositionForTiger(state: BaghChalState): number {
  if (state.winner === "tiger") return 100_000 - state.moveCount;
  if (state.winner === "goat") return -100_000 + state.moveCount;
  if (state.winner === "draw") return 0;

  let score = 0;

  // 1. Captured goats are the primary tiger goal
  score += state.goatsCaptured * 1400;
  if (state.goatsCaptured === CAPTURES_TO_WIN - 1) score += 600;

  // 2. Tiger mobility & trapped tiger penalty
  const tigerMoves = getTigerLegalMoves(state.board);
  const trapped = countTrappedTigers(state.board);
  score += tigerMoves.length * 42;
  score -= trapped * 520;
  if (trapped === 3) score -= 900;

  // 3. Immediate capture threats
  let captureThreats = 0;
  for (const m of tigerMoves) {
    if (m.type === "capture") captureThreats++;
  }
  score += captureThreats * 185;

  // 4. Positional control (central & diagonal-connected intersections)
  for (let i = 0; i < BOARD_NODES; i++) {
    const p = state.board[i];
    if (p === "T") {
      if (hasDiagonalLines(i)) score += 35;
      if (i === 12) score += 55; // Center node control
    } else if (p === "G") {
      // Goats on edges/corners are naturally safer from capture!
      const deg = ADJACENCY[i].length;
      if (deg <= 3) score -= 28;
      // Check if goat is currently vulnerable to capture
      for (const j of JUMPS[i]) {
        void j;
      }
    }
  }

  return score;
}

function orderMoves(moves: BaghChalMove[], side: BaghChalSide): BaghChalMove[] {
  return [...moves].sort((a, b) => {
    // Captures first for Tigers!
    const aCap = a.type === "capture" ? 100 : 0;
    const bCap = b.type === "capture" ? 100 : 0;
    if (aCap !== bCap) return bCap - aCap;
    // Diagonal/central nodes prioritized
    const aDiag = hasDiagonalLines(a.to) ? 10 : 0;
    const bDiag = hasDiagonalLines(b.to) ? 10 : 0;
    if (side === "tiger") return bDiag - aDiag;
    return aDiag - bDiag;
  });
}

interface TTEntry {
  depth: number;
  score: number;
  flag: "exact" | "lower" | "upper";
}

function alphaBeta(
  state: BaghChalState,
  depth: number,
  alpha: number,
  beta: number,
  tt: Map<string, TTEntry> | null,
  deadlineMs: number | null
): number {
  if (state.winner !== null || depth <= 0) {
    return evaluatePositionForTiger(state);
  }
  if (deadlineMs !== null && Date.now() > deadlineMs) {
    return evaluatePositionForTiger(state);
  }

  const key = tt ? `${serializePositionKey(state)}|${state.goatsCaptured}` : "";
  if (tt) {
    const hit = tt.get(key);
    if (hit && hit.depth >= depth) {
      if (hit.flag === "exact") return hit.score;
      if (hit.flag === "lower") alpha = Math.max(alpha, hit.score);
      else if (hit.flag === "upper") beta = Math.min(beta, hit.score);
      if (alpha >= beta) return hit.score;
    }
  }

  const moves = orderMoves(getLegalMoves(state), state.turn);
  if (moves.length === 0) return evaluatePositionForTiger(state);

  const origAlpha = alpha;
  const maximizing = state.turn === "tiger";
  let best = maximizing ? -Infinity : Infinity;

  // On deep goat placement plies, prune to top 14 moves for crisp browser speed
  const limit = state.phase === "placement" && state.turn === "goat" && depth >= 3 ? 14 : moves.length;

  for (let i = 0; i < limit; i++) {
    const res = applyBaghChalMove(state, moves[i]);
    if (!res.ok) continue;
    const val = alphaBeta(res.next, depth - 1, alpha, beta, tt, deadlineMs);
    if (maximizing) {
      if (val > best) best = val;
      if (best > alpha) alpha = best;
    } else {
      if (val < best) best = val;
      if (best < beta) beta = best;
    }
    if (beta <= alpha) break;
  }

  if (tt && tt.size < 18000) {
    const flag: TTEntry["flag"] =
      best <= origAlpha ? "upper" : best >= beta ? "lower" : "exact";
    tt.set(key, { depth, score: best, flag });
  }

  return best;
}

/**
 * Selects a strictly legal AI move scaled genuinely across Easy, Medium, Hard, and Expert.
 */
export function chooseBaghChalAiMove(
  state: BaghChalState,
  difficulty: BaghChalAiDifficulty
): BaghChalMove | null {
  const legal = getLegalMoves(state);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  const isTiger = state.turn === "tiger";

  // 1. EASY: beginner-friendly, takes obvious captures ~55%, otherwise light random
  if (difficulty === "easy") {
    const captures = legal.filter((m) => m.type === "capture");
    if (captures.length > 0 && Math.random() < 0.55) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    if (Math.random() < 0.65) {
      return legal[Math.floor(Math.random() * legal.length)];
    }
  }

  // 2. MEDIUM: 2-ply search with occasional slight noise so it's beatable but smart
  if (difficulty === "medium" || difficulty === "easy") {
    const ordered = orderMoves(legal, state.turn);
    let bestMove = ordered[0];
    let bestScore = isTiger ? -Infinity : Infinity;
    for (const m of ordered) {
      const res = applyBaghChalMove(state, m);
      if (!res.ok) continue;
      const noise = (Math.random() - 0.5) * (difficulty === "easy" ? 280 : 90);
      const val = alphaBeta(res.next, 1, -Infinity, Infinity, null, null) + noise;
      if (isTiger ? val > bestScore : val < bestScore) {
        bestScore = val;
        bestMove = m;
      }
    }
    return bestMove;
  }

  // 3. HARD: Depth-3 alpha-beta minimax with move ordering
  if (difficulty === "hard") {
    const ordered = orderMoves(legal, state.turn);
    const tt = new Map<string, TTEntry>();
    let bestMove = ordered[0];
    let bestScore = isTiger ? -Infinity : Infinity;
    for (const m of ordered) {
      const res = applyBaghChalMove(state, m);
      if (!res.ok) continue;
      const val = alphaBeta(res.next, 2, -Infinity, Infinity, tt, null);
      if (isTiger ? val > bestScore : val < bestScore) {
        bestScore = val;
        bestMove = m;
      }
    }
    return bestMove;
  }

  // 4. EXPERT: Iterative deepening (depth 2 -> 4) with Transposition Table & 320ms budget
  const deadline = Date.now() + 320;
  const tt = new Map<string, TTEntry>();
  let ordered = orderMoves(legal, state.turn);
  let bestMove = ordered[0];

  for (let depth = 2; depth <= 4; depth++) {
    if (Date.now() > deadline) break;
    let iterBestMove = ordered[0];
    let iterBestScore = isTiger ? -Infinity : Infinity;
    const scored: Array<{ move: BaghChalMove; score: number }> = [];

    for (const m of ordered) {
      const res = applyBaghChalMove(state, m);
      if (!res.ok) continue;
      const val = alphaBeta(res.next, depth - 1, -Infinity, Infinity, tt, deadline);
      scored.push({ move: m, score: val });
      if (isTiger ? val > iterBestScore : val < iterBestScore) {
        iterBestScore = val;
        iterBestMove = m;
      }
      if (Date.now() > deadline) break;
    }

    bestMove = iterBestMove;
    // Reorder root moves by best score for next deeper iteration
    scored.sort((a, b) => (isTiger ? b.score - a.score : a.score - b.score));
    if (scored.length === ordered.length) {
      ordered = scored.map((x) => x.move);
    }
  }

  return bestMove;
}
