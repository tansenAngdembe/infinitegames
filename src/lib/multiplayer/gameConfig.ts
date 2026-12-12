/**
 * Shared authoritative configuration for:
 * - 5 Selectable Difficulty Levels (Beginner -> Expert)
 * - 2 Game Modes (Classic Mode & Fire Flame Mode)
 * - 8 Random Country-Themed 3D Environments
 * - 3-Life System constants
 *
 * Pure TypeScript (no DOM/Three.js imports) so both Next.js frontend
 * and persistent Node.js multiplayer backend share identical rules.
 */

export type FlappyLevelId = 1 | 2 | 3 | 4 | 5;
export type FlappyGameMode = "classic" | "fire";

export type CountryEnvironmentId =
  | "china"
  | "japan"
  | "egypt"
  | "nepal"
  | "india"
  | "greece"
  | "brazil"
  | "norway";

export const INITIAL_LIVES = 3;
export const RECOVERY_INVULN_MS = 1800;

export const FLAPPY_LEVEL_IDS: readonly FlappyLevelId[] = [1, 2, 3, 4, 5];
export const FLAPPY_GAME_MODES: readonly FlappyGameMode[] = ["classic", "fire"];
export const COUNTRY_ENVIRONMENT_IDS: readonly CountryEnvironmentId[] = [
  "china",
  "japan",
  "egypt",
  "nepal",
  "india",
  "greece",
  "brazil",
  "norway",
];

export interface FlappyLevelConfig {
  id: FlappyLevelId;
  name: string;
  difficultyLabel: string;
  shortDescription: string;
  previewTag: string;
  accentHex: string;
  /** Base horizontal obstacle speed (px/s) */
  baseScrollSpeed: number;
  /** Cap horizontal obstacle speed after progression (px/s) */
  maxScrollSpeed: number;
  /** Gentle speed ramp per elapsed second */
  speedRampPerSec: number;
  /** Ordinary obstacle vertical safe gap (px) */
  baseGapHeight: number;
  /** Minimum ordinary obstacle gap after progression (px) */
  minGapHeight: number;
  /** Extra vertical safe passage added to fire obstacles (px) */
  fireExtraGap: number;
  /** Horizontal distance between consecutive pillars (px) */
  pillarSpacing: number;
  /** Maximum vertical jump between consecutive gap centers (px) for guaranteed playability */
  maxVerticalStep: number;
  /** Probability [0..1] that an obstacle smoothly oscillates vertically */
  movingChance: number;
  /** Vertical oscillation amplitude (px) for moving obstacles */
  moveAmplitude: number;
  /** Vertical oscillation frequency (rad/s) for moving obstacles */
  moveFrequency: number;
  /** Probability [0..1] of a fire obstacle when Fire Flame Mode is active */
  fireModeChance: number;
  /** Human-readable fire note for Fire Flame Mode */
  fireNote: string;
}

export const FLAPPY_LEVELS: readonly FlappyLevelConfig[] = [
  {
    id: 1,
    name: "Level 1",
    difficultyLabel: "Beginner",
    shortDescription:
      "Wide gaps, relaxed speed, and steady poles. Ideal for learning the rhythm.",
    previewTag: "Calm Skies",
    accentHex: "#2F855A",
    baseScrollSpeed: 132,
    maxScrollSpeed: 150,
    speedRampPerSec: 0.45,
    baseGapHeight: 176,
    minGapHeight: 164,
    fireExtraGap: 30,
    pillarSpacing: 276,
    maxVerticalStep: 78,
    movingChance: 0,
    moveAmplitude: 0,
    moveFrequency: 0,
    fireModeChance: 0, // Level 1 strictly has NO fire obstacles
    fireNote: "No fire obstacles",
  },
  {
    id: 2,
    name: "Level 2",
    difficultyLabel: "Easy",
    shortDescription:
      "Moderate flight pace with varied pole heights while staying comfortable.",
    previewTag: "Breezy Flight",
    accentHex: "#2B6CB0",
    baseScrollSpeed: 150,
    maxScrollSpeed: 174,
    speedRampPerSec: 0.65,
    baseGapHeight: 160,
    minGapHeight: 148,
    fireExtraGap: 32,
    pillarSpacing: 256,
    maxVerticalStep: 98,
    movingChance: 0,
    moveAmplitude: 0,
    moveFrequency: 0,
    fireModeChance: 0.22, // Very occasional fire introduction
    fireNote: "Very occasional fire",
  },
  {
    id: 3,
    name: "Level 3",
    difficultyLabel: "Medium",
    shortDescription:
      "Narrower passages and occasional gently moving obstacles that test timing.",
    previewTag: "Shifting Winds",
    accentHex: "#B7791F",
    baseScrollSpeed: 166,
    maxScrollSpeed: 194,
    speedRampPerSec: 0.85,
    baseGapHeight: 148,
    minGapHeight: 136,
    fireExtraGap: 32,
    pillarSpacing: 240,
    maxVerticalStep: 112,
    movingChance: 0.28,
    moveAmplitude: 24,
    moveFrequency: 1.15,
    fireModeChance: 0.38, // Occasional fire obstacles
    fireNote: "Occasional fire",
  },
  {
    id: 4,
    name: "Level 4",
    difficultyLabel: "Hard",
    shortDescription:
      "Tighter fair gaps, dynamic moving patterns, and quicker reactions.",
    previewTag: "High Altitude",
    accentHex: "#C05621",
    baseScrollSpeed: 182,
    maxScrollSpeed: 214,
    speedRampPerSec: 1.0,
    baseGapHeight: 138,
    minGapHeight: 128,
    fireExtraGap: 34,
    pillarSpacing: 228,
    maxVerticalStep: 122,
    movingChance: 0.42,
    moveAmplitude: 30,
    moveFrequency: 1.35,
    fireModeChance: 0.56, // More frequent fire obstacles
    fireNote: "Frequent fire",
  },
  {
    id: 5,
    name: "Level 5",
    difficultyLabel: "Expert",
    shortDescription:
      "Intense multi-pattern courses and frequent flame rims — always fair and passable.",
    previewTag: "Master Trial",
    accentHex: "#9B2C2C",
    baseScrollSpeed: 196,
    maxScrollSpeed: 230,
    speedRampPerSec: 1.15,
    baseGapHeight: 130,
    minGapHeight: 122,
    fireExtraGap: 36,
    pillarSpacing: 220,
    maxVerticalStep: 128,
    movingChance: 0.52,
    moveAmplitude: 34,
    moveFrequency: 1.5,
    fireModeChance: 0.74, // Challenging fire obstacle patterns
    fireNote: "Challenging fire patterns",
  },
];

export const LEVELS_BY_ID: Record<FlappyLevelId, FlappyLevelConfig> =
  FLAPPY_LEVELS.reduce(
    (acc, lvl) => {
      acc[lvl.id] = lvl;
      return acc;
    },
    {} as Record<FlappyLevelId, FlappyLevelConfig>
  );

export function isValidLevelId(value: unknown): value is FlappyLevelId {
  return (
    typeof value === "number" &&
    (value === 1 || value === 2 || value === 3 || value === 4 || value === 5)
  );
}

export function isValidGameMode(value: unknown): value is FlappyGameMode {
  return value === "classic" || value === "fire";
}

export interface CountryEnvironmentSpec {
  id: CountryEnvironmentId;
  country: string;
  title: string;
  subtitle: string;
  skyHex: string;
  skyTopHex: string;
  groundHex: string;
  turfHex: string;
  pillarHex: string;
  capHex: string;
  accentHex: string;
  flameTintHex: string;
  isNight: boolean;
}

export const COUNTRY_ENVIRONMENTS: readonly CountryEnvironmentSpec[] = [
  {
    id: "china",
    country: "China",
    title: "Dragon Temple",
    subtitle: "Red & gold temple gates, glowing lanterns, and misty peaks",
    skyHex: "#F4E1CA",
    skyTopHex: "#DFB892",
    groundHex: "#C7A889",
    turfHex: "#A63A32",
    pillarHex: "#B5312A",
    capHex: "#D9A441",
    accentHex: "#E0B34A",
    flameTintHex: "#FF6B2B",
    isNight: false,
  },
  {
    id: "japan",
    country: "Japan",
    title: "Sakura Garden",
    subtitle: "Cherry blossoms, vermilion bridges, and falling petals",
    skyHex: "#FAE8EE",
    skyTopHex: "#EAC6D6",
    groundHex: "#D4C6B4",
    turfHex: "#7CA978",
    pillarHex: "#C7463A",
    capHex: "#3C383B",
    accentHex: "#F4A6BE",
    flameTintHex: "#FF7844",
    isNight: false,
  },
  {
    id: "egypt",
    country: "Egypt",
    title: "Ancient Desert",
    subtitle: "Monumental pyramids, sun-baked sandstone, and warm desert air",
    skyHex: "#F8E3B8",
    skyTopHex: "#E5BA7A",
    groundHex: "#DFBD82",
    turfHex: "#C99F5A",
    pillarHex: "#C8A46B",
    capHex: "#9F7B42",
    accentHex: "#D89B3C",
    flameTintHex: "#FF8429",
    isNight: false,
  },
  {
    id: "nepal",
    country: "Nepal",
    title: "Himalayan Valley",
    subtitle: "Snow-covered peaks, pagoda roofs, and fluttering prayer flags",
    skyHex: "#D8EBF8",
    skyTopHex: "#9BC4E6",
    groundHex: "#BCC8D4",
    turfHex: "#EEF4F8",
    pillarHex: "#6D564A",
    capHex: "#C89B4B",
    accentHex: "#3A7BB8",
    flameTintHex: "#FF7538",
    isNight: false,
  },
  {
    id: "india",
    country: "India",
    title: "Royal Palace",
    subtitle: "Ornate sandstone domes, warm sunset glow, and gilded arches",
    skyHex: "#FBD9BD",
    skyTopHex: "#EB9F7A",
    groundHex: "#D7A984",
    turfHex: "#B87A56",
    pillarHex: "#D38452",
    capHex: "#2F8A8C",
    accentHex: "#E9B44C",
    flameTintHex: "#FF6F31",
    isNight: false,
  },
  {
    id: "greece",
    country: "Greece",
    title: "Ancient Island",
    subtitle: "Fluted marble columns, white villas, and sunlit Aegean blue",
    skyHex: "#CFEAFF",
    skyTopHex: "#87C5F5",
    groundHex: "#E4DFD3",
    turfHex: "#2E7AC0",
    pillarHex: "#ECE8DF",
    capHex: "#2B6EB5",
    accentHex: "#3988D1",
    flameTintHex: "#FF8533",
    isNight: false,
  },
  {
    id: "brazil",
    country: "Brazil",
    title: "Tropical Jungle",
    subtitle: "Lush rainforest canopy, cascading waterfalls, and timber poles",
    skyHex: "#D4F0E2",
    skyTopHex: "#8FD3B6",
    groundHex: "#7A5B3E",
    turfHex: "#3E8E5A",
    pillarHex: "#7E5636",
    capHex: "#397D4F",
    accentHex: "#E5B93A",
    flameTintHex: "#FF7B2E",
    isNight: false,
  },
  {
    id: "norway",
    country: "Norway",
    title: "Northern Lights",
    subtitle: "Aurora borealis ribbons, snowy pines, and sculpted ice columns",
    skyHex: "#1A2B45",
    skyTopHex: "#0E1A2E",
    groundHex: "#9CB4CC",
    turfHex: "#DCEAF7",
    pillarHex: "#7EC2E3",
    capHex: "#D6F0FF",
    accentHex: "#48DFAA",
    flameTintHex: "#FF7A33",
    isNight: true,
  },
];

export const ENVIRONMENTS_BY_ID: Record<
  CountryEnvironmentId,
  CountryEnvironmentSpec
> = COUNTRY_ENVIRONMENTS.reduce(
  (acc, env) => {
    acc[env.id] = env;
    return acc;
  },
  {} as Record<CountryEnvironmentId, CountryEnvironmentSpec>
);

export function isValidEnvironmentId(
  value: unknown
): value is CountryEnvironmentId {
  return (
    typeof value === "string" &&
    (COUNTRY_ENVIRONMENT_IDS as readonly string[]).includes(value)
  );
}

/**
 * Picks a random country environment while avoiding immediate repetition
 * of `previousId` whenever possible.
 */
export function pickRandomEnvironment(
  previousId?: CountryEnvironmentId | null,
  rng: () => number = Math.random
): CountryEnvironmentId {
  const candidates = previousId
    ? COUNTRY_ENVIRONMENT_IDS.filter((id) => id !== previousId)
    : COUNTRY_ENVIRONMENT_IDS;
  const idx = Math.floor(rng() * candidates.length) % candidates.length;
  return candidates[Math.max(0, idx)];
}
