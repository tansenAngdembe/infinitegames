import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight, Play } from "lucide-react";
import { getWorldById, WORLDS } from "@/lib/hollowOrbit/core";
import { getLevelsForWorld } from "@/lib/hollowOrbit/levels";
import { getSiteUrl, SITE_NAME } from "@/lib/seo";

export function generateStaticParams() {
  return WORLDS.map((w) => ({ world: w.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ world: string }>;
}): Promise<Metadata> {
  const { world: worldSlug } = await params;
  const world = getWorldById(worldSlug);
  if (!world) return { title: `World Not Found | ${SITE_NAME}` };
  return {
    title: `World ${world.index}: ${world.name} — Hollow Orbit Guide & Levels | ${SITE_NAME}`,
    description: `${world.description} Complete guide to all 5 levels, par flips, par times, and tips for ${world.name}.`,
    alternates: {
      canonical: `${getSiteUrl()}/games/hollow-orbit/worlds/${world.id}`,
    },
  };
}

export default async function HollowOrbitWorldDetailPage({
  params,
}: {
  params: Promise<{ world: string }>;
}) {
  const { world: worldSlug } = await params;
  const world = getWorldById(worldSlug);
  if (!world) notFound();

  const levels = getLevelsForWorld(world.index);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
      >
        <Link href="/" className="hover:text-[var(--text-primary)]">Home</Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <Link href="/games/hollow-orbit" className="hover:text-[var(--text-primary)]">Hollow Orbit</Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <Link href="/games/hollow-orbit/worlds" className="hover:text-[var(--text-primary)]">Worlds</Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <span className="font-semibold text-[var(--text-primary)]">{world.name}</span>
      </nav>

      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            World {world.index} · {world.unlockStars === 0 ? "Unlocked" : `${world.unlockStars} ★ Required`}
          </span>
          <h1 className="mt-1 text-3xl font-black text-[var(--text-primary)]">
            {world.name}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            {world.description}
          </p>
        </div>
        <Link
          href="/games/hollow-orbit"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-foreground)]"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>Play World {world.index}</span>
        </Link>
      </header>

      <section className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-base font-extrabold text-[var(--text-primary)]">
          World Tips &amp; Signature Mechanic
        </h2>
        <p className="mt-1 text-sm font-medium text-[var(--accent)]">{world.mechanic}</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
          {world.tips.map((tip, i) => (
            <li key={i}>{tip}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
          All 5 Levels in {world.name}
        </h2>
        {levels.map((lvl) => (
          <div
            key={lvl.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-black text-[var(--accent)]">
                  Level {lvl.id}
                </span>
                <span className="text-sm font-bold text-[var(--text-primary)]">
                  {lvl.name}
                </span>
                {lvl.isFinale && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                    FINALE
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Par: {lvl.parFlips} flips · {lvl.parTimeSec}s · {lvl.seeds.length} golden seeds · {lvl.rocks.length} core rocks
              </p>
            </div>
            <Link
              href="/games/hollow-orbit"
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--border)]"
            >
              Launch
            </Link>
          </div>
        ))}
      </section>

      <div className="mt-8">
        <Link
          href="/games/hollow-orbit/worlds"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--accent)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All 8 Worlds</span>
        </Link>
      </div>
    </div>
  );
}
