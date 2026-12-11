/**
 * Deterministic 1-3 star scoring and shareable result string formatting.
 */
import type { ExplorerSimState, LevelDef, StarResult } from "./types";

export function calculateStarResult(
  level: LevelDef,
  state: ExplorerSimState
): StarResult {
  const reachedExit = state.status === "won";
  const seedsCollected = state.collectedSeedIds.length;
  const totalSeeds = level.seeds.length;
  const allSeeds = totalSeeds === 0 || seedsCollected >= totalSeeds;
  const withinPar =
    state.flipsUsed <= level.parFlips && state.elapsedSec <= level.parTimeSec;

  let stars: 1 | 2 | 3 = 1;
  if (reachedExit && allSeeds && withinPar) {
    stars = 3;
  } else if (reachedExit && allSeeds) {
    stars = 2;
  }

  const timeBonus = Math.max(0, Math.round((level.parTimeSec - state.elapsedSec) * 15));
  const seedBonus = seedsCollected * 150;
  const perfectBonus = state.perfectLandings * 100;
  const flipBonus = Math.max(0, (level.parFlips - state.flipsUsed) * 80);
  const score = (reachedExit ? 500 : 0) + timeBonus + seedBonus + perfectBonus + flipBonus;

  return {
    stars,
    reachedExit,
    allSeeds,
    withinPar,
    timeSec: Number(state.elapsedSec.toFixed(2)),
    flipsUsed: state.flipsUsed,
    seedsCollected,
    totalSeeds,
    perfectLandings: state.perfectLandings,
    score,
  };
}

export function buildShareResultText(
  level: LevelDef,
  result: StarResult,
  pageUrl: string
): string {
  const starWord = result.stars === 1 ? "star" : "stars";
  const flipWord = result.flipsUsed === 1 ? "flip" : "flips";
  return `Hollow Orbit, World ${level.worldIndex}-${level.levelNumber}, ${result.stars} ${starWord}, ${result.flipsUsed} ${flipWord}. Can you beat it? ${pageUrl}`;
}

export function getFailExplanation(reason: ExplorerSimState["failReason"]): {
  title: string;
  hint: string;
} {
  switch (reason) {
    case "sun-heat":
      return {
        title: "Too close to the sun",
        hint: "Steer left or right mid-air (A/D) to curve wide around the glowing heat halo.",
      };
    case "rock-hit":
      return {
        title: "Hit a drifting rock",
        hint: "Watch the rock orbit for a beat before pressing Space to flip cleanly past it.",
      };
    case "hazard-patch":
      return {
        title: "Landed on an unsafe patch",
        hint: "Wait until the landing marker turns green before committing to your flip.",
      };
    case "hard-landing":
    default:
      return {
        title: "Too fast on landing",
        hint: "Steer smoothly along the curve or tap Space near the shell to soften your touchdown.",
      };
  }
}
