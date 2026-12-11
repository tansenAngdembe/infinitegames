const STORAGE_KEY = "lagstep_save_v1";

export interface LagstepLevelRecord {
  completed: boolean;
  bestTime: number;
  stars: number;
}

export interface LagstepSaveData {
  version: 1;
  levels: Record<number, LagstepLevelRecord>;
  lastLevelId: number;
}

function defaultSave(): LagstepSaveData {
  return {
    version: 1,
    levels: {},
    lastLevelId: 1,
  };
}

export function loadLagstepSave(): LagstepSaveData {
  if (typeof window === "undefined") return defaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<LagstepSaveData>;
    if (parsed.version !== 1 || !parsed.levels || typeof parsed.levels !== "object") {
      return defaultSave();
    }
    return {
      version: 1,
      levels: parsed.levels,
      lastLevelId: typeof parsed.lastLevelId === "number" ? parsed.lastLevelId : 1,
    };
  } catch {
    return defaultSave();
  }
}

export function saveLagstepProgress(
  levelId: number,
  timeSec: number,
  stars: number
): LagstepSaveData {
  const current = loadLagstepSave();
  const prev = current.levels[levelId];
  current.levels[levelId] = {
    completed: true,
    bestTime: prev ? Math.min(prev.bestTime, timeSec) : timeSec,
    stars: prev ? Math.max(prev.stars, stars) : stars,
  };
  current.lastLevelId = Math.min(8, Math.max(current.lastLevelId, levelId));
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Ignore blocked storage
    }
  }
  return current;
}

export function getTotalLagstepStars(save: LagstepSaveData): number {
  return Object.values(save.levels).reduce((sum, rec) => sum + (rec.stars || 0), 0);
}
