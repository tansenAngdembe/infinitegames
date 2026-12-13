"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Play,
  Radio,
  Search,
  Shuffle,
  Trash2,
  Users,
} from "lucide-react";
import {
  GAMES,
  GAMES_BY_SLUG,
  GAME_CATEGORIES,
  getFeaturedGames,
  getPopularGames,
} from "@/data/games";
import { MULTIPLAYER_GAMES } from "@/data/multiplayerGames";
import type { GameCategory } from "@/types/game";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { GameThumbnail } from "@/components/games/GameThumbnail";
import { AdBanner } from "@/components/ads/AdBanner";
import { GameTile } from "@/components/ui/library/GameTile";
import { CarouselRow } from "@/components/ui/library/CarouselRow";
import {
  LibraryBadge,
  LibraryCard,
  LibraryEmptyState,
  LibraryTabs,
  type LibraryTabItem,
} from "@/components/ui/library/LibraryUI";

const CAROUSEL_TILE_WIDTH =
  "w-[236px] shrink-0 snap-start sm:w-[256px] lg:w-[272px]";

export function RobloxHomeView() {
  const router = useRouter();
  const { state, hydrated, clearHistory } = useArcadeStorage();
  const [selectedCategory, setSelectedCategory] = useState<GameCategory | "All">("All");
  const [searchTerm, setSearchTerm] = useState("");

  const featuredGames = getFeaturedGames();
  const [activeFeaturedIndex, setActiveFeaturedIndex] = useState(0);
  const featuredGame =
    featuredGames[activeFeaturedIndex % featuredGames.length] ?? featuredGames[0];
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
    () => state.favorites.map((slug) => GAMES_BY_SLUG[slug]).filter(Boolean),
    [state.favorites]
  );

  const liveMultiplayerGames = useMemo(
    () => MULTIPLAYER_GAMES.filter((m) => m.status === "live-online"),
    []
  );

  const categoryRows = useMemo(
    () =>
      GAME_CATEGORIES.map((category) => ({
        category,
        games: GAMES.filter((g) => g.category === category),
      })).filter((row) => row.games.length > 0),
    []
  );

  const categoryTabs: LibraryTabItem<GameCategory | "All">[] = useMemo(
    () => [
      { id: "All", label: "All Experiences", count: GAMES.length },
      ...GAME_CATEGORIES.map((cat) => ({
        id: cat,
        label: cat,
        count: GAMES.filter((g) => g.category === cat).length,
      })),
    ],
    []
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

  return (
    <div className="space-y-9 px-4 py-6 sm:px-6 sm:py-8">
      {/* ======================= HERO / FEATURED BANNER ======================= */}
      <section aria-label="Featured Experience Spotlight">
        <LibraryCard
          level={2}
          className="overflow-hidden border-[#2B344B] bg-gradient-to-br from-[#181D2A] via-[#1C212E] to-[#131722] p-5 sm:p-7"
        >
          <div className="grid items-center gap-6 lg:grid-cols-12">
            {/* Large Rounded 16:9 Featured Visual */}
            <div className="min-w-0 lg:col-span-6">
              <Link
                href={`/games/${featuredGame.slug}`}
                aria-label={`Play featured game ${featuredGame.title}`}
                className="group relative block aspect-[16/9] w-full overflow-hidden rounded-[16px] border-2 border-[#2F3952] bg-[#10131C] shadow-2xl transition-all duration-150 hover:border-[#10B981]"
              >
                <div className="h-full w-full transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none">
                  <GameThumbnail slug={featuredGame.slug} />
                </div>
                <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2">
                  <LibraryBadge variant="warm">Featured Spotlight</LibraryBadge>
                  <LibraryBadge variant="neutral">{featuredGame.category}</LibraryBadge>
                </div>
              </Link>

              {/* Featured Selector Pills */}
              {featuredGames.length > 1 && (
                <div className="pg-no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
                  {featuredGames.map((fg, idx) => {
                    const active = fg.slug === featuredGame.slug;
                    return (
                      <button
                        key={fg.slug}
                        type="button"
                        onClick={() => setActiveFeaturedIndex(idx)}
                        className={`min-h-[34px] shrink-0 rounded-full px-3 text-xs font-extrabold transition-colors ${
                          active
                            ? "bg-[#10B981] text-[#04150F]"
                            : "bg-[#252C3D] text-[#C0CADB] hover:bg-[#303950] hover:text-white"
                        }`}
                      >
                        {fg.shortTitle}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Hero Copy & Chunky Play Actions (Preserves single H1 text!) */}
            <div className="min-w-0 lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2">
                <LibraryBadge variant="accent">
                  {GAMES.length} Free Browser Games
                </LibraryBadge>
                <LibraryBadge variant="neutral">No Download · No Account</LibraryBadge>
              </div>

              <h1 className="mt-3 text-[clamp(1.75rem,2.6vw,2.25rem)] font-black tracking-tight text-white">
                Play Free Games Online
              </h1>

              <div className="mt-3 rounded-[14px] border border-[#2B344A] bg-[#141822]/80 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#34D399]">
                    Now Spotlighting
                  </span>
                  <span className="text-xs font-bold text-[#9AA8BE]">
                    {featuredGame.estimatedTime}
                  </span>
                </div>
                <h2 className="mt-1 text-xl font-black text-white">
                  {featuredGame.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-[15px] leading-relaxed text-[#C0CADB]">
                  {featuredGame.shortDescription}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  href={`/games/${featuredGame.slug}`}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-[14px] bg-[#10B981] px-7 text-base font-black text-[#04150F] shadow-[0_4px_0_0_#059669] transition-all duration-150 hover:bg-[#34D399] active:translate-y-[1px] active:scale-[0.98]"
                >
                  <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                  <span>Play {featuredGame.shortTitle}</span>
                </Link>

                <button
                  type="button"
                  onClick={handleRandomGame}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] border border-[#323C54] bg-[#222838] px-5 text-[15px] font-extrabold text-white transition-colors hover:border-[#4B5A7D] hover:bg-[#2B3347]"
                >
                  <Shuffle className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                  <span>Random</span>
                </button>

                <Link
                  href="/comics"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] border border-[#323C54] bg-[#1A1F2C] px-4 text-sm font-extrabold text-[#C0CADB] transition-colors hover:border-[#4B5A7D] hover:text-white"
                >
                  <BookOpen className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                  <span>Comics</span>
                </Link>
              </div>
            </div>
          </div>
        </LibraryCard>
      </section>

      <AdBanner placement="home-top" format="horizontal" />

      {/* ======================= CONTINUE PLAYING ROW ======================= */}
      {hydrated && recentGames.length > 0 && (
        <CarouselRow
          title="Continue Playing"
          subtitle="Jump right back into experiences saved on your device"
          headerAction={
            <button
              type="button"
              onClick={clearHistory}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#2C354B] bg-[#1C212E] px-3 text-xs font-bold text-[#9AA8BE] hover:border-rose-500/50 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          }
        >
          {recentGames.map(({ game, entry }) => (
            <div key={game.slug} className={CAROUSEL_TILE_WIDTH}>
              <GameTile game={game} playCount={entry.playCount} />
            </div>
          ))}
        </CarouselRow>
      )}

      {/* ======================= YOUR FAVORITES ROW ======================= */}
      {hydrated && favoriteGames.length > 0 && (
        <CarouselRow
          title="Your Favorites"
          subtitle="Bookmarked experiences stored locally in your browser"
        >
          {favoriteGames.map((game) => (
            <div key={game.slug} className={CAROUSEL_TILE_WIDTH}>
              <GameTile game={game} />
            </div>
          ))}
        </CarouselRow>
      )}

      {/* ======================= FEATURED 3D EXPERIENCES ======================= */}
      <CarouselRow
        title="Featured Experiences"
        subtitle="Flagship 3D worlds and tactile browser adventures"
        seeAllHref="/games"
      >
        {featuredGames.map((game) => (
          <div key={game.slug} className={CAROUSEL_TILE_WIDTH}>
            <GameTile game={game} />
          </div>
        ))}
      </CarouselRow>

      {/* ======================= MULTIPLAYER LIVE ROOMS ======================= */}
      <CarouselRow
        title="Play Together Online"
        subtitle="Private 6-character room codes & live matchmaking — zero login required"
        seeAllHref="/multiplayer"
        seeAllLabel="Multiplayer Hub"
      >
        {liveMultiplayerGames.map((mp) => (
          <article
            key={mp.id}
            className="group relative flex w-[264px] shrink-0 snap-start flex-col overflow-hidden rounded-[16px] border border-[#283044] bg-[#1C212E] shadow-[0_6px_18px_-6px_rgba(0,0,0,0.55)] transition-all duration-150 hover:-translate-y-1 hover:border-[#10B981] hover:shadow-[0_12px_28px_-6px_rgba(16,185,129,0.34)] sm:w-[288px]"
          >
            <Link href={mp.href} className="flex flex-1 flex-col">
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#12151E]">
                <div className="h-full w-full transition-transform duration-200 group-hover:scale-[1.04] motion-reduce:transition-none">
                  <GameThumbnail slug={mp.thumbnailSlug} />
                </div>
                <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#059669] px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow">
                    <Radio className="h-3 w-3" aria-hidden="true" />
                    {mp.playersLabel}
                  </span>
                </div>
              </div>
              <div className="flex flex-1 flex-col justify-between p-3.5">
                <div>
                  <h3 className="line-clamp-1 text-[16px] font-extrabold text-[#F8FAFC] group-hover:text-[#34D399]">
                    {mp.title}
                  </h3>
                  <p className="mt-1 line-clamp-1 text-sm text-[#B8C4D9]">
                    {mp.subtitle}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#262D3F] px-2.5 py-0.5 text-xs font-bold text-[#C0CADB]">
                    <Users className="h-3 w-3 text-[#34D399]" aria-hidden="true" />
                    {mp.modeTag}
                  </span>
                </div>
              </div>
            </Link>
          </article>
        ))}
      </CarouselRow>

      {/* ======================= POPULAR EXPERIENCES ======================= */}
      <CarouselRow
        id="popular"
        title="Popular Games"
        subtitle="Community-favorite arcade, board, and puzzle titles"
        seeAllHref="/games"
      >
        {popularGames.map((game) => (
          <div key={game.slug} className={CAROUSEL_TILE_WIDTH}>
            <GameTile game={game} />
          </div>
        ))}
      </CarouselRow>

      <AdBanner placement="home-mid" format="horizontal" />

      {/* ======================= CATEGORY SHELVES ======================= */}
      {categoryRows.map(({ category, games }) => (
        <CarouselRow
          key={category}
          title={category}
          seeAllHref={`/games?category=${encodeURIComponent(category)}`}
          seeAllLabel={`All ${category}`}
        >
          {games.map((game) => (
            <div key={game.slug} className={CAROUSEL_TILE_WIDTH}>
              <GameTile game={game} />
            </div>
          ))}
        </CarouselRow>
      ))}

      {/* ======================= ALL GAMES DIRECTORY ======================= */}
      <section id="categories" className="scroll-mt-20 pt-2">
        <div id="all-games" className="scroll-mt-20">
          <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div>
              <h2 className="text-[clamp(1.25rem,1.8vw,1.5rem)] font-black tracking-tight text-white">
                All Experiences ({GAMES.length})
              </h2>
              <p className="mt-0.5 text-sm text-[#9AA8BE]">
                Filter by genre or search across every solo and multiplayer title.
              </p>
            </div>

            <div className="relative w-full md:w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E9CB2]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter games by keyword..."
                aria-label="Filter games by keyword"
                className="h-10 w-full rounded-full border border-[#2B344A] bg-[#1C212E] pl-10 pr-4 text-sm font-semibold text-[#F8FAFC] placeholder:text-[#8E9CB2] focus:border-[#10B981] focus:outline-none"
              />
            </div>
          </div>

          <div className="mb-5">
            <LibraryTabs
              items={categoryTabs}
              activeId={selectedCategory}
              onChange={setSelectedCategory}
              ariaLabel="Game categories"
            />
          </div>

          {filteredDirectory.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 min-[520px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredDirectory.map((game) => (
                <GameTile key={game.slug} game={game} />
              ))}
            </div>
          ) : (
            <LibraryEmptyState
              title="No matching experiences found"
              description="Try clearing your search filter or switching back to All Experiences."
              actionLabel="Reset Filters"
              onAction={() => {
                setSelectedCategory("All");
                setSearchTerm("");
              }}
            />
          )}
        </div>
      </section>

      {/* ======================= CRAWLABLE SEO OVERVIEW ======================= */}
      <LibraryCard level={1} className="p-6 sm:p-8">
        <h2 className="text-lg font-black text-white">
          Why Play Mini Games on PlayGrid?
        </h2>
        <div className="mt-3 grid gap-6 text-sm leading-relaxed text-[#C0CADB] md:grid-cols-3">
          <div>
            <h3 className="font-extrabold text-white">Zero Friction, Instant Play</h3>
            <p className="mt-1.5">
              Every game loads straight in your browser without downloads, pop-up
              sign-ups, or accounts. Your high scores, favorites, and active puzzle
              progress are saved directly on your device.
            </p>
          </div>
          <div>
            <h3 className="font-extrabold text-white">Built for Desktop and Mobile</h3>
            <p className="mt-1.5">
              Enjoy precise keyboard shortcuts on desktop and responsive touch,
              swipe, and on-screen controls on smartphones and tablets without
              accidental page scrolling.
            </p>
          </div>
          <div>
            <h3 className="font-extrabold text-white">Curated 3D, Multiplayer &amp; Classics</h3>
            <p className="mt-1.5">
              Switch seamlessly between 3D adventures like Echo Heist, Bagh-Chal 3D,
              Bounce Duel, Crease, and Last Spark, or timeless brain classics like
              Sudoku, 2048, Snake, and Word Guess.
            </p>
          </div>
        </div>
      </LibraryCard>
    </div>
  );
}
