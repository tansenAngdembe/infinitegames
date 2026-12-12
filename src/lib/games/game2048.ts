export type Board2048 = number[][];
export type MoveDirection = "UP" | "DOWN" | "LEFT" | "RIGHT";

export interface MoveResult2048 {
  board: Board2048;
  moved: boolean;
  pointsEarned: number;
  reached2048: boolean;
}

export function createEmptyBoard(): Board2048 {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

export function cloneBoard(board: Board2048): Board2048 {
  return board.map((row) => [...row]);
}

export function spawnRandomTile(board: Board2048): Board2048 {
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return board;

  const [row, col] = empty[Math.floor(Math.random() * empty.length)];
  const next = cloneBoard(board);
  next[row][col] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

export function createInitial2048Board(): Board2048 {
  return spawnRandomTile(spawnRandomTile(createEmptyBoard()));
}

function slideAndMergeLine(line: number[]): {
  line: number[];
  points: number;
  moved: boolean;
} {
  const nonZero = line.filter((v) => v !== 0);
  const merged: number[] = [];
  let points = 0;

  let i = 0;
  while (i < nonZero.length) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const value = nonZero[i] * 2;
      merged.push(value);
      points += value;
      i += 2;
    } else {
      merged.push(nonZero[i]);
      i += 1;
    }
  }

  while (merged.length < 4) {
    merged.push(0);
  }

  const moved = merged.some((v, idx) => v !== line[idx]);
  return { line: merged, points, moved };
}

export function moveBoard2048(
  board: Board2048,
  direction: MoveDirection
): MoveResult2048 {
  const next = createEmptyBoard();
  let moved = false;
  let pointsEarned = 0;

  if (direction === "LEFT" || direction === "RIGHT") {
    for (let r = 0; r < 4; r++) {
      const source =
        direction === "LEFT" ? [...board[r]] : [...board[r]].reverse();
      const res = slideAndMergeLine(source);
      const finalRow =
        direction === "LEFT" ? res.line : [...res.line].reverse();
      next[r] = finalRow;
      if (res.moved) moved = true;
      pointsEarned += res.points;
    }
  } else {
    for (let c = 0; c < 4; c++) {
      const col = [board[0][c], board[1][c], board[2][c], board[3][c]];
      const source = direction === "UP" ? col : [...col].reverse();
      const res = slideAndMergeLine(source);
      const finalCol = direction === "UP" ? res.line : [...res.line].reverse();
      for (let r = 0; r < 4; r++) {
        next[r][c] = finalCol[r];
      }
      if (res.moved) moved = true;
      pointsEarned += res.points;
    }
  }

  const finalBoard = moved ? spawnRandomTile(next) : next;
  const reached2048 = finalBoard.some((row) => row.some((v) => v >= 2048));

  return {
    board: finalBoard,
    moved,
    pointsEarned,
    reached2048,
  };
}

export function hasAnyValidMoves(board: Board2048): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) return true;
      if (c < 3 && board[r][c] === board[r][c + 1]) return true;
      if (r < 3 && board[r][c] === board[r + 1][c]) return true;
    }
  }
  return false;
}

export function getMaxTile(board: Board2048): number {
  let max = 0;
  for (const row of board) {
    for (const v of row) {
      if (v > max) max = v;
    }
  }
  return max;
}
