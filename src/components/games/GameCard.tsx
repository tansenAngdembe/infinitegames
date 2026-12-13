"use client";

import Link from "next/link";
import { ArrowRight, Heart, Trophy } from "lucide-react";
import type { GameMeta } from "@/types/game";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useUiMode } from "@/components/layout/UiModeProvider";
import { GameTile } from "@/components/ui/library/GameTile";
import { GameThumbnail } from "./GameThumbnail";

interface GameCardProps {
  game: GameMeta;
  compact?: boolean;
}

export function GameCard({ game, compact = false }: GameCardProps) {
  const { isNewUI } = useUiMode();
  const { hydrated, isFavorite, getBestScore, toggleFavorite } =
    useArcadeStorage();
  const favored = hydrated && isFavorite(game.slug);
  const bestScore = hydrated ? getBestScore(game.slug) : undefined;

  if (isNewUI) {
    return <GameTile game={game} />;
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      {/* Thumbnail area */}
      <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--border)] bg-[var(--surface-subtle)]">
        <Link
          href={`/games/${game.slug}`}
          tabIndex={-1}
          aria-hidden="true"
          className="block h-full w-full transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        >
          <GameThumbnail slug={game.slug} />
        </Link>

        {/* Badges */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5">
          {game.popular && (
            <span className="rounded-md bg-[var(--surface)]/95 px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border)]">
              Popular
            </span>
          )}
          <span className="rounded-md bg-[#20242C]/80 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white backdrop-blur-[2px]">
            3D
          </span>
        </div>

        {/* Favorite toggle */}
        <button
          type="button"
          onClick={() => toggleFavorite(game.slug)}
          aria-label={
            favored
              ? `Remove ${game.title} from favorites`
              : `Add ${game.title} to favorites`
          }
          className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
            favored
              ? "border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-500/40 dark:bg-rose-950/70 dark:text-rose-400"
              : "border-[var(--border)] bg-[var(--surface)]/90 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Heart
            className={`h-4 w-4 ${favored ? "fill-current" : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Content */}
      <div className={`flex flex-1 flex-col ${compact ? "p-3.5" : "p-4"}`}>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="inline-block rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            {game.category}
          </span>
          {bestScore !== undefined && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-[var(--text-secondary)]">
              <Trophy className="h-3 w-3 text-amber-600 dark:text-amber-400" />
              {bestScore}
              {game.scoreUnit ? ` ${game.scoreUnit}` : ""}
            </span>
          )}
        </div>

        <h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
          <Link
            href={`/games/${game.slug}`}
            className="hover:text-[var(--accent)] transition-colors"
          >
            {game.title}
          </Link>
        </h3>

        {!compact && (
          <p className="mt-1.5 line-clamp-2 flex-1 text-sm leading-relaxed text-[var(--text-secondary)]">
            {game.shortDescription}
          </p>
        )}

        <div className={compact ? "mt-3" : "mt-4"}>
          <Link
            href={`/games/${game.slug}`}
            className="tile-3d inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
          >
            <span>Play Now</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
