import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Gamepad2, HelpCircle, Keyboard, Lightbulb } from "lucide-react";
import { getRelatedGames, LAST_SPARK_GAME } from "@/data/games";
import {
  buildBreadcrumbJsonLd,
  buildGameMetadata,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/seo";
import { GameCard } from "@/components/games/GameCard";
import { RobloxGameDetailBar } from "@/components/games/RobloxGameDetailBar";
import { LastSparkGame } from "@/components/lastSpark/LastSparkGame";

const game = LAST_SPARK_GAME;

export const metadata: Metadata = buildGameMetadata(game);

function buildLastSparkJsonLd() {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/games/last-spark`;

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.seoDescription,
    url: pageUrl,
    genre: ["Puzzle", "Adventure", "3D", "Sci-Fi"],
    gamePlatform: "Web browser",
    playMode: "SinglePlayer",
    applicationCategory: "Game",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: SITE_NAME, url: siteUrl },
  };

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: game.faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: game.title, path: "/games/last-spark" },
  ]);

  return { videoGameLd, faqLd, breadcrumbLd };
}

export default function LastSparkPage() {
  const { videoGameLd, faqLd, breadcrumbLd } = buildLastSparkJsonLd();
  const related = getRelatedGames("last-spark");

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
        <RobloxGameDetailBar slug="last-spark" />
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
        >
          <Link href="/" className="hover:text-[var(--text-primary)]">Home</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <Link href="/games" className="hover:text-[var(--text-primary)]">Games</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="font-semibold text-[var(--text-primary)]">{game.title}</span>
        </nav>

        <header className="mb-5 border-b border-[var(--border)] pb-5">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-400">
              <Gamepad2 className="h-3.5 w-3.5" /> 3D Puzzle Adventure • Rapier Physics
            </span>
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
              5 Worlds • 10 Levels
            </span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            {game.title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
            {game.tagline}
          </p>
        </header>

        <section aria-label="Last Spark 3D Game" className="mb-10">
          <LastSparkGame />
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <h2 className="mb-3 text-xl font-bold text-[var(--text-primary)]">About Last Spark</h2>
              <div className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                {game.overview.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-[var(--text-primary)]">
                <HelpCircle className="h-5 w-5 text-cyan-400" /> How to Play
              </h2>
              <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {game.howToPlay.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </section>

            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <h2 className="mb-4 text-xl font-bold text-[var(--text-primary)]">FAQ</h2>
              <div className="space-y-4">
                {game.faq.map((item, i) => (
                  <div key={i} className="border-b border-[var(--border)] pb-4 last:border-0 last:pb-0">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">{item.question}</h3>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{item.answer}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
                <Keyboard className="h-5 w-5 text-cyan-400" /> Controls
              </h2>
              <dl className="space-y-2.5 text-sm">
                {game.controls.map((c, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2 last:border-0 last:pb-0">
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
                <Lightbulb className="h-5 w-5 text-amber-400" /> Pro Tips
              </h2>
              <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                {game.tips.map((tip, i) => (
                  <li key={i}>• {tip}</li>
                ))}
              </ul>
            </section>
          </aside>
        </div>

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
