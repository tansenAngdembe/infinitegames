"use client";

import { Check, Loader2, Lock } from "lucide-react";
import {
  BIRD_CHARACTERS,
  BIRDS_BY_ID,
  type BirdId,
} from "@/lib/multiplayer/birds";
import type { BirdSelectionInfo } from "@/lib/multiplayer/protocol";
import { BirdBadgeSvg } from "./BirdBadgeSvg";
import { BirdPreview3D } from "./BirdPreview3D";

interface BirdSelectorProps {
  selectedBird: BirdId;
  onSelect: (birdId: BirdId) => void;
  disabled?: boolean;
  compact?: boolean;
  /** Real-time room-scoped bird ownership map (birdId -> owner info) */
  takenBirds?: Partial<Record<BirdId, BirdSelectionInfo>>;
  /** Local player's server-issued ID so we distinguish our bird from others */
  currentPlayerId?: string;
  /** Bird ID currently awaiting server confirmation */
  pendingBirdId?: BirdId | null;
  /** Called if user clicks a bird currently owned by another player */
  onUnavailableClick?: (birdId: BirdId, ownerNickname: string) => void;
}

export function BirdSelector({
  selectedBird,
  onSelect,
  disabled = false,
  compact = false,
  takenBirds,
  currentPlayerId,
  pendingBirdId = null,
  onUnavailableClick,
}: BirdSelectorProps) {
  const activeSpec = BIRDS_BY_ID[selectedBird];

  return (
    <div className="space-y-4">
      {!compact && (
        <div className="grid gap-4 sm:grid-cols-12 sm:items-center">
          <div className="sm:col-span-6">
            <BirdPreview3D
              birdId={selectedBird}
              className="aspect-[4/3] w-full"
            />
          </div>

          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4 sm:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-md bg-[var(--accent)]/12 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                Selected Bird
              </span>
              {disabled && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                  <Lock className="h-3 w-3" />
                  Locked in match
                </span>
              )}
            </div>

            <h3 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
              {activeSpec.name}
            </h3>
            <p className="text-xs font-medium text-[var(--accent)]">
              {activeSpec.personality}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {activeSpec.signatureDetail}
            </p>
            <p className="mt-3 border-t border-[var(--border)] pt-2.5 text-[11px] text-[var(--text-muted)]">
              Purely cosmetic — all 10 birds share identical speed, gravity, and
              hitboxes for fair competition.
            </p>
          </div>
        </div>
      )}

      {/* 10 Bird Selection Grid */}
      <div
        role="radiogroup"
        aria-label="Choose your 3D bird character"
        className={`grid gap-2 ${
          compact
            ? "grid-cols-2 xs:grid-cols-3 sm:grid-cols-5"
            : "grid-cols-2 xs:grid-cols-3 sm:grid-cols-5"
        }`}
      >
        {BIRD_CHARACTERS.map((bird) => {
          const owner = takenBirds?.[bird.id];
          const isOwnedByOther = Boolean(
            owner && (!currentPlayerId || owner.playerId !== currentPlayerId)
          );
          const isSelected = bird.id === selectedBird && !isOwnedByOther;
          const isPending = pendingBirdId === bird.id;
          const isBusy = pendingBirdId !== null;

          const ariaLabel = isOwnedByOther && owner
            ? `${bird.name} — In use by ${owner.nickname}`
            : isSelected
            ? `${bird.name} — Selected`
            : isPending
            ? `${bird.name} — Selecting...`
            : `${bird.name} — Available`;

          const handleClick = () => {
            if (disabled || isBusy) return;
            if (isOwnedByOther && owner) {
              onUnavailableClick?.(bird.id, owner.nickname);
              return;
            }
            if (isSelected) return;
            onSelect(bird.id);
          };

          return (
            <button
              key={bird.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-disabled={disabled || isOwnedByOther || isBusy}
              aria-label={ariaLabel}
              disabled={disabled}
              onClick={handleClick}
              title={
                isOwnedByOther && owner
                  ? `In use by ${owner.nickname}${owner.connected ? "" : " (reconnecting)"}`
                  : isSelected
                  ? "Your current bird"
                  : `Select ${bird.name}`
              }
              style={{
                backgroundColor: isSelected ? bird.swatchBg : undefined,
              }}
              className={`tile-3d group relative flex flex-col items-center rounded-[10px] border p-2 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-55 ${
                isOwnedByOther
                  ? "cursor-not-allowed border-[var(--border)] bg-[var(--surface-subtle)]/80 opacity-65"
                  : isSelected
                  ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/40"
                  : isPending
                  ? "cursor-wait border-[var(--accent)]/60 bg-[var(--surface)] ring-1 ring-[var(--accent)]/25"
                  : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
              }`}
            >
              {/* Status indicator badge */}
              {isPending ? (
                <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)]/15 text-[var(--accent)]">
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                </span>
              ) : isSelected ? (
                <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)] text-white">
                  <Check className="h-2.5 w-2.5" />
                </span>
              ) : isOwnedByOther ? (
                <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-500/20 text-slate-600 dark:text-slate-300">
                  <Lock className="h-2.5 w-2.5" />
                </span>
              ) : null}

              <BirdBadgeSvg
                birdId={bird.id}
                className={`${compact ? "h-9 w-9" : "h-12 w-12"} ${
                  isOwnedByOther
                    ? "grayscale-[45%]"
                    : "transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transform-none"
                }`}
              />

              <span
                className={`mt-1 font-semibold leading-tight ${
                  isSelected
                    ? "text-[#20242C]"
                    : isOwnedByOther
                    ? "text-[var(--text-muted)]"
                    : "text-[var(--text-primary)]"
                } ${compact ? "text-[11px]" : "text-xs"}`}
              >
                {bird.name}
              </span>

              {isOwnedByOther && owner ? (
                <span className="mt-1 inline-flex max-w-full flex-col items-center gap-0.5">
                  <span className="rounded bg-slate-200/90 px-1.5 py-0.2 text-[9px] font-semibold uppercase tracking-wide text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    In Use
                  </span>
                  <span className="max-w-[92px] truncate text-[10px] font-medium text-[var(--text-muted)]">
                    {owner.nickname}
                  </span>
                </span>
              ) : isSelected && takenBirds ? (
                <span className="mt-1 rounded bg-[var(--accent)]/15 px-1.5 py-0.2 text-[9px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                  Yours
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
