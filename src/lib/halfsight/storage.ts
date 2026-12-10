/**
 * Versioned localStorage persistence for Halfsight (no backend/database).
 * Safely degrades if storage is blocked.
 */
import type { ScoreBreakdown } from "./core";

const STORAGE_KEY = "playgrid_halfsight_v1";

export type HalfsightQuality = "low" | "medium" | "high" | "ultra";

export interface HalfsightSettings {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  mouseSensitivity: number; // 0.4..2.0
  fov: number; // 55..85
  quality: HalfsightQuality;
  resolutionScale: number; // 0.6..1.25
  shadowsEnabled: boolean;
  postProcessing: boolean;
  bloomEnabled: boolean;
  showFps: boolean;
  reduceEffects: boolean;
  invertY: boolean;
  colorblindPalette: boolean;
  reducedMotion: boolean;
  firstPerson: boolean;
}

export interface DailyRecord {
  dateKey: string;
  timeSec: number;
  deaths: number;
  swapsUsed: number;
  totalScore: number;
  stars: 1 | 2 | 3;
}

export interface HalfsightSaveData {
  version: 1;
  nickname: string;
  tutorialCompleted: boolean;
  unlockedCampaign: number; // 1..12
  endlessBestFloor: number;
  campaignBests: Record<number, ScoreBreakdown>;
  dailyBests: Record<string, DailyRecord>;
  settings: HalfsightSettings;
}

export const DEFAULT_HALFSIGHT_SETTINGS: HalfsightSettings = {
  masterVolume: 0.75,
  sfxVolume: 0.85,
  muted: false,
  mouseSensitivity: 1.0,
  fov: 66,
  quality: "high",
  resolutionScale: 1.0,
  shadowsEnabled: true,
  postProcessing: true,
  bloomEnabled: true,
  showFps: false,
  reduceEffects: false,
  invertY: false,
  colorblindPalette: false,
  reducedMotion: false,
  firstPerson: false,
};

export function createDefaultHalfsightSave(): HalfsightSaveData {
  return {
    version: 1,
    nickname: "",
    tutorialCompleted: false,
    unlockedCampaign: 1,
    endlessBestFloor: 0,
    campaignBests: {},
    dailyBests: {},
    settings: { ...DEFAULT_HALFSIGHT_SETTINGS },
  };
}

export function loadHalfsightSave(): HalfsightSaveData {
  if (typeof window === "undefined") return createDefaultHalfsightSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultHalfsightSave();
    const parsed = JSON.parse(raw) as Partial<HalfsightSaveData>;
    const def = createDefaultHalfsightSave();
    return {
      version: 1,
      nickname: typeof parsed.nickname === "string" ? parsed.nickname.slice(0, 16) : "",
      tutorialCompleted: Boolean(parsed.tutorialCompleted),
      unlockedCampaign: Math.max(
        1,
        Math.min(12, Number(parsed.unlockedCampaign) || 1)
      ),
      endlessBestFloor: Math.max(0, Number(parsed.endlessBestFloor) || 0),
      campaignBests:
        parsed.campaignBests && typeof parsed.campaignBests === "object"
          ? parsed.campaignBests
          : {},
      dailyBests:
        parsed.dailyBests && typeof parsed.dailyBests === "object"
          ? parsed.dailyBests
          : {},
      settings: {
        ...def.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createDefaultHalfsightSave();
  }
}

export function persistHalfsightSave(save: HalfsightSaveData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota or privacy-mode storage errors
  }
}
