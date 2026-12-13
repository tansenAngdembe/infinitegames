import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Gamepad2, HelpCircle, Keyboard, Lightbulb } from "lucide-react";
import { getRelatedGames, LAGSTEP_GAME } from "@/data/games";
import {
  buildBreadcrumbJsonLd,
  buildGameMetadata,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/seo";
import { GameCard } from "@/components/games/GameCard";
import { RobloxGameDetailBar } from "@/components/games/RobloxGameDetailBar";
import { LagstepGame } from "@/components/lagstep/LagstepGame";
import { CharacterViewerClient } from "@/components/chibi/CharacterViewerClient";

const game = LAGSTEP_GAME;

export const metadata: Metadata = buildGameMetadata(game);

function buildLagstepJsonLd() {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/games/lagstep`;

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.seoDescription,
    url: pageUrl,
    genre: ["Puzzle", "Isometric", "3D", "Stealth"],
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
    { name: game.title, path: "/games/lagstep" },
  ]);

  return { videoGameLd, faqLd, breadcrumbLd };
}

export default function LagstepPage() {
  const { videoGameLd, faqLd, breadcrumbLd } = buildLagstepJsonLd();
  const related = getRelatedGames("lagstep");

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
        <RobloxGameDetailBar slug="lagstep" />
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
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-400">
                <Gamepad2 className="h-3.5 w-3.5" />
                {game.category} • 3D Three.js
              </span>
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                8 Isometric Vaults
              </span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {game.title}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
              {game.tagline}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <Link
              href="/games/lagstep/multiplayer"
              className="rounded-xl bg-gradient-to-r from-[#32D9F5] to-[#7C5CFC] px-4 py-2.5 font-bold text-slate-950 shadow transition hover:brightness-110"
            >
              Play 2–4p Online Multiplayer
            </Link>
            <Link
              href="/games/lagstep/characters"
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[var(--text-primary)] hover:border-cyan-400/50"
            >
              5 Characters
            </Link>
            <Link
              href="/games/lagstep/arenas"
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[var(--text-primary)] hover:border-cyan-400/50"
            >
              Arenas
            </Link>
          </div>
        </header>

        {/* Main 3D Playable Game */}
        <section aria-label="Lagstep 3D Game" className="mb-10">
          <LagstepGame />
        </section>

        {/* Interactive 3D Collectible Chibi Runner Studio */}
        <section aria-label="3D Chibi Runner Viewer" className="mb-10">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)]">
                Inspect Your 3D Chibi Runner
              </h2>
              <p className="text-xs text-[var(--text-secondary)] sm:text-sm">
                Drag to rotate, scroll to zoom, switch viewing angles, or preview poses in studio lighting.
              </p>
            </div>
          </div>
          <CharacterViewerClient />
        </section>

        {/* Info Grid: Overview, Controls, Tips, FAQ */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <h2 className="mb-3 text-xl font-bold text-[var(--text-primary)]">
                About {game.title}
              </h2>
              <div className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                {game.overview.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-[var(--text-primary)]">
                <HelpCircle className="h-5 w-5 text-cyan-400" />
                How to Play
              </h2>
              <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {game.howToPlay.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </section>

            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <h2 className="mb-4 text-xl font-bold text-[var(--text-primary)]">
                Frequently Asked Questions
              </h2>
              <div className="space-y-4">
                {game.faq.map((item, idx) => (
                  <div key={idx} className="border-b border-[var(--border)] pb-4 last:border-0 last:pb-0">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {item.question}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{item.answer}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
                <Keyboard className="h-5 w-5 text-cyan-400" />
                Controls
              </h2>
              <dl className="space-y-2.5 text-sm">
                {game.controls.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2 last:border-0 last:pb-0"
                  >
                    <dt className="rounded bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                      {c.input}
                    </dt>
                    <dd className="text-right text-xs text-[var(--text-secondary)]">{c.action}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
                <Lightbulb className="h-5 w-5 text-amber-400" />
                Pro Tips
              </h2>
              <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                {game.tips.map((tip, idx) => (
                  <li key={idx} className="leading-relaxed">
                    • {tip}
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>

        {/* Related Games */}
        {related.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-5 text-2xl font-bold text-[var(--text-primary)]">
              More 3D & Puzzle Games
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
