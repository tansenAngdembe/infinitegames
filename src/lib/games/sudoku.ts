export type SudokuDifficulty = "easy" | "medium" | "hard";
export type SudokuGrid = number[][];

export interface GeneratedSudoku {
  puzzle: SudokuGrid;
  solution: SudokuGrid;
}

const CLUES_TO_REMOVE: Record<SudokuDifficulty, number> = {
  easy: 36,
  medium: 46,
  hard: 54,
};

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function cloneSudokuGrid(grid: SudokuGrid): SudokuGrid {
  return grid.map((row) => [...row]);
}

export function isValidPlacement(
  grid: SudokuGrid,
  row: number,
  col: number,
  num: number
): boolean {
  for (let i = 0; i < 9; i++) {
    if (i !== col && grid[row][i] === num) return false;
    if (i !== row && grid[i][col] === num) return false;
  }
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if ((r !== row || c !== col) && grid[r][c] === num) return false;
    }
  }
  return true;
}

function fillGrid(grid: SudokuGrid): boolean {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] === 0) {
        const candidates = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const num of candidates) {
          if (isValidPlacement(grid, row, col, num)) {
            grid[row][col] = num;
            if (fillGrid(grid)) return true;
            grid[row][col] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

function countSolutions(grid: SudokuGrid, limit = 2): number {
  let count = 0;

  function solve(): boolean {
    let targetRow = -1;
    let targetCol = -1;

    for (let r = 0; r < 9 && targetRow === -1; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] === 0) {
          targetRow = r;
          targetCol = c;
          break;
        }
      }
    }

    if (targetRow === -1) {
      count++;
      return count >= limit;
    }

    for (let num = 1; num <= 9; num++) {
      if (isValidPlacement(grid, targetRow, targetCol, num)) {
        grid[targetRow][targetCol] = num;
        if (solve()) {
          grid[targetRow][targetCol] = 0;
          return true;
        }
        grid[targetRow][targetCol] = 0;
      }
    }
    return false;
  }

  solve();
  return count;
}

export function generateSudoku(difficulty: SudokuDifficulty): GeneratedSudoku {
  const solution: SudokuGrid = Array.from({ length: 9 }, () =>
    Array(9).fill(0)
  );
  fillGrid(solution);

  const puzzle = cloneSudokuGrid(solution);
  const positions = shuffle(
    Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9] as [number, number])
  );

  const targetRemovals = CLUES_TO_REMOVE[difficulty];
  let removed = 0;

  for (const [r, c] of positions) {
    if (removed >= targetRemovals) break;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    // Verify puzzle retains a unique solution
    const testCopy = cloneSudokuGrid(puzzle);
    if (countSolutions(testCopy, 2) === 1) {
      removed++;
    } else {
      puzzle[r][c] = backup;
    }
  }

  return { puzzle, solution };
}

export function findConflicts(grid: SudokuGrid): Set<string> {
  const conflicts = new Set<string>();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = grid[r][c];
      if (val !== 0 && !isValidPlacement(grid, r, c, val)) {
        conflicts.add(`${r}-${c}`);
      }
    }
  }
  return conflicts;
}

export function isSudokuComplete(grid: SudokuGrid): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = grid[r][c];
      if (val === 0 || !isValidPlacement(grid, r, c, val)) {
        return false;
      }
    }
  }
  return true;
}
