import { useSyncExternalStore } from "react";
import type { GameSlug } from "@/types/game";

export interface AudioSettingsState {
  masterEnabled: boolean;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  mutedGames: Partial<Record<GameSlug, boolean>>;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettingsState = {
  masterEnabled: true,
  sfxEnabled: true,
  musicEnabled: true,
  masterVolume: 0.75,
  sfxVolume: 0.85,
  musicVolume: 0.45,
  mutedGames: {},
};

const STORAGE_KEY = "playgrid_audio_settings_v1";
const SYNC_EVENT = "playgrid-audio-settings-updated";

let cachedRaw: string | null = null;
let cachedSnapshot: AudioSettingsState = DEFAULT_AUDIO_SETTINGS;

function clamp01(val: unknown, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(1, num));
}

export function readAudioSettings(): AudioSettingsState {
  if (typeof window === "undefined") return DEFAULT_AUDIO_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedSnapshot;
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = DEFAULT_AUDIO_SETTINGS;
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw) as Partial<AudioSettingsState>;
    cachedSnapshot = {
      masterEnabled:
        typeof parsed.masterEnabled === "boolean"
          ? parsed.masterEnabled
          : DEFAULT_AUDIO_SETTINGS.masterEnabled,
      sfxEnabled:
        typeof parsed.sfxEnabled === "boolean"
          ? parsed.sfxEnabled
          : DEFAULT_AUDIO_SETTINGS.sfxEnabled,
      musicEnabled:
        typeof parsed.musicEnabled === "boolean"
          ? parsed.musicEnabled
          : DEFAULT_AUDIO_SETTINGS.musicEnabled,
      masterVolume: clamp01(
        parsed.masterVolume,
        DEFAULT_AUDIO_SETTINGS.masterVolume
      ),
      sfxVolume: clamp01(parsed.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
      musicVolume: clamp01(
        parsed.musicVolume,
        DEFAULT_AUDIO_SETTINGS.musicVolume
      ),
      mutedGames:
        parsed.mutedGames && typeof parsed.mutedGames === "object"
          ? parsed.mutedGames
          : {},
    };
    return cachedSnapshot;
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
}

export function writeAudioSettings(next: AudioSettingsState): void {
  if (typeof window === "undefined") return;
  try {
    const normalized: AudioSettingsState = {
      ...next,
      masterVolume: clamp01(next.masterVolume, DEFAULT_AUDIO_SETTINGS.masterVolume),
      sfxVolume: clamp01(next.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
      musicVolume: clamp01(next.musicVolume, DEFAULT_AUDIO_SETTINGS.musicVolume),
    };
    const serialized = JSON.stringify(normalized);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedSnapshot = normalized;
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    // Ignore private mode / quota errors cleanly
  }
}

export function updateAudioSettings(
  patch: Partial<AudioSettingsState>
): AudioSettingsState {
  const current = readAudioSettings();
  const next: AudioSettingsState = {
    ...current,
    ...patch,
    mutedGames: patch.mutedGames ?? current.mutedGames,
  };
  writeAudioSettings(next);
  return next;
}

export function toggleGameAudioMute(slug: GameSlug): AudioSettingsState {
  const current = readAudioSettings();
  const nextMuted = !Boolean(current.mutedGames[slug]);
  const next: AudioSettingsState = {
    ...current,
    mutedGames: {
      ...current.mutedGames,
      [slug]: nextMuted,
    },
  };
  writeAudioSettings(next);
  return next;
}

export function resetAudioSettings(): AudioSettingsState {
  writeAudioSettings(DEFAULT_AUDIO_SETTINGS);
  return DEFAULT_AUDIO_SETTINGS;
}

export function isGameMutedInSettings(
  settings: AudioSettingsState,
  slug?: GameSlug | "ui" | "flappy-multiplayer"
): boolean {
  if (!settings.masterEnabled) return true;
  if (!slug || slug === "ui") return false;
  if (slug === "flappy-multiplayer") {
    return Boolean(settings.mutedGames["flappy-game"]);
  }
  return Boolean(settings.mutedGames[slug]);
}

export function getEffectiveSfxVolume(
  settings: AudioSettingsState,
  group?: GameSlug | "ui" | "flappy-multiplayer"
): number {
  if (!settings.masterEnabled || !settings.sfxEnabled) return 0;
  if (group === "flappy-multiplayer" && settings.mutedGames["flappy-game"]) {
    return 0;
  }
  if (
    group &&
    group !== "ui" &&
    group !== "flappy-multiplayer" &&
    settings.mutedGames[group]
  ) {
    return 0;
  }
  return settings.masterVolume * settings.sfxVolume;
}

export function getEffectiveMusicVolume(
  settings: AudioSettingsState,
  game?: GameSlug
): number {
  if (!settings.masterEnabled || !settings.musicEnabled) return 0;
  if (game && settings.mutedGames[game]) return 0;
  return settings.masterVolume * settings.musicVolume;
}

export function subscribeAudioSettings(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SYNC_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(SYNC_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getServerAudioSettings(): AudioSettingsState {
  return DEFAULT_AUDIO_SETTINGS;
}

export function useAudioSettings() {
  const settings = useSyncExternalStore(
    subscribeAudioSettings,
    readAudioSettings,
    getServerAudioSettings
  );

  return {
    settings,
    update: updateAudioSettings,
    toggleGameMute: toggleGameAudioMute,
    reset: resetAudioSettings,
  };
}
