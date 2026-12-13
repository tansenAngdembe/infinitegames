"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Gamepad2,
  LayoutGrid,
  Menu,
  Moon,
  Search,
  Shuffle,
  Sun,
  X,
} from "lucide-react";
import { GAMES, GAME_CATEGORIES } from "@/data/games";
import type { GameSlug } from "@/types/game";
import { SoundToggle } from "@/components/audio/SoundToggle";
import { AudioSettingsPanel } from "@/components/audio/AudioSettingsPanel";
import { useTheme } from "./ThemeProvider";
import { useUiMode } from "./UiModeProvider";

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { toggleUiMode } = useUiMode();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [prevPathname, setPrevPathname] = useState(pathname);
  const searchInputRef = useRef<HTMLInputElement>(null);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setQuery("");
  }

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

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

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
    setSearchOpen(false);
  };

  const activeGameSlug = pathname.startsWith("/games/")
    ? (GAMES.find((g) => `/games/${g.slug}` === pathname)?.slug as
        | GameSlug
        | undefined)
    : undefined;

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/games", label: "All Games" },
    { href: "/multiplayer", label: "Multiplayer" },
    { href: "/comics", label: "Game Comic" },
    { href: "/#categories", label: "Categories" },
    { href: "/#popular", label: "Popular Games" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        {/* Brand */}
        <Link
          href="/"
          className="flex min-w-0 shrink items-center gap-2 text-[var(--text-primary)] transition-opacity hover:opacity-85 sm:gap-2.5"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)] sm:h-9 sm:w-9">
            <Gamepad2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-col leading-none">
            <span className="truncate text-sm font-semibold tracking-tight sm:text-base">
              PlayGrid
            </span>
            <span className="hidden text-[11px] text-[var(--text-muted)] min-[380px]:block">
              Online Arcade
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 md:flex"
        >
          {navLinks.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : item.href === "/games"
                ? pathname === "/games"
                : item.href === "/multiplayer"
                ? pathname === "/multiplayer" ||
                  pathname.startsWith("/games/flappy-multiplayer") ||
                  pathname.startsWith("/games/rock-paper-scissors-multiplayer") ||
                  pathname.startsWith("/games/tic-tac-toe-multiplayer")
                : item.href === "/comics"
                ? pathname === "/comics" || pathname.startsWith("/comics/")
                : false;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[var(--surface-subtle)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]/70 hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {/* Desktop inline search */}
          <div className="relative hidden lg:block">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search games..."
                aria-label="Search games"
                className="h-9 w-52 rounded-lg border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
              />
            </form>

            {query.trim().length > 0 && (
              <div className="absolute right-0 mt-1.5 w-72 overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--surface)] shadow-md">
                {filteredGames.length > 0 ? (
                  <ul className="divide-y divide-[var(--border)]">
                    {filteredGames.slice(0, 6).map((game) => (
                      <li key={game.slug}>
                        <Link
                          href={`/games/${game.slug}`}
                          onClick={() => setQuery("")}
                          className="flex items-center justify-between px-3.5 py-2.5 text-sm transition-colors hover:bg-[var(--surface-subtle)]"
                        >
                          <span className="font-medium text-[var(--text-primary)]">
                            {game.title}
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">
                            {game.category}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-3.5 py-3 text-sm text-[var(--text-secondary)]">
                    No games match &ldquo;{query}&rdquo;.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Compact Search Toggle for md/sm */}
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Toggle search"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] lg:hidden"
          >
            <Search className="h-4 w-4" />
          </button>

          {/* Random Game */}
          <button
            type="button"
            onClick={handleRandomGame}
            title="Play a random game"
            className="hidden h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)] sm:inline-flex"
          >
            <Shuffle className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Random</span>
          </button>

          {/* Audio Mute & Settings Icon */}
          <SoundToggle />
          <AudioSettingsPanel activeGame={activeGameSlug} />

          {/* Switch back to New Game-Library UI */}
          <button
            type="button"
            data-testid="toggle-ui-mode"
            onClick={toggleUiMode}
            aria-label="Switch to new game library UI"
            title="Switch to new game library UI"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            <LayoutGrid className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span className="hidden sm:inline">New UI</span>
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "light" ? "Switch to dark theme" : "Switch to light theme"
            }
            title={
              theme === "light" ? "Switch to dark theme" : "Switch to light theme"
            }
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)] md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Search Bar on Tablet/Mobile */}
      {searchOpen && (
        <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 lg:hidden">
          <form onSubmit={handleSearchSubmit} className="relative mx-auto max-w-6xl">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search all 10 games by name or category..."
              aria-label="Search games"
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
            />
          </form>
          {query.trim().length > 0 && (
            <div className="mx-auto mt-2 max-w-6xl rounded-lg border border-[var(--border)] bg-[var(--surface)]">
              {filteredGames.length > 0 ? (
                <ul className="divide-y divide-[var(--border)]">
                  {filteredGames.slice(0, 6).map((game) => (
                    <li key={game.slug}>
                      <Link
                        href={`/games/${game.slug}`}
                        className="flex items-center justify-between px-3 py-2.5 text-sm hover:bg-[var(--surface-subtle)]"
                      >
                        <span className="font-medium text-[var(--text-primary)]">
                          {game.title}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          {game.category}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-3 py-2.5 text-sm text-[var(--text-secondary)]">
                  No games match &ldquo;{query}&rdquo;.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-3 border-t border-[var(--border)] pt-3">
            <p className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Categories
            </p>
            <div className="flex flex-wrap gap-1.5 px-3">
              {GAME_CATEGORIES.map((category) => (
                <Link
                  key={category}
                  href={`/games?category=${encodeURIComponent(category)}`}
                  className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                >
                  {category}
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-4 px-3">
            <button
              type="button"
              onClick={handleRandomGame}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] text-sm font-medium text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              <Shuffle className="h-4 w-4" />
              Play Random Game
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
