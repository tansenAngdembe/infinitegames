import { create } from "zustand";
import {
  applyLevelCompletion,
  calculateLevelScore,
  createInitialPoses,
  getLevelByIndex,
  LEVELS,
  type CompletionScore,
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

interface ShadowPuzzleStore {
  hydrated: boolean;
  screen: ShadowScreen;
  previousScreen: ShadowScreen;
  currentLevelIndex: number;
  runNonce: number;

  // Live level gameplay state
  poses: PoseMap;
  selectedObjectId: string | null;
  movesUsed: number;
  lanternRemaining: number;
  lanternMax: number;
  hintIndex: number;
  hintText: string | null;
  completion: CompletionScore | null;

  // Persistent save data
  save: ShadowPuzzleSaveData;

  // Actions
  hydrate: () => void;
  setScreen: (screen: ShadowScreen) => void;
  startLevel: (index: number) => void;
  restartLevel: () => void;
  nextLevel: () => void;
  selectObject: (id: string | null) => void;
  setObjectPose: (id: string, pose: ObjectPose, countMove?: boolean) => void;
  resetSelectedObject: () => void;
  showNextHint: () => void;
  tickLantern: (deltaSec: number) => void;
  applyFallPenalty: () => void;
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

  poses: createInitialPoses(initialLevel),
  selectedObjectId: initialLevel.objects[0]?.id ?? null,
  movesUsed: 0,
  lanternRemaining: initialLevel.lanternSeconds,
  lanternMax: initialLevel.lanternSeconds,
  hintIndex: 0,
  hintText: null,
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
      poses: createInitialPoses(lvl),
      selectedObjectId: firstRotatable,
      movesUsed: 0,
      lanternRemaining: lvl.lanternSeconds,
      lanternMax: lvl.lanternSeconds,
      hintIndex: 0,
      hintText: null,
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

  selectObject: (id) => set({ selectedObjectId: id }),

  setObjectPose: (id, pose, countMove = false) =>
    set((s) => ({
      poses: { ...s.poses, [id]: pose },
      movesUsed: countMove ? s.movesUsed + 1 : s.movesUsed,
    })),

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
    const { currentLevelIndex, hintIndex } = get();
    const lvl = getLevelByIndex(currentLevelIndex);
    const hint = lvl.hints[hintIndex % lvl.hints.length] ?? null;
    set({
      hintText: hint,
      hintIndex: hintIndex + 1,
    });
  },

  tickLantern: (deltaSec) => {
    const s = get();
    if (s.screen !== "playing") return;
    const next = Math.max(0, s.lanternRemaining - deltaSec);
    if (next <= 0) {
      set({ lanternRemaining: 0, screen: "gameover" });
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
      set({ lanternRemaining: 0, screen: "gameover" });
    } else {
      set({ lanternRemaining: next });
    }
  },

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
