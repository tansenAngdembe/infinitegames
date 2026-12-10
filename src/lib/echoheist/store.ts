import { create } from "zustand";
import type {
  CatchAnalysis,
  GameMode,
  MostDangerousEchoStat,
  PowerUpType,
  ScoreBreakdown,
} from "./core/types";
import type { I18nKey } from "./i18n";
import {
  getDefaultSaveData,
  loadEchoHeistSave,
  persistEchoHeistSave,
  recordRunInSave,
  type EchoHeistSaveData,
  type EchoHeistSettings,
} from "./storage";
import { getLocalDateKey } from "./core/prng";

export type EchoScreen =
  | "menu"
  | "playing"
  | "round_intro"
  | "round_win"
  | "paused"
  | "caught"
  | "tutorial_complete";

export type MenuModal = null | "how-to-play" | "settings" | "scores";

export interface HudSnapshot {
  round: number;
  lootCollected: number;
  lootTotal: number;
  exitUnlocked: boolean;
  heldPowerUp: PowerUpType | null;
  smokeRemainingSec: number;
  decoyRemainingSec: number;
  timerText: string;
  timerUnderPressure: boolean;
  score: ScoreBreakdown;
  echoCount: number;
  sneaking: boolean;
  dangerProximity: number;
  dangerAngle: number;
  mostDangerousEcho: MostDangerousEchoStat | null;
}

export interface FloatingComboBanner {
  id: number;
  labelKey: I18nKey;
}

interface EchoHeistStore {
  hydrated: boolean;
  screen: EchoScreen;
  modal: MenuModal;
  mode: GameMode;
  sessionRunId: number;
  saveData: EchoHeistSaveData;

  // Practice toggles
  slowMoEnabled: boolean;
  showEchoPaths: boolean;

  // Tutorial 1..5 state
  tutorialStep: 1 | 2 | 3 | 4 | 5;
  tutorialHidingTicks: number;

  // Dynamic adaptive quality tier (auto-downgrades if FPS < 45)
  autoReducedQuality: boolean;
  currentFps: number;

  // Transient UI banners & accessibility
  hud: HudSnapshot;
  comboBanner: FloatingComboBanner | null;
  activeCaption: string | null;
  stuckHintKey: I18nKey | null;
  catchAnalysis: CatchAnalysis | null;
  lastWinBreakdown: ScoreBreakdown | null;
  isNewBest: boolean;

  // Actions
  hydrate: () => void;
  startMode: (mode: GameMode) => void;
  setScreen: (screen: EchoScreen) => void;
  setModal: (modal: MenuModal) => void;
  updateHud: (hud: HudSnapshot) => void;
  updateSettings: (patch: Partial<EchoHeistSettings>) => void;
  toggleSlowMo: () => void;
  toggleShowEchoPaths: () => void;
  setTutorialStep: (step: 1 | 2 | 3 | 4 | 5) => void;
  completeTutorial: () => void;
  triggerCombo: (labelKey: I18nKey) => void;
  showCaption: (caption: string | null) => void;
  setStuckHint: (key: I18nKey | null) => void;
  setAutoReducedQuality: (reduced: boolean, fps: number) => void;
  handleCatch: (analysis: CatchAnalysis, hud: HudSnapshot) => void;
  handleRoundCleared: (breakdown: ScoreBreakdown, hud: HudSnapshot) => void;
}

const INITIAL_HUD: HudSnapshot = {
  round: 1,
  lootCollected: 0,
  lootTotal: 3,
  exitUnlocked: false,
  heldPowerUp: null,
  smokeRemainingSec: 0,
  decoyRemainingSec: 0,
  timerText: "0.0s",
  timerUnderPressure: false,
  score: {
    lootScore: 0,
    roundsScore: 0,
    timeBonus: 0,
    noPowerUpBonus: 0,
    totalScore: 0,
  },
  echoCount: 0,
  sneaking: false,
  dangerProximity: 0,
  dangerAngle: 0,
  mostDangerousEcho: null,
};

let comboCounter = 1;

export const useEchoHeistStore = create<EchoHeistStore>((set, get) => ({
  hydrated: false,
  screen: "menu",
  modal: null,
  mode: "endless",
  sessionRunId: 1,
  saveData: getDefaultSaveData(),

  slowMoEnabled: false,
  showEchoPaths: true,

  tutorialStep: 1,
  tutorialHidingTicks: 0,

  autoReducedQuality: false,
  currentFps: 60,

  hud: INITIAL_HUD,
  comboBanner: null,
  activeCaption: null,
  stuckHintKey: null,
  catchAnalysis: null,
  lastWinBreakdown: null,
  isNewBest: false,

  hydrate: () => {
    const loaded = loadEchoHeistSave();
    set({ hydrated: true, saveData: loaded });
  },

  startMode: (mode) => {
    set((s) => ({
      mode,
      modal: null,
      screen: "playing",
      sessionRunId: s.sessionRunId + 1,
      tutorialStep: 1,
      tutorialHidingTicks: 0,
      slowMoEnabled: false,
      showEchoPaths: mode === "practice" || mode === "tutorial",
      catchAnalysis: null,
      lastWinBreakdown: null,
      stuckHintKey: null,
      comboBanner: null,
      isNewBest: false,
    }));
  },

  setScreen: (screen) => set({ screen }),
  setModal: (modal) => set({ modal }),
  updateHud: (hud) => set({ hud }),

  updateSettings: (patch) => {
    const current = get().saveData;
    const next: EchoHeistSaveData = {
      ...current,
      settings: { ...current.settings, ...patch },
    };
    persistEchoHeistSave(next);
    set({ saveData: next });
  },

  toggleSlowMo: () => set((s) => ({ slowMoEnabled: !s.slowMoEnabled })),
  toggleShowEchoPaths: () => set((s) => ({ showEchoPaths: !s.showEchoPaths })),

  setTutorialStep: (step) => set({ tutorialStep: step }),

  completeTutorial: () => {
    const current = get().saveData;
    const next: EchoHeistSaveData = { ...current, tutorialCompleted: true };
    persistEchoHeistSave(next);
    set({ saveData: next, screen: "tutorial_complete" });
  },

  triggerCombo: (labelKey) => {
    comboCounter += 1;
    set({ comboBanner: { id: comboCounter, labelKey } });
  },

  showCaption: (caption) => set({ activeCaption: caption }),
  setStuckHint: (key) => set({ stuckHintKey: key }),

  setAutoReducedQuality: (reduced, fps) =>
    set({ autoReducedQuality: reduced, currentFps: Math.round(fps) }),

  handleCatch: (analysis, hud) => {
    const { saveData, mode } = get();
    const { next, isNewBest } = recordRunInSave(saveData, {
      score: hud.score.totalScore,
      round: hud.round,
      mode,
      dateKey: getLocalDateKey(),
      mostDangerousEcho: hud.mostDangerousEcho
        ? `Echo #${hud.mostDangerousEcho.echoNumber} (${hud.mostDangerousEcho.colorName})`
        : undefined,
    });
    set({
      saveData: next,
      isNewBest,
      catchAnalysis: analysis,
      hud,
      screen: "caught",
    });
  },

  handleRoundCleared: (breakdown, hud) => {
    const { saveData, mode } = get();
    // Save running high score on every cleared round too
    const nextBest = Math.max(saveData.bestScore, breakdown.totalScore);
    const nextRound = Math.max(saveData.bestRound, hud.round);
    if (
      mode !== "tutorial" &&
      (nextBest !== saveData.bestScore || nextRound !== saveData.bestRound)
    ) {
      const updated: EchoHeistSaveData = {
        ...saveData,
        bestScore: nextBest,
        bestRound: nextRound,
      };
      persistEchoHeistSave(updated);
      set({ saveData: updated, lastWinBreakdown: breakdown, hud, screen: "round_win" });
    } else {
      set({ lastWinBreakdown: breakdown, hud, screen: "round_win" });
    }
  },
}));
