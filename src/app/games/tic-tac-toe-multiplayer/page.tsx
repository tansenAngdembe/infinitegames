import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Info, ShieldCheck, Users } from "lucide-react";
import { GAMES_BY_SLUG } from "@/data/games";
import { buildBreadcrumbJsonLd, getSiteUrl, SITE_NAME } from "@/lib/seo";
import { SoundToggle } from "@/components/audio/SoundToggle";
import { AudioSettingsPanel } from "@/components/audio/AudioSettingsPanel";
import { GameCard } from "@/components/games/GameCard";
import { AdBanner } from "@/components/ads/AdBanner";
import { TttMultiplayerClient } from "@/components/ttt-multiplayer/TttMultiplayerClient";

const PAGE_TITLE = `Tic Tac Toe Multiplayer – Play Online with Friends | ${SITE_NAME}`;
const PAGE_DESCRIPTION =
  "Play Tic Tac Toe Multiplayer online for free. Choose 3×3 Classic, 4×4 Advanced, or 5×5 Expert boards, create a private room with a 6-character code, or find an online opponent automatically with Best-of-3 and Best-of-5 modes.";

export const metadata: Metadata = {
  title: {
    absolute: PAGE_TITLE,
  },
  description: PAGE_DESCRIPTION,
  keywords: [
    "tic tac toe multiplayer",
    "play tic tac toe online with friends",
    "4x4 tic tac toe online",
    "5x5 tic tac toe multiplayer",
    "2 player browser strategy game",
  ],
  alternates: {
    canonical: `${getSiteUrl()}/games/tic-tac-toe-multiplayer`,
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${getSiteUrl()}/games/tic-tac-toe-multiplayer`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
  },
};

export default function TicTacToeMultiplayerPage() {
  const siteUrl = getSiteUrl();
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Multiplayer", path: "/multiplayer" },
    {
      name: "Tic Tac Toe Multiplayer",
      path: "/games/tic-tac-toe-multiplayer",
    },
  ]);

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: "Tic Tac Toe Multiplayer",
    description: PAGE_DESCRIPTION,
    url: `${siteUrl}/games/tic-tac-toe-multiplayer`,
    genre: ["Strategy", "Classic", "Multiplayer"],
    playMode: "MultiPlayer",
    numberOfPlayers: {
      "@type": "QuantitativeValue",
      minValue: 2,
      maxValue: 2,
    },
    applicationCategory: "Game",
    operatingSystem: "Any (Web Browser)",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: siteUrl,
    },
  };

  const relatedGames = [
    GAMES_BY_SLUG["tic-tac-toe"],
    GAMES_BY_SLUG["rock-paper-scissors"],
    GAMES_BY_SLUG["sudoku"],
    GAMES_BY_SLUG["flappy-game"],
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(videoGameLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />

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
          <Link href="/multiplayer" className="hover:text-[var(--text-primary)]">
            Multiplayer
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="font-medium text-[var(--text-primary)]">
            Tic Tac Toe Multiplayer
          </span>
        </nav>

        {/* Page Header */}
        <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Users className="h-3.5 w-3.5" />
                2 Players Live Online
              </span>
              <span className="rounded-md bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                3×3 · 4×4 · 5×5 Boards
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Tic Tac Toe Multiplayer
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)] sm:text-base">
              Play real-time online Tic Tac Toe against friends or random
              opponents with 3×3, 4×4, and 5×5 grids, Best-of-3 / Best-of-5
              formats, fullscreen mode, and fair alternating rematches.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <SoundToggle gameSlug="tic-tac-toe" showLabel />
            <AudioSettingsPanel activeGame="tic-tac-toe" triggerLabel="Audio" />
          </div>
        </div>

        <AdBanner placement="game-top" format="horizontal" className="mb-6 mt-0" />

        {/* Interactive Multiplayer App */}
        <section
          aria-label="Tic Tac Toe Multiplayer lobby and board"
          className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6"
        >
          <Suspense
            fallback={
              <div className="flex min-h-[260px] items-center justify-center text-sm text-[var(--text-secondary)]">
                Loading Tic Tac Toe Multiplayer...
              </div>
            }
          >
            <TttMultiplayerClient />
          </Suspense>
        </section>

        <AdBanner placement="game-bottom" format="horizontal" className="mt-8" />

        {/* Server-Rendered Rules & Fair Play Overview */}
        <section className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2">
                <Info className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  How to Play Tic Tac Toe Multiplayer
                </h2>
              </div>
              <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
                <li>
                  Enter any custom nickname (2–16 characters). No sign-up,
                  password, or account is required.
                </li>
                <li>
                  Click <strong>Create Room</strong> to choose a{" "}
                  <strong>3×3 Classic</strong>, <strong>4×4 Advanced</strong>, or{" "}
                  <strong>5×5 Expert</strong> board with Single Round, Best of
                  3, or Best of 5 format — or click <strong>Find Match</strong>{" "}
                  for instant 3×3 Best-of-3 matchmaking.
                </li>
                <li>
                  Player <strong>X</strong> moves first and Player{" "}
                  <strong>O</strong> moves second. Align 3, 4, or 5 matching
                  marks horizontally, vertically, or diagonally to win a round.
                </li>
                <li>
                  When the match ends, request a mutual rematch — starting
                  symbols (X and O) alternate automatically for fair play!
                </li>
              </ol>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Authoritative Fair Play
                </h2>
              </div>
              <ul className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                <li>Every move validated on the server with sequence IDs.</li>
                <li>Wrong-turn, occupied-cell, and replay moves rejected.</li>
                <li>Generic win &amp; draw detection across 3×3, 4×4, and 5×5.</li>
                <li>Live disconnect pause &amp; token reconnection support.</li>
                <li>Fullscreen mode for distraction-free strategy.</li>
              </ul>
            </div>

            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Practice vs AI or Local 2-Player
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Challenge our Easy, Medium, or unbeatable Hard AI, or play
                pass-and-play locally on one device.
              </p>
              <Link
                href="/games/tic-tac-toe"
                className="tile-3d mt-4 inline-flex h-9 w-full items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
              >
                Play Solo / Local 2P
              </Link>
            </div>
          </div>
        </section>

        {/* Internal Links */}
        <section aria-label="More games on PlayGrid" className="mt-12">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              More Free Browser Games
            </h2>
            <Link
              href="/multiplayer"
              className="text-sm font-medium text-[var(--accent)] hover:underline"
            >
              View Multiplayer Hub
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {relatedGames.map((game) => (
              <GameCard key={game.slug} game={game} compact />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
