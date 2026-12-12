export type Mark = "X" | "O";
export type CellValue = Mark | null;
export type GameMode = "ai" | "local";
export type Difficulty = "easy" | "medium" | "hard";
export type BoardSize = 3 | 4 | 5;

export interface WinResult {
  winner: Mark | "draw" | null;
  line: number[] | null;
}

export function getWinLength(size: BoardSize): number {
  return size === 3 ? 3 : 4;
}

function inferBoardSize(board: CellValue[], explicit?: BoardSize): BoardSize {
  if (explicit) return explicit;
  const n = Math.round(Math.sqrt(board.length));
  if (n === 4) return 4;
  if (n === 5) return 5;
  return 3;
}

const WIN_LINES_CACHE: Record<BoardSize, number[][]> = {
  3: buildWinLines(3, 3),
  4: buildWinLines(4, 4),
  5: buildWinLines(5, 4),
};

function buildWinLines(size: number, winLen: number): number[][] {
  const lines: number[][] = [];
  const dirs = [
    [0, 1],  // horizontal
    [1, 0],  // vertical
    [1, 1],  // diag down-right
    [1, -1], // diag down-left
  ];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      for (const [dr, dc] of dirs) {
        const endR = r + dr * (winLen - 1);
        const endC = c + dc * (winLen - 1);
        if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;
        const line: number[] = [];
        for (let k = 0; k < winLen; k++) {
          line.push((r + dr * k) * size + (c + dc * k));
        }
        lines.push(line);
      }
    }
  }
  return lines;
}

export function evaluateBoard(board: CellValue[], size?: BoardSize): WinResult {
  const s = inferBoardSize(board, size);
  const lines = WIN_LINES_CACHE[s];
  for (const line of lines) {
    const first = board[line[0]];
    if (!first) continue;
    let allMatch = true;
    for (let k = 1; k < line.length; k++) {
      if (board[line[k]] !== first) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) {
      return { winner: first, line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: "draw", line: null };
  }
  return { winner: null, line: null };
}

function getAvailableMoves(board: CellValue[]): number[] {
  const moves: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) moves.push(i);
  }
  return moves;
}

function heuristicEval(board: CellValue[], size: BoardSize, aiMark: Mark, humanMark: Mark): number {
  const lines = WIN_LINES_CACHE[size];
  let score = 0;
  for (const line of lines) {
    let aiCount = 0;
    let huCount = 0;
    for (const idx of line) {
      if (board[idx] === aiMark) aiCount++;
      else if (board[idx] === humanMark) huCount++;
    }
    if (aiCount > 0 && huCount > 0) continue;
    if (aiCount > 0) score += Math.pow(8, aiCount);
    else if (huCount > 0) score -= Math.pow(9, huCount);
  }
  return score;
}

function alphaBeta(
  board: CellValue[],
  size: BoardSize,
  depth: number,
  maxDepth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  aiMark: Mark,
  humanMark: Mark
): number {
  const { winner } = evaluateBoard(board, size);
  if (winner === aiMark) return 100000 - depth * 100;
  if (winner === humanMark) return depth * 100 - 100000;
  if (winner === "draw") return 0;
  if (depth >= maxDepth) return heuristicEval(board, size, aiMark, humanMark);

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < board.length; i++) {
      if (board[i] === null) {
        board[i] = aiMark;
        best = Math.max(
          best,
          alphaBeta(board, size, depth + 1, maxDepth, alpha, beta, false, aiMark, humanMark)
        );
        board[i] = null;
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < board.length; i++) {
      if (board[i] === null) {
        board[i] = humanMark;
        best = Math.min(
          best,
          alphaBeta(board, size, depth + 1, maxDepth, alpha, beta, true, aiMark, humanMark)
        );
        board[i] = null;
        beta = Math.min(beta, best);
        if (beta <= alpha) break;
      }
    }
    return best;
  }
}

function findImmediateTacticalMove(board: CellValue[], size: BoardSize, mark: Mark): number | null {
  for (const idx of getAvailableMoves(board)) {
    const copy = [...board];
    copy[idx] = mark;
    if (evaluateBoard(copy, size).winner === mark) {
      return idx;
    }
  }
  return null;
}

export function chooseAiMove(
  board: CellValue[],
  difficulty: Difficulty,
  aiMark: Mark = "O",
  size?: BoardSize
): number | null {
  const s = inferBoardSize(board, size);
  const available = getAvailableMoves(board);
  if (available.length === 0) return null;

  const humanMark: Mark = aiMark === "O" ? "X" : "O";

  if (difficulty === "easy") {
    if (Math.random() < 0.25) {
      const winMove = findImmediateTacticalMove(board, s, aiMark);
      if (winMove !== null) return winMove;
    }
    return available[Math.floor(Math.random() * available.length)];
  }

  // Always check immediate win & immediate block first for Medium and Hard
  const winMove = findImmediateTacticalMove(board, s, aiMark);
  if (winMove !== null) return winMove;

  const blockMove = findImmediateTacticalMove(board, s, humanMark);
  if (blockMove !== null) return blockMove;

  if (difficulty === "medium" && Math.random() < 0.45) {
    return available[Math.floor(Math.random() * available.length)];
  }

  // Fast tactical alpha-beta: exact full depth on 3x3, depth 3 on 4x4, depth 2 on 5x5
  const maxDepth = s === 3 ? 9 : s === 4 ? 3 : 2;
  const center = (s - 1) / 2;

  // Order candidate moves closest to center first for strong alpha-beta pruning
  const ordered = [...available].sort((a, b) => {
    const da = Math.hypot(Math.floor(a / s) - center, (a % s) - center);
    const db = Math.hypot(Math.floor(b / s) - center, (b % s) - center);
    return da - db;
  });

  // On 5x5 early game, evaluate top 16 central/adjacent candidates for instant response
  const candidates = s === 5 && ordered.length > 16 ? ordered.slice(0, 16) : ordered;

  let bestScore = -Infinity;
  let bestMoves: number[] = [];
  const copy = [...board];

  for (const idx of candidates) {
    copy[idx] = aiMark;
    const score = alphaBeta(copy, s, 0, maxDepth, -Infinity, Infinity, false, aiMark, humanMark);
    copy[idx] = null;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [idx];
    } else if (score === bestScore) {
      bestMoves.push(idx);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
