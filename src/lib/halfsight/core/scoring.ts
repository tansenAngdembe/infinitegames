/**
 * Deterministic scoring, star rating, and Daily Challenge share string formatting.
 */
import type { LevelDef, ScoreBreakdown } from "./types";

export const DEATH_PENALTY_SEC = 10;
export const SWAP_PENALTY_SEC = 1.5;

/**
 * Computes solo/daily score (lower is better: effective time + death penalty + swap cost)
 * and awards 1 to 3 stars against the level's par targets.
 */
export function calculateSoloScore(
  level: LevelDef,
  timeSec: number,
  deaths: number,
  swapsUsed: number
): ScoreBreakdown {
  const cleanTime = Math.max(0.1, Number(timeSec.toFixed(2)));
  const totalScore = Math.round(
    cleanTime + deaths * DEATH_PENALTY_SEC + swapsUsed * SWAP_PENALTY_SEC
  );

  let stars: 1 | 2 | 3 = 1;
  if (
    cleanTime <= level.parTimeSec &&
    deaths <= level.parDeaths &&
    swapsUsed <= level.parSwaps
  ) {
    stars = 3;
  } else if (
    cleanTime <= level.parTimeSec * 1.65 &&
    deaths <= level.parDeaths + 3
  ) {
    stars = 2;
  }

  return {
    timeSec: cleanTime,
    deaths,
    swapsUsed,
    totalScore,
    stars,
  };
}

export function formatDurationMMSS(timeSec: number): string {
  const total = Math.max(0, Math.floor(timeSec));
  const mins = String(Math.floor(total / 60)).padStart(2, "0");
  const secs = String(total % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function buildDailyShareString(
  dateKey: string,
  timeSec: number,
  deaths: number,
  stars: 1 | 2 | 3
): string {
  const starIcons = "★".repeat(stars) + "☆".repeat(3 - stars);
  return `Halfsight ${dateKey} | ${formatDurationMMSS(timeSec)} | ${deaths} ${
    deaths === 1 ? "death" : "deaths"
  } | ${starIcons}`;
}
