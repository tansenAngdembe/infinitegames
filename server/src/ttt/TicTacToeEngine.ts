import type {
  TttBoardSize,
  TttCell,
  TttSymbol,
} from "../../../src/lib/ttt-multiplayer/protocol";

export interface TttBoardEvaluation {
  winner: TttSymbol | "draw" | null;
  winningCells: number[];
}

/**
 * Generic N×N Tic Tac Toe rules engine supporting 3×3, 4×4, and 5×5 boards
 * (requiring N consecutive matching symbols in any row, column, or diagonal).
 */
export class TicTacToeEngine {
  createEmptyBoard(size: TttBoardSize): TttCell[] {
    return Array<TttCell>(size * size).fill(null);
  }

  /**
   * Generates all winning lines generically for an N×N board with K = N consecutive symbols:
   * - N horizontal rows
   * - N vertical columns
   * - Main diagonal (top-left -> bottom-right)
   * - Reverse diagonal (top-right -> bottom-left)
   */
  getWinningLines(size: TttBoardSize): number[][] {
    const lines: number[][] = [];

    // Horizontal rows
    for (let r = 0; r < size; r++) {
      const row: number[] = [];
      for (let c = 0; c < size; c++) {
        row.push(r * size + c);
      }
      lines.push(row);
    }

    // Vertical columns
    for (let c = 0; c < size; c++) {
      const col: number[] = [];
      for (let r = 0; r < size; r++) {
        col.push(r * size + c);
      }
      lines.push(col);
    }

    // Main diagonal
    const mainDiag: number[] = [];
    for (let i = 0; i < size; i++) {
      mainDiag.push(i * size + i);
    }
    lines.push(mainDiag);

    // Reverse diagonal
    const antiDiag: number[] = [];
    for (let i = 0; i < size; i++) {
      antiDiag.push(i * size + (size - 1 - i));
    }
    lines.push(antiDiag);

    return lines;
  }

  evaluateBoard(board: TttCell[], size: TttBoardSize): TttBoardEvaluation {
    if (board.length !== size * size) {
      throw new Error(
        `Invalid board length ${board.length} for size ${size}x${size}`
      );
    }

    const lines = this.getWinningLines(size);
    for (const line of lines) {
      const first = board[line[0]];
      if (!first) continue;
      if (line.every((idx) => board[idx] === first)) {
        return { winner: first, winningCells: line };
      }
    }

    if (board.every((cell) => cell !== null)) {
      return { winner: "draw", winningCells: [] };
    }

    return { winner: null, winningCells: [] };
  }
}
