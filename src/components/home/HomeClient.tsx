"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  Heart,
  History,
  Search,
  Shuffle,
  Trash2,
} from "lucide-react";
import {
  GAMES,
  GAMES_BY_SLUG,
  GAME_CATEGORIES,
  getFeaturedGames,
  getPopularGames,
} from "@/data/games";
import type { GameCategory } from "@/types/game";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { GameCard } from "@/components/games/GameCard";
import { GameThumbnail } from "@/components/games/GameThumbnail";
import { AdBanner } from "@/components/ads/AdBanner";
import { useUiMode } from "@/components/layout/UiModeProvider";
import { RobloxHomeView } from "./RobloxHomeView";

export function HomeClient() {
  const { isNewUI } = useUiMode();
  const router = useRouter();
  const { state, hydrated, clearHistory } = useArcadeStorage();
  const [selectedCategory, setSelectedCategory] = useState<GameCategory | "All">(
    "All"
  );
  const [searchTerm, setSearchTerm] = useState("");

  const featuredGames = getFeaturedGames();
  const [activeFeaturedIndex, setActiveFeaturedIndex] = useState(0);
  const featuredGame =
    featuredGames[activeFeaturedIndex % featuredGames.length] ??
    featuredGames[0];
  const popularGames = getPopularGames();

  const recentGames = useMemo(
    () =>
      state.recentlyPlayed
        .map((entry) => ({
          entry,
          game: GAMES_BY_SLUG[entry.slug],
        }))
        .filter((item) => Boolean(item.game)),
    [state.recentlyPlayed]
  );

  const favoriteGames = useMemo(
    () =>
      state.favorites
        .map((slug) => GAMES_BY_SLUG[slug])
        .filter(Boolean),
    [state.favorites]
  );

  const filteredDirectory = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return GAMES.filter((game) => {
      const matchesCategory =
        selectedCategory === "All" || game.category === selectedCategory;
      const matchesQuery =
        !q ||
        game.title.toLowerCase().includes(q) ||
        game.category.toLowerCase().includes(q) ||
        game.shortDescription.toLowerCase().includes(q) ||
        game.tags.some((t) => t.toLowerCase().includes(q));
      return matchesCategory && matchesQuery;
    });
  }, [selectedCategory, searchTerm]);

  const handleRandomGame = () => {
    const pick = GAMES[Math.floor(Math.random() * GAMES.length)];
    router.push(`/games/${pick.slug}`);
  };

  if (isNewUI) {
    return <RobloxHomeView />;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Hero Section */}
      <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 lg:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center rounded-md bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
              {GAMES.length} Free Browser Games · No Account Needed
            </p>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Play Free Games Online
            </h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
              Discover exciting mini games, challenge your skills, and have fun
              anytime, anywhere.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#all-games"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <span>Explore Games</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={handleRandomGame}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                <Shuffle className="h-4 w-4 text-[var(--accent)]" />
                <span>Play Random Game</span>
              </button>
            </div>

            <dl className="mt-7 grid max-w-md grid-cols-3 gap-4 border-t border-[var(--border)] pt-5">
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Games</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                  {GAMES.length}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Categories</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                  5
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Access</dt>
                <dd className="mt-0.5 text-lg font-semibold text-[var(--text-primary)]">
                  Instant
                </dd>
              </div>
            </dl>
          </div>

          {/* Featured Games Spotlight */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--bg)]">
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                  Featured Games
                </span>
                <div className="flex items-center gap-1">
                  {featuredGames.map((fg, idx) => (
                    <button
                      key={fg.slug}
                      type="button"
                      onClick={() => setActiveFeaturedIndex(idx)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        fg.slug === featuredGame.slug
                          ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
                      }`}
                    >
                      {fg.shortTitle}
                    </button>
                  ))}
                </div>
              </div>
              <Link
                href={`/games/${featuredGame.slug}`}
                className="block aspect-[16/9] w-full overflow-hidden border-b border-[var(--border)] bg-[var(--surface-subtle)]"
              >
                <GameThumbnail slug={featuredGame.slug} />
              </Link>
              <div className="bg-[var(--surface)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      {featuredGame.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {featuredGame.tagline}
                    </p>
                  </div>
                  <Link
                    href={`/games/${featuredGame.slug}`}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-xs font-medium text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)]"
                  >
                    Play
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Games Grid (Sky Hopper, Echo Heist, Shadow Puzzle 3D) */}
      <section aria-label="Featured 3D games" className="mt-8">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              Featured Games
            </h2>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
              Our flagship 3D browser adventures — instant fullscreen play.
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featuredGames.map((game) => (
            <GameCard key={game.slug} game={game} />
          ))}
        </div>
      </section>

      {/* Homepage Top Banner Advertisement */}
      <AdBanner placement="home-top" format="horizontal" />

      {/* Recently Played & Favorites (shown automatically once user has activity) */}
      {hydrated && (recentGames.length > 0 || favoriteGames.length > 0) && (
        <section
          aria-label="Your activity"
          className="mt-8 grid gap-6 lg:grid-cols-2"
        >
          {recentGames.length > 0 && (
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-[var(--accent)]" />
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    Recently Played
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={clearHistory}
                  className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {recentGames.slice(0, 4).map(({ game, entry }) => (
                  <Link
                    key={game.slug}
                    href={`/games/${game.slug}`}
                    className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 transition-colors hover:border-[var(--accent)]"
                  >
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {game.title}
                      </p>
                      <p className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                        <Clock className="h-3 w-3" />
                        Played {entry.playCount}{" "}
                        {entry.playCount === 1 ? "time" : "times"}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {favoriteGames.length > 0 && (
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="mb-3 flex items-center gap-2">
                <Heart className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Your Favorites
                </h2>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {favoriteGames.slice(0, 4).map((game) => (
                  <Link
                    key={game.slug}
                    href={`/games/${game.slug}`}
                    className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 transition-colors hover:border-[var(--accent)]"
                  >
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {game.title}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {game.category}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Featured / Popular Games */}
      <section id="popular" className="mt-10 scroll-mt-20">
        <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              Popular Games
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Player favorites ready to launch immediately in your browser.
            </p>
          </div>
          <Link
            href="/games"
            className="text-sm font-medium text-[var(--accent)] hover:underline"
          >
            Browse full directory
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {popularGames.map((game) => (
            <GameCard key={game.slug} game={game} />
          ))}
        </div>
      </section>

      {/* Mid-page Advertisement between content sections */}
      <AdBanner placement="home-mid" format="horizontal" className="my-10" />

      {/* Game Categories & All 10 Games Directory */}
      <section id="categories" className="scroll-mt-20">
        <div id="all-games" className="scroll-mt-20">
          <div className="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Explore by Category
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Filter all 10 games across Puzzle, Arcade, Brain, Classic, and
                Casual genres.
              </p>
            </div>

            <div className="relative w-full md:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter games..."
                aria-label="Filter games by keyword"
                className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          {/* Category Tabs */}
          <div
            role="tablist"
            aria-label="Game categories"
            className="mb-6 flex flex-wrap gap-2"
          >
            {(["All", ...GAME_CATEGORIES] as const).map((category) => {
              const active = selectedCategory === category;
              const count =
                category === "All"
                  ? GAMES.length
                  : GAMES.filter((g) => g.category === category).length;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{category}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[11px] tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[var(--surface-subtle)] text-[var(--text-muted)]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Filtered Grid */}
          {filteredDirectory.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDirectory.map((game) => (
                <GameCard key={game.slug} game={game} />
              ))}
            </div>
          ) : (
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
              <p className="text-base font-medium text-[var(--text-primary)]">
                No games found
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Try clearing your search or selecting another category.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("All");
                  setSearchTerm("");
                }}
                className="mt-4 inline-flex h-9 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
              >
                Reset filters
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Editorial Arcade Summary for Organic SEO */}
      <section className="mt-14 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          Why Play Mini Games on PlayGrid?
        </h2>
        <div className="mt-3 grid gap-6 text-sm leading-relaxed text-[var(--text-secondary)] md:grid-cols-3">
          <div>
            <h3 className="font-semibold text-[var(--text-primary)]">
              Zero Friction, Instant Play
            </h3>
            <p className="mt-1.5">
              Every game loads straight in your browser without downloads,
              pop-up sign-ups, or accounts. Your high scores, favorites, and
              active puzzle progress are saved directly on your device.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[var(--text-primary)]">
              Built for Desktop and Mobile
            </h3>
            <p className="mt-1.5">
              Enjoy precise keyboard shortcuts on desktop and responsive touch,
              swipe, and on-screen controls on smartphones and tablets without
              accidental page scrolling.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[var(--text-primary)]">
              Curated Arcade &amp; Brain Classics
            </h3>
            <p className="mt-1.5">
              Switch seamlessly between quick arcade reflexes like Snake, Brick
              Breaker, and Sky Hopper and deeper logic favorites like Sudoku,
              2048, Sliding Puzzle, and Word Guess.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
