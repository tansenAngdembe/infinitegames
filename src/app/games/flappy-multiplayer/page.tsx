import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Info, ShieldCheck, Users } from "lucide-react";
import { BIRD_CHARACTERS } from "@/lib/multiplayer/birds";
import { GAMES_BY_SLUG } from "@/data/games";
import { buildBreadcrumbJsonLd, getSiteUrl, SITE_NAME } from "@/lib/seo";
import { SoundToggle } from "@/components/audio/SoundToggle";
import { AudioSettingsPanel } from "@/components/audio/AudioSettingsPanel";
import { GameCard } from "@/components/games/GameCard";
import { AdBanner } from "@/components/ads/AdBanner";
import { FlappyMultiplayerClient } from "@/components/flappy-multiplayer/FlappyMultiplayerClient";

const PAGE_TITLE = `Flappy Multiplayer – Play with Friends Online | ${SITE_NAME}`;
const PAGE_DESCRIPTION =
  "Play Flappy Multiplayer online with up to four players. Choose your 3D bird, create a private room, invite friends or compete against random opponents in this free browser game.";

export const metadata: Metadata = {
  title: {
    absolute: PAGE_TITLE,
  },
  description: PAGE_DESCRIPTION,
  keywords: [
    "flappy multiplayer",
    "play flappy online with friends",
    "3d flappy browser game",
    "4 player browser game",
    "free online multiplayer mini game",
  ],
  alternates: {
    canonical: `${getSiteUrl()}/games/flappy-multiplayer`,
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${getSiteUrl()}/games/flappy-multiplayer`,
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

export default function FlappyMultiplayerPage() {
  const siteUrl = getSiteUrl();
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Multiplayer", path: "/multiplayer" },
    { name: "Flappy Multiplayer", path: "/games/flappy-multiplayer" },
  ]);
  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: "Flappy Multiplayer",
    description: PAGE_DESCRIPTION,
    url: `${siteUrl}/games/flappy-multiplayer`,
    genre: ["Arcade", "Multiplayer", "Casual"],
    playMode: "MultiPlayer",
    numberOfPlayers: {
      "@type": "QuantitativeValue",
      minValue: 2,
      maxValue: 4,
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
    GAMES_BY_SLUG["flappy-game"],
    GAMES_BY_SLUG["snake"],
    GAMES_BY_SLUG["brick-breaker"],
    GAMES_BY_SLUG["rock-paper-scissors"],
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
            Flappy Multiplayer
          </span>
        </nav>

        {/* Page Header */}
        <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Users className="h-3.5 w-3.5" />
                2–4 Players Live
              </span>
              <span className="rounded-md bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                3D Real-Time Arcade
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Flappy Multiplayer – 3D Online Bird Race
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)] sm:text-base">
              Pick from 10 original 3D birds, enter your nickname, and compete
              live against friends or online opponents with zero registration.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <SoundToggle gameSlug="flappy-game" showLabel />
            <AudioSettingsPanel activeGame="flappy-game" triggerLabel="Audio" />
          </div>
        </div>

        <AdBanner placement="game-top" format="horizontal" className="mb-6 mt-0" />

        {/* Interactive Multiplayer Lobby & Arena */}
        <section
          aria-label="Flappy Multiplayer lobby and arena"
          className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6"
        >
          <FlappyMultiplayerClient />
        </section>

        <AdBanner placement="game-bottom" format="horizontal" className="mt-8" />

        {/* Server-Rendered Editorial Instructions, Character Roster & FAQ */}
        <section className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2">
                <Info className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  How to Play Flappy Multiplayer Online
                </h2>
              </div>
              <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
                <li>
                  Enter any custom nickname (2 to 16 characters) and select one
                  of the 10 stylized 3D bird characters in the character preview
                  stage.
                </li>
                <li>
                  Click <strong>Create Private Room</strong> to get a
                  six-character code and shareable invite URL, click{" "}
                  <strong>Join Random Match</strong> to enter the live
                  matchmaking queue, or enter a friend&apos;s room code directly.
                </li>
                <li>
                  Once 2 to 4 players connect in the waiting room, the host
                  starts a synchronized 3-second countdown.
                </li>
                <li>
                  Tap, click, or press Space / Up Arrow to guide your bird
                  through the shared 3D sky pillars. Every player faces the
                  exact same obstacle sequence and physics—highest validated
                  score wins!
                </li>
              </ol>
            </div>

            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <h2 className="mb-3 text-lg font-semibold text-[var(--text-primary)]">
                Meet All 10 Original 3D Bird Characters
              </h2>
              <p className="mb-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                Every character is purely cosmetic with identical gravity, flap
                velocity, and hitbox radius so skill decides every match.
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {BIRD_CHARACTERS.map((bird) => (
                  <div
                    key={bird.id}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3"
                  >
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {bird.name}{" "}
                      <span className="font-normal text-xs text-[var(--text-muted)]">
                        · {bird.personality}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {bird.signatureDetail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <h2 className="mb-4 text-lg font-semibold text-[var(--text-primary)]">
                Frequently Asked Questions
              </h2>
              <dl className="space-y-4">
                <div>
                  <dt className="text-sm font-semibold text-[var(--text-primary)]">
                    Do I need an account or login to play Flappy Multiplayer?
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                    No. Just pick a display nickname and your favorite 3D bird
                    to start or join a match immediately. Temporary session
                    tokens keep you reconnected automatically if your Wi-Fi
                    blips.
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-[var(--text-primary)]">
                    How are scores validated fairly across players?
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                    Our dedicated Node.js game server generates the shared
                    obstacle sequence, validates every flap input with rate
                    limiting, computes collisions, and tracks scores
                    authoritatively so no client can forge a score.
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-[var(--text-primary)]">
                    Do birds collide with each other in 4-player matches?
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                    No. Birds fly cleanly in parallel depth lanes so everyone
                    focuses on navigating obstacles and achieving the highest
                    score.
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Fair Match Rules
                </h2>
              </div>
              <ul className="space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                <li>2 to 4 real players per match—zero fake bots.</li>
                <li>Synchronized 3-second start countdown.</li>
                <li>Identical obstacle heights and speeds for all birds.</li>
                <li>Server-authoritative collision &amp; score validation.</li>
                <li>Automatic reconnection grace window &amp; host failover.</li>
                <li>Instant Rematch directly inside the same room.</li>
              </ul>
            </div>

            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Want to Practice Solo?
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Warm up your timing in our single-player 3D Sky Hopper mode
                using the exact same flight physics.
              </p>
              <Link
                href="/games/flappy-game"
                className="tile-3d mt-4 inline-flex h-9 w-full items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
              >
                Play Solo Sky Hopper
              </Link>
            </div>
          </div>
        </section>

        {/* Internal Links to Other Games */}
        <section aria-label="More games on PlayGrid" className="mt-12">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              More Free Browser Games
            </h2>
            <Link
              href="/games"
              className="text-sm font-medium text-[var(--accent)] hover:underline"
            >
              View all games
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
