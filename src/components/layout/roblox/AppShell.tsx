"use client";

import React, { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  Brain,
  Compass,
  Crown,
  Gamepad2,
  Grid2x2,
  Home,
  Info,
  Joystick,
  Layers,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Puzzle,
  Search,
  ShieldCheck,
  Shuffle,
  Smile,
  Users,
  X,
} from "lucide-react";
import { GAMES, GAME_CATEGORIES } from "@/data/games";
import type { GameCategory, GameSlug } from "@/types/game";
import { SoundToggle } from "@/components/audio/SoundToggle";
import { AudioSettingsPanel } from "@/components/audio/AudioSettingsPanel";
import { GameThumbnail } from "@/components/games/GameThumbnail";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { useUiMode } from "@/components/layout/UiModeProvider";

function categoryIcon(cat: GameCategory) {
  switch (cat) {
    case "Puzzle":
      return Puzzle;
    case "Arcade":
      return Joystick;
    case "Brain Games":
      return Brain;
    case "Classic Games":
      return Crown;
    case "Casual Games":
      return Smile;
  }
}

function RobloxSidebarNav({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeCategory = searchParams.get("category");

  const primaryItems = [
    {
      href: "/",
      label: "Home",
      icon: Home,
      active: pathname === "/",
    },
    {
      href: "/games",
      label: "All Games",
      icon: Grid2x2,
      active: pathname === "/games" && !activeCategory,
    },
    {
      href: "/multiplayer",
      label: "Multiplayer",
      icon: Users,
      active:
        pathname === "/multiplayer" ||
        pathname.includes("-multiplayer") ||
        pathname.endsWith("/multiplayer"),
    },
    {
      href: "/comics",
      label: "Game Comics",
      icon: BookOpen,
      active: pathname === "/comics" || pathname.startsWith("/comics/"),
    },
  ];

  const infoItems = [
    { href: "/about", label: "About", icon: Info, active: pathname === "/about" },
    { href: "/contact", label: "Contact", icon: Mail, active: pathname === "/contact" },
    {
      href: "/privacy-policy",
      label: "Privacy",
      icon: ShieldCheck,
      active: pathname === "/privacy-policy",
    },
  ];

  return (
    <nav aria-label="Game library sidebar" className="flex h-full flex-col justify-between py-3">
      <div className="space-y-5 px-2.5">
        <div>
          {!collapsed && (
            <p className="mb-1.5 px-3 text-[11px] font-extrabold uppercase tracking-wider text-[#8E9CB2]">
              Discover
            </p>
          )}
          <ul className="space-y-1">
            {primaryItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    className={`relative flex min-h-[44px] items-center rounded-[12px] transition-colors duration-150 ${
                      collapsed ? "justify-center px-2" : "gap-3 px-3.5"
                    } ${
                      item.active
                        ? "bg-[#10B981]/16 font-extrabold text-[#34D399]"
                        : "font-bold text-[#C0CADB] hover:bg-[#222838] hover:text-white"
                    }`}
                  >
                    {item.active && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#10B981]"
                      />
                    )}
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="truncate text-[15px]">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="border-t border-[#242B3D] pt-4">
          {!collapsed && (
            <p className="mb-1.5 px-3 text-[11px] font-extrabold uppercase tracking-wider text-[#8E9CB2]">
              Genres
            </p>
          )}
          <ul className="space-y-1">
            {GAME_CATEGORIES.map((cat) => {
              const Icon = categoryIcon(cat);
              const isCatActive = pathname === "/games" && activeCategory === cat;
              return (
                <li key={cat}>
                  <Link
                    href={`/games?category=${encodeURIComponent(cat)}`}
                    onClick={onNavigate}
                    title={collapsed ? cat : undefined}
                    aria-label={collapsed ? `${cat} games` : undefined}
                    className={`relative flex min-h-[42px] items-center rounded-[12px] transition-colors duration-150 ${
                      collapsed ? "justify-center px-2" : "gap-3 px-3.5"
                    } ${
                      isCatActive
                        ? "bg-[#10B981]/16 font-extrabold text-[#34D399]"
                        : "font-bold text-[#B8C4D9] hover:bg-[#222838] hover:text-white"
                    }`}
                  >
                    {isCatActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#10B981]"
                      />
                    )}
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="truncate text-[14px]">{cat}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="mt-4 border-t border-[#242B3D] px-2.5 pt-3">
        <ul className="space-y-1">
          {infoItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  className={`flex min-h-[40px] items-center rounded-[10px] transition-colors ${
                    collapsed ? "justify-center px-2" : "gap-3 px-3.5"
                  } ${
                    item.active
                      ? "bg-[#222838] font-extrabold text-white"
                      : "font-semibold text-[#8E9CB2] hover:bg-[#1E2433] hover:text-[#F8FAFC]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!collapsed && <span className="truncate text-sm">{item.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

function RobloxTopBar({
  desktopCollapsed,
  onToggleDesktopCollapsed,
  tabletExpanded,
  onToggleTabletExpanded,
  mobileDrawerOpen,
  onToggleMobileDrawer,
}: {
  desktopCollapsed: boolean;
  onToggleDesktopCollapsed: () => void;
  tabletExpanded: boolean;
  onToggleTabletExpanded: () => void;
  mobileDrawerOpen: boolean;
  onToggleMobileDrawer: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toggleUiMode } = useUiMode();

  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [prevPathname, setPrevPathname] = useState(pathname);
  const mobileSearchRef = useRef<HTMLInputElement>(null);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileSearchOpen(false);
    setQuery("");
  }

  useEffect(() => {
    if (mobileSearchOpen) {
      mobileSearchRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  const activeGameSlug = pathname.startsWith("/games/")
    ? (GAMES.find((g) => `/games/${g.slug}` === pathname)?.slug as GameSlug | undefined)
    : undefined;

  const filteredGames = query.trim()
    ? GAMES.filter((game) => {
        const q = query.trim().toLowerCase();
        return (
          game.title.toLowerCase().includes(q) ||
          game.category.toLowerCase().includes(q) ||
          game.tags.some((t) => t.toLowerCase().includes(q)) ||
          game.shortDescription.toLowerCase().includes(q)
        );
      })
    : [];

  const handleRandomGame = () => {
    const others = GAMES.filter((g) => `/games/${g.slug}` !== pathname);
    const pool = others.length > 0 ? others : GAMES;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    router.push(`/games/${pick.slug}`);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      router.push("/games");
      return;
    }
    if (filteredGames.length === 1) {
      router.push(`/games/${filteredGames[0].slug}`);
    } else {
      router.push(`/games?q=${encodeURIComponent(query.trim())}`);
    }
    setMobileSearchOpen(false);
    setQuery("");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#242B3D] bg-[#161922]/95 backdrop-blur-md">
      <div className="flex h-[60px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-5">
        {/* Left: Sidebar Toggle + PlayGrid Brand */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onToggleDesktopCollapsed}
            aria-label={desktopCollapsed ? "Expand navigation sidebar" : "Collapse navigation sidebar"}
            title={desktopCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-10 w-10 items-center justify-center rounded-[12px] text-[#C0CADB] transition-colors hover:bg-[#222838] hover:text-white lg:inline-flex"
          >
            {desktopCollapsed ? (
              <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTabletExpanded}
            aria-label={tabletExpanded ? "Collapse navigation sidebar" : "Expand navigation sidebar"}
            className="hidden h-10 w-10 items-center justify-center rounded-[12px] text-[#C0CADB] transition-colors hover:bg-[#222838] hover:text-white md:inline-flex lg:hidden"
          >
            {tabletExpanded ? (
              <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5 rounded-[12px] py-1 pr-2 transition-opacity hover:opacity-90"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#10B981] text-[#04150F] shadow-[0_3px_0_0_#059669]">
              <Gamepad2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="truncate text-lg font-black tracking-tight text-white">
              PlayGrid
            </span>
          </Link>
        </div>

        {/* Center: Prominent Rounded Game Search Bar */}
        <div className="relative hidden max-w-md flex-1 md:block">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E9CB2]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${GAMES.length} experiences...`}
              aria-label="Search games"
              className="h-10 w-full rounded-full border border-[#2B344A] bg-[#0F1117] pl-10 pr-4 text-sm font-semibold text-[#F8FAFC] placeholder:text-[#8E9CB2] transition-colors focus:border-[#10B981] focus:bg-[#1C212E] focus:outline-none"
            />
          </form>

          {query.trim().length > 0 && (
            <div className="absolute left-0 right-0 mt-2 overflow-hidden rounded-[16px] border border-[#2D364D] bg-[#1C212E] shadow-2xl">
              {filteredGames.length > 0 ? (
                <ul className="divide-y divide-[#262E42]">
                  {filteredGames.slice(0, 6).map((game) => (
                    <li key={game.slug}>
                      <Link
                        href={`/games/${game.slug}`}
                        onClick={() => setQuery("")}
                        className="flex items-center gap-3 px-3.5 py-2.5 text-sm transition-colors hover:bg-[#252C3D]"
                      >
                        <div className="h-9 w-16 shrink-0 overflow-hidden rounded-[8px] bg-[#12151E]">
                          <GameThumbnail slug={game.slug} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-extrabold text-[#F8FAFC]">{game.title}</p>
                          <p className="truncate text-xs font-semibold text-[#8E9CB2]">
                            {game.category}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-3 text-sm font-semibold text-[#C0CADB]">
                  No experiences match &ldquo;{query}&rdquo;.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-label="Toggle search"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2A3246] bg-[#1C212E] text-[#C0CADB] transition-colors hover:bg-[#252C3D] hover:text-white md:hidden"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleRandomGame}
            title="Launch a random game"
            aria-label="Play random game"
            className="hidden h-10 items-center gap-1.5 rounded-full border border-[#2A3246] bg-[#1C212E] px-3.5 text-sm font-extrabold text-[#F8FAFC] transition-colors hover:border-[#10B981] hover:bg-[#252C3D] sm:inline-flex"
          >
            <Shuffle className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
            <span className="hidden xl:inline">Random</span>
          </button>

          <SoundToggle />
          <AudioSettingsPanel activeGame={activeGameSlug} />

          <button
            type="button"
            data-testid="toggle-ui-mode"
            onClick={toggleUiMode}
            aria-label="Switch to Classic UI"
            title="Switch back to Classic UI anytime"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#2D364D] bg-[#1C212E] px-3 text-xs font-extrabold text-[#C0CADB] transition-colors hover:border-[#475577] hover:bg-[#252C3D] hover:text-white"
          >
            <Layers className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
            <span className="hidden sm:inline">Classic UI</span>
          </button>

          <button
            type="button"
            onClick={onToggleMobileDrawer}
            aria-label="Open navigation menu"
            aria-expanded={mobileDrawerOpen}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2A3246] bg-[#1C212E] text-[#F8FAFC] md:hidden"
          >
            {mobileDrawerOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileSearchOpen && (
        <div className="border-t border-[#242B3D] bg-[#161922] px-3.5 py-3 md:hidden">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E9CB2]"
              aria-hidden="true"
            />
            <input
              ref={mobileSearchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${GAMES.length} experiences...`}
              aria-label="Search games"
              className="h-11 w-full rounded-full border border-[#2B344A] bg-[#0F1117] pl-10 pr-4 text-sm font-semibold text-[#F8FAFC] placeholder:text-[#8E9CB2] focus:border-[#10B981] focus:outline-none"
            />
          </form>
          {query.trim().length > 0 && (
            <div className="mt-2 overflow-hidden rounded-[14px] border border-[#2A3246] bg-[#1C212E]">
              {filteredGames.length > 0 ? (
                <ul className="divide-y divide-[#262E42]">
                  {filteredGames.slice(0, 5).map((game) => (
                    <li key={game.slug}>
                      <Link
                        href={`/games/${game.slug}`}
                        onClick={() => {
                          setQuery("");
                          setMobileSearchOpen(false);
                        }}
                        className="flex items-center justify-between px-3.5 py-2.5 text-sm font-bold text-white hover:bg-[#252C3D]"
                      >
                        <span>{game.title}</span>
                        <span className="text-xs text-[#8E9CB2]">{game.category}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-3.5 py-2.5 text-sm text-[#C0CADB]">
                  No experiences match &ldquo;{query}&rdquo;.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}

function RobloxFooterContent() {
  const pathname = usePathname();
  const isInGameRoute = pathname.startsWith("/games/");
  const popularGames = GAMES.filter((g) => g.popular);

  return (
    <footer className={`mt-10 border-t border-[#22293A] bg-[#141720] ${!isInGameRoute ? "pb-[68px] md:pb-0" : ""}`}>
      {isInGameRoute ? (
        <div className="mx-auto max-w-[1380px] space-y-2.5 px-4 py-4 text-xs font-semibold text-[#8E9CB2] sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>© 2026 PlayGrid Arcade · Free Browser Experiences</span>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/games" className="hover:text-white">
                All Games
              </Link>
              <Link href="/multiplayer" className="hover:text-white">
                Multiplayer
              </Link>
              <Link href="/about" className="hover:text-white">
                About
              </Link>
              <Link href="/contact" className="hover:text-white">
                Contact
              </Link>
              <Link href="/privacy-policy" className="hover:text-white">
                Privacy
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#1E2434] pt-2 text-[11px]">
            <span className="font-extrabold text-[#C0CADB]">Popular:</span>
            {popularGames.map((game) => (
              <Link
                key={game.slug}
                href={`/games/${game.slug}`}
                className="hover:text-[#34D399]"
              >
                {game.shortTitle}
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-[1380px] px-4 py-8 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Link href="/" className="inline-flex items-center gap-2 text-white">
                <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#10B981] text-[#04150F]">
                  <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-base font-black">PlayGrid</span>
              </Link>
              <p className="mt-2.5 text-sm leading-relaxed text-[#9AA8BE]">
                Free 3D, multiplayer, puzzle, and classic browser experiences. Zero
                downloads or registration — progress saves locally on your device.
              </p>
            </div>

            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#F8FAFC]">
                Popular Experiences
              </h2>
              <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs font-semibold">
                {popularGames.map((game) => (
                  <li key={game.slug}>
                    <Link
                      href={`/games/${game.slug}`}
                      className="text-[#9AA8BE] transition-colors hover:text-[#34D399]"
                    >
                      {game.shortTitle}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#F8FAFC]">
                Explore Library
              </h2>
              <ul className="mt-2.5 space-y-1.5 text-sm font-semibold">
                <li>
                  <Link href="/multiplayer" className="text-[#9AA8BE] hover:text-white">
                    Multiplayer Hub
                  </Link>
                </li>
                <li>
                  <Link href="/comics" className="text-[#9AA8BE] hover:text-white">
                    Game Comics
                  </Link>
                </li>
                <li>
                  <Link href="/games" className="text-[#9AA8BE] hover:text-white">
                    All {GAMES.length} Games
                  </Link>
                </li>
                {GAME_CATEGORIES.map((category) => (
                  <li key={category}>
                    <Link
                      href={`/games?category=${encodeURIComponent(category)}`}
                      className="text-[#9AA8BE] hover:text-white"
                    >
                      {category}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#F8FAFC]">
                Information
              </h2>
              <ul className="mt-2.5 space-y-1.5 text-sm font-semibold">
                <li>
                  <Link href="/about" className="text-[#9AA8BE] hover:text-white">
                    About Us
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="text-[#9AA8BE] hover:text-white">
                    Contact Us
                  </Link>
                </li>
                <li>
                  <Link href="/privacy-policy" className="text-[#9AA8BE] hover:text-white">
                    Privacy &amp; Cookie Policy
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-7 flex flex-col justify-between gap-2 border-t border-[#22293A] pt-5 text-xs font-semibold text-[#8E9CB2] sm:flex-row">
            <p>© 2026 PlayGrid Arcade. All original browser games free to play.</p>
            <p>Scores and favorites are saved locally on your device.</p>
          </div>
        </div>
      )}
    </footer>
  );
}

function RobloxMobileBottomNav({ onOpenMore }: { onOpenMore: () => void }) {
  const pathname = usePathname();
  const isInGameRoute = pathname.startsWith("/games/");

  if (isInGameRoute) return null;

  return (
    <nav
      aria-label="Mobile bottom navigation"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#242B3D] bg-[#161922]/95 backdrop-blur-md md:hidden"
    >
      <div className="grid h-[64px] grid-cols-5 items-center px-1">
        {[
          { href: "/", label: "Home", icon: Home, active: pathname === "/" },
          { href: "/games", label: "Games", icon: Compass, active: pathname === "/games" },
          {
            href: "/multiplayer",
            label: "Online",
            icon: Users,
            active: pathname === "/multiplayer",
          },
          {
            href: "/comics",
            label: "Comics",
            icon: BookOpen,
            active: pathname.startsWith("/comics"),
          },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[10px] text-[11px] font-extrabold transition-colors ${
                tab.active ? "text-[#34D399]" : "text-[#9AA8BE] hover:text-white"
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{tab.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={onOpenMore}
          aria-label="More destinations and genres"
          className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[10px] text-[11px] font-extrabold text-[#9AA8BE] hover:text-white"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
          <span>More</span>
        </button>
      </div>
    </nav>
  );
}

/**
 * Notice: `RobloxShellFrame` does NOT call `usePathname()` or `useSearchParams()`.
 * Only the individual chrome slots inside `<Suspense>` call URL hooks, so Next.js 16
 * Cache Components statically prerenders `{children}` across all 80 routes cleanly!
 */
function RobloxShellFrame({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [tabletExpanded, setTabletExpanded] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const handleRandomFromDrawer = () => {
    const pick = GAMES[Math.floor(Math.random() * GAMES.length)];
    setMobileDrawerOpen(false);
    router.push(`/games/${pick.slug}`);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0F1117] text-[#F8FAFC]">
      <Suspense
        fallback={
          <div className="sticky top-0 z-40 h-[60px] border-b border-[#242B3D] bg-[#161922]" />
        }
      >
        <RobloxTopBar
          desktopCollapsed={desktopCollapsed}
          onToggleDesktopCollapsed={() => setDesktopCollapsed((c) => !c)}
          tabletExpanded={tabletExpanded}
          onToggleTabletExpanded={() => setTabletExpanded((c) => !c)}
          mobileDrawerOpen={mobileDrawerOpen}
          onToggleMobileDrawer={() => setMobileDrawerOpen((v) => !v)}
        />
      </Suspense>

      <div className="relative flex flex-1 min-w-0">
        {/* Desktop Sidebar */}
        <aside
          aria-label="Desktop sidebar"
          className={`sticky top-[60px] hidden h-[calc(100dvh-60px)] shrink-0 overflow-y-auto border-r border-[#242B3D] bg-[#161922] transition-[width] duration-150 motion-reduce:transition-none lg:block ${
            desktopCollapsed ? "w-[72px]" : "w-[240px]"
          }`}
        >
          <Suspense fallback={null}>
            <RobloxSidebarNav collapsed={desktopCollapsed} />
          </Suspense>
        </aside>

        {/* Tablet Icon Rail */}
        <aside
          aria-label="Tablet sidebar"
          className={`sticky top-[60px] hidden h-[calc(100dvh-60px)] shrink-0 overflow-y-auto border-r border-[#242B3D] bg-[#161922] transition-[width] duration-150 motion-reduce:transition-none md:block lg:hidden ${
            tabletExpanded ? "w-[232px]" : "w-[72px]"
          }`}
        >
          <Suspense fallback={null}>
            <RobloxSidebarNav
              collapsed={!tabletExpanded}
              onNavigate={() => setTabletExpanded(false)}
            />
          </Suspense>
        </aside>

        {/* Main Content + Footer */}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-[1380px] flex-1 min-w-0">
            {children}
          </main>

          <Suspense fallback={null}>
            <RobloxFooterContent />
          </Suspense>
        </div>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 flex md:hidden"
        >
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />
          <div className="relative z-10 flex h-full w-72 max-w-[84vw] flex-col bg-[#161922] shadow-2xl">
            <div className="flex h-[60px] items-center justify-between border-b border-[#242B3D] px-4">
              <span className="text-base font-black text-white">PlayGrid Menu</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#C0CADB] hover:bg-[#222838] hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <Suspense fallback={null}>
                <RobloxSidebarNav
                  collapsed={false}
                  onNavigate={() => setMobileDrawerOpen(false)}
                />
              </Suspense>
            </div>
            <div className="border-t border-[#242B3D] p-3">
              <button
                type="button"
                onClick={handleRandomFromDrawer}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#10B981] text-sm font-extrabold text-[#04150F]"
              >
                <Shuffle className="h-4 w-4" aria-hidden="true" />
                Play Random Game
              </button>
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        <RobloxMobileBottomNav onOpenMore={() => setMobileDrawerOpen(true)} />
      </Suspense>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { isNewUI } = useUiMode();

  if (!isNewUI) {
    return (
      <>
        <Suspense
          fallback={<div className="h-16 border-b border-[var(--border)] bg-[var(--surface)]" />}
        >
          <Header />
        </Suspense>
        <main className="flex-1 min-w-0">{children}</main>
        <Footer />
      </>
    );
  }

  return <RobloxShellFrame>{children}</RobloxShellFrame>;
}
