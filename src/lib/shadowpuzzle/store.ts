import { create } from "zustand";
import {
  applyLevelCompletion,
  calculateLevelScore,
  createInitialPoses,
  getLevelByIndex,
  LEVELS,
  WALL_H,
  WALL_W,
  type CompletionScore,
  type LanternState,
  type ObjectPose,
  type PoseMap,
} from "./core";
import {
  getDefaultShadowSave,
  loadShadowSave,
  persistShadowSave,
  type ShadowPuzzleSaveData,
  type ShadowPuzzleSettings,
} from "./storage";

export type ShadowScreen =
  | "menu"
  | "levels"
  | "how-to-play"
  | "settings"
  | "playing"
  | "paused"
  | "victory"
  | "gameover";

export type InteractionMode = "object" | "lantern";

function createInitialLantern(levelIndex: number): LanternState {
  const lvl = getLevelByIndex(levelIndex);
  return {
    x: lvl.light[0],
    y: lvl.light[1],
    z: lvl.light[2],
    aimX: WALL_W * 0.5,
    aimY: WALL_H * 0.45,
    intensity: 1.0,
  };
}

interface ShadowPuzzleStore {
  hydrated: boolean;
  screen: ShadowScreen;
  previousScreen: ShadowScreen;
  currentLevelIndex: number;
  runNonce: number;

  // Live level gameplay state
  interactionMode: InteractionMode;
  lantern: LanternState;
  poses: PoseMap;
  selectedObjectId: string | null;
  movesUsed: number;
  lanternRemaining: number;
  lanternMax: number;
  hintIndex: number;
  hintsUsed: number;
  hintText: string | null;
  activeCheckpointIndex: number; // 0 = start, 1..N = checkpoint crystal
  activeHazardWarnings: number;
  hazardHitFlash: boolean;
  gameOverReason: "lantern" | "moves";
  completion: CompletionScore | null;

  // Persistent save data
  save: ShadowPuzzleSaveData;

  // Actions
  hydrate: () => void;
  setScreen: (screen: ShadowScreen) => void;
  setInteractionMode: (mode: InteractionMode) => void;
  startLevel: (index: number) => void;
  restartLevel: () => void;
  nextLevel: () => void;
  selectObject: (id: string | null) => void;
  setObjectPose: (id: string, pose: ObjectPose, countMove?: boolean) => void;
  updateLantern: (patch: Partial<LanternState>, countMove?: boolean) => void;
  resetLantern: () => void;
  resetSelectedObject: () => void;
  showNextHint: () => void;
  tickLantern: (deltaSec: number) => void;
  applyFallPenalty: () => void;
  setActiveCheckpoint: (idx: number) => void;
  setHazardWarnings: (count: number) => void;
  setHazardHitFlash: (active: boolean) => void;
  completeLevel: () => void;
  updateSettings: (patch: Partial<ShadowPuzzleSettings>) => void;
}

const initialLevel = LEVELS[0];

export const useShadowPuzzleStore = create<ShadowPuzzleStore>((set, get) => ({
  hydrated: false,
  screen: "menu",
  previousScreen: "menu",
  currentLevelIndex: 1,
  runNonce: 1,

  interactionMode: "object",
  lantern: createInitialLantern(1),
  poses: createInitialPoses(initialLevel),
  selectedObjectId: initialLevel.objects[0]?.id ?? null,
  movesUsed: 0,
  lanternRemaining: initialLevel.lanternSeconds,
  lanternMax: initialLevel.lanternSeconds,
  hintIndex: 0,
  hintsUsed: 0,
  hintText: null,
  activeCheckpointIndex: 0,
  activeHazardWarnings: 0,
  hazardHitFlash: false,
  gameOverReason: "lantern",
  completion: null,

  save: getDefaultShadowSave(),

  hydrate: () => {
    const loaded = loadShadowSave();
    set({
      hydrated: true,
      save: loaded,
      currentLevelIndex: loaded.lastLevelIndex,
    });
  },

  setScreen: (screen) =>
    set((s) => ({
      previousScreen: s.screen,
      screen,
    })),

  setInteractionMode: (interactionMode) => set({ interactionMode }),

  startLevel: (index) => {
    const lvl = getLevelByIndex(index);
    const firstRotatable =
      lvl.objects.find((o) => o.control !== "fixed")?.id ??
      lvl.objects[0]?.id ??
      null;
    const nextSave: ShadowPuzzleSaveData = {
      ...get().save,
      lastLevelIndex: lvl.index,
    };
    persistShadowSave(nextSave);

    set((s) => ({
      screen: "playing",
      currentLevelIndex: lvl.index,
      runNonce: s.runNonce + 1,
      interactionMode: lvl.index >= 21 ? "lantern" : "object",
      lantern: createInitialLantern(lvl.index),
      poses: createInitialPoses(lvl),
      selectedObjectId: firstRotatable,
      movesUsed: 0,
      lanternRemaining: lvl.lanternSeconds,
      lanternMax: lvl.lanternSeconds,
      hintIndex: 0,
      hintsUsed: 0,
      hintText: null,
      activeCheckpointIndex: 0,
      activeHazardWarnings: 0,
      hazardHitFlash: false,
      gameOverReason: "lantern",
      completion: null,
      save: nextSave,
    }));
  },

  restartLevel: () => {
    get().startLevel(get().currentLevelIndex);
  },

  nextLevel: () => {
    const nextIdx = Math.min(LEVELS.length, get().currentLevelIndex + 1);
    get().startLevel(nextIdx);
  },

  selectObject: (id) =>
    set({
      selectedObjectId: id,
      interactionMode: id ? "object" : get().interactionMode,
    }),

  setObjectPose: (id, pose, countMove = false) =>
    set((s) => {
      const lvl = getLevelByIndex(s.currentLevelIndex);
      const nextMoves = countMove ? s.movesUsed + 1 : s.movesUsed;
      const exceeded =
        lvl.moveLimits.max !== undefined && nextMoves > lvl.moveLimits.max;
      return {
        poses: { ...s.poses, [id]: pose },
        movesUsed: nextMoves,
        ...(exceeded
          ? { screen: "gameover" as const, gameOverReason: "moves" as const }
          : {}),
      };
    }),

  updateLantern: (patch, countMove = false) =>
    set((s) => {
      const lvl = getLevelByIndex(s.currentLevelIndex);
      const cfg = lvl.lanternConfig;
      if (!cfg || !cfg.movable) return s;

      const clamp = (v: number, lo: number, hi: number) =>
        Math.max(lo, Math.min(hi, v));

      const nextLantern: LanternState = {
        x: clamp(patch.x ?? s.lantern.x, cfg.minX, cfg.maxX),
        y: clamp(patch.y ?? s.lantern.y, cfg.minY, cfg.maxY),
        z: clamp(patch.z ?? s.lantern.z, cfg.minZ, cfg.maxZ),
        aimX: clamp(patch.aimX ?? s.lantern.aimX, 1.5, WALL_W - 1.5),
        aimY: clamp(patch.aimY ?? s.lantern.aimY, 1.5, WALL_H - 1.5),
        intensity: clamp(patch.intensity ?? s.lantern.intensity, 0.6, 1.5),
      };

      const nextMoves = countMove ? s.movesUsed + 1 : s.movesUsed;
      const exceeded =
        lvl.moveLimits.max !== undefined && nextMoves > lvl.moveLimits.max;

      return {
        lantern: nextLantern,
        movesUsed: nextMoves,
        ...(exceeded
          ? { screen: "gameover" as const, gameOverReason: "moves" as const }
          : {}),
      };
    }),

  resetLantern: () => {
    const { currentLevelIndex } = get();
    set({ lantern: createInitialLantern(currentLevelIndex) });
  },

  resetSelectedObject: () => {
    const { currentLevelIndex, selectedObjectId } = get();
    if (!selectedObjectId) return;
    const lvl = getLevelByIndex(currentLevelIndex);
    const def = lvl.objects.find((o) => o.id === selectedObjectId);
    if (!def || def.control === "fixed") return;
    set((s) => ({
      poses: { ...s.poses, [def.id]: { yaw: def.yaw, roll: def.roll } },
      movesUsed: s.movesUsed + 1,
    }));
  },

  showNextHint: () => {
    const { currentLevelIndex, hintIndex, hintsUsed } = get();
    const lvl = getLevelByIndex(currentLevelIndex);
    const hint = lvl.hints[hintIndex % lvl.hints.length] ?? null;
    set({
      hintText: hint,
      hintIndex: hintIndex + 1,
      hintsUsed: hintsUsed + 1,
    });
  },

  tickLantern: (deltaSec) => {
    const s = get();
    if (s.screen !== "playing") return;
    const next = Math.max(0, s.lanternRemaining - deltaSec);
    if (next <= 0) {
      set({
        lanternRemaining: 0,
        screen: "gameover",
        gameOverReason: "lantern",
      });
    } else {
      set({ lanternRemaining: next });
    }
  },

  applyFallPenalty: () => {
    const s = get();
    if (s.screen !== "playing") return;
    const lvl = getLevelByIndex(s.currentLevelIndex);
    const next = Math.max(0, s.lanternRemaining - lvl.fallPenaltySeconds);
    if (next <= 0) {
      set({
        lanternRemaining: 0,
        screen: "gameover",
        gameOverReason: "lantern",
      });
    } else {
      set({ lanternRemaining: next });
    }
  },

  setActiveCheckpoint: (activeCheckpointIndex) => set({ activeCheckpointIndex }),
  setHazardWarnings: (activeHazardWarnings) => set({ activeHazardWarnings }),
  setHazardHitFlash: (hazardHitFlash) => set({ hazardHitFlash }),

  completeLevel: () => {
    const s = get();
    if (s.screen !== "playing") return;
    const lvl = getLevelByIndex(s.currentLevelIndex);
    const result = calculateLevelScore(lvl, s.movesUsed, s.lanternRemaining);
    const nextProgression = applyLevelCompletion(
      s.save.progression,
      lvl.index,
      lvl.id,
      result,
      LEVELS.length
    );
    const nextSave: ShadowPuzzleSaveData = {
      ...s.save,
      progression: nextProgression,
    };
    persistShadowSave(nextSave);
    set({
      screen: "victory",
      completion: result,
      save: nextSave,
    });
  },

  updateSettings: (patch) => {
    const current = get().save;
    const nextSave: ShadowPuzzleSaveData = {
      ...current,
      settings: { ...current.settings, ...patch },
    };
    persistShadowSave(nextSave);
    set({ save: nextSave });
  },
}));
