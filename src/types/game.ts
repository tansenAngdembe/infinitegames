export type GameCategory =
  | "Puzzle"
  | "Arcade"
  | "Brain Games"
  | "Classic Games"
  | "Casual Games";

export type GameSlug =
  | "snake"
  | "tic-tac-toe"
  | "2048"
  | "memory-match"
  | "rock-paper-scissors"
  | "brick-breaker"
  | "sudoku"
  | "sliding-puzzle"
  | "word-guess"
  | "flappy-game"
  | "echo-heist"
  | "shadow-puzzle"
  | "halfsight"
  | "hollow-orbit"
  | "lagstep"
  | "last-spark"
  | "crease"
  | "bounce-duel"
  | "bagh-chal";

export interface GameControl {
  input: string;
  action: string;
}

export interface GameFaqItem {
  question: string;
  answer: string;
}

export interface GameMeta {
  slug: GameSlug;
  title: string;
  shortTitle: string;
  tagline: string;
  shortDescription: string;
  category: GameCategory;
  tags: string[];
  popular: boolean;
  featured?: boolean;
  difficulty: "Easy" | "Medium" | "Variable";
  estimatedTime: string;
  scoreLabel: string;
  scoreUnit?: string;
  lowerScoreIsBetter?: boolean;
  accentColor: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  overview: string[];
  howToPlay: string[];
  controls: GameControl[];
  tips: string[];
  faq: GameFaqItem[];
  relatedSlugs: GameSlug[];
}

export interface RecentlyPlayedEntry {
  slug: GameSlug;
  playedAt: number;
  playCount: number;
}

export interface ArcadeStorageState {
  favorites: GameSlug[];
  recentlyPlayed: RecentlyPlayedEntry[];
  bestScores: Partial<Record<GameSlug, number>>;
}

export type AdPlacement =
  | "home-top"
  | "home-mid"
  | "game-top"
  | "game-bottom"
  | "catalog-mid";

export type AdFormat = "horizontal" | "rectangle" | "auto";
