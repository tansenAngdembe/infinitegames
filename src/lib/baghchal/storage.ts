export interface BaghChalSettings {
  quality: "low" | "medium" | "high";
  muted: boolean;
  masterVolume: number;
  movementVolume: number;
  captureVolume: number;
  /** Legacy field preserved for backward compatibility */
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
    masterVolume: 0.8,
    movementVolume: 0.78,
    captureVolume: 0.85,
    sfxVolume: 0.8,
    topDownView: false,
  },
};

export function loadBaghChalSave(): BaghChalSaveData {
  if (typeof window === "undefined") return DEFAULT_BAGH_CHAL_SAVE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BAGH_CHAL_SAVE;
    const parsed = JSON.parse(raw) as Partial<BaghChalSaveData>;
    const ps = (parsed.settings ?? {}) as Partial<BaghChalSettings>;
    const legacyMaster =
      typeof ps.masterVolume === "number"
        ? ps.masterVolume
        : typeof ps.sfxVolume === "number"
          ? ps.sfxVolume
          : DEFAULT_BAGH_CHAL_SAVE.settings.masterVolume;

    return {
      ...DEFAULT_BAGH_CHAL_SAVE,
      ...parsed,
      completedLevels: parsed.completedLevels ?? {},
      settings: {
        ...DEFAULT_BAGH_CHAL_SAVE.settings,
        ...ps,
        masterVolume: legacyMaster,
        sfxVolume: legacyMaster,
        movementVolume:
          typeof ps.movementVolume === "number"
            ? ps.movementVolume
            : DEFAULT_BAGH_CHAL_SAVE.settings.movementVolume,
        captureVolume:
          typeof ps.captureVolume === "number"
            ? ps.captureVolume
            : DEFAULT_BAGH_CHAL_SAVE.settings.captureVolume,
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
