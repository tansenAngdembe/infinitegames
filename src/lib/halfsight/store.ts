"use client";

/**
 * Centralized Zustand store for Halfsight (Solo, Tutorial, Campaign, Endless,
 * Daily Challenge, and Multiplayer Co-op / Versus mirrored state).
 */
import { create } from "zustand";
import {
  buildDailyShareString,
  calculateSoloScore,
  generateLevel,
  getCampaignLevel,
  getDailySeedInfo,
  getEndlessLevel,
  TUTORIAL_LEVELS,
  type HalfsightMode,
  type LensType,
  type LevelDef,
  type MpRoomSnapshot,
  type ScoreBreakdown,
  type WorldPing,
} from "./core";
import {
  createDefaultHalfsightSave,
  loadHalfsightSave,
  persistHalfsightSave,
  type HalfsightSaveData,
  type HalfsightSettings,
} from "./storage";

export type HalfsightScreen =
  | "menu"
  | "campaign"
  | "lobby"
  | "playing"
  | "paused"
  | "results"
  | "settings"
  | "howto";

export const FLICKER_MAX_CHARGES = 3;
export const FLICKER_REGEN_SEC = 6.0;
export const FLICKER_BLINK_SEC = 0.5;

export interface ChatToast {
  id: string;
  playerName: string;
  text: string;
  createdAt: number;
}

export interface HalfsightStoreState {
  screen: HalfsightScreen;
  returnScreen: HalfsightScreen;
  mode: HalfsightMode;
  level: LevelDef;
  runNonce: number;

  // Solo/Campaign/Tutorial/Daily progression
  tutorialIndex: number; // 0..2
  campaignIndex: number; // 1..12
  endlessFloor: number;
  dailyDateKey: string;

  // Lens & Flicker meter
  lens: LensType;
  flickerCharges: number; // 0..3 float for smooth regen bar
  blinkRemaining: number; // 0..0.5s black-out blink on swap
  swapTransition: number; // 0..1 visual scanline sweep
  swapsUsed: number;

  // Run stats
  elapsedSec: number;
  deaths: number;
  activeCheckpointIndex: number;
  toastText: string | null;
  deathOverlaySec: number;
  result: ScoreBreakdown | null;
  shareString: string | null;

  // Ping wheel (UI)
  pingWheelOpen: boolean;
  localPings: WorldPing[];
  chatToasts: ChatToast[];

  // Multiplayer mirrored state (updated via thin Socket.IO adapter)
  mpConnected: boolean;
  mpPlayerId: string | null;
  mpError: string | null;
  mpRoom: MpRoomSnapshot | null;

  // Persistent save & settings
  save: HalfsightSaveData;

  // Actions
  hydrate: () => void;
  setScreen: (screen: HalfsightScreen) => void;
  openSettings: () => void;
  openHowTo: () => void;
  closeModal: () => void;
  updateSettings: (patch: Partial<HalfsightSettings>) => void;
  setNickname: (nickname: string) => void;

  // Solo launchers
  startTutorial: (idx?: number) => void;
  startCampaignLevel: (index: number) => void;
  startEndless: (floor?: number) => void;
  startDaily: () => void;
  restartSoloLevel: () => void;
  nextSoloLevel: () => void;

  // In-game solo state updates
  trySwapLens: () => boolean;
  tickSoloTimers: (dt: number) => void;
  recordSoloDeath: () => void;
  setActiveCheckpoint: (idx: number, label?: string) => void;
  completeSoloLevel: () => void;
  showToast: (text: string) => void;

  // Ping wheel & chat
  setPingWheelOpen: (open: boolean) => void;
  addLocalPing: (ping: WorldPing) => void;
  pruneLocalPings: (now: number) => void;
  pushChatToast: (toast: ChatToast) => void;

  // Multiplayer mirror actions
  setMpConnection: (connected: boolean, playerId?: string | null) => void;
  setMpError: (err: string | null) => void;
  applyMpRoomSnapshot: (room: MpRoomSnapshot | null) => void;
}

const initialDaily = getDailySeedInfo();

export const useHalfsightStore = create<HalfsightStoreState>((set, get) => ({
  screen: "menu",
  returnScreen: "menu",
  mode: "solo",
  level: getCampaignLevel(1),
  runNonce: 0,

  tutorialIndex: 0,
  campaignIndex: 1,
  endlessFloor: 1,
  dailyDateKey: initialDaily.dateKey,

  lens: "architect",
  flickerCharges: FLICKER_MAX_CHARGES,
  blinkRemaining: 0,
  swapTransition: 0,
  swapsUsed: 0,

  elapsedSec: 0,
  deaths: 0,
  activeCheckpointIndex: 0,
  toastText: null,
  deathOverlaySec: 0,
  result: null,
  shareString: null,

  pingWheelOpen: false,
  localPings: [],
  chatToasts: [],

  mpConnected: false,
  mpPlayerId: null,
  mpError: null,
  mpRoom: null,

  save: createDefaultHalfsightSave(),

  hydrate: () => {
    set({ save: loadHalfsightSave() });
  },

  setScreen: (screen) => set({ screen }),

  openSettings: () =>
    set((s) => ({
      returnScreen:
        s.screen === "settings" || s.screen === "howto"
          ? s.returnScreen
          : s.screen,
      screen: "settings",
    })),

  openHowTo: () =>
    set((s) => ({
      returnScreen:
        s.screen === "settings" || s.screen === "howto"
          ? s.returnScreen
          : s.screen,
      screen: "howto",
    })),

  closeModal: () => set((s) => ({ screen: s.returnScreen })),

  updateSettings: (patch) =>
    set((s) => {
      const nextSave: HalfsightSaveData = {
        ...s.save,
        settings: { ...s.save.settings, ...patch },
      };
      persistHalfsightSave(nextSave);
      return { save: nextSave };
    }),

  setNickname: (nickname) =>
    set((s) => {
      const clean = nickname.slice(0, 16);
      const nextSave: HalfsightSaveData = { ...s.save, nickname: clean };
      persistHalfsightSave(nextSave);
      return { save: nextSave };
    }),

  startTutorial: (idx = 0) => {
    const clamped = Math.max(0, Math.min(TUTORIAL_LEVELS.length - 1, idx));
    const level = TUTORIAL_LEVELS[clamped]!;
    set((s) => ({
      screen: "playing",
      mode: "tutorial",
      tutorialIndex: clamped,
      level,
      runNonce: s.runNonce + 1,
      lens: level.lockedLens ?? "architect",
      flickerCharges: FLICKER_MAX_CHARGES,
      blinkRemaining: 0,
      swapTransition: 0,
      swapsUsed: 0,
      elapsedSec: 0,
      deaths: 0,
      activeCheckpointIndex: 0,
      toastText: level.subtitle ?? null,
      deathOverlaySec: 0,
      result: null,
      shareString: null,
      localPings: [],
    }));
  },

  startCampaignLevel: (index) => {
    const clamped = Math.max(1, Math.min(12, index));
    const level = getCampaignLevel(clamped);
    set((s) => ({
      screen: "playing",
      mode: "solo",
      campaignIndex: clamped,
      level,
      runNonce: s.runNonce + 1,
      lens: "architect",
      flickerCharges: FLICKER_MAX_CHARGES,
      blinkRemaining: 0,
      swapTransition: 0,
      swapsUsed: 0,
      elapsedSec: 0,
      deaths: 0,
      activeCheckpointIndex: 0,
      toastText: `${level.name} — Press Q or Tab to swap lenses`,
      deathOverlaySec: 0,
      result: null,
      shareString: null,
      localPings: [],
    }));
  },

  startEndless: (floor = 1) => {
    const level = getEndlessLevel(floor);
    set((s) => ({
      screen: "playing",
      mode: "endless",
      endlessFloor: floor,
      level,
      runNonce: s.runNonce + 1,
      lens: "architect",
      flickerCharges: FLICKER_MAX_CHARGES,
      blinkRemaining: 0,
      swapTransition: 0,
      swapsUsed: 0,
      elapsedSec: 0,
      deaths: 0,
      activeCheckpointIndex: 0,
      toastText: `Endless Floor ${floor} (${level.tier.toUpperCase()})`,
      deathOverlaySec: 0,
      result: null,
      shareString: null,
      localPings: [],
    }));
  },

  startDaily: () => {
    const { dateKey, seed } = getDailySeedInfo();
    const level = generateLevel(seed, "medium", `Daily Maze · ${dateKey}`);
    set((s) => ({
      screen: "playing",
      mode: "daily",
      dailyDateKey: dateKey,
      level: { ...level, id: `daily-${dateKey}` },
      runNonce: s.runNonce + 1,
      lens: "architect",
      flickerCharges: FLICKER_MAX_CHARGES,
      blinkRemaining: 0,
      swapTransition: 0,
      swapsUsed: 0,
      elapsedSec: 0,
      deaths: 0,
      activeCheckpointIndex: 0,
      toastText: `Daily Challenge (${dateKey}) — Seed #${seed % 100000}`,
      deathOverlaySec: 0,
      result: null,
      shareString: null,
      localPings: [],
    }));
  },

  restartSoloLevel: () => {
    const s = get();
    if (s.mode === "tutorial") s.startTutorial(s.tutorialIndex);
    else if (s.mode === "daily") s.startDaily();
    else if (s.mode === "endless") s.startEndless(s.endlessFloor);
    else s.startCampaignLevel(s.campaignIndex);
  },

  nextSoloLevel: () => {
    const s = get();
    if (s.mode === "tutorial") {
      if (s.tutorialIndex < TUTORIAL_LEVELS.length - 1) {
        s.startTutorial(s.tutorialIndex + 1);
      } else {
        s.startCampaignLevel(1);
      }
    } else if (s.mode === "endless") {
      s.startEndless(s.endlessFloor + 1);
    } else if (s.mode === "solo") {
      if (s.campaignIndex < 12) {
        s.startCampaignLevel(s.campaignIndex + 1);
      } else {
        s.startEndless(1);
      }
    } else {
      s.startDaily();
    }
  },

  trySwapLens: () => {
    const s = get();
    if (s.mode === "coop" || s.mode === "versus") return false;
    if (s.level.lockedLens) return false;
    if (s.flickerCharges < 1) return false;

    const nextLens: LensType = s.lens === "architect" ? "oracle" : "architect";
    set({
      lens: nextLens,
      flickerCharges: Math.max(0, s.flickerCharges - 1),
      blinkRemaining: s.save.settings.reducedMotion ? 0.2 : FLICKER_BLINK_SEC,
      swapTransition: 1.0,
      swapsUsed: s.swapsUsed + 1,
    });
    return true;
  },

  tickSoloTimers: (dt) =>
    set((s) => ({
      elapsedSec: s.elapsedSec + dt,
      flickerCharges: Math.min(
        FLICKER_MAX_CHARGES,
        s.flickerCharges + dt / FLICKER_REGEN_SEC
      ),
      blinkRemaining: Math.max(0, s.blinkRemaining - dt),
      swapTransition: Math.max(0, s.swapTransition - dt * 2.4),
      deathOverlaySec: Math.max(0, s.deathOverlaySec - dt),
    })),

  recordSoloDeath: () =>
    set((s) => ({
      deaths: s.deaths + 1,
      deathOverlaySec: 1.35,
      toastText: "Trap triggered! Respawning at checkpoint...",
    })),

  setActiveCheckpoint: (idx, label) =>
    set({
      activeCheckpointIndex: idx,
      toastText: label ?? `Checkpoint ${idx} reached!`,
    }),

  completeSoloLevel: () => {
    const s = get();
    const breakdown = calculateSoloScore(
      s.level,
      s.elapsedSec,
      s.deaths,
      s.swapsUsed
    );

    const nextSave: HalfsightSaveData = {
      ...s.save,
      campaignBests: { ...s.save.campaignBests },
      dailyBests: { ...s.save.dailyBests },
    };

    let shareString: string | null = null;

    if (s.mode === "tutorial") {
      if (s.tutorialIndex >= TUTORIAL_LEVELS.length - 1) {
        nextSave.tutorialCompleted = true;
      }
    } else if (s.mode === "solo") {
      const prev = nextSave.campaignBests[s.campaignIndex];
      if (!prev || breakdown.totalScore < prev.totalScore) {
        nextSave.campaignBests[s.campaignIndex] = breakdown;
      }
      if (s.campaignIndex >= nextSave.unlockedCampaign && s.campaignIndex < 12) {
        nextSave.unlockedCampaign = s.campaignIndex + 1;
      }
    } else if (s.mode === "endless") {
      if (s.endlessFloor > nextSave.endlessBestFloor) {
        nextSave.endlessBestFloor = s.endlessFloor;
      }
    } else if (s.mode === "daily") {
      shareString = buildDailyShareString(
        s.dailyDateKey,
        breakdown.timeSec,
        breakdown.deaths,
        breakdown.stars
      );
      const prev = nextSave.dailyBests[s.dailyDateKey];
      if (!prev || breakdown.totalScore < prev.totalScore) {
        nextSave.dailyBests[s.dailyDateKey] = {
          dateKey: s.dailyDateKey,
          ...breakdown,
        };
      }
    }

    persistHalfsightSave(nextSave);
    set({
      screen: "results",
      result: breakdown,
      shareString,
      save: nextSave,
    });
  },

  showToast: (text) => set({ toastText: text }),

  setPingWheelOpen: (open) => set({ pingWheelOpen: open }),

  addLocalPing: (ping) =>
    set((s) => ({
      localPings: [...s.localPings.slice(-11), ping],
    })),

  pruneLocalPings: (now) =>
    set((s) => {
      const filtered = s.localPings.filter((p) => p.expiresAt > now);
      return filtered.length === s.localPings.length ? s : { localPings: filtered };
    }),

  pushChatToast: (toast) =>
    set((s) => ({
      chatToasts: [...s.chatToasts.slice(-4), toast],
    })),

  setMpConnection: (connected, playerId) =>
    set((s) => ({
      mpConnected: connected,
      mpPlayerId: playerId !== undefined ? playerId : s.mpPlayerId,
    })),

  setMpError: (err) => set({ mpError: err }),

  applyMpRoomSnapshot: (room) => {
    if (!room) {
      set({ mpRoom: null });
      return;
    }
    const s = get();
    const me = room.players.find((p) => p.playerId === s.mpPlayerId);
    const shouldRegenLevel =
      s.level.seed !== room.seed || s.level.tier !== room.tier;
    const nextLevel = shouldRegenLevel
      ? generateLevel(
          room.seed,
          room.tier,
          room.mode === "versus"
            ? `Versus Round ${room.roundNumber}`
            : `Co-op Sector · ${room.tier.toUpperCase()}`
        )
      : s.level;

    let nextScreen = s.screen;
    if (room.phase === "lobby") {
      nextScreen = "lobby";
    } else if (
      room.phase === "countdown" ||
      room.phase === "playing" ||
      room.phase === "round-end" ||
      room.phase === "won" ||
      room.phase === "failed"
    ) {
      if (s.screen === "lobby" || s.screen === "menu" || s.screen === "playing") {
        nextScreen = "playing";
      }
    }

    set({
      mpRoom: room,
      mode: room.mode,
      level: nextLevel,
      lens: me?.lens ?? s.lens,
      activeCheckpointIndex: room.activeCheckpointIndex,
      screen: nextScreen,
    });
  },
}));
