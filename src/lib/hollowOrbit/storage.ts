/**
 * Versioned localStorage persistence for Hollow Orbit (100% client-side, no backend).
 * Safely degrades if storage is blocked.
 */
import type { GhostRecording } from "./core";

const STORAGE_KEY = "playgrid_hollow_orbit_v1";

export type OrbitQuality = "low" | "medium" | "high" | "ultra";

export interface HollowOrbitSettings {
  muted: boolean;
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  quality: OrbitQuality;
  showArcPreview: boolean;
  showTimer: boolean;
  planetViewCamera: boolean;
  colorblindMode: boolean;
  reducedMotion: boolean;
  assistMode: boolean;
  audioCaptions: boolean;
  uiScale: number; // 0.9..1.2
}

export interface LevelProgressRecord {
  stars: 1 | 2 | 3;
  bestTimeSec: number;
  bestFlips: number;
  bestScore: number;
}

export interface DailyOrbitRecord {
  dateKey: string;
  stars: 1 | 2 | 3;
  bestTimeSec: number;
  bestFlips: number;
}

export interface HollowOrbitSaveData {
  version: 1;
  tutorialCompleted: boolean;
  lastLevelId: string;
  records: Record<string, LevelProgressRecord>;
  ghosts: Record<string, GhostRecording>;
  dailyBests: Record<string, DailyOrbitRecord>;
  endlessBestStreak: number;
  settings: HollowOrbitSettings;
}

export const DEFAULT_HOLLOW_ORBIT_SETTINGS: HollowOrbitSettings = {
  muted: false,
  masterVolume: 0.75,
  sfxVolume: 0.85,
  musicVolume: 0.45,
  quality: "high",
  showArcPreview: true,
  showTimer: true,
  planetViewCamera: false,
  colorblindMode: false,
  reducedMotion: false,
  assistMode: false,
  audioCaptions: true,
  uiScale: 1.0,
};

export function createDefaultHollowOrbitSave(): HollowOrbitSaveData {
  return {
    version: 1,
    tutorialCompleted: false,
    lastLevelId: "1-1",
    records: {},
    ghosts: {},
    dailyBests: {},
    endlessBestStreak: 0,
    settings: { ...DEFAULT_HOLLOW_ORBIT_SETTINGS },
  };
}

export function getTotalEarnedStars(
  records: Record<string, LevelProgressRecord>
): number {
  return Object.values(records).reduce((sum, r) => sum + (r?.stars ?? 0), 0);
}

export function loadHollowOrbitSave(): HollowOrbitSaveData {
  if (typeof window === "undefined") return createDefaultHollowOrbitSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultHollowOrbitSave();
    const parsed = JSON.parse(raw) as Partial<HollowOrbitSaveData>;
    const def = createDefaultHollowOrbitSave();
    return {
      version: 1,
      tutorialCompleted: Boolean(parsed.tutorialCompleted),
      lastLevelId:
        typeof parsed.lastLevelId === "string" && parsed.lastLevelId.length > 0
          ? parsed.lastLevelId
          : "1-1",
      records:
        parsed.records && typeof parsed.records === "object"
          ? parsed.records
          : {},
      ghosts:
        parsed.ghosts && typeof parsed.ghosts === "object" ? parsed.ghosts : {},
      dailyBests:
        parsed.dailyBests && typeof parsed.dailyBests === "object"
          ? parsed.dailyBests
          : {},
      endlessBestStreak: Math.max(0, Number(parsed.endlessBestStreak) || 0),
      settings: {
        ...def.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createDefaultHollowOrbitSave();
  }
}

export function persistHollowOrbitSave(save: HollowOrbitSaveData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / private mode errors
  }
}
