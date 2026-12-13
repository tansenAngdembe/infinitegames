"use client";

import React from "react";
import Link from "next/link";
import { Clock, Heart, Play, Radio, Trophy } from "lucide-react";
import type { GameMeta } from "@/types/game";
import { MULTIPLAYER_GAMES } from "@/data/multiplayerGames";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { GameThumbnail } from "@/components/games/GameThumbnail";

const LIVE_ONLINE_SLUGS = new Set(
  MULTIPLAYER_GAMES.filter((m) => m.status === "live-online").map((m) => m.thumbnailSlug)
);

export interface GameTileProps {
  game: GameMeta;
  /** Real play count from useArcadeStorage when rendered inside 'Continue Playing' */
  playCount?: number;
  className?: string;
}

/**
 * Signature Roblox-inspired Game Tile:
 * - Chunky rounded 16px card on #1C212E elevated surface
 * - Crisp 16:9 GameThumbnail with hover scale, emerald border glow, and Play overlay pill
 * - Whole tile navigates directly to `/games/${game.slug}` (exact href preserved)
 * - Displays ONLY genuine platform data (Category, real Online/2P/Solo tag, real Popular flag,
 *   real saved Best Score or Play Count, and real Favorite toggle). Zero invented metrics.
 */
export function GameTile({ game, playCount, className = "" }: GameTileProps) {
  const { hydrated, isFavorite, getBestScore, toggleFavorite } = useArcadeStorage();
  const favored = hydrated && isFavorite(game.slug);
  const bestScore = hydrated ? getBestScore(game.slug) : undefined;

  const isLiveOnline = LIVE_ONLINE_SLUGS.has(game.slug);
  const hasTwoPlayerTag = game.tags.some(
    (t) => t.includes("2-player") || t.includes("multiplayer")
  );
  const modeLabel = isLiveOnline ? "Online" : hasTwoPlayerTag ? "2 Player" : "Solo";

  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-[16px] border border-[#283044] bg-[#1C212E] shadow-[0_6px_18px_-6px_rgba(0,0,0,0.55)] transition-all duration-150 hover:-translate-y-1 hover:border-[#10B981] hover:shadow-[0_12px_28px_-6px_rgba(16,185,129,0.34)] focus-within:border-[#38BDF8] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${className}`}
    >
      {/* Full-card stretched primary link (preserves exact /games/[slug] href & single keyboard stop) */}
      <Link
        href={`/games/${game.slug}`}
        aria-label={`Play ${game.title} (${game.category}, ${modeLabel})`}
        className="flex flex-1 flex-col focus:outline-none"
      >
        {/* 16:9 Artwork Stage */}
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#12151E]">
          <div className="h-full w-full transition-transform duration-200 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
            <GameThumbnail slug={game.slug} />
          </div>

          {/* Subtle bottom vignette for crisp badge contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#0F1117]/80 to-transparent"
          />

          {/* Top-left Real Badges */}
          <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
            {game.popular && (
              <span className="rounded-full bg-[#F59E0B] px-2.5 py-0.5 text-[11px] font-extrabold text-[#1C1302] shadow-sm">
                Popular
              </span>
            )}
            {isLiveOnline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#059669]/95 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm backdrop-blur-xs">
                <Radio className="h-3 w-3" aria-hidden="true" />
                Online
              </span>
            )}
          </div>

          {/* Hover / Focus Play Pill Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0F1117]/35 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-4 py-2 text-sm font-extrabold text-[#04150F] shadow-lg">
              <Play className="h-4 w-4 fill-current" />
              Play
            </span>
          </div>
        </div>

        {/* Tile Footer Info */}
        <div className="flex flex-1 flex-col justify-between p-3.5">
          <div>
            <h3 className="line-clamp-1 text-[16px] font-extrabold tracking-tight text-[#F8FAFC] group-hover:text-[#34D399]">
              {game.title}
            </h3>
            <p className="mt-1 line-clamp-1 text-[14px] text-[#B8C4D9]">
              {game.tagline}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-[#262D3F] px-2.5 py-0.5 text-xs font-bold text-[#C0CADB]">
                {game.category}
              </span>
              <span className="rounded-full border border-[#313B52] px-2 py-0.5 text-xs font-bold text-[#9AA8BE]">
                {modeLabel}
              </span>
            </div>

            {playCount !== undefined ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold tabular-nums text-[#34D399]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {playCount}x
              </span>
            ) : bestScore !== undefined ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold tabular-nums text-[#FBBF24]">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                {bestScore}
                {game.scoreUnit ? ` ${game.scoreUnit}` : ""}
              </span>
            ) : null}
          </div>
        </div>
      </Link>

      {/* Independent Favorite Button layered cleanly in top-right corner */}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleFavorite(game.slug);
        }}
        aria-label={
          favored
            ? `Remove ${game.title} from favorites`
            : `Add ${game.title} to favorites`
        }
        className={`absolute right-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-xs transition-transform duration-150 active:scale-95 ${
          favored
            ? "border-rose-400/60 bg-rose-950/85 text-rose-400"
            : "border-white/15 bg-[#0F1117]/75 text-[#C0CADB] hover:border-white/35 hover:text-white"
        }`}
      >
        <Heart className={`h-4 w-4 ${favored ? "fill-current" : ""}`} aria-hidden="true" />
      </button>
    </article>
  );
}
