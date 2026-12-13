import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  ChevronRight,
  Gamepad2,
  Globe2,
  HelpCircle,
  Keyboard,
  Lightbulb,
} from "lucide-react";
import { FEATURE_FLAGS } from "@/lib/featureFlags";
import { getRelatedGames, HOLLOW_ORBIT_GAME } from "@/data/games";
import { WORLDS } from "@/lib/hollowOrbit/core";
import {
  buildBreadcrumbJsonLd,
  buildGameMetadata,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/seo";
import { GameCard } from "@/components/games/GameCard";
import { RobloxGameDetailBar } from "@/components/games/RobloxGameDetailBar";
import { HollowOrbitLauncher } from "@/components/hollowOrbit/HollowOrbitLauncher";

const game = HOLLOW_ORBIT_GAME;

export const metadata: Metadata = buildGameMetadata(game);

function buildHollowOrbitJsonLd() {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/games/hollow-orbit`;

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.seoDescription,
    url: pageUrl,
    genre: ["Arcade", "Platformer", "3D", "Sci-Fi"],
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
    { name: game.title, path: "/games/hollow-orbit" },
  ]);

  return { videoGameLd, faqLd, breadcrumbLd };
}

export default function HollowOrbitPage() {
  if (!FEATURE_FLAGS.hollowOrbit) {
    notFound();
  }

  const { videoGameLd, faqLd, breadcrumbLd } = buildHollowOrbitJsonLd();
  const related = getRelatedGames("hollow-orbit");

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
        <RobloxGameDetailBar slug="hollow-orbit" />
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
        >
          <Link href="/" className="hover:text-[var(--text-primary)]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          <Link href="/games" className="hover:text-[var(--text-primary)]">
            Games
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          <span className="font-semibold text-[var(--text-primary)]">{game.title}</span>
        </nav>

        <header className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {game.title} — Inside-Out 3D Hollow Planet Game
            </h1>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {game.tagline} Flip gravity across the central sun, collect golden seeds, and master 8 worlds &amp; 40 levels directly in your browser.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <Link
              href="/games/hollow-orbit/worlds"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[var(--text-primary)] hover:bg-[var(--border)]"
            >
              <Globe2 className="h-3.5 w-3.5 text-cyan-500" />
              <span>All 8 Worlds</span>
            </Link>
            <Link
              href="/games/hollow-orbit/daily-orbit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[var(--text-primary)] hover:bg-[var(--border)]"
            >
              <Calendar className="h-3.5 w-3.5 text-amber-500" />
              <span>Daily Orbit</span>
            </Link>
            <Link
              href="/games/hollow-orbit/how-to-play"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[var(--text-primary)] hover:bg-[var(--border)]"
            >
              <HelpCircle className="h-3.5 w-3.5 text-emerald-500" />
              <span>How to Play</span>
            </Link>
          </div>
        </header>

        {/* Playable 3D Arena (lazy-loaded behind static poster for fast LCP) */}
        <section aria-label="Hollow Orbit playable 3D game" className="mb-8">
          <HollowOrbitLauncher />
        </section>

        {/* Overview, Controls & Modes */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs lg:col-span-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
              <Gamepad2 className="h-5 w-5 text-cyan-500" />
              <span>About Hollow Orbit &amp; Game Modes</span>
            </h2>
            {game.overview.map((p, i) => (
              <p key={i} className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {p}
              </p>
            ))}

            <h3 className="flex items-center gap-2 pt-2 text-base font-extrabold text-[var(--text-primary)]">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              <span>How to Play &amp; Pro Tips</span>
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
              {game.howToPlay.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
              {game.tips.map((tip, i) => (
                <li key={`t-${i}`}>{tip}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
              <Keyboard className="h-5 w-5 text-cyan-500" />
              <span>Controls</span>
            </h2>
            <dl className="space-y-2 text-xs">
              {game.controls.map((c, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2"
                >
                  <dt className="font-mono font-bold text-[var(--text-primary)]">
                    {c.input}
                  </dt>
                  <dd className="text-right text-[var(--text-secondary)]">
                    {c.action}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* 8 Hollow Worlds Guide */}
        <section className="mt-10" aria-labelledby="ho-worlds-heading">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2
              id="ho-worlds-heading"
              className="text-xl font-black text-[var(--text-primary)]"
            >
              Explore All 8 Hollow Worlds (40 Levels)
            </h2>
            <Link
              href="/games/hollow-orbit/worlds"
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline"
            >
              <span>Full World Guide</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {WORLDS.map((w) => (
              <Link
                key={w.id}
                href={`/games/hollow-orbit/worlds/${w.id}`}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]"
              >
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
                  World {w.index} · {w.unlockStars === 0 ? "Unlocked" : `${w.unlockStars}★`}
                </div>
                <h3 className="mt-0.5 text-sm font-extrabold text-[var(--text-primary)]">
                  {w.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {w.mechanic}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-10 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-extrabold text-[var(--text-primary)]">
            Frequently Asked Questions
          </h2>
          <dl className="space-y-4">
            {game.faq.map((item, i) => (
              <div key={i}>
                <dt className="text-sm font-bold text-[var(--text-primary)]">
                  {item.question}
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {item.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Related Games */}
        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-4 text-xl font-black text-[var(--text-primary)]">
              More Free 3D &amp; Arcade Games
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((rel) => (
                <GameCard key={rel.slug} game={rel} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
