import type { BallId } from "./characters";

export interface BounceDuelSettings {
  quality: "low" | "medium" | "high";
  reducedMotion: boolean;
  calmMode: boolean;
  colorblind: boolean;
  captions: boolean;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
}

export interface ReplayRecord {
  id: string;
  label: string;
  shareCode: string;
  winnerName: string;
  createdAt: number;
}

export interface BounceDuelSaveData {
  version: 1;
  guessPoints: number;
  guessStreak: number;
  bestGuessStreak: number;
  totalGuesses: number;
  correctGuesses: number;
  dailyPicks: Record<string, { picked: BallId; winner: BallId; correct: boolean; duelNumber: number }>;
  soloWins: number;
  bestSurvivalWave: number;
  selectedBall: BallId;
  tutorialSeen: boolean;
  replays: ReplayRecord[];
  settings: BounceDuelSettings;
}

const STORAGE_KEY = "bounceduel_save_v1";

export const DEFAULT_BOUNCE_DUEL_SAVE: BounceDuelSaveData = {
  version: 1,
  guessPoints: 0,
  guessStreak: 0,
  bestGuessStreak: 0,
  totalGuesses: 0,
  correctGuesses: 0,
  dailyPicks: {},
  soloWins: 0,
  bestSurvivalWave: 0,
  selectedBall: "blue",
  tutorialSeen: false,
  replays: [],
  settings: {
    quality: "high",
    reducedMotion: false,
    calmMode: false,
    colorblind: false,
    captions: false,
    sfxVolume: 0.75,
    musicVolume: 0.35,
    muted: false,
  },
};

export function loadBounceDuelSave(): BounceDuelSaveData {
  if (typeof window === "undefined") return DEFAULT_BOUNCE_DUEL_SAVE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BOUNCE_DUEL_SAVE;
    const parsed = JSON.parse(raw) as Partial<BounceDuelSaveData>;
    return {
      ...DEFAULT_BOUNCE_DUEL_SAVE,
      ...parsed,
      settings: {
        ...DEFAULT_BOUNCE_DUEL_SAVE.settings,
        ...(parsed.settings ?? {}),
      },
      dailyPicks: parsed.dailyPicks ?? {},
      replays: Array.isArray(parsed.replays) ? parsed.replays.slice(0, 10) : [],
    };
  } catch {
    return DEFAULT_BOUNCE_DUEL_SAVE;
  }
}

export function writeBounceDuelSave(data: BounceDuelSaveData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}
