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
  Lightbulb,
  Swords,
  Users,
} from "lucide-react";
import { FEATURE_FLAGS } from "@/lib/featureFlags";
import { BOUNCE_DUEL_GAME, getRelatedGames } from "@/data/games";
import { BALL_CHARACTERS } from "@/lib/bounceduel/characters";
import { WEAPONS } from "@/lib/bounceduel/weapons";
import {
  buildBreadcrumbJsonLd,
  buildGameMetadata,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/seo";
import { GameCard } from "@/components/games/GameCard";
import { BounceDuelLauncher } from "@/components/bounceduel/BounceDuelLauncher";

const game = BOUNCE_DUEL_GAME;

export const metadata: Metadata = buildGameMetadata(game);

function buildBounceDuelJsonLd() {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/games/bounce-duel`;

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.seoDescription,
    url: pageUrl,
    genre: ["Action", "Arcade", "Physics", "Multiplayer"],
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
    { name: game.title, path: "/games/bounce-duel" },
  ]);

  return { videoGameLd, faqLd, breadcrumbLd };
}

export default function BounceDuelPage() {
  if (!FEATURE_FLAGS.bounceDuel) {
    notFound();
  }

  const { videoGameLd, faqLd, breadcrumbLd } = buildBounceDuelJsonLd();
  const related = getRelatedGames("bounce-duel");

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
          <Link href="/" className="hover:text-[var(--text-primary)]">Home</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          <Link href="/games" className="hover:text-[var(--text-primary)]">Games</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          <span className="font-semibold text-[var(--text-primary)]">{game.title}</span>
        </nav>

        <header className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {game.title} — Free Online 3D Ball Battle Game
            </h1>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {game.tagline} Play Watch &amp; Guess, Duel of the Day, Solo Survival Waves,
              Local 2-Player, or 2–4 Player Online Multiplayer directly in your browser with no download.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <Link
              href="/games/bounce-duel/multiplayer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/40 bg-purple-500/10 px-3 py-1.5 text-[var(--text-primary)] hover:bg-purple-500/20"
            >
              <Users className="h-3.5 w-3.5 text-purple-500" />
              <span>2–4P Online</span>
            </Link>
            <Link
              href="/games/bounce-duel/duel-of-the-day"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[var(--text-primary)] hover:bg-[var(--border)]"
            >
              <Calendar className="h-3.5 w-3.5 text-amber-500" />
              <span>Duel of the Day</span>
            </Link>
            <Link
              href="/games/bounce-duel/weapons"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[var(--text-primary)] hover:bg-[var(--border)]"
            >
              <Swords className="h-3.5 w-3.5 text-cyan-500" />
              <span>11 Weapons</span>
            </Link>
            <Link
              href="/games/bounce-duel/how-to-play"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[var(--text-primary)] hover:bg-[var(--border)]"
            >
              <HelpCircle className="h-3.5 w-3.5 text-emerald-500" />
              <span>How to Play</span>
            </Link>
          </div>
        </header>

        {/* Playable 3D Arena (lazy-loaded behind static poster for fast LCP) */}
        <section aria-label="Bounce Duel playable 3D ball battle game" className="mb-8">
          <BounceDuelLauncher />
        </section>

        {/* Overview & Controls */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs lg:col-span-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
              <Gamepad2 className="h-5 w-5 text-cyan-500" />
              <span>About Bounce Duel &amp; Game Modes</span>
            </h2>
            {game.overview.map((p, i) => (
              <p key={i} className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {p}
              </p>
            ))}

            <h3 className="flex items-center gap-2 pt-2 text-base font-extrabold text-[var(--text-primary)]">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              <span>How to Play &amp; Arena Tips</span>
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
              <Keyboard className="h-5 w-5 text-cyan-500" />
              <span>Controls</span>
            </h2>
            <dl className="space-y-2.5 text-sm">
              {game.controls.map((c) => (
                <div
                  key={c.input}
                  className="flex flex-col gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2"
                >
                  <dt className="text-xs font-extrabold text-[var(--text-primary)]">{c.input}</dt>
                  <dd className="text-xs text-[var(--text-secondary)]">{c.action}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>

        {/* Characters & Weapons Showcase */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                6 Expressive Ball Characters
              </h2>
              <Link
                href="/games/bounce-duel/characters"
                className="inline-flex items-center gap-1 text-xs font-bold text-cyan-600 hover:underline dark:text-cyan-400"
              >
                <span>All Characters</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {BALL_CHARACTERS.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-black text-slate-950"
                      style={{ backgroundColor: b.color }}
                    >
                      {b.icon}
                    </span>
                    <span className="text-xs font-extrabold text-[var(--text-primary)]">
                      {b.name}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{b.title}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                11 Weapons &amp; Arena Items
              </h2>
              <Link
                href="/games/bounce-duel/weapons"
                className="inline-flex items-center gap-1 text-xs font-bold text-cyan-600 hover:underline dark:text-cyan-400"
              >
                <span>Full Arsenal</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {WEAPONS.map((w) => (
                <span
                  key={w.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-bold text-[var(--text-primary)]"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: w.color }}
                  />
                  {w.name}
                </span>
              ))}
            </div>
          </section>
        </div>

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
              More 3D Arcade &amp; Multiplayer Games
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
