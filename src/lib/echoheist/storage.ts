import type { GameMode } from "./core/types";

const STORAGE_KEY = "playgrid_echo_heist_v1";
const SAVE_VERSION = 1;

export type QualityPreset = "auto" | "high" | "low";
export type UiScaleOption = 0.9 | 1 | 1.15;

export interface EchoHeistSettings {
  muted: boolean;
  volume: number; // 0..1
  quality: QualityPreset;
  colorBlindMode: boolean;
  reducedMotion: boolean;
  audioCaptions: boolean;
  uiScale: UiScaleOption;
  fixedMapCamera: boolean;
}

export interface LocalScoreEntry {
  id: string;
  score: number;
  round: number;
  mode: GameMode;
  date: string;
  mostDangerousEcho?: string;
}

export interface EchoHeistSaveData {
  version: number;
  bestScore: number;
  bestRound: number;
  dailyBest: Record<string, number>;
  tutorialCompleted: boolean;
  settings: EchoHeistSettings;
  topScores: LocalScoreEntry[];
}

export function getDefaultSettings(): EchoHeistSettings {
  let prefersReducedMotion = false;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    try {
      prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
    } catch {
      prefersReducedMotion = false;
    }
  }
  return {
    muted: false,
    volume: 0.72,
    quality: "auto",
    colorBlindMode: false,
    reducedMotion: prefersReducedMotion,
    audioCaptions: false,
    uiScale: 1,
    fixedMapCamera: false,
  };
}

export function getDefaultSaveData(): EchoHeistSaveData {
  return {
    version: SAVE_VERSION,
    bestScore: 0,
    bestRound: 0,
    dailyBest: {},
    tutorialCompleted: false,
    settings: getDefaultSettings(),
    topScores: [],
  };
}

export function loadEchoHeistSave(): EchoHeistSaveData {
  if (typeof window === "undefined") {
    return getDefaultSaveData();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultSaveData();
    const parsed = JSON.parse(raw) as Partial<EchoHeistSaveData>;
    if (!parsed || typeof parsed !== "object") return getDefaultSaveData();

    const defaults = getDefaultSaveData();
    return {
      version: SAVE_VERSION,
      bestScore:
        typeof parsed.bestScore === "number" && Number.isFinite(parsed.bestScore)
          ? Math.max(0, Math.round(parsed.bestScore))
          : 0,
      bestRound:
        typeof parsed.bestRound === "number" && Number.isFinite(parsed.bestRound)
          ? Math.max(0, Math.round(parsed.bestRound))
          : 0,
      dailyBest:
        parsed.dailyBest && typeof parsed.dailyBest === "object"
          ? { ...parsed.dailyBest }
          : {},
      tutorialCompleted: Boolean(parsed.tutorialCompleted),
      settings: {
        ...defaults.settings,
        ...(parsed.settings && typeof parsed.settings === "object"
          ? parsed.settings
          : {}),
      },
      topScores: Array.isArray(parsed.topScores)
        ? parsed.topScores
            .filter(
              (entry): entry is LocalScoreEntry =>
                Boolean(entry) &&
                typeof entry.score === "number" &&
                typeof entry.round === "number"
            )
            .slice(0, 10)
        : [],
    };
  } catch {
    // Gracefully continue if localStorage is blocked (private browsing / sandbox)
    return getDefaultSaveData();
  }
}

export function persistEchoHeistSave(data: EchoHeistSaveData): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function recordRunInSave(
  current: EchoHeistSaveData,
  params: {
    score: number;
    round: number;
    mode: GameMode;
    dateKey: string;
    mostDangerousEcho?: string;
  }
): { next: EchoHeistSaveData; isNewBest: boolean } {
  if (params.mode === "tutorial" || params.score <= 0) {
    return { next: current, isNewBest: false };
  }

  const isNewBest = params.score > current.bestScore;
  const nextDaily = { ...current.dailyBest };
  if (params.mode === "daily") {
    nextDaily[params.dateKey] = Math.max(
      nextDaily[params.dateKey] ?? 0,
      params.score
    );
  }

  const newEntry: LocalScoreEntry = {
    id: `${Date.now()}_${Math.floor(params.score)}`,
    score: params.score,
    round: params.round,
    mode: params.mode,
    date: params.dateKey,
    mostDangerousEcho: params.mostDangerousEcho,
  };

  const topScores = [...current.topScores, newEntry]
    .sort((a, b) => b.score - a.score || b.round - a.round)
    .slice(0, 10);

  const next: EchoHeistSaveData = {
    ...current,
    bestScore: Math.max(current.bestScore, params.score),
    bestRound: Math.max(current.bestRound, params.round),
    dailyBest: nextDaily,
    topScores,
  };
  persistEchoHeistSave(next);
  return { next, isNewBest };
}
