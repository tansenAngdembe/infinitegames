"use client";

import { Check, Flame, Globe2, Layers, Lock, ShieldCheck } from "lucide-react";
import {
  ENVIRONMENTS_BY_ID,
  FLAPPY_LEVELS,
  type CountryEnvironmentId,
  type FlappyGameMode,
  type FlappyLevelId,
} from "@/lib/multiplayer/gameConfig";

interface MatchSettingsSelectorProps {
  level: FlappyLevelId;
  gameMode: FlappyGameMode;
  environmentId: CountryEnvironmentId;
  onChangeLevel?: (level: FlappyLevelId) => void;
  onChangeGameMode?: (mode: FlappyGameMode) => void;
  /** True when user cannot modify settings (e.g. non-host guest or active match) */
  readOnly?: boolean;
  readOnlyReason?: string;
  compact?: boolean;
}

export function MatchSettingsSelector({
  level,
  gameMode,
  environmentId,
  onChangeLevel,
  onChangeGameMode,
  readOnly = false,
  readOnlyReason,
  compact = false,
}: MatchSettingsSelectorProps) {
  const env = ENVIRONMENTS_BY_ID[environmentId];

  return (
    <div className="space-y-5">
      {/* 1. FIVE LEVELS */}
      <div>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-[var(--accent)]" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Difficulty Level (1–5)
            </h3>
          </div>
          {readOnly && readOnlyReason && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <Lock className="h-3 w-3" />
              {readOnlyReason}
            </span>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label="Select difficulty level"
          className={`grid gap-2 ${
            compact
              ? "grid-cols-2 sm:grid-cols-5"
              : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-5"
          }`}
        >
          {FLAPPY_LEVELS.map((lvl) => {
            const selected = lvl.id === level;
            return (
              <button
                key={lvl.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={readOnly}
                onClick={() => !readOnly && onChangeLevel?.(lvl.id)}
                className={`tile-3d relative flex flex-col justify-between rounded-[10px] border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-default ${
                  selected
                    ? "border-[var(--accent)] bg-[var(--surface)] ring-2 ring-[var(--accent)]/30"
                    : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] disabled:opacity-70"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span
                      style={{ backgroundColor: `${lvl.accentHex}1F`, color: lvl.accentHex }}
                      className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                    >
                      {lvl.difficultyLabel}
                    </span>
                    {selected && (
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)] text-white">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    {lvl.name}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-[var(--text-secondary)]">
                    {lvl.shortDescription}
                  </p>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 border-t border-[var(--border)] pt-2 text-[10px] font-medium text-[var(--text-muted)]">
                  <span>{lvl.previewTag}</span>
                  {gameMode === "fire" && (
                    <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300">
                      <Flame className="h-2.5 w-2.5" />
                      {lvl.fireNote}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. TWO GAME MODES: CLASSIC vs FIRE FLAME MODE */}
      <div>
        <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
          Game Mode
        </h3>
        <div
          role="radiogroup"
          aria-label="Select game mode"
          className="grid gap-3 sm:grid-cols-2"
        >
          {/* Classic Mode */}
          <button
            type="button"
            role="radio"
            aria-checked={gameMode === "classic"}
            disabled={readOnly}
            onClick={() => !readOnly && onChangeGameMode?.("classic")}
            className={`tile-3d flex items-start gap-3 rounded-[10px] border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-default ${
              gameMode === "classic"
                ? "border-[var(--accent)] bg-[var(--surface)] ring-2 ring-[var(--accent)]/30"
                : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] disabled:opacity-70"
            }`}
          >
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/12 text-[var(--accent)]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Classic Mode
                </p>
                {gameMode === "classic" && (
                  <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-semibold text-white">
                    Selected
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Standard country-themed poles tuned to your selected level, with
                3 lives and smooth recovery protection.
              </p>
            </div>
          </button>

          {/* Fire Flame Mode */}
          <button
            type="button"
            role="radio"
            aria-checked={gameMode === "fire"}
            disabled={readOnly}
            onClick={() => !readOnly && onChangeGameMode?.("fire")}
            className={`tile-3d flex items-start gap-3 rounded-[10px] border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:cursor-default ${
              gameMode === "fire"
                ? "border-amber-500 bg-[var(--surface)] ring-2 ring-amber-500/30"
                : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] disabled:opacity-70"
            }`}
          >
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Flame className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Fire Flame Mode
                </p>
                {gameMode === "fire" && (
                  <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                    Selected
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Animated 3D flame obstacles adapted to each country theme, with
                wider safe passages, gradual level scaling, and 3 lives.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* 3. RANDOM COUNTRY ENVIRONMENT PREVIEW */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3.5">
        <div className="flex items-center gap-3">
          {/* Mini themed world swatch */}
          <div
            aria-hidden="true"
            style={{
              background: `linear-gradient(180deg, ${env.skyTopHex} 0%, ${env.skyHex} 66%, ${env.turfHex} 66%, ${env.groundHex} 100%)`,
            }}
            className="relative flex h-12 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border-strong)] shadow-xs"
          >
            <span
              style={{ backgroundColor: env.pillarHex, borderColor: env.capHex }}
              className="h-6 w-2.5 rounded-xs border-t-2"
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                Random World Environment
              </span>
            </div>
            <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
              {env.country} — {env.title}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {env.subtitle}
            </p>
          </div>
        </div>

        <span className="rounded-md bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
          Randomly selected each match (8 countries)
        </span>
      </div>
    </div>
  );
}
