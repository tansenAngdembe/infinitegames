import type { LevelDef } from "./types";

export interface CompletionScore {
  stars: 1 | 2 | 3;
  score: number;
  movesUsed: number;
  energyPercent: number;
}

/**
 * Computes 1–3 star rating and numerical score from moves used and remaining lantern energy.
 */
export function calculateLevelScore(
  level: LevelDef,
  movesUsed: number,
  remainingSeconds: number
): CompletionScore {
  const energyFrac = Math.max(
    0,
    Math.min(1, remainingSeconds / Math.max(1, level.lanternSeconds))
  );
  const energyPercent = Math.round(energyFrac * 100);

  let stars: 1 | 2 | 3 = 1;
  if (
    movesUsed <= level.moveLimits.excellent &&
    energyFrac >= level.energyStars.three
  ) {
    stars = 3;
  } else if (
    movesUsed <= level.moveLimits.good &&
    energyFrac >= level.energyStars.two
  ) {
    stars = 2;
  }

  const base = 500 + level.index * 50;
  const moveBonus = Math.max(0, (level.moveLimits.good - movesUsed + 3) * 45);
  const energyBonus = Math.round(energyFrac * 400);
  const starBonus = stars * 150;

  return {
    stars,
    score: base + moveBonus + energyBonus + starBonus,
    movesUsed,
    energyPercent,
  };
}

export interface LevelProgressRecord {
  completed: boolean;
  bestStars: number;
  bestScore: number;
  bestMoves: number | null;
}

export interface ProgressionState {
  unlockedCount: number;
  records: Record<string, LevelProgressRecord>;
}

export function applyLevelCompletion(
  current: ProgressionState,
  levelIndex: number,
  levelId: string,
  result: CompletionScore,
  totalLevels: number
): ProgressionState {
  const prev = current.records[levelId];
  const nextRecord: LevelProgressRecord = {
    completed: true,
    bestStars: Math.max(prev?.bestStars ?? 0, result.stars),
    bestScore: Math.max(prev?.bestScore ?? 0, result.score),
    bestMoves:
      prev?.bestMoves !== undefined && prev.bestMoves !== null
        ? Math.min(prev.bestMoves, result.movesUsed)
        : result.movesUsed,
  };

  return {
    unlockedCount: Math.min(
      totalLevels,
      Math.max(current.unlockedCount, levelIndex + 1)
    ),
    records: {
      ...current.records,
      [levelId]: nextRecord,
    },
  };
}

export function getTotalStars(records: Record<string, LevelProgressRecord>): number {
  return Object.values(records).reduce((sum, r) => sum + (r.bestStars || 0), 0);
}
