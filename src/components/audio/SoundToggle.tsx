"use client";

import { Volume2, VolumeX } from "lucide-react";
import type { GameSlug } from "@/types/game";
import { AudioManager } from "@/lib/audio/AudioManager";
import {
  isGameMutedInSettings,
  useAudioSettings,
} from "@/lib/audio/AudioSettings";

interface SoundToggleProps {
  /** Optional game slug to toggle mute for a specific game instead of global master */
  gameSlug?: GameSlug;
  /** Show text label alongside icon */
  showLabel?: boolean;
  className?: string;
}

export function SoundToggle({
  gameSlug,
  showLabel = false,
  className = "",
}: SoundToggleProps) {
  const { settings, update, toggleGameMute } = useAudioSettings();

  const isMuted = gameSlug
    ? isGameMutedInSettings(settings, gameSlug)
    : !settings.masterEnabled;

  const handleToggle = () => {
    AudioManager.unlockAudioContext();
    if (gameSlug) {
      // If master was disabled globally, re-enable master & unmute this game
      if (!settings.masterEnabled) {
        update({
          masterEnabled: true,
          mutedGames: { ...settings.mutedGames, [gameSlug]: false },
        });
        AudioManager.play("ui:toggle", { force: true });
        return;
      }
      const next = toggleGameMute(gameSlug);
      if (!next.mutedGames[gameSlug]) {
        AudioManager.play("ui:toggle", { force: true });
      }
    } else {
      const nextEnabled = !settings.masterEnabled;
      update({ masterEnabled: nextEnabled });
      if (nextEnabled) {
        AudioManager.play("ui:toggle", { force: true });
      }
    }
  };

  const label = gameSlug
    ? isMuted
      ? "Unmute this game"
      : "Mute this game"
    : isMuted
    ? "Unmute all audio"
    : "Mute all audio";

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={label}
      aria-pressed={!isMuted}
      title={label}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm font-medium transition-colors hover:bg-[var(--surface-subtle)] ${
        showLabel ? "px-3" : "w-9"
      } ${
        isMuted
          ? "text-[var(--text-muted)]"
          : "text-[var(--text-primary)]"
      } ${className}`}
    >
      {isMuted ? (
        <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <Volume2 className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
      )}
      {showLabel && <span>{isMuted ? "Muted" : "Sound On"}</span>}
    </button>
  );
}
