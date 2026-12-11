import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight, Play } from "lucide-react";
import { WORLDS } from "@/lib/hollowOrbit/core";
import { getSiteUrl, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = {
  title: `Hollow Orbit Worlds — All 8 Hollow Planets & 40 Levels | ${SITE_NAME}`,
  description:
    "Explore every hollow planet in Hollow Orbit: Emerald Canopy, Sunken Ruins, Frost Vault, Solar Dune, Neon Ring, Prism Hollow, Tempest Sphere, and Core Forge.",
  alternates: {
    canonical: `${getSiteUrl()}/games/hollow-orbit/worlds`,
  },
};

export default function HollowOrbitWorldsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
      >
        <Link href="/" className="hover:text-[var(--text-primary)]">Home</Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <Link href="/games/hollow-orbit" className="hover:text-[var(--text-primary)]">Hollow Orbit</Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <span className="font-semibold text-[var(--text-primary)]">Worlds</span>
      </nav>

      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="text-3xl font-black text-[var(--text-primary)]">
            All 8 Hollow Worlds (40 Levels)
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Each hollow planet introduces a distinct visual theme, ambient soundscape, and gravity mechanic across 5 levels.
          </p>
        </div>
        <Link
          href="/games/hollow-orbit"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-foreground)]"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>Play Hollow Orbit</span>
        </Link>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {WORLDS.map((w) => (
          <Link
            key={w.id}
            href={`/games/hollow-orbit/worlds/${w.id}`}
            className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--accent)]"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                <span>World {w.index}</span>
                <span>{w.unlockStars === 0 ? "Unlocked from start" : `Unlocks at ${w.unlockStars} ★`}</span>
              </div>
              <h2 className="mt-1 text-xl font-black text-[var(--text-primary)]">
                {w.name}
              </h2>
              <p className="mt-1 text-xs font-semibold text-[var(--text-muted)]">
                {w.mechanic}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {w.description}
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)]">
              <span>View 5 Levels &amp; Tips</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
