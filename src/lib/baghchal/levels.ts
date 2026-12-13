import type { BaghChalAiDifficulty } from "./ai";

export interface BaghChalLevelDef {
  id: number;
  name: string;
  subtitle: string;
  difficulty: BaghChalAiDifficulty;
  objective: string;
  woodColor: string;
  borderColor: string;
  grooveColor: string;
  platformColor: string;
  bgColor: string;
  ambientTint: string;
}

export const BAGH_CHAL_LEVELS: readonly BaghChalLevelDef[] = [
  {
    id: 1,
    name: "Beginner Village",
    subtitle: "Warm Terracotta Courtyard",
    difficulty: "easy",
    objective: "Learn legal moves, goat placements, and your first tiger capture.",
    woodColor: "#6B4423",
    borderColor: "#A66A38",
    grooveColor: "#2C180B",
    platformColor: "#3D2B1F",
    bgColor: "#1F1510",
    ambientTint: "#FDE68A",
  },
  {
    id: 2,
    name: "Forest Challenge",
    subtitle: "Chitwan Teak Clearing",
    difficulty: "easy",
    objective: "Defend vulnerable goats and control the central diagonal lines.",
    woodColor: "#5C3A21",
    borderColor: "#8C5A32",
    grooveColor: "#241409",
    platformColor: "#283629",
    bgColor: "#111C15",
    ambientTint: "#D9F99D",
  },
  {
    id: 3,
    name: "Mountain Strategy",
    subtitle: "Himalayan Stone Terrace",
    difficulty: "medium",
    objective: "Outthink a tactical opponent looking several moves ahead.",
    woodColor: "#583B28",
    borderColor: "#9A7452",
    grooveColor: "#23160E",
    platformColor: "#3A424D",
    bgColor: "#141A24",
    ambientTint: "#BAE6FD",
  },
  {
    id: 4,
    name: "Royal Bagh-Chal",
    subtitle: "Patan Durbar Carved Ebony",
    difficulty: "hard",
    objective: "Break through royal goat formations against Alpha-Beta strategy.",
    woodColor: "#3D2618",
    borderColor: "#C89D54",
    grooveColor: "#170D08",
    platformColor: "#382421",
    bgColor: "#1B1110",
    ambientTint: "#FED7AA",
  },
  {
    id: 5,
    name: "Master of Tigers",
    subtitle: "Sacred Temple Rosewood & Gold",
    difficulty: "expert",
    objective: "Conquer the iterative-deepening Grandmaster engine.",
    woodColor: "#4A1E1B",
    borderColor: "#EAB308",
    grooveColor: "#1A0908",
    platformColor: "#291821",
    bgColor: "#120A10",
    ambientTint: "#FEF08A",
  },
] as const;

export function getBaghChalLevel(id: number): BaghChalLevelDef {
  return BAGH_CHAL_LEVELS.find((l) => l.id === id) ?? BAGH_CHAL_LEVELS[0];
}
