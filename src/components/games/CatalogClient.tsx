"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Heart, Search, Shuffle } from "lucide-react";
import { GAMES, GAME_CATEGORIES } from "@/data/games";
import type { GameCategory } from "@/types/game";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useUiMode } from "@/components/layout/UiModeProvider";
import { GameCard } from "./GameCard";
import { AdBanner } from "@/components/ads/AdBanner";
import { GameTile } from "@/components/ui/library/GameTile";
import {
  LibraryButton,
  LibraryEmptyState,
  LibraryTabs,
  type LibraryTabItem,
} from "@/components/ui/library/LibraryUI";

export function CatalogClient() {
  const { isNewUI } = useUiMode();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category");
  const initialQuery = searchParams.get("q") ?? "";

  const validInitialCategory: GameCategory | "All" = GAME_CATEGORIES.includes(
    initialCategory as GameCategory
  )
    ? (initialCategory as GameCategory)
    : "All";

  const [category, setCategory] = useState<GameCategory | "All">(
    validInitialCategory
  );
  const [query, setQuery] = useState(initialQuery);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const { state, hydrated } = useArcadeStorage();

  // Keep category/query synced if user clicks a sidebar genre link while already on /games
  const [prevParamCat, setPrevParamCat] = useState(initialCategory);
  const [prevParamQ, setPrevParamQ] = useState(initialQuery);
  if (initialCategory !== prevParamCat) {
    setPrevParamCat(initialCategory);
    setCategory(validInitialCategory);
  }
  if (initialQuery !== prevParamQ) {
    setPrevParamQ(initialQuery);
    setQuery(initialQuery);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GAMES.filter((game) => {
      if (onlyFavorites && hydrated && !state.favorites.includes(game.slug)) {
        return false;
      }
      if (category !== "All" && game.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        game.title.toLowerCase().includes(q) ||
        game.category.toLowerCase().includes(q) ||
        game.shortDescription.toLowerCase().includes(q) ||
        game.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [category, query, onlyFavorites, hydrated, state.favorites]);

  const handleRandom = () => {
    const pool = filtered.length > 0 ? filtered : GAMES;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    router.push(`/games/${pick.slug}`);
  };

  const tabItems: LibraryTabItem<GameCategory | "All">[] = useMemo(
    () => [
      { id: "All", label: "All", count: GAMES.length },
      ...GAME_CATEGORIES.map((c) => ({
        id: c,
        label: c,
        count: GAMES.filter((g) => g.category === c).length,
      })),
    ],
    []
  );

  if (isNewUI) {
    return (
      <div className="space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col justify-between gap-4 rounded-[16px] border border-[#2A3246] bg-[#161922] p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <h1 className="text-[clamp(1.7rem,2.4vw,2.1rem)] font-black tracking-tight text-white">
              All Browser Games
            </h1>
            <p className="mt-1 text-sm font-semibold text-[#9AA8BE]">
              Browse all {GAMES.length} free online experiences by genre, search by title,
              or filter your saved favorites.
            </p>
          </div>

          <LibraryButton variant="primary" size="md" onClick={handleRandom}>
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            <span>Surprise Me</span>
          </LibraryButton>
        </div>

        {/* Genre Pills + Favorites + Rounded Search */}
        <div className="flex min-w-0 flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 flex-1">
            <LibraryTabs
              items={tabItems}
              activeId={category}
              onChange={setCategory}
              ariaLabel="Filter by game category"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setOnlyFavorites((v) => !v)}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 text-sm font-extrabold transition-colors ${
                onlyFavorites
                  ? "border-rose-400/60 bg-rose-950/75 text-rose-300"
                  : "border-[#2B3348] bg-[#1C212E] text-[#C0CADB] hover:border-[#475577] hover:text-white"
              }`}
            >
              <Heart className={`h-4 w-4 ${onlyFavorites ? "fill-current" : ""}`} aria-hidden="true" />
              <span>Favorites</span>
            </button>

            <div className="relative flex-1 sm:w-64 sm:flex-initial">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E9CB2]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search games..."
                aria-label="Search games"
                className="h-11 w-full rounded-full border border-[#2B344A] bg-[#1C212E] pl-10 pr-4 text-sm font-semibold text-[#F8FAFC] placeholder:text-[#8E9CB2] focus:border-[#10B981] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 min-[520px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((game) => (
              <GameTile key={game.slug} game={game} />
            ))}
          </div>
        ) : (
          <LibraryEmptyState
            title="No matching games found"
            description={
              onlyFavorites
                ? "You haven't favorited any games matching these filters yet."
                : "Try another search term or switch back to All categories."
            }
            actionLabel="Reset all filters"
            onAction={() => {
              setCategory("All");
              setQuery("");
              setOnlyFavorites(false);
            }}
          />
        )}

        <AdBanner placement="catalog-mid" format="horizontal" />
      </div>
    );
  }

  /* ======================= CLASSIC UI FALLBACK (UNTOUCHED) ======================= */
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            All Browser Games
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Browse all {GAMES.length} free online games by genre, search by title, or filter
            your saved favorites.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRandom}
          className="inline-flex h-9 items-center gap-2 self-start rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)] md:self-auto"
        >
          <Shuffle className="h-4 w-4" />
          Surprise Me
        </button>
      </div>

      {/* Controls */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {(["All", ...GAME_CATEGORIES] as const).map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`h-9 rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors ${
              onlyFavorites
                ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-300"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${onlyFavorites ? "fill-current" : ""}`} />
            Favorites
          </button>

          <div className="relative flex-1 sm:w-60 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search games..."
              aria-label="Search games"
              className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((game) => (
            <GameCard key={game.slug} game={game} />
          ))}
        </div>
      ) : (
        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <p className="text-base font-medium text-[var(--text-primary)]">
            No matching games found
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {onlyFavorites
              ? "You haven't favorited any games matching these filters yet."
              : "Try another search term or switch back to All categories."}
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory("All");
              setQuery("");
              setOnlyFavorites(false);
            }}
            className="mt-4 inline-flex h-9 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
          >
            Reset all filters
          </button>
        </div>
      )}

      <AdBanner placement="catalog-mid" format="horizontal" className="mt-10" />
    </div>
  );
}
