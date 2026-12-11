import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Clock,
  Gamepad2,
  Sparkles,
} from "lucide-react";
import { ECHO_HEIST_COMIC, GAME_COMICS } from "@/data/comics";
import { GameThumbnail } from "@/components/games/GameThumbnail";
import { getSiteUrl, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = {
  title: `Game Comics — Original Stories from ${SITE_NAME}`,
  description:
    "Read original PlayGrid Game Comics including ECHO HEIST Issue #1 (Chapters 1–6) and upcoming graphic stories from Halfsight, Shadow Puzzle 3D, and Sky Hopper.",
  alternates: {
    canonical: `${getSiteUrl()}/comics`,
  },
};

export default function GameComicsHubPage() {
  const featured = ECHO_HEIST_COMIC;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
      >
        <Link href="/" className="hover:text-[var(--text-primary)]">
          Home
        </Link>
        <ChevronRight
          className="h-3.5 w-3.5 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <span className="font-semibold text-[var(--text-primary)]">
          Game Comic
        </span>
      </nav>

      {/* Page Header */}
      <header className="mb-8 border-b border-[var(--border)] pb-6">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>PlayGrid Original Comics</span>
        </div>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-[var(--text-primary)] sm:text-4xl">
          Game Comics
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
          Dive into the lore behind our original browser games. Start with{" "}
          <strong className="text-[var(--text-primary)]">
            ECHO HEIST — Issue #1
          </strong>{" "}
          (all 6 chapters complete), and explore upcoming comic series from the
          PlayGrid universe.
        </p>
      </header>

      {/* Featured Comic Spotlight: ECHO HEIST Issue #1 */}
      <section aria-label="Featured Game Comic" className="mb-12">
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-md lg:grid lg:grid-cols-12">
          <div className="relative bg-[#070B16] lg:col-span-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={encodeURI(featured.coverImage!)}
              alt="ECHO HEIST Issue #1 Cover — The First Vault"
              className="h-full max-h-[420px] w-full object-cover"
            />
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cyan-300 backdrop-blur-xs">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Season 1 Complete · 6 Chapters
            </span>
          </div>

          <div className="flex flex-col justify-between p-6 lg:col-span-6 lg:p-8">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                Featured Issue · {featured.genre}
              </div>
              <h2 className="mt-1.5 text-2xl font-black tracking-tight text-[var(--text-primary)] sm:text-3xl">
                {featured.title} — Issue #1
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {featured.description}
              </p>

              {/* Chapter list preview */}
              <ol className="mt-4 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                {featured.chapters.map((ch) => (
                  <li
                    key={ch.number}
                    className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
                  >
                    <span className="font-mono font-bold text-[var(--accent)]">
                      0{ch.number}
                    </span>
                    <span className="truncate font-medium">{ch.title}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={`/comics/${featured.slug}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-foreground)] transition-opacity hover:opacity-90"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Read Issue #1 Now</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href={`/games/${featured.gameSlug}`}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--border)]"
              >
                <Gamepad2 className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Play Echo Heist</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* All Game Comics Directory */}
      <section aria-label="Game Comic List">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-black tracking-tight text-[var(--text-primary)] sm:text-2xl">
              All Game Comics
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)] sm:text-sm">
              Original comic series expanding the worlds of PlayGrid games.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {GAME_COMICS.map((comic) => {
            const isAvailable = comic.status === "available";
            return (
              <article
                key={comic.slug}
                className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs transition-shadow hover:shadow-md"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#070B16]">
                  {comic.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={encodeURI(comic.coverImage)}
                      alt={`${comic.title} comic cover`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <GameThumbnail slug={comic.gameSlug} />
                  )}
                  <span
                    className={`absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      isAvailable
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-900/85 text-slate-200"
                    }`}
                  >
                    {!isAvailable && <Clock className="h-2.5 w-2.5" />}
                    {isAvailable ? "Read Now" : "Coming Soon"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                      {comic.issueLabel}
                    </div>
                    <h3 className="mt-1 text-base font-extrabold text-[var(--text-primary)]">
                      {comic.title}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
                      {comic.subtitle}
                    </p>
                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {comic.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    {isAvailable ? (
                      <Link
                        href={`/comics/${comic.slug}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--accent-foreground)] transition-opacity hover:opacity-90"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>Read Comic</span>
                      </Link>
                    ) : (
                      <Link
                        href={`/games/${comic.gameSlug}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--border)]"
                      >
                        <Gamepad2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>Play Game</span>
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
