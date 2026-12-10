import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Calendar,
  ChevronRight,
  Clock,
  Gamepad2,
  Gauge,
  Info,
  Keyboard,
  Lightbulb,
  Shield,
  Sparkles,
} from "lucide-react";
import { FEATURE_FLAGS } from "@/lib/featureFlags";
import { ECHO_HEIST_GAME, getRelatedGames } from "@/data/games";
import {
  buildBreadcrumbJsonLd,
  buildGameMetadata,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/seo";
import { AdBanner } from "@/components/ads/AdBanner";
import { GameCard } from "@/components/games/GameCard";
import { EchoHeistLauncher } from "@/components/echoheist/EchoHeistLauncher";

const game = ECHO_HEIST_GAME;

export const metadata: Metadata = buildGameMetadata(game);

function buildEchoHeistJsonLd() {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/games/echo-heist`;

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.seoDescription,
    url: pageUrl,
    image: `${siteUrl}/images/echo-heist-poster.jpg`,
    genre: ["Stealth", "Arcade", "Puzzle"],
    gamePlatform: "Web browser",
    playMode: "SinglePlayer",
    applicationCategory: "Game",
    operatingSystem: "Any",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: siteUrl,
    },
  };

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: game.faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: game.title, path: "/games/echo-heist" },
  ]);

  return { videoGameLd, faqLd, breadcrumbLd };
}

export default function EchoHeistPage() {
  if (!FEATURE_FLAGS.echoHeist) {
    notFound();
  }

  const { videoGameLd, faqLd, breadcrumbLd } = buildEchoHeistJsonLd();
  const related = getRelatedGames("echo-heist");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(videoGameLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Server-rendered Breadcrumb Navigation */}
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]"
        >
          <Link href="/" className="hover:text-[var(--text-primary)]">
            Home
          </Link>
          <ChevronRight
            className="h-3.5 w-3.5 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <Link href="/games" className="hover:text-[var(--text-primary)]">
            Games
          </Link>
          <ChevronRight
            className="h-3.5 w-3.5 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <Link
            href="/games?category=Arcade"
            className="hover:text-[var(--text-primary)]"
          >
            {game.category}
          </Link>
          <ChevronRight
            className="h-3.5 w-3.5 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <span className="font-medium text-[var(--text-primary)]">
            {game.title}
          </span>
        </nav>

        {/* Server-rendered Title & Intro */}
        <header className="mb-5 flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                3D Stealth · {game.category}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {game.estimatedTime}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                Solo · 100% Browser · Local Save
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {game.title} — Play Free 3D Stealth Heist Online
            </h1>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {game.tagline} Collect all amber vault loot, unlock the emerald
              exit portal, and outsmart up to six neon ghost Echoes replaying
              your exact previous paths.
            </p>
          </div>
        </header>

        {/* Reserved-space Ad Slot Above Stage */}
        <AdBanner
          placement="game-top"
          format="horizontal"
          className="mb-6 mt-0"
        />

        {/* Reserved-Aspect-Ratio 3D Game Stage (Poster until Play -> zero CLS, fast LCP) */}
        <section
          aria-label="Echo Heist playable 3D game area"
          className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-2.5 sm:p-4"
        >
          <EchoHeistLauncher />
        </section>

        {/* Ad Slot Below Stage */}
        <AdBanner placement="game-bottom" format="horizontal" className="mt-8" />

        {/* Server-rendered Crawlable SEO Content Around the Canvas */}
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* How to Play */}
            <section
              aria-labelledby="how-to-play-heading"
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <div className="mb-3 flex items-center gap-2">
                <Info
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <h2
                  id="how-to-play-heading"
                  className="text-lg font-semibold text-[var(--text-primary)]"
                >
                  How to Play Echo Heist
                </h2>
              </div>
              <ol className="list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {game.howToPlay.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </section>

            {/* Game Modes */}
            <section
              aria-labelledby="game-modes-heading"
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <div className="mb-3 flex items-center gap-2">
                <Shield
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <h2
                  id="game-modes-heading"
                  className="text-lg font-semibold text-[var(--text-primary)]"
                >
                  Solo Game Modes
                </h2>
              </div>
              <div className="grid gap-3.5 sm:grid-cols-3">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/50 p-3.5">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Endless Heist
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Procedural vaults that scale in size and loot count as you
                    survive deeper rounds against up to 6 active neon Echoes.
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/50 p-3.5">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    <Calendar className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    Daily Vault
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    A deterministic vault layout seeded from today&apos;s local
                    calendar date—identical for everyone that day, computed 100%
                    in your browser.
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/50 p-3.5">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    <Gauge className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" aria-hidden="true" />
                    Practice Mode
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Master tight corners and multi-Echo timing with an on-demand
                    50% Slow-Motion toggle and visible recorded Echo paths.
                  </p>
                </div>
              </div>
            </section>

            {/* Vault Gadgets & Scoring */}
            <section
              aria-labelledby="gadgets-heading"
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <div className="mb-3 flex items-center gap-2">
                <Sparkles
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <h2
                  id="gadgets-heading"
                  className="text-lg font-semibold text-[var(--text-primary)]"
                >
                  Vault Power-Ups &amp; Scoring
                </h2>
              </div>
              <div className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                {game.overview.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
                <ul className="grid gap-2.5 pt-1 sm:grid-cols-3">
                  <li className="rounded-lg border border-[var(--border)] p-3 text-xs">
                    <strong className="block text-[var(--text-primary)]">
                      Smoke Bomb
                    </strong>
                    Blinds every active Echo for 3 seconds so their vision cones
                    flicker out.
                  </li>
                  <li className="rounded-lg border border-[var(--border)] p-3 text-xs">
                    <strong className="block text-[var(--text-primary)]">
                      Holo Decoy
                    </strong>
                    Deploys a holographic clone for 4 seconds that draws nearby
                    Echo sightlines away from you.
                  </li>
                  <li className="rounded-lg border border-[var(--border)] p-3 text-xs">
                    <strong className="block text-[var(--text-primary)]">
                      Phase Step
                    </strong>
                    Executes a high-speed cyber dash straight through one thin
                    interior cover wall.
                  </li>
                </ul>
                <p className="text-xs text-[var(--text-muted)]">
                  Score formula: <strong>Loot × 100</strong> +{" "}
                  <strong>Rounds Survived × 250</strong> +{" "}
                  <strong>Speed Time Bonus</strong> +{" "}
                  <strong>No-Gadget Round Bonus (+150)</strong>.
                </p>
              </div>
            </section>

            {/* Frequently Asked Questions */}
            <section
              aria-labelledby="faq-heading"
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <h2
                id="faq-heading"
                className="mb-4 text-lg font-semibold text-[var(--text-primary)]"
              >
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
            </section>
          </div>

          {/* Sidebar: Controls Table & Strategy Tips */}
          <aside className="space-y-6">
            <section
              aria-labelledby="controls-heading"
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="mb-3 flex items-center gap-2">
                <Keyboard
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <h2
                  id="controls-heading"
                  className="text-base font-semibold text-[var(--text-primary)]"
                >
                  Controls Table
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--text-muted)]">
                      <th scope="col" className="pb-2 pr-3 font-semibold">
                        Input
                      </th>
                      <th scope="col" className="pb-2 font-semibold">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {game.controls.map((ctrl, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">
                          {ctrl.input}
                        </td>
                        <td className="py-2.5 text-[var(--text-secondary)]">
                          {ctrl.action}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section
              aria-labelledby="tips-heading"
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="mb-3 flex items-center gap-2">
                <Lightbulb
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <h2
                  id="tips-heading"
                  className="text-base font-semibold text-[var(--text-primary)]"
                >
                  Stealth Strategy Tips
                </h2>
              </div>
              <ul className="space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {game.tips.map((tip, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]"
                    />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>

        {/* Related Games */}
        <section aria-labelledby="related-heading" className="mt-12">
          <div className="mb-5 flex items-center justify-between">
            <h2
              id="related-heading"
              className="text-xl font-semibold tracking-tight text-[var(--text-primary)]"
            >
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
            {related.map((rel) => (
              <GameCard key={rel.slug} game={rel} compact />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
