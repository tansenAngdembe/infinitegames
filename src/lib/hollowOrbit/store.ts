"use client";

import { create } from "zustand";
import {
  calculateStarResult,
  type ExplorerSimState,
  type FailReason,
  type GhostRecording,
  type HollowOrbitMode,
  type LevelDef,
  type StarResult,
} from "./core";
import {
  CAMPAIGN_LEVELS,
  getCampaignLevelById,
  getDailyOrbitLevel,
  getEndlessOrbitLevel,
} from "./levels";
import {
  createDefaultHollowOrbitSave,
  loadHollowOrbitSave,
  persistHollowOrbitSave,
  type HollowOrbitSaveData,
  type HollowOrbitSettings,
} from "./storage";

export type OrbitScreen =
  | "menu"
  | "worldmap"
  | "playing"
  | "paused"
  | "fail"
  | "win"
  | "inspect"
  | "howto"
  | "settings"
  | "stats";

export type InspectShadeMode = "material" | "clay" | "wireframe";

export interface HollowOrbitHudSnapshot {
  elapsedSec: number;
  flipsUsed: number;
  seedsCollected: number;
  totalSeeds: number;
  comboCount: number;
  heatProximity: number;
  grounded: boolean;
  flipped: boolean;
  surfaceAngle: number;
  explorerX: number;
  explorerY: number;
}

export interface HollowOrbitStore {
  screen: OrbitScreen;
  returnScreen: OrbitScreen;
  mode: HollowOrbitMode;
  level: LevelDef;
  runNonce: number;
  endlessStage: number;
  dailyDateKey: string;

  // Interactive tutorial (steps 0..4 on level 1-1)
  tutorialActive: boolean;
  tutorialStep: number;

  // HUD live values (throttled ~12 Hz from simulation)
  hud: HollowOrbitHudSnapshot;
  captionText: string | null;
  bannerText: string | null;
  stuckHintVisible: boolean;
  failReason: FailReason | null;
  winResult: StarResult | null;

  // Inspect Mode (Blender-viewport style)
  inspectMode: InspectShadeMode;
  inspectTarget: "character" | "planet";
  inspectDof: number; // 0..1

  // Save data
  save: HollowOrbitSaveData;

  // Actions
  hydrate: () => void;
  setScreen: (screen: OrbitScreen) => void;
  openModal: (screen: "howto" | "settings" | "stats" | "inspect") => void;
  closeModal: () => void;
  updateSettings: (patch: Partial<HollowOrbitSettings>) => void;

  startCampaignLevel: (levelId: string, withGhost?: boolean) => void;
  startDailyOrbit: () => void;
  startEndlessDescent: (stage?: number) => void;
  retryLevel: () => void;
  nextLevel: () => void;

  advanceTutorial: (step: number) => void;
  skipTutorial: () => void;

  syncHud: (hud: HollowOrbitHudSnapshot) => void;
  setCaption: (text: string | null) => void;
  setBanner: (text: string | null) => void;
  setStuckHint: (visible: boolean) => void;
  triggerFail: (reason: FailReason) => void;
  triggerWin: (sim: ExplorerSimState, ghost?: GhostRecording | null) => void;

  setInspectMode: (mode: InspectShadeMode) => void;
  setInspectTarget: (target: "character" | "planet") => void;
  setInspectDof: (dof: number) => void;
}

const initialLevel = CAMPAIGN_LEVELS[0]!;
const initialDaily = getDailyOrbitLevel();

const INITIAL_HUD: HollowOrbitHudSnapshot = {
  elapsedSec: 0,
  flipsUsed: 0,
  seedsCollected: 0,
  totalSeeds: initialLevel.seeds.length,
  comboCount: 0,
  heatProximity: 0,
  grounded: true,
  flipped: false,
  surfaceAngle: initialLevel.startAngle,
  explorerX: 0,
  explorerY: -initialLevel.shellRadius,
};

export const useHollowOrbitStore = create<HollowOrbitStore>((set, get) => ({
  screen: "menu",
  returnScreen: "menu",
  mode: "campaign",
  level: initialLevel,
  runNonce: 0,
  endlessStage: 1,
  dailyDateKey: initialDaily.dateKey,

  tutorialActive: false,
  tutorialStep: 0,

  hud: INITIAL_HUD,
  captionText: null,
  bannerText: null,
  stuckHintVisible: false,
  failReason: null,
  winResult: null,

  inspectMode: "material",
  inspectTarget: "character",
  inspectDof: 0.2,

  save: createDefaultHollowOrbitSave(),

  hydrate: () => {
    set({ save: loadHollowOrbitSave() });
  },

  setScreen: (screen) => set({ screen }),

  openModal: (modal) =>
    set((s) => ({
      returnScreen:
        s.screen === "howto" ||
        s.screen === "settings" ||
        s.screen === "stats" ||
        s.screen === "inspect"
          ? s.returnScreen
          : s.screen,
      screen: modal,
    })),

  closeModal: () => set((s) => ({ screen: s.returnScreen })),

  updateSettings: (patch) =>
    set((s) => {
      const nextSave: HollowOrbitSaveData = {
        ...s.save,
        settings: { ...s.save.settings, ...patch },
      };
      persistHollowOrbitSave(nextSave);
      return { save: nextSave };
    }),

  startCampaignLevel: (levelId, withGhost = false) => {
    const lvl = getCampaignLevelById(levelId) ?? CAMPAIGN_LEVELS[0]!;
    const s = get();
    const nextSave: HollowOrbitSaveData = {
      ...s.save,
      lastLevelId: lvl.id,
    };
    persistHollowOrbitSave(nextSave);
    const shouldTut = lvl.id === "1-1" && !s.save.tutorialCompleted && !withGhost;
    set({
      screen: "playing",
      mode: withGhost ? "time-trial" : "campaign",
      level: lvl,
      runNonce: s.runNonce + 1,
      tutorialActive: shouldTut,
      tutorialStep: 0,
      failReason: null,
      winResult: null,
      stuckHintVisible: false,
      bannerText: `World ${lvl.worldIndex}-${lvl.levelNumber} · ${lvl.name}`,
      hud: { ...INITIAL_HUD, totalSeeds: lvl.seeds.length, surfaceAngle: lvl.startAngle },
      save: nextSave,
    });
  },

  startDailyOrbit: () => {
    const { dateKey, level } = getDailyOrbitLevel();
    set((s) => ({
      screen: "playing",
      mode: "daily",
      dailyDateKey: dateKey,
      level,
      runNonce: s.runNonce + 1,
      tutorialActive: false,
      failReason: null,
      winResult: null,
      stuckHintVisible: false,
      bannerText: `Daily Orbit · ${dateKey}`,
      hud: { ...INITIAL_HUD, totalSeeds: level.seeds.length, surfaceAngle: level.startAngle },
    }));
  },

  startEndlessDescent: (stage = 1) => {
    const level = getEndlessOrbitLevel(stage);
    set((s) => ({
      screen: "playing",
      mode: "endless",
      endlessStage: stage,
      level,
      runNonce: s.runNonce + 1,
      tutorialActive: false,
      failReason: null,
      winResult: null,
      stuckHintVisible: false,
      bannerText: `Endless Descent · Stage ${stage}`,
      hud: { ...INITIAL_HUD, totalSeeds: level.seeds.length, surfaceAngle: level.startAngle },
    }));
  },

  retryLevel: () => {
    const s = get();
    set({
      screen: "playing",
      runNonce: s.runNonce + 1,
      failReason: null,
      winResult: null,
      stuckHintVisible: false,
      hud: {
        ...INITIAL_HUD,
        totalSeeds: s.level.seeds.length,
        surfaceAngle: s.level.startAngle,
      },
    });
  },

  nextLevel: () => {
    const s = get();
    if (s.mode === "endless") {
      s.startEndlessDescent(s.endlessStage + 1);
      return;
    }
    if (s.mode === "daily") {
      s.startDailyOrbit();
      return;
    }
    const idx = CAMPAIGN_LEVELS.findIndex((l) => l.id === s.level.id);
    const next = CAMPAIGN_LEVELS[Math.min(CAMPAIGN_LEVELS.length - 1, idx + 1)]!;
    s.startCampaignLevel(next.id, s.mode === "time-trial");
  },

  advanceTutorial: (step) =>
    set((s) => {
      if (!s.tutorialActive || step <= s.tutorialStep) return s;
      if (step >= 4) {
        const nextSave = { ...s.save, tutorialCompleted: true };
        persistHollowOrbitSave(nextSave);
        return { tutorialActive: false, tutorialStep: 4, save: nextSave };
      }
      return { tutorialStep: step };
    }),

  skipTutorial: () =>
    set((s) => {
      const nextSave = { ...s.save, tutorialCompleted: true };
      persistHollowOrbitSave(nextSave);
      return { tutorialActive: false, tutorialStep: 4, save: nextSave };
    }),

  syncHud: (hud) => set({ hud }),
  setCaption: (captionText) => set({ captionText }),
  setBanner: (bannerText) => set({ bannerText }),
  setStuckHint: (stuckHintVisible) => set({ stuckHintVisible }),

  triggerFail: (reason) => set({ screen: "fail", failReason: reason }),

  triggerWin: (sim, ghost) => {
    const s = get();
    const res = calculateStarResult(s.level, sim);
    const nextSave: HollowOrbitSaveData = {
      ...s.save,
      tutorialCompleted: s.level.id === "1-1" ? true : s.save.tutorialCompleted,
      records: { ...s.save.records },
      ghosts: { ...s.save.ghosts },
      dailyBests: { ...s.save.dailyBests },
    };

    if (s.mode === "campaign" || s.mode === "time-trial") {
      const prev = nextSave.records[s.level.id];
      const improvedTime = !prev || res.timeSec < prev.bestTimeSec;
      nextSave.records[s.level.id] = {
        stars: prev ? (Math.max(prev.stars, res.stars) as 1 | 2 | 3) : res.stars,
        bestTimeSec: prev ? Math.min(prev.bestTimeSec, res.timeSec) : res.timeSec,
        bestFlips: prev ? Math.min(prev.bestFlips, res.flipsUsed) : res.flipsUsed,
        bestScore: prev ? Math.max(prev.bestScore, res.score) : res.score,
      };
      if (ghost && improvedTime) {
        nextSave.ghosts[s.level.id] = ghost;
      }
    } else if (s.mode === "daily") {
      const prev = nextSave.dailyBests[s.dailyDateKey];
      nextSave.dailyBests[s.dailyDateKey] = {
        dateKey: s.dailyDateKey,
        stars: prev ? (Math.max(prev.stars, res.stars) as 1 | 2 | 3) : res.stars,
        bestTimeSec: prev ? Math.min(prev.bestTimeSec, res.timeSec) : res.timeSec,
        bestFlips: prev ? Math.min(prev.bestFlips, res.flipsUsed) : res.flipsUsed,
      };
    } else if (s.mode === "endless") {
      if (s.endlessStage > nextSave.endlessBestStreak) {
        nextSave.endlessBestStreak = s.endlessStage;
      }
    }

    persistHollowOrbitSave(nextSave);
    set({
      screen: "win",
      winResult: res,
      tutorialActive: false,
      save: nextSave,
    });
  },

  setInspectMode: (inspectMode) => set({ inspectMode }),
  setInspectTarget: (inspectTarget) => set({ inspectTarget }),
  setInspectDof: (inspectDof) => set({ inspectDof }),
}));
