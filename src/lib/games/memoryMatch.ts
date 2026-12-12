export type MemoryDifficulty = "easy" | "medium" | "hard";

export interface MemoryCard {
  id: string;
  symbolKey: string;
  label: string;
  color: string;
  bgTint: string;
  isFlipped: boolean;
  isMatched: boolean;
}

export interface MemoryDifficultyConfig {
  label: string;
  pairs: number;
  colsClass: string;
}

export const MEMORY_CONFIGS: Record<MemoryDifficulty, MemoryDifficultyConfig> = {
  easy: {
    label: "Easy (4×3)",
    pairs: 6,
    colsClass: "grid-cols-3 sm:grid-cols-4",
  },
  medium: {
    label: "Medium (4×4)",
    pairs: 8,
    colsClass: "grid-cols-4",
  },
  hard: {
    label: "Hard (6×4)",
    pairs: 12,
    colsClass: "grid-cols-4 sm:grid-cols-6",
  },
};

export interface SymbolSpec {
  key: string;
  label: string;
  color: string;
  bgTint: string;
}

export const MEMORY_SYMBOLS: SymbolSpec[] = [
  { key: "anchor", label: "Anchor", color: "#3A5A8C", bgTint: "#EDF2FA" },
  { key: "compass", label: "Compass", color: "#2F7D57", bgTint: "#ECF6F0" },
  { key: "sun", label: "Sun", color: "#C2782E", bgTint: "#FDF4E7" },
  { key: "moon", label: "Moon", color: "#5C5B9E", bgTint: "#F1F1FA" },
  { key: "feather", label: "Feather", color: "#3D7A8A", bgTint: "#EDF5F7" },
  { key: "flame", label: "Flame", color: "#C44545", bgTint: "#FDEEEE" },
  { key: "leaf", label: "Leaf", color: "#4E7A47", bgTint: "#EFF6EE" },
  { key: "gem", label: "Gem", color: "#8B5A8C", bgTint: "#F7EFF8" },
  { key: "bell", label: "Bell", color: "#A67C2E", bgTint: "#FAF5E8" },
  { key: "umbrella", label: "Umbrella", color: "#446D96", bgTint: "#EEF4FA" },
  { key: "mountain", label: "Mountain", color: "#5E6D7A", bgTint: "#EFF2F5" },
  { key: "music", label: "Music", color: "#9C5268", bgTint: "#F9EFF2" },
];

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createMemoryDeck(difficulty: MemoryDifficulty): MemoryCard[] {
  const { pairs } = MEMORY_CONFIGS[difficulty];
  const selected = shuffleArray(MEMORY_SYMBOLS).slice(0, pairs);
  const deck: MemoryCard[] = [];

  selected.forEach((sym) => {
    deck.push({
      id: `${sym.key}-a`,
      symbolKey: sym.key,
      label: sym.label,
      color: sym.color,
      bgTint: sym.bgTint,
      isFlipped: false,
      isMatched: false,
    });
    deck.push({
      id: `${sym.key}-b`,
      symbolKey: sym.key,
      label: sym.label,
      color: sym.color,
      bgTint: sym.bgTint,
      isFlipped: false,
      isMatched: false,
    });
  });

  return shuffleArray(deck);
}
