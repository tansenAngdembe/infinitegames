/**
 * Authentic Traditional Nepali Bagh-Chal 5x5 Intersection Board Topology (25 nodes).
 *
 * Node index = row * 5 + col (row 0..4, col 0..4).
 * CRITICAL RULE:
 * - Orthogonal (horizontal/vertical) connections exist between all adjacent intersections.
 * - Diagonal connections exist ONLY at intersections where (row + col) % 2 === 0
 *   (the traditional Alquerque / Bagh-Chal diamond & cross diagonal lines).
 *   Odd-parity intersections (e.g. (0,1), (1,0), (1,2), (2,1)...) NEVER have diagonal edges!
 */

export const BOARD_SIZE = 5;
export const BOARD_NODES = 25;
export const INITIAL_TIGER_NODES = [0, 4, 20, 24] as const;

export interface JumpEdge {
  from: number;
  over: number;
  to: number;
}

export function nodeToRowCol(node: number): { row: number; col: number } {
  return { row: Math.floor(node / BOARD_SIZE), col: node % BOARD_SIZE };
}

export function rowColToNode(row: number, col: number): number {
  return row * BOARD_SIZE + col;
}

export function hasDiagonalLines(node: number): boolean {
  const { row, col } = nodeToRowCol(node);
  return (row + col) % 2 === 0;
}

/** Precomputed adjacency list for all 25 intersections */
export const ADJACENCY: readonly (readonly number[])[] = (() => {
  const adj: number[][] = Array.from({ length: BOARD_NODES }, () => []);
  const orthoDirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const diagDirs = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];

  for (let node = 0; node < BOARD_NODES; node++) {
    const { row, col } = nodeToRowCol(node);
    const dirs = hasDiagonalLines(node) ? [...orthoDirs, ...diagDirs] : orthoDirs;
    for (const [dr, dc] of dirs) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE) {
        adj[node].push(rowColToNode(nr, nc));
      }
    }
  }
  return adj;
})();

/** Precomputed legal straight-line tiger capture jumps for each node */
export const JUMPS: readonly (readonly JumpEdge[])[] = (() => {
  const jumps: JumpEdge[][] = Array.from({ length: BOARD_NODES }, () => []);
  for (let from = 0; from < BOARD_NODES; from++) {
    const { row: r0, col: c0 } = nodeToRowCol(from);
    for (const over of ADJACENCY[from]) {
      const { row: r1, col: c1 } = nodeToRowCol(over);
      const dr = r1 - r0;
      const dc = c1 - c0;
      const r2 = r1 + dr;
      const c2 = c1 + dc;
      if (r2 < 0 || r2 >= BOARD_SIZE || c2 < 0 || c2 >= BOARD_SIZE) continue;
      const to = rowColToNode(r2, c2);
      // Verify the continuation edge (over -> to) also exists in the traditional graph!
      if (ADJACENCY[over].includes(to)) {
        jumps[from].push({ from, over, to });
      }
    }
  }
  return jumps;
})();

/** Unique undirected board edges for rendering the exact carved 3D board lines */
export const BOARD_EDGES: readonly [number, number][] = (() => {
  const edges: [number, number][] = [];
  for (let a = 0; a < BOARD_NODES; a++) {
    for (const b of ADJACENCY[a]) {
      if (a < b) edges.push([a, b]);
    }
  }
  return edges;
})();

export function formatNodeCoord(node: number): string {
  const { row, col } = nodeToRowCol(node);
  return `${"ABCDE"[col]}${row + 1}`;
}
