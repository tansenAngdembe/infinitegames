import type { LastSparkSaveData } from "./types";

const STORAGE_KEY = "last_spark_save_v1";

export function defaultLastSparkSave(): LastSparkSaveData {
  return {
    version: 1,
    highestUnlockedLevel: 1,
    introSeen: false,
    endingSeen: false,
    levels: {},
    collectedIds: [],
    settings: {
      musicVolume: 0.45,
      sfxVolume: 0.7,
      muted: false,
      quality: "high",
    },
  };
}

export function loadLastSparkSave(): LastSparkSaveData {
  if (typeof window === "undefined") return defaultLastSparkSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultLastSparkSave();
    const parsed = JSON.parse(raw) as Partial<LastSparkSaveData>;
    if (parsed.version !== 1) return defaultLastSparkSave();
    const def = defaultLastSparkSave();
    return {
      ...def,
      ...parsed,
      levels: parsed.levels ?? {},
      collectedIds: Array.isArray(parsed.collectedIds) ? parsed.collectedIds : [],
      settings: { ...def.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return defaultLastSparkSave();
  }
}

export function writeLastSparkSave(data: LastSparkSaveData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Graceful when storage is blocked
  }
}

export function recordLevelCompletion(params: {
  levelId: number;
  timeSec: number;
  batteryPct: number;
  stars: number;
  newCollectibleIds: string[];
}): LastSparkSaveData {
  const save = loadLastSparkSave();
  const prev = save.levels[params.levelId];
  save.levels[params.levelId] = {
    completed: true,
    stars: prev ? Math.max(prev.stars, params.stars) : params.stars,
    bestTimeSec: prev ? Math.min(prev.bestTimeSec, params.timeSec) : params.timeSec,
    bestBatteryPct: prev
      ? Math.max(prev.bestBatteryPct, Math.round(params.batteryPct))
      : Math.round(params.batteryPct),
  };
  save.highestUnlockedLevel = Math.min(
    10,
    Math.max(save.highestUnlockedLevel, params.levelId + 1)
  );
  if (params.levelId === 10) {
    save.endingSeen = true;
  }
  const merged = new Set([...save.collectedIds, ...params.newCollectibleIds]);
  save.collectedIds = Array.from(merged);
  writeLastSparkSave(save);
  return save;
}

export function computeLastSparkStars(params: {
  timeSec: number;
  parTimeSec: number;
  batteryPct: number;
  collectedInLevel: number;
  totalCollectiblesInLevel: number;
}): 1 | 2 | 3 {
  let stars = 1;
  if (params.timeSec <= params.parTimeSec * 1.25 && params.batteryPct >= 25) {
    stars += 1;
  }
  if (
    params.timeSec <= params.parTimeSec &&
    (params.totalCollectiblesInLevel === 0 || params.collectedInLevel > 0)
  ) {
    stars += 1;
  }
  return Math.min(3, stars) as 1 | 2 | 3;
}

export function getTotalLastSparkStars(save: LastSparkSaveData): number {
  return Object.values(save.levels).reduce((sum, r) => sum + (r.stars || 0), 0);
}
