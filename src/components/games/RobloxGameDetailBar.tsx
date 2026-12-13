"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Heart, Share2, Trophy } from "lucide-react";
import type { GameSlug } from "@/types/game";
import { GAMES_BY_SLUG } from "@/data/games";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useUiMode } from "@/components/layout/UiModeProvider";
import { SoundToggle } from "@/components/audio/SoundToggle";
import { AudioSettingsPanel } from "@/components/audio/AudioSettingsPanel";

/**
 * Compact Roblox-style in-game mini-bar for standalone 3D game pages.
 * Renders ONLY when `isNewUI` is active; returns null in Classic UI.
 */
export function RobloxGameDetailBar({ slug }: { slug: GameSlug }) {
  const { isNewUI } = useUiMode();
  const { hydrated, isFavorite, getBestScore, toggleFavorite } = useArcadeStorage();
  const [copied, setCopied] = useState(false);

  if (!isNewUI) return null;

  const game = GAMES_BY_SLUG[slug];
  if (!game) return null;

  const favored = hydrated && isFavorite(slug);
  const bestScore = hydrated ? getBestScore(slug) : undefined;

  const handleShare = () => {
    if (typeof window === "undefined") return;
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-[16px] border border-[#2A3246] bg-[#161922] px-3.5 py-2.5 shadow-md">
      <div className="flex items-center gap-2.5">
        <Link
          href="/games"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#2F3952] bg-[#1C212E] px-3.5 text-xs font-extrabold text-[#F8FAFC] transition-colors hover:border-[#10B981] hover:bg-[#252C3D]"
        >
          <ArrowLeft className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
          <span>Back to Games</span>
        </Link>

        <span className="hidden rounded-full bg-[#252C3D] px-3 py-1 text-xs font-extrabold text-[#C0CADB] sm:inline-block">
          {game.category}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {bestScore !== undefined && (
          <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3 text-xs font-extrabold tabular-nums text-[#FBBF24]">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            {game.scoreLabel}: {bestScore}
            {game.scoreUnit ? ` ${game.scoreUnit}` : ""}
          </span>
        )}

        <SoundToggle gameSlug={slug} />
        <AudioSettingsPanel activeGame={slug} />

        <button
          type="button"
          onClick={() => toggleFavorite(slug)}
          aria-label={
            favored
              ? `Remove ${game.title} from favorites`
              : `Add ${game.title} to favorites`
          }
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold transition-colors ${
            favored
              ? "border-rose-400/50 bg-rose-950/70 text-rose-300"
              : "border-[#2F3952] bg-[#1C212E] text-[#F8FAFC] hover:bg-[#252C3D]"
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${favored ? "fill-current" : ""}`} aria-hidden="true" />
          <span>{favored ? "Favorited" : "Favorite"}</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          aria-label={`Copy link to ${game.title}`}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#2F3952] bg-[#1C212E] px-3 text-xs font-extrabold text-[#C0CADB] transition-colors hover:bg-[#252C3D] hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
              <span className="text-[#34D399]">Copied</span>
            </>
          ) : (
            <>
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Share</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
