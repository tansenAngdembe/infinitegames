"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import {
  ChevronRight,
  Clock,
  Heart,
  Info,
  Keyboard,
  Lightbulb,
  Trophy,
} from "lucide-react";
import type { GameMeta } from "@/types/game";
import { getRelatedGames } from "@/data/games";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { AdBanner } from "@/components/ads/AdBanner";
import { SoundToggle } from "@/components/audio/SoundToggle";
import { AudioSettingsPanel } from "@/components/audio/AudioSettingsPanel";
import { GameFullscreenStage } from "@/components/ui/GameFullscreenStage";
import { GameCard } from "./GameCard";

interface GamePageShellProps {
  game: GameMeta;
  children: ReactNode;
}

export function GamePageShell({ game, children }: GamePageShellProps) {
  const { hydrated, isFavorite, getBestScore, toggleFavorite, recordPlayed } =
    useArcadeStorage();
  const favored = hydrated && isFavorite(game.slug);
  const bestScore = hydrated ? getBestScore(game.slug) : undefined;
  const related = getRelatedGames(game.slug);

  useEffect(() => {
    recordPlayed(game.slug);
  }, [game.slug, recordPlayed]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb Navigation */}
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]"
      >
        <Link href="/" className="hover:text-[var(--text-primary)]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <Link href="/games" className="hover:text-[var(--text-primary)]">
          Games
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <Link
          href={`/games?category=${encodeURIComponent(game.category)}`}
          className="hover:text-[var(--text-primary)]"
        >
          {game.category}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <span className="font-medium text-[var(--text-primary)]">
          {game.title}
        </span>
      </nav>

      {/* Game Title Header */}
      <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
              {game.category}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5" />
              {game.estimatedTime}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            {game.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)] sm:text-base">
            {game.tagline}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {bestScore !== undefined && (
            <div className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium tabular-nums text-[var(--text-primary)]">
              <Trophy className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>
                {game.scoreLabel}: {bestScore}
                {game.scoreUnit ? ` ${game.scoreUnit}` : ""}
              </span>
            </div>
          )}

          <SoundToggle gameSlug={game.slug} showLabel />
          <AudioSettingsPanel activeGame={game.slug} triggerLabel="Audio" />

          <button
            type="button"
            onClick={() => toggleFavorite(game.slug)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors ${
              favored
                ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-300"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            }`}
          >
            <Heart className={`h-4 w-4 ${favored ? "fill-current" : ""}`} />
            <span>{favored ? "Favorited" : "Favorite"}</span>
          </button>
        </div>
      </div>

      {/* Advertisement Above Game (Separated safely from game controls) */}
      <AdBanner placement="game-top" format="horizontal" className="mb-6 mt-0" />

      {/* Primary Playable Game Stage */}
      <section
        aria-label={`${game.title} playable area`}
        className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6"
      >
        <GameFullscreenStage
          title={game.title}
          enableCountdownGate={game.slug !== "flappy-game"}
        >
          {children}
        </GameFullscreenStage>
      </section>

      {/* Advertisement Below Game */}
      <AdBanner placement="game-bottom" format="horizontal" className="mt-8" />

      {/* Detailed Instructions, Controls & SEO Guide */}
      <section
        aria-label={`About ${game.title}`}
        className="mt-8 grid gap-6 lg:grid-cols-3"
      >
        <div className="space-y-6 lg:col-span-2">
          {/* How to Play */}
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-2">
              <Info className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                How to Play {game.title}
              </h2>
            </div>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {game.howToPlay.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>

          {/* About / Editorial Description */}
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
            <h2 className="mb-3 text-lg font-semibold text-[var(--text-primary)]">
              About {game.title}
            </h2>
            <div className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              {game.overview.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </div>

          {/* Frequently Asked Questions */}
          {game.faq.length > 0 && (
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <h2 className="mb-4 text-lg font-semibold text-[var(--text-primary)]">
                Frequently Asked Questions
              </h2>
              <dl className="space-y-4">
                {game.faq.map((item, idx) => (
                  <div key={idx}>
                    <dt className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.question}
                    </dt>
                    <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {item.answer}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>

        {/* Sidebar: Controls & Strategy Tips */}
        <div className="space-y-6">
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="mb-3 flex items-center gap-2">
              <Keyboard className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Controls
              </h2>
            </div>
            <ul className="divide-y divide-[var(--border)] text-sm">
              {game.controls.map((ctrl, idx) => (
                <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="font-medium text-[var(--text-primary)]">
                    {ctrl.input}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {ctrl.action}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="mb-3 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Strategy Tips
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {game.tips.map((tip, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Related Games */}
      <section aria-label="Related games" className="mt-12">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            More Games You May Like
          </h2>
          <Link
            href="/games"
            className="text-sm font-medium text-[var(--accent)] hover:underline"
          >
            View all 10 games
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {related.map((rel) => (
            <GameCard key={rel.slug} game={rel} compact />
          ))}
        </div>
      </section>
    </div>
  );
}
