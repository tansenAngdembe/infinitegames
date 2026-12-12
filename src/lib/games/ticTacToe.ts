export type Mark = "X" | "O";
export type CellValue = Mark | null;
export type GameMode = "ai" | "local";
export type Difficulty = "easy" | "medium" | "hard";

export interface WinResult {
  winner: Mark | "draw" | null;
  line: number[] | null;
}

const WIN_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function evaluateBoard(board: CellValue[]): WinResult {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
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

function minimax(
  board: CellValue[],
  depth: number,
  isMaximizing: boolean,
  aiMark: Mark,
  humanMark: Mark
): number {
  const { winner } = evaluateBoard(board);
  if (winner === aiMark) return 10 - depth;
  if (winner === humanMark) return depth - 10;
  if (winner === "draw") return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = aiMark;
        best = Math.max(best, minimax(board, depth + 1, false, aiMark, humanMark));
        board[i] = null;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = humanMark;
        best = Math.min(best, minimax(board, depth + 1, true, aiMark, humanMark));
        board[i] = null;
      }
    }
    return best;
  }
}

function findImmediateTacticalMove(board: CellValue[], mark: Mark): number | null {
  for (const idx of getAvailableMoves(board)) {
    const copy = [...board];
    copy[idx] = mark;
    if (evaluateBoard(copy).winner === mark) {
      return idx;
    }
  }
  return null;
}

export function chooseAiMove(
  board: CellValue[],
  difficulty: Difficulty,
  aiMark: Mark = "O"
): number | null {
  const available = getAvailableMoves(board);
  if (available.length === 0) return null;

  const humanMark: Mark = aiMark === "O" ? "X" : "O";

  if (difficulty === "easy") {
    // 25% chance to take an immediate win, otherwise random
    if (Math.random() < 0.25) {
      const winMove = findImmediateTacticalMove(board, aiMark);
      if (winMove !== null) return winMove;
    }
    return available[Math.floor(Math.random() * available.length)];
  }

  if (difficulty === "medium") {
    // Always take a win or block immediate loss; otherwise 50% optimal / 50% random
    const winMove = findImmediateTacticalMove(board, aiMark);
    if (winMove !== null) return winMove;

    const blockMove = findImmediateTacticalMove(board, humanMark);
    if (blockMove !== null) return blockMove;

    if (Math.random() < 0.45) {
      return available[Math.floor(Math.random() * available.length)];
    }
  }

  // Hard (and optimal branch of Medium): full minimax
  let bestScore = -Infinity;
  let bestMoves: number[] = [];
  const copy = [...board];

  for (const idx of available) {
    copy[idx] = aiMark;
    const score = minimax(copy, 0, false, aiMark, humanMark);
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
