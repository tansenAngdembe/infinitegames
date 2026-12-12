import type { CreaseCharacterId } from "./characters";

const STORAGE_KEY = "crease_save_v1";

export interface CreaseLevelRecord {
  completed: boolean;
  stars: number;
  bestFolds: number;
}

export interface CreaseSaveData {
  version: 1;
  selectedCharacter: CreaseCharacterId;
  tutorialCompleted: boolean;
  levels: Record<number, CreaseLevelRecord>;
  dailyCompletedDates: Record<string, { folds: number; stars: number }>;
  endlessBestStreak: number;
  settings: {
    muted: boolean;
    musicVolume: number;
    sfxVolume: number;
    colorblind: boolean;
    reducedMotion: boolean;
    quality: "low" | "medium" | "high";
  };
}

export function defaultCreaseSave(): CreaseSaveData {
  return {
    version: 1,
    selectedCharacter: "ink",
    tutorialCompleted: false,
    levels: {},
    dailyCompletedDates: {},
    endlessBestStreak: 0,
    settings: {
      muted: false,
      musicVolume: 0.4,
      sfxVolume: 0.7,
      colorblind: false,
      reducedMotion: false,
      quality: "high",
    },
  };
}

export function loadCreaseSave(): CreaseSaveData {
  if (typeof window === "undefined") return defaultCreaseSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultCreaseSave();
    const parsed = JSON.parse(raw) as Partial<CreaseSaveData>;
    if (parsed.version !== 1) return defaultCreaseSave();
    const def = defaultCreaseSave();
    return {
      ...def,
      ...parsed,
      levels: parsed.levels ?? {},
      dailyCompletedDates: parsed.dailyCompletedDates ?? {},
      settings: { ...def.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return defaultCreaseSave();
  }
}

export function writeCreaseSave(data: CreaseSaveData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

export function getTotalCreaseStars(save: CreaseSaveData): number {
  return Object.values(save.levels).reduce((sum, r) => sum + (r.stars || 0), 0);
}
