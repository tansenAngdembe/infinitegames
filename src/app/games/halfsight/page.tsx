import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Eye, Gamepad2, Keyboard, Lightbulb, Users } from "lucide-react";
import { getRelatedGames, HALFSIGHT_GAME } from "@/data/games";
import {
  buildBreadcrumbJsonLd,
  buildGameMetadata,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/seo";
// import { AdBanner } from "@/components/ads/AdBanner";
import { GameCard } from "@/components/games/GameCard";
import { RobloxGameDetailBar } from "@/components/games/RobloxGameDetailBar";
import { HalfsightLauncher } from "@/components/halfsight/HalfsightLauncher";

const game = HALFSIGHT_GAME;

export const metadata: Metadata = buildGameMetadata(game);

function buildHalfsightJsonLd() {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/games/halfsight`;

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.seoDescription,
    url: pageUrl,
    genre: ["Puzzle", "Survival", "3D", "Multiplayer"],
    gamePlatform: "Web browser",
    playMode: ["SinglePlayer", "CoOp", "MultiPlayer"],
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

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: game.title, path: "/games/halfsight" },
  ]);

  return { videoGameLd, breadcrumbLd };
}

export default function HalfsightPage() {
  const { videoGameLd, breadcrumbLd } = buildHalfsightJsonLd();
  const related = getRelatedGames("halfsight");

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
        <RobloxGameDetailBar slug="halfsight" />
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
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
          <span className="font-semibold text-[var(--text-primary)]">
            {game.title}
          </span>
        </nav>

        <header className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {game.title}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {game.tagline}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1 text-[var(--text-primary)]">
              <Eye className="h-3.5 w-3.5 text-sky-500" /> Dual-Lens 3D
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1 text-[var(--text-primary)]">
              <Users className="h-3.5 w-3.5 text-fuchsia-500" /> Solo · Co-op · Versus
            </span>
          </div>
        </header>

        {/* <AdBanner placement="game-top" format="horizontal" className="mb-4" /> */}

        <section aria-label="Playable Halfsight 3D Arena" className="mb-8">
          <HalfsightLauncher />
        </section>

        {/* <AdBanner placement="game-bottom" format="horizontal" className="mb-8" /> */}

        {/* Overview, Controls & Tips */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm lg:col-span-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
              <Gamepad2 className="h-5 w-5 text-sky-500" />
              <span>About Halfsight</span>
            </h2>
            {game.overview.map((p, i) => (
              <p
                key={i}
                className="text-sm leading-relaxed text-[var(--text-secondary)]"
              >
                {p}
              </p>
            ))}

            <h3 className="flex items-center gap-2 pt-2 text-base font-extrabold text-[var(--text-primary)]">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              <span>Pro Tips</span>
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
              {game.tips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
              <Keyboard className="h-5 w-5 text-sky-500" />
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

        {/* Related Games */}
        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-4 text-xl font-black text-[var(--text-primary)]">
              More Free 3D &amp; Puzzle Games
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
