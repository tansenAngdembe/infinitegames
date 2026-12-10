import type { ProgressionState } from "./core/scoring";

const STORAGE_KEY = "playgrid_shadow_puzzle_3d_v1";

export type ShadowQuality = "auto" | "high" | "low";

export interface ShadowPuzzleSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  quality: ShadowQuality;
  showShadowGuide: boolean;
}

export interface ShadowPuzzleSaveData {
  version: 1;
  lastLevelIndex: number;
  progression: ProgressionState;
  settings: ShadowPuzzleSettings;
}

export function getDefaultShadowSave(): ShadowPuzzleSaveData {
  return {
    version: 1,
    lastLevelIndex: 1,
    progression: {
      unlockedCount: 1,
      records: {},
    },
    settings: {
      musicVolume: 0.45,
      sfxVolume: 0.72,
      muted: false,
      quality: "auto",
      showShadowGuide: true,
    },
  };
}

export function loadShadowSave(): ShadowPuzzleSaveData {
  if (typeof window === "undefined") return getDefaultShadowSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultShadowSave();
    const parsed = JSON.parse(raw) as Partial<ShadowPuzzleSaveData>;
    const defaults = getDefaultShadowSave();
    return {
      version: 1,
      lastLevelIndex:
        typeof parsed.lastLevelIndex === "number" && parsed.lastLevelIndex >= 1
          ? Math.min(30, Math.round(parsed.lastLevelIndex))
          : 1,
      progression: {
        unlockedCount: Math.max(
          1,
          Math.min(30, parsed.progression?.unlockedCount ?? 1)
        ),
        records:
          parsed.progression?.records &&
          typeof parsed.progression.records === "object"
            ? { ...parsed.progression.records }
            : {},
      },
      settings: {
        ...defaults.settings,
        ...(parsed.settings && typeof parsed.settings === "object"
          ? parsed.settings
          : {}),
      },
    };
  } catch {
    return getDefaultShadowSave();
  }
}

export function persistShadowSave(data: ShadowPuzzleSaveData): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
