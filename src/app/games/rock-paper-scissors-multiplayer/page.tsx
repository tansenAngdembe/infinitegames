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
import { RpsMultiplayerClient } from "@/components/rps-multiplayer/RpsMultiplayerClient";

const PAGE_TITLE = `Rock Paper Scissors Multiplayer – Play Online with Friends | ${SITE_NAME}`;
const PAGE_DESCRIPTION =
  "Play Rock Paper Scissors Multiplayer online for free. Create a private room with a 6-character code, find a random opponent, choose Best of 3 or Best of 5, and compete in real time with hidden simultaneous reveals.";

export const metadata: Metadata = {
  title: {
    absolute: PAGE_TITLE,
  },
  description: PAGE_DESCRIPTION,
  keywords: [
    "rock paper scissors multiplayer",
    "play rock paper scissors online with friends",
    "online rock paper scissors game",
    "2 player browser game",
    "free multiplayer mini game",
  ],
  alternates: {
    canonical: `${getSiteUrl()}/games/rock-paper-scissors-multiplayer`,
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${getSiteUrl()}/games/rock-paper-scissors-multiplayer`,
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

export default function RockPaperScissorsMultiplayerPage() {
  const siteUrl = getSiteUrl();
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Multiplayer", path: "/multiplayer" },
    {
      name: "Rock Paper Scissors Multiplayer",
      path: "/games/rock-paper-scissors-multiplayer",
    },
  ]);

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: "Rock Paper Scissors Multiplayer",
    description: PAGE_DESCRIPTION,
    url: `${siteUrl}/games/rock-paper-scissors-multiplayer`,
    genre: ["Casual", "Multiplayer", "Classic"],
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
    GAMES_BY_SLUG["rock-paper-scissors"],
    GAMES_BY_SLUG["tic-tac-toe"],
    GAMES_BY_SLUG["flappy-game"],
    GAMES_BY_SLUG["memory-match"],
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
            Rock Paper Scissors Multiplayer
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
                Best of 3 &amp; Best of 5
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Rock Paper Scissors Multiplayer
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)] sm:text-base">
              Challenge a friend with a private room code or find an online
              opponent automatically — hidden simultaneous choices, fair server
              scoring, and instant rematches.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <SoundToggle gameSlug="rock-paper-scissors" showLabel />
            <AudioSettingsPanel
              activeGame="rock-paper-scissors"
              triggerLabel="Audio"
            />
          </div>
        </div>

        <AdBanner placement="game-top" format="horizontal" className="mb-6 mt-0" />

        {/* Interactive Multiplayer App */}
        <section
          aria-label="Rock Paper Scissors Multiplayer lobby and match arena"
          className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6"
        >
          <Suspense
            fallback={
              <div className="flex min-h-[260px] items-center justify-center text-sm text-[var(--text-secondary)]">
                Loading Rock Paper Scissors Multiplayer...
              </div>
            }
          >
            <RpsMultiplayerClient />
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
                  How to Play Rock Paper Scissors Online
                </h2>
              </div>
              <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
                <li>
                  Enter a custom display nickname (2–16 characters). No account,
                  email, or login is needed.
                </li>
                <li>
                  Choose <strong>Create Room</strong> to generate a six-character
                  code and shareable invite link, enter a friend&apos;s room
                  code, or click <strong>Find Match</strong> to pair with
                  another waiting player automatically.
                </li>
                <li>
                  After the synchronized 3-2-1 countdown, select{" "}
                  <strong>Rock</strong>, <strong>Paper</strong>, or{" "}
                  <strong>Scissors</strong> (or press keys 1, 2, or 3). Your
                  choice stays completely hidden on the server until both
                  players lock in.
                </li>
                <li>
                  Rock crushes Scissors, Scissors cuts Paper, and Paper covers
                  Rock. Draws do not award wins — play until one player reaches
                  2 wins (Best of 3) or 3 wins (Best of 5), then request an
                  instant rematch!
                </li>
              </ol>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Server-Validated Fair Play
                </h2>
              </div>
              <ul className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                <li>Choices stay hidden until both players submit.</li>
                <li>Official round &amp; match winners calculated on the server.</li>
                <li>Duplicate submissions and post-lock edits rejected.</li>
                <li>Automatic reconnection window if your Wi-Fi drops.</li>
                <li>Two-player mutual rematch approval.</li>
              </ul>
            </div>

            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Want to Practice Solo?
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Play against our randomized computer opponent in Endless or
                Best-of-5 mode anytime.
              </p>
              <Link
                href="/games/rock-paper-scissors"
                className="tile-3d mt-4 inline-flex h-9 w-full items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
              >
                Play Solo vs CPU
              </Link>
            </div>
          </div>
        </section>

        {/* Internal Links to Related Games */}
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
