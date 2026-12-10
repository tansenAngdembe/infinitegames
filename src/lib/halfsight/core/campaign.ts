/**
 * 12-level Solo Campaign + Endless mode tier helper for Halfsight.
 */
import { generateLevel } from "./generator";
import type { DifficultyTier, LevelDef } from "./types";

export interface CampaignEntry {
  index: number; // 1..12
  name: string;
  tier: DifficultyTier;
  seed: number;
  subtitle: string;
}

export const CAMPAIGN_ENTRIES: readonly CampaignEntry[] = [
  { index: 1, name: "Blind Threshold", tier: "small", seed: 202601, subtitle: "First dual-lens corridor" },
  { index: 2, name: "Glass Corridor", tier: "small", seed: 202602, subtitle: "Spikes behind invisible walls" },
  { index: 3, name: "Split Reality", tier: "small", seed: 202603, subtitle: "Lasers & narrow turns" },
  { index: 4, name: "False Floor", tier: "small", seed: 202604, subtitle: "Collapsing tiles & pits" },
  { index: 5, name: "Twin Vault", tier: "medium", seed: 202605, subtitle: "First medium sector" },
  { index: 6, name: "Crimson Sweep", tier: "medium", seed: 202606, subtitle: "Rail sweepers in tight halls" },
  { index: 7, name: "Shifting Masonry", tier: "medium", seed: 202607, subtitle: "Moving walls meet lasers" },
  { index: 8, name: "Echoed Steps", tier: "medium", seed: 202608, subtitle: "Two checkpoints, deep maze" },
  { index: 9, name: "Obsidian Grid", tier: "large", seed: 202609, subtitle: "First large sector" },
  { index: 10, name: "Phantom Crossing", tier: "large", seed: 202610, subtitle: "High hazard density" },
  { index: 11, name: "Mirage Sanctum", tier: "large", seed: 202611, subtitle: "Manage Flicker charges wisely" },
  { index: 12, name: "The Halfsight Core", tier: "large", seed: 202612, subtitle: "Final gauntlet of memory & nerve" },
];

export function getCampaignLevel(index: number): LevelDef {
  const clamped = Math.max(1, Math.min(CAMPAIGN_ENTRIES.length, index));
  const entry = CAMPAIGN_ENTRIES[clamped - 1]!;
  const lvl = generateLevel(entry.seed, entry.tier, `Level ${entry.index} · ${entry.name}`);
  return {
    ...lvl,
    id: `campaign-${entry.index}`,
    subtitle: entry.subtitle,
  };
}

/** Endless mode escalates difficulty tier every 3 floors (1-3 small, 4-6 medium, 7+ large). */
export function getEndlessLevel(floor: number, baseSeed = 77000): LevelDef {
  const tier: DifficultyTier =
    floor <= 3 ? "small" : floor <= 6 ? "medium" : "large";
  const seed = (baseSeed + floor * 7919) >>> 0;
  const lvl = generateLevel(seed, tier, `Endless Floor ${floor}`);
  return {
    ...lvl,
    id: `endless-${floor}`,
    subtitle: `Tier: ${tier.toUpperCase()} · Floor ${floor}`,
  };
}
