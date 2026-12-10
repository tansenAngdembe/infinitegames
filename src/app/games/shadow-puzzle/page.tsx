import type { Metadata } from "next";
import Link from "next/link";
import {
  ChevronRight,
  Clock,
  Flame,
  Gamepad2,
  Info,
  Keyboard,
  Lightbulb,
  Sparkles,
} from "lucide-react";
import { getRelatedGames, SHADOW_PUZZLE_GAME } from "@/data/games";
import { THEMES, THEME_ORDER } from "@/lib/shadowpuzzle/core";
import {
  buildBreadcrumbJsonLd,
  buildGameMetadata,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/seo";
import { AdBanner } from "@/components/ads/AdBanner";
import { GameCard } from "@/components/games/GameCard";
import { ShadowPuzzleLauncher } from "@/components/shadowpuzzle/ShadowPuzzleLauncher";

const game = SHADOW_PUZZLE_GAME;

export const metadata: Metadata = buildGameMetadata(game);

function buildShadowPuzzleJsonLd() {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/games/shadow-puzzle`;

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.seoDescription,
    url: pageUrl,
    genre: ["Puzzle", "Platformer", "3D"],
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
    { name: game.title, path: "/games/shadow-puzzle" },
  ]);

  return { videoGameLd, faqLd, breadcrumbLd };
}

export default function ShadowPuzzlePage() {
  const { videoGameLd, faqLd, breadcrumbLd } = buildShadowPuzzleJsonLd();
  const related = getRelatedGames("shadow-puzzle");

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
            href="/games?category=Puzzle"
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

        <header className="mb-5 flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                3D Puzzle Platformer
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {game.estimatedTime}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                20 Levels · 5 Realms · Local Save
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {game.title} — Rotate 3D Objects, Walk on Their Shadows
            </h1>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {game.tagline} Guide your glowing character across real-time cast
              shadows to reach the illuminated golden exit door before the
              lantern fades.
            </p>
          </div>
        </header>

        <AdBanner
          placement="game-top"
          format="horizontal"
          className="mb-6 mt-0"
        />

        <section
          aria-label="Shadow Puzzle 3D playable game stage"
          className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-2.5 sm:p-4"
        >
          <ShadowPuzzleLauncher />
        </section>

        <AdBanner placement="game-bottom" format="horizontal" className="mt-8" />

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section
              aria-labelledby="sp-how-heading"
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <div className="mb-3 flex items-center gap-2">
                <Info
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <h2
                  id="sp-how-heading"
                  className="text-lg font-semibold text-[var(--text-primary)]"
                >
                  How to Play Shadow Puzzle 3D
                </h2>
              </div>
              <ol className="list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {game.howToPlay.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </section>

            <section
              aria-labelledby="sp-realms-heading"
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <div className="mb-3 flex items-center gap-2">
                <Flame
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <h2
                  id="sp-realms-heading"
                  className="text-lg font-semibold text-[var(--text-primary)]"
                >
                  5 Magical Realms &amp; 20 Solvable Levels
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {THEME_ORDER.map((id, idx) => {
                  const th = THEMES[id];
                  return (
                    <div
                      key={id}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/50 p-3"
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Levels {idx * 4 + 1}–{idx * 4 + 4}
                      </p>
                      <h3 className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                        {th.name}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {th.subtitle}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            <section
              aria-labelledby="sp-faq-heading"
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <div className="mb-3 flex items-center gap-2">
                <Sparkles
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <h2
                  id="sp-faq-heading"
                  className="text-lg font-semibold text-[var(--text-primary)]"
                >
                  Frequently Asked Questions
                </h2>
              </div>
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

          <aside className="space-y-6">
            <section
              aria-labelledby="sp-controls-heading"
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="mb-3 flex items-center gap-2">
                <Keyboard
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <h2
                  id="sp-controls-heading"
                  className="text-base font-semibold text-[var(--text-primary)]"
                >
                  Controls
                </h2>
              </div>
              <ul className="divide-y divide-[var(--border)] text-sm">
                {game.controls.map((ctrl, idx) => (
                  <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="font-medium text-[var(--text-primary)]">
                      {ctrl.input}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {ctrl.action}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <section
              aria-labelledby="sp-tips-heading"
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="mb-3 flex items-center gap-2">
                <Lightbulb
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <h2
                  id="sp-tips-heading"
                  className="text-base font-semibold text-[var(--text-primary)]"
                >
                  Puzzle Tips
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

        <section aria-labelledby="sp-related-heading" className="mt-12">
          <div className="mb-5 flex items-center justify-between">
            <h2
              id="sp-related-heading"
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
