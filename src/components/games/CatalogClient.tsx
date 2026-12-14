"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Heart, Search, Shuffle } from "lucide-react";
import { GAMES, GAME_CATEGORIES } from "@/data/games";
import type { GameCategory } from "@/types/game";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { AdBanner } from "@/components/ads/AdBanner";
import { GameTile } from "@/components/ui/library/GameTile";
import {
  LibraryButton,
  LibraryEmptyState,
  LibraryTabs,
  type LibraryTabItem,
} from "@/components/ui/library/LibraryUI";

export function CatalogClient() {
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
