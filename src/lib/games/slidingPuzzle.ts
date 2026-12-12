export type SlidingSize = 3 | 4;

export function createSolvedTiles(size: SlidingSize): number[] {
  const total = size * size;
  const tiles: number[] = [];
  for (let i = 1; i < total; i++) {
    tiles.push(i);
  }
  tiles.push(0); // 0 represents the empty slot
  return tiles;
}

export function isSolvedTiles(tiles: number[]): boolean {
  for (let i = 0; i < tiles.length - 1; i++) {
    if (tiles[i] !== i + 1) return false;
  }
  return tiles[tiles.length - 1] === 0;
}

export function getAdjacentIndices(index: number, size: SlidingSize): number[] {
  const row = Math.floor(index / size);
  const col = index % size;
  const neighbors: number[] = [];

  if (row > 0) neighbors.push((row - 1) * size + col);
  if (row < size - 1) neighbors.push((row + 1) * size + col);
  if (col > 0) neighbors.push(row * size + (col - 1));
  if (col < size - 1) neighbors.push(row * size + (col + 1));

  return neighbors;
}

export function isSolvableBoard(tiles: number[], size: SlidingSize): boolean {
  let inversions = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === 0) continue;
    for (let j = i + 1; j < tiles.length; j++) {
      if (tiles[j] !== 0 && tiles[i] > tiles[j]) {
        inversions++;
      }
    }
  }

  if (size % 2 === 1) {
    return inversions % 2 === 0;
  }

  // Even grid width: blank row counting from bottom (1-indexed)
  const blankIndex = tiles.indexOf(0);
  const blankRowFromTop = Math.floor(blankIndex / size);
  const blankRowFromBottom = size - blankRowFromTop;

  if (blankRowFromBottom % 2 === 0) {
    return inversions % 2 === 1;
  }
  return inversions % 2 === 0;
}

export function createShuffledTiles(size: SlidingSize): number[] {
  const tiles = createSolvedTiles(size);
  let blankIndex = tiles.length - 1;
  let lastBlankIndex = -1;

  // Perform valid legal slides from solved state so every puzzle is 100% solvable
  const steps = size === 3 ? 90 : 220;
  for (let i = 0; i < steps; i++) {
    const neighbors = getAdjacentIndices(blankIndex, size).filter(
      (n) => n !== lastBlankIndex
    );
    const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
    [tiles[blankIndex], tiles[pick]] = [tiles[pick], tiles[blankIndex]];
    lastBlankIndex = blankIndex;
    blankIndex = pick;
  }

  // Guarantee it didn't end up back in solved state
  if (isSolvedTiles(tiles)) {
    const neighbors = getAdjacentIndices(blankIndex, size);
    const pick = neighbors[0];
    [tiles[blankIndex], tiles[pick]] = [tiles[pick], tiles[blankIndex]];
  }

  return tiles;
}

export function slideTileAt(
  tiles: number[],
  tileIndex: number,
  size: SlidingSize
): number[] | null {
  const blankIndex = tiles.indexOf(0);
  const neighbors = getAdjacentIndices(blankIndex, size);
  if (!neighbors.includes(tileIndex)) return null;

  const next = [...tiles];
  [next[blankIndex], next[tileIndex]] = [next[tileIndex], next[blankIndex]];
  return next;
}
