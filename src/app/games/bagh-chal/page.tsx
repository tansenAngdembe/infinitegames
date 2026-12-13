import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ChevronRight,
  Compass,
  Crown,
  HelpCircle,
  Keyboard,
  Lightbulb,
  Shield,
  Swords,
  Users,
} from "lucide-react";
import { FEATURE_FLAGS } from "@/lib/featureFlags";
import { BAGH_CHAL_GAME, getRelatedGames } from "@/data/games";
import { BAGH_CHAL_LEVELS } from "@/lib/baghchal/levels";
import {
  buildBreadcrumbJsonLd,
  buildGameMetadata,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/seo";
import { GameCard } from "@/components/games/GameCard";
import { RobloxGameDetailBar } from "@/components/games/RobloxGameDetailBar";
import { BaghChalLauncher } from "@/components/baghchal/BaghChalLauncher";

const game = BAGH_CHAL_GAME;

export const metadata: Metadata = buildGameMetadata(game);

function buildBaghChalJsonLd() {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/games/bagh-chal`;

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    alternateName: "Tigers and Goats (बाघचाल)",
    description: game.seoDescription,
    url: pageUrl,
    genre: ["Strategy", "Board Game", "Traditional", "Multiplayer"],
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
    { name: game.title, path: "/games/bagh-chal" },
  ]);

  return { videoGameLd, faqLd, breadcrumbLd };
}

export default function BaghChalPage() {
  if (!FEATURE_FLAGS.baghChal) {
    notFound();
  }

  const { videoGameLd, faqLd, breadcrumbLd } = buildBaghChalJsonLd();
  const related = getRelatedGames("bagh-chal");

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
        <RobloxGameDetailBar slug="bagh-chal" />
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
              {game.title} — Traditional Nepali Tigers & Goats Strategy Game
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
              {game.tagline}
            </p>
          </div>

          <Link
            href="/games/bagh-chal/multiplayer"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2.5 text-xs font-bold text-stone-950 shadow transition hover:brightness-110 sm:text-sm"
          >
            <Users className="h-4 w-4" /> Play 2P Online Multiplayer
          </Link>
        </header>

        {/* Main 3D Game Stage */}
        <section aria-label="Bagh-Chal 3D Game Stage">
          <BaghChalLauncher />
        </section>

        {/* Asymmetric Sides Overview */}
        <section className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-orange-400">
              <Swords className="h-5 w-5" /> Playing as Tigers (4 Pieces)
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Four Bengal Tigers begin on the four corner intersections. On each turn, a Tiger may
              slide one step along a carved line to an empty point or leap in a straight connected
              line over one adjacent Goat into an empty point directly beyond. Capture{" "}
              <strong>5 Goats</strong> to claim victory!
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-sky-400">
              <Shield className="h-5 w-5" /> Playing as Goats (20 Pieces)
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Goats move first. During Phase 1 (Placement), place 1 Goat per turn onto any empty
              intersection until all 20 Goats enter the board. In Phase 2 (Movement), slide Goats
              one step along connected lines to tighten your defensive wall and{" "}
              <strong>immobilize all 4 Tigers</strong>.
            </p>
          </div>
        </section>

        {/* 5 Heritage Solo Courtyards */}
        <section className="mt-10 rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6">
          <div className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
            <Crown className="h-5 w-5 text-amber-400" /> 5 Progressive Nepali Courtyards & AI Tiers
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {BAGH_CHAL_LEVELS.map((lvl) => (
              <div
                key={lvl.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-3.5"
              >
                <div className="text-[11px] font-bold tracking-wider text-amber-400 uppercase">
                  Level {lvl.id} • {lvl.difficulty}
                </div>
                <div className="mt-1 text-sm font-bold text-[var(--text-primary)]">{lvl.name}</div>
                <div className="text-xs font-medium text-[var(--text-muted)]">{lvl.subtitle}</div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">{lvl.objective}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How to Play, Controls & Tips */}
        <section className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
              <Compass className="h-5 w-5 text-amber-400" /> How to Play
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[var(--text-secondary)]">
              {game.howToPlay.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
              <Keyboard className="h-5 w-5 text-cyan-400" /> Controls
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              {game.controls.map((c, idx) => (
                <li key={idx} className="flex flex-col">
                  <span className="font-semibold text-[var(--text-primary)]">{c.input}</span>
                  <span className="text-xs text-[var(--text-secondary)]">{c.action}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
              <Lightbulb className="h-5 w-5 text-amber-400" /> Strategy Tips
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[var(--text-secondary)]">
              {game.tips.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-10 rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
            <HelpCircle className="h-5 w-5 text-amber-400" /> Frequently Asked Questions
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {game.faq.map((f, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-4"
              >
                <h3 className="text-sm font-bold text-[var(--text-primary)]">{f.question}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {f.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Related Games */}
        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-4 text-lg font-bold text-[var(--text-primary)]">
              More Strategy & 3D Games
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
