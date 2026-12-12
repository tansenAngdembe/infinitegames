import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  ChevronRight,
  Gamepad2,
  HelpCircle,
  Keyboard,
  Layers,
  Lightbulb,
  Users,
} from "lucide-react";
import { FEATURE_FLAGS } from "@/lib/featureFlags";
import { CREASE_GAME, getRelatedGames } from "@/data/games";
import { CREASE_WORLDS } from "@/lib/crease/levels";
import {
  buildBreadcrumbJsonLd,
  buildGameMetadata,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/seo";
import { GameCard } from "@/components/games/GameCard";
import { CreaseLauncher } from "@/components/crease/CreaseLauncher";

const game = CREASE_GAME;

export const metadata: Metadata = buildGameMetadata(game);

function buildCreaseJsonLd() {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/games/crease`;

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.seoDescription,
    url: pageUrl,
    genre: ["Puzzle", "Platformer", "3D", "Origami"],
    gamePlatform: "Web browser",
    playMode: ["SinglePlayer", "MultiPlayer"],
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
    { name: game.title, path: "/games/crease" },
  ]);

  return { videoGameLd, faqLd, breadcrumbLd };
}

export default function CreasePage() {
  if (!FEATURE_FLAGS.crease) {
    notFound();
  }

  const { videoGameLd, faqLd, breadcrumbLd } = buildCreaseJsonLd();
  const related = getRelatedGames("crease");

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
              {game.title} — 3D Paper Folding Puzzle Game
            </h1>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {game.tagline} Master 48 handcrafted levels across 8 paper worlds, play Daily Crease,
              or challenge a friend in 2-player online Fold War with no download.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <Link
              href="/games/crease/fold-war"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-[var(--text-primary)] hover:bg-amber-500/20"
            >
              <Users className="h-3.5 w-3.5 text-amber-500" />
              <span>2P Fold War</span>
            </Link>
            <Link
              href="/games/crease/worlds"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[var(--text-primary)] hover:bg-[var(--border)]"
            >
              <Layers className="h-3.5 w-3.5 text-amber-500" />
              <span>All 8 Worlds</span>
            </Link>
            <Link
              href="/games/crease/daily-crease"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[var(--text-primary)] hover:bg-[var(--border)]"
            >
              <Calendar className="h-3.5 w-3.5 text-emerald-500" />
              <span>Daily Crease</span>
            </Link>
            <Link
              href="/games/crease/how-to-play"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[var(--text-primary)] hover:bg-[var(--border)]"
            >
              <HelpCircle className="h-3.5 w-3.5 text-sky-500" />
              <span>How to Play</span>
            </Link>
          </div>
        </header>

        {/* Playable 3D Arena (lazy-loaded behind static poster for fast LCP) */}
        <section aria-label="Crease playable 3D paper folding game" className="mb-8">
          <CreaseLauncher />
        </section>

        {/* Overview, Controls & Modes */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs lg:col-span-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
              <Gamepad2 className="h-5 w-5 text-amber-500" />
              <span>About Crease &amp; Game Modes</span>
            </h2>
            {game.overview.map((p, i) => (
              <p key={i} className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {p}
              </p>
            ))}

            <h3 className="flex items-center gap-2 pt-2 text-base font-extrabold text-[var(--text-primary)]">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              <span>How to Play &amp; Strategy Tips</span>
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

          <aside className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
              <Keyboard className="h-5 w-5 text-amber-500" />
              <span>Controls</span>
            </h2>
            <dl className="space-y-2.5 text-sm">
              {game.controls.map((c) => (
                <div
                  key={c.input}
                  className="flex flex-col gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2"
                >
                  <dt className="text-xs font-extrabold text-[var(--text-primary)]">
                    {c.input}
                  </dt>
                  <dd className="text-xs text-[var(--text-secondary)]">{c.action}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>

        {/* 8 Paper Worlds Showcase */}
        <section className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
              Explore All 8 Paper Worlds (48 Levels)
            </h2>
            <Link
              href="/games/crease/worlds"
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 hover:underline dark:text-amber-400"
            >
              <span>View World Guide</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CREASE_WORLDS.map((w, idx) => (
              <Link
                key={w.slug}
                href={`/games/crease/worlds/${w.slug}`}
                className="group rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5 transition hover:border-amber-500/50"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
                  <span>World {idx + 1}</span>
                  <span
                    className="h-3 w-3 rounded-full border border-black/15"
                    style={{ backgroundColor: w.accentColor }}
                  />
                </div>
                <div className="mt-1 font-extrabold text-[var(--text-primary)] group-hover:text-amber-600 dark:group-hover:text-amber-400">
                  {w.name}
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{w.mechanic}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs">
          <h2 className="mb-4 text-lg font-extrabold text-[var(--text-primary)]">
            Frequently Asked Questions
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {game.faq.map((item) => (
              <div
                key={item.question}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4"
              >
                <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                  {item.question}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Related Games */}
        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-4 text-xl font-extrabold text-[var(--text-primary)]">
              More 3D Puzzle &amp; Arcade Games
            </h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
