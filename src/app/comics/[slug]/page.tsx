import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight, Clock, Gamepad2 } from "lucide-react";
import { GAME_COMICS, getComicBySlug } from "@/data/comics";
import { ComicReader } from "@/components/comics/ComicReader";
import { GameThumbnail } from "@/components/games/GameThumbnail";
import { getSiteUrl, SITE_NAME } from "@/lib/seo";

export function generateStaticParams() {
  return GAME_COMICS.filter((c) => c.status === "available").map((c) => ({
    slug: c.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const comic = getComicBySlug(slug);
  if (!comic) {
    return { title: `Comic Not Found | ${SITE_NAME}` };
  }
  return {
    title: `${comic.title} — ${comic.subtitle} | ${SITE_NAME} Game Comic`,
    description: comic.description,
    alternates: {
      canonical: `${getSiteUrl()}/comics/${comic.slug}`,
    },
  };
}

export default async function ComicDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const comic = getComicBySlug(slug);
  if (!comic || comic.status !== "available") {
    notFound();
  }

  const otherComics = GAME_COMICS.filter((c) => c.slug !== comic.slug);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb */}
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
        <Link href="/comics" className="hover:text-[var(--text-primary)]">
          Game Comic
        </Link>
        <ChevronRight
          className="h-3.5 w-3.5 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <span className="font-semibold text-[var(--text-primary)]">
          {comic.title}
        </span>
      </nav>

      {/* Series Header */}
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            {comic.issueLabel} · {comic.genre}
          </span>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-[var(--text-primary)] sm:text-4xl">
            {comic.title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {comic.description}
          </p>
        </div>

        <Link
          href="/comics"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>All Game Comics</span>
        </Link>
      </header>

      {/* Interactive Comic Reader */}
      <ComicReader comic={comic} />

      {/* Other Game Comics List */}
      <section aria-label="More Game Comics" className="mt-12 border-t border-[var(--border)] pt-8">
        <h2 className="mb-4 text-lg font-black text-[var(--text-primary)] sm:text-xl">
          More PlayGrid Game Comics
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {otherComics.map((other) => (
            <article
              key={other.slug}
              className="flex flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#070B16]">
                <GameThumbnail slug={other.gameSlug} />
                <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-slate-900/85 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-200">
                  <Clock className="h-2.5 w-2.5" />
                  Coming Soon
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between p-3.5">
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                    {other.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {other.tagline}
                  </p>
                </div>
                <Link
                  href={`/games/${other.gameSlug}`}
                  className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--border)]"
                >
                  <Gamepad2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Play {other.title}</span>
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
