export interface BaghChalSettings {
  quality: "low" | "medium" | "high";
  muted: boolean;
  sfxVolume: number;
  topDownView: boolean;
}

export interface BaghChalSaveData {
  version: 1;
  completedLevels: Record<number, { completed: boolean; bestMoves: number }>;
  soloWinsTiger: number;
  soloWinsGoat: number;
  tutorialSeen: boolean;
  settings: BaghChalSettings;
}

const STORAGE_KEY = "baghchal_save_v1";

export const DEFAULT_BAGH_CHAL_SAVE: BaghChalSaveData = {
  version: 1,
  completedLevels: {},
  soloWinsTiger: 0,
  soloWinsGoat: 0,
  tutorialSeen: false,
  settings: {
    quality: "high",
    muted: false,
    sfxVolume: 0.75,
    topDownView: false,
  },
};

export function loadBaghChalSave(): BaghChalSaveData {
  if (typeof window === "undefined") return DEFAULT_BAGH_CHAL_SAVE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BAGH_CHAL_SAVE;
    const parsed = JSON.parse(raw) as Partial<BaghChalSaveData>;
    return {
      ...DEFAULT_BAGH_CHAL_SAVE,
      ...parsed,
      completedLevels: parsed.completedLevels ?? {},
      settings: {
        ...DEFAULT_BAGH_CHAL_SAVE.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return DEFAULT_BAGH_CHAL_SAVE;
  }
}

export function writeBaghChalSave(data: BaghChalSaveData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}
