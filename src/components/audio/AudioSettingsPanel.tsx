"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Music,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { GAMES, GAMES_BY_SLUG } from "@/data/games";
import type { GameSlug } from "@/types/game";
import { AudioManager } from "@/lib/audio/AudioManager";
import { useAudioSettings } from "@/lib/audio/AudioSettings";
import { MUSIC_REGISTRY } from "@/lib/audio/SoundRegistry";

interface AudioSettingsPanelProps {
  /** Highlights the active game at the top of per-game mute controls */
  activeGame?: GameSlug;
  /** Optional text label next to the settings gear icon */
  triggerLabel?: string;
  align?: "left" | "right";
}

function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45 ${
        checked
          ? "border-[var(--accent)] bg-[var(--accent)]"
          : "border-[var(--border-strong)] bg-[var(--surface-subtle)]"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform motion-reduce:transition-none ${
          checked ? "translate-x-4" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

export function AudioSettingsPanel({
  activeGame,
  triggerLabel,
  align = "right",
}: AudioSettingsPanelProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const dialogId = useId();
  const { settings, update, toggleGameMute, reset } = useAudioSettings();

  // Close on outside click or Escape key
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const orderedGames = activeGame
    ? [
        GAMES_BY_SLUG[activeGame],
        ...GAMES.filter((g) => g.slug !== activeGame),
      ]
    : GAMES;

  const activeTrack = activeGame ? MUSIC_REGISTRY[activeGame] : null;
  const masterMuted = !settings.masterEnabled;

  const handleTestSfx = () => {
    AudioManager.unlockAudioContext();
    AudioManager.play("ui:toggle", { force: true });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          AudioManager.unlockAudioContext();
          setOpen((v) => !v);
        }}
        aria-label="Audio settings"
        aria-expanded={open}
        aria-controls={dialogId}
        title="Audio settings"
        className={`relative inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] ${
          triggerLabel ? "px-3" : "w-9"
        }`}
      >
        <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
        {triggerLabel && <span>{triggerLabel}</span>}
        {masterMuted && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500"
          />
        )}
      </button>

      {open && (
        <div
          id={dialogId}
          role="dialog"
          aria-label="Game audio settings"
          className={`fixed inset-x-4 top-[4.5rem] z-50 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-lg sm:absolute sm:inset-x-auto sm:top-11 sm:w-[340px] ${
            align === "right" ? "sm:right-0" : "sm:left-0"
          }`}
        >
          {/* Header */}
          <div className="mb-3.5 flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Audio Settings
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Preferences save automatically across all games
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close audio settings"
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Primary Controls */}
          <div className="space-y-4">
            {/* Master */}
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {settings.masterEnabled ? (
                    <Volume2 className="h-4 w-4 text-[var(--accent)]" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
                  )}
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Master Audio
                  </span>
                </div>
                <ToggleSwitch
                  checked={settings.masterEnabled}
                  onChange={(next) => {
                    update({ masterEnabled: next });
                    if (next) AudioManager.play("ui:toggle", { force: true });
                  }}
                  label="Toggle master audio"
                />
              </div>

              <div className="mt-2.5 flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.masterVolume * 100)}
                  disabled={!settings.masterEnabled}
                  onChange={(e) =>
                    update({ masterVolume: Number(e.target.value) / 100 })
                  }
                  aria-label="Master volume"
                  className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45"
                />
                <span className="w-9 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                  {Math.round(settings.masterVolume * 100)}%
                </span>
              </div>
            </div>

            {/* Sound Effects */}
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Sound Effects
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTestSfx}
                    disabled={!settings.masterEnabled || !settings.sfxEnabled}
                    className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-45"
                  >
                    Test
                  </button>
                  <ToggleSwitch
                    checked={settings.sfxEnabled}
                    disabled={!settings.masterEnabled}
                    onChange={(next) => {
                      update({ sfxEnabled: next });
                      if (next) AudioManager.play("ui:click", { force: true });
                    }}
                    label="Toggle sound effects"
                  />
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.sfxVolume * 100)}
                  disabled={!settings.masterEnabled || !settings.sfxEnabled}
                  onChange={(e) =>
                    update({ sfxVolume: Number(e.target.value) / 100 })
                  }
                  aria-label="Sound effects volume"
                  className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45"
                />
                <span className="w-9 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
            </div>

            {/* Background Music */}
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Music className="h-4 w-4 text-[var(--accent)]" />
                  <div>
                    <span className="block text-xs font-semibold text-[var(--text-primary)]">
                      Background Music
                    </span>
                    {activeTrack && (
                      <span className="block text-[10px] text-[var(--text-muted)]">
                        {activeTrack.title} · {activeTrack.mood}
                      </span>
                    )}
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.musicEnabled}
                  disabled={!settings.masterEnabled}
                  onChange={(next) => update({ musicEnabled: next })}
                  label="Toggle background music"
                />
              </div>

              <div className="mt-2.5 flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.musicVolume * 100)}
                  disabled={!settings.masterEnabled || !settings.musicEnabled}
                  onChange={(e) =>
                    update({ musicVolume: Number(e.target.value) / 100 })
                  }
                  aria-label="Background music volume"
                  className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45"
                />
                <span className="w-9 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
            </div>

            {/* Per-Game Sound Controls */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Individual Game Sound
                </span>
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    AudioManager.play("ui:click", { force: true });
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>

              <ul className="max-h-44 divide-y divide-[var(--border)] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                {orderedGames.map((game) => {
                  const isMuted = Boolean(settings.mutedGames[game.slug]);
                  const isCurrent = game.slug === activeGame;
                  return (
                    <li
                      key={game.slug}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-medium text-[var(--text-primary)]">
                          {game.shortTitle}
                        </span>
                        {isCurrent && (
                          <span className="ml-1.5 rounded bg-[var(--accent)]/15 px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent)]">
                            Playing
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleGameMute(game.slug)}
                        disabled={!settings.masterEnabled}
                        aria-label={
                          isMuted
                            ? `Unmute ${game.title}`
                            : `Mute ${game.title}`
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-45 ${
                          isMuted
                            ? "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
                            : "border-[var(--accent)]/30 bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--accent)]"
                        }`}
                      >
                        {isMuted ? (
                          <>
                            <VolumeX className="h-3 w-3" />
                            Muted
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3 w-3 text-[var(--accent)]" />
                            On
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
