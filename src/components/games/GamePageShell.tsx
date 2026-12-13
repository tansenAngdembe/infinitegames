"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Clock,
  Heart,
  HelpCircle,
  Info,
  Keyboard,
  Lightbulb,
  Share2,
  Trophy,
} from "lucide-react";
import type { GameMeta } from "@/types/game";
import { getRelatedGames } from "@/data/games";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useUiMode } from "@/components/layout/UiModeProvider";
import { AdBanner } from "@/components/ads/AdBanner";
import { SoundToggle } from "@/components/audio/SoundToggle";
import { AudioSettingsPanel } from "@/components/audio/AudioSettingsPanel";
import { GameFullscreenStage } from "@/components/ui/GameFullscreenStage";
import { GameThumbnail } from "./GameThumbnail";
import { GameCard } from "./GameCard";
import { GameTile } from "@/components/ui/library/GameTile";
import { CarouselRow } from "@/components/ui/library/CarouselRow";
import { LibraryBadge, LibraryCard } from "@/components/ui/library/LibraryUI";

interface GamePageShellProps {
  game: GameMeta;
  children: ReactNode;
}

export function GamePageShell({ game, children }: GamePageShellProps) {
  const { isNewUI } = useUiMode();
  const { hydrated, isFavorite, getBestScore, toggleFavorite, recordPlayed } =
    useArcadeStorage();
  const [copiedLink, setCopiedLink] = useState(false);

  const favored = hydrated && isFavorite(game.slug);
  const bestScore = hydrated ? getBestScore(game.slug) : undefined;
  const related = getRelatedGames(game.slug);

  useEffect(() => {
    recordPlayed(game.slug);
  }, [game.slug, recordPlayed]);

  const handleCopyShareLink = () => {
    if (typeof window === "undefined") return;
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  /* ======================= NEW ROBLOX-INSPIRED EXPERIENCE PAGE ======================= */
  if (isNewUI) {
    return (
      <div className="space-y-6 px-4 py-5 sm:px-6 sm:py-7">
        {/* Top In-Game Mini-Bar: Back, Breadcrumb, Best Score, Audio, Favorite, Share */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#2A3246] bg-[#161922] px-4 py-2.5 shadow-md">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/games"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#303A52] bg-[#1C212E] px-3.5 text-xs font-extrabold text-white transition-colors hover:border-[#10B981] hover:bg-[#252C3D]"
            >
              <ArrowLeft className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
              <span>Games</span>
            </Link>

            <nav
              aria-label="Breadcrumb"
              className="hidden items-center gap-1.5 text-xs font-bold text-[#9AA8BE] sm:flex"
            >
              <Link href="/" className="hover:text-white">
                Home
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
              <Link href="/games" className="hover:text-white">
                Games
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
              <Link
                href={`/games?category=${encodeURIComponent(game.category)}`}
                className="hover:text-white"
              >
                {game.category}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
              <span className="text-white">{game.title}</span>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {bestScore !== undefined && (
              <div className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3 text-xs font-extrabold tabular-nums text-[#FBBF24]">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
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
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-extrabold transition-colors ${
                favored
                  ? "border-rose-400/50 bg-rose-950/75 text-rose-300"
                  : "border-[#303A52] bg-[#1C212E] text-white hover:bg-[#252C3D]"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${favored ? "fill-current" : ""}`} aria-hidden="true" />
              <span>{favored ? "Favorited" : "Favorite"}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyShareLink}
              aria-label={`Share ${game.title}`}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#303A52] bg-[#1C212E] px-3 text-xs font-extrabold text-[#C0CADB] transition-colors hover:bg-[#252C3D] hover:text-white"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                  <span className="text-[#34D399]">Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Share</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Experience Header Banner (Thumbnail + Single H1 + Quick Section Jump Pills) */}
        <LibraryCard level={2} className="p-4 sm:p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex items-start gap-4">
              <div className="hidden h-20 w-36 shrink-0 overflow-hidden rounded-[12px] border border-[#2F3952] bg-[#10131C] sm:block">
                <GameThumbnail slug={game.slug} />
              </div>
              <div>
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <LibraryBadge variant="accent">{game.category}</LibraryBadge>
                  {game.popular && <LibraryBadge variant="warm">Popular</LibraryBadge>}
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9AA8BE]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {game.estimatedTime}
                  </span>
                </div>
                <h1 className="text-[clamp(1.6rem,2.4vw,2rem)] font-black tracking-tight text-white">
                  {game.title}
                </h1>
                <p className="mt-1 text-sm font-semibold text-[#C0CADB] sm:text-[15px]">
                  {game.tagline}
                </p>
              </div>
            </div>

            {/* Quick Section Jump Tabs (100% SSR crawlable sections remain below) */}
            <div className="pg-no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {[
                { href: "#about-game", label: "About" },
                { href: "#how-to-play", label: "How to Play" },
                { href: "#game-controls", label: "Controls" },
                ...(game.faq.length > 0 ? [{ href: "#game-faq", label: "FAQ" }] : []),
              ].map((sec) => (
                <a
                  key={sec.href}
                  href={sec.href}
                  className="inline-flex min-h-[36px] shrink-0 items-center rounded-full border border-[#2E374D] bg-[#242B3D] px-3.5 text-xs font-extrabold text-[#C0CADB] transition-colors hover:border-[#10B981] hover:text-white"
                >
                  {sec.label}
                </a>
              ))}
            </div>
          </div>
        </LibraryCard>

        <AdBanner placement="game-top" format="horizontal" className="my-0" />

        {/* Primary Playable Game Stage (Canvas & in-game HUD 100% untouched) */}
        <section
          aria-label={`${game.title} playable area`}
          className="rounded-[16px] border-2 border-[#2B344A] bg-[#141822] p-3 shadow-2xl sm:p-5"
        >
          <GameFullscreenStage
            title={game.title}
            enableCountdownGate={game.slug !== "flappy-game"}
          >
            {children}
          </GameFullscreenStage>
        </section>

        <AdBanner placement="game-bottom" format="horizontal" />

        {/* Crawlable Server-Rendered Details: About, How to Play, Controls, Tips & FAQ */}
        <section
          aria-label={`About ${game.title}`}
          className="grid gap-5 lg:grid-cols-12"
        >
          <div className="space-y-5 lg:col-span-8">
            <LibraryCard level={2} className="p-5 sm:p-6">
              <div id="about-game" className="scroll-mt-20">
                <h2 className="mb-3 text-lg font-black text-white">
                  About {game.title}
                </h2>
                <div className="space-y-3 text-[15px] leading-relaxed text-[#C0CADB]">
                  {game.overview.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>
              </div>
            </LibraryCard>

            <LibraryCard level={2} className="p-5 sm:p-6">
              <div id="how-to-play" className="scroll-mt-20">
                <div className="mb-3 flex items-center gap-2">
                  <Info className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
                  <h2 className="text-lg font-black text-white">
                    How to Play {game.title}
                  </h2>
                </div>
                <ol className="list-decimal space-y-2.5 pl-5 text-[15px] leading-relaxed text-[#C0CADB]">
                  {game.howToPlay.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
            </LibraryCard>

            {game.faq.length > 0 && (
              <LibraryCard level={2} className="p-5 sm:p-6">
                <div id="game-faq" className="scroll-mt-20">
                  <div className="mb-4 flex items-center gap-2">
                    <HelpCircle className="h-5 w-5 text-[#F59E0B]" aria-hidden="true" />
                    <h2 className="text-lg font-black text-white">
                      Frequently Asked Questions
                    </h2>
                  </div>
                  <dl className="space-y-4">
                    {game.faq.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-[12px] border border-[#283146] bg-[#161A24] p-4"
                      >
                        <dt className="text-[15px] font-extrabold text-white">
                          {item.question}
                        </dt>
                        <dd className="mt-1.5 text-sm leading-relaxed text-[#C0CADB]">
                          {item.answer}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </LibraryCard>
            )}
          </div>

          <div className="space-y-5 lg:col-span-4">
            <LibraryCard level={2} className="p-5">
              <div id="game-controls" className="scroll-mt-20">
                <div className="mb-3 flex items-center gap-2">
                  <Keyboard className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
                  <h2 className="text-base font-black text-white">Controls</h2>
                </div>
                <ul className="divide-y divide-[#283146] text-sm">
                  {game.controls.map((ctrl, idx) => (
                    <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                      <p className="font-extrabold text-white">{ctrl.input}</p>
                      <p className="mt-0.5 text-xs font-semibold text-[#9AA8BE]">
                        {ctrl.action}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </LibraryCard>

            <LibraryCard level={2} className="p-5">
              <div className="mb-3 flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-[#F59E0B]" aria-hidden="true" />
                <h2 className="text-base font-black text-white">Strategy Tips</h2>
              </div>
              <ul className="space-y-2.5 text-sm leading-relaxed text-[#C0CADB]">
                {game.tips.map((tip, idx) => (
                  <li key={idx} className="flex gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981]" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </LibraryCard>
          </div>
        </section>

        {/* Recommended Experiences Carousel */}
        <CarouselRow
          title="Recommended Experiences"
          subtitle="Similar titles you can play right away"
          seeAllHref="/games"
          seeAllLabel="All Games"
        >
          {related.map((rel) => (
            <div
              key={rel.slug}
              className="w-[236px] shrink-0 snap-start sm:w-[256px] lg:w-[272px]"
            >
              <GameTile game={rel} />
            </div>
          ))}
        </CarouselRow>
      </div>
    );
  }

  /* ======================= CLASSIC UI FALLBACK (UNTOUCHED) ======================= */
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

      <AdBanner placement="game-top" format="horizontal" className="mb-6 mt-0" />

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

      <AdBanner placement="game-bottom" format="horizontal" className="mt-8" />

      <section
        aria-label={`About ${game.title}`}
        className="mt-8 grid gap-6 lg:grid-cols-3"
      >
        <div className="space-y-6 lg:col-span-2">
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
