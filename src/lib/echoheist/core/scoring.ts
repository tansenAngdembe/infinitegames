import {
  FIXED_HZ,
  type CatchAnalysis,
  type EchoState,
  type ScoreBreakdown,
  type VaultGrid,
} from "./types";

export const LOOT_POINTS = 100;
export const ROUND_SURVIVED_POINTS = 250;
export const NO_POWERUP_ROUND_BONUS = 150;
export const MAX_TIME_BONUS_PER_ROUND = 200;

/**
 * Pure score formula:
 * Score = loot * 100 + roundsSurvived * 250 + timeBonus + noPowerUpBonus
 */
export function calculateScoreBreakdown(params: {
  totalLootCollected: number;
  roundsSurvived: number;
  accumulatedTimeBonus: number;
  accumulatedNoPowerUpBonus: number;
}): ScoreBreakdown {
  const lootScore = params.totalLootCollected * LOOT_POINTS;
  const roundsScore = params.roundsSurvived * ROUND_SURVIVED_POINTS;
  const timeBonus = Math.max(0, Math.round(params.accumulatedTimeBonus));
  const noPowerUpBonus = Math.max(
    0,
    Math.round(params.accumulatedNoPowerUpBonus)
  );
  return {
    lootScore,
    roundsScore,
    timeBonus,
    noPowerUpBonus,
    totalScore: lootScore + roundsScore + timeBonus + noPowerUpBonus,
  };
}

/** Computes time bonus for clearing a round faster than par time */
export function calculateRoundTimeBonus(
  roundTicks: number,
  parTicks: number
): number {
  if (roundTicks >= parTicks) return 0;
  const ratio = (parTicks - roundTicks) / Math.max(1, parTicks);
  return Math.round(ratio * MAX_TIME_BONUS_PER_ROUND);
}

export function getComboLabelKey(comboCount: number): string {
  if (comboCount >= 4) return "combo.mastermind";
  if (comboCount === 3) return "combo.ghostly";
  if (comboCount === 2) return "combo.slick";
  return "combo.loot";
}

/**
 * Picks a plain-language tactical hint explaining how to avoid the catch next time.
 */
export function selectCatchHintKey(params: {
  vault: VaultGrid;
  playerX: number;
  playerY: number;
  playerSneaking: boolean;
  heldPowerUp: "smoke" | "decoy" | "phase" | null;
  catcher: EchoState;
  reason: "vision" | "touch";
}): CatchAnalysis["hintKey"] {
  const { playerX, playerY, playerSneaking, heldPowerUp, catcher, reason } =
    params;

  if (heldPowerUp === "smoke") return "hint.use_smoke";
  if (heldPowerUp === "decoy") return "hint.use_decoy";
  if (heldPowerUp === "phase") return "hint.use_phase";

  if (reason === "touch") {
    return "hint.keep_distance";
  }

  if (!playerSneaking) {
    // Recommend wall direction opposite to echo
    const dx = catcher.x - playerX;
    const dy = catcher.y - playerY;
    if (Math.abs(dx) > Math.abs(dy)) {
      return dx > 0 ? "hint.wall_west" : "hint.wall_east";
    }
    return dy > 0 ? "hint.wall_north" : "hint.wall_south";
  }

  const dx = catcher.x - playerX;
  const dy = catcher.y - playerY;
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx > 0 ? "hint.wall_west" : "hint.wall_east";
  }
  return dy > 0 ? "hint.wall_north" : "hint.wall_south";
}

export function formatTimerSeconds(ticks: number): string {
  const totalSec = Math.max(0, ticks / FIXED_HZ);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((totalSec * 10) % 10);
  return mins > 0
    ? `${mins}:${String(secs).padStart(2, "0")}.${tenths}`
    : `${secs}.${tenths}s`;
}
