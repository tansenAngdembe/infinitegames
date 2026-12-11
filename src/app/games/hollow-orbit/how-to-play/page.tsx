import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Play } from "lucide-react";
import { HOLLOW_ORBIT_GAME } from "@/data/games";
import { getSiteUrl, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = {
  title: `How to Play Hollow Orbit — Controls, Gravity Flips & Star Guide | ${SITE_NAME}`,
  description:
    "Learn how to play Hollow Orbit: gravity flipping across the central sun, trajectory arc aiming, perfect landings, 3-star scoring, and accessibility options.",
  alternates: {
    canonical: `${getSiteUrl()}/games/hollow-orbit/how-to-play`,
  },
};

export default function HollowOrbitHowToPlayPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
      >
        <Link href="/" className="hover:text-[var(--text-primary)]">Home</Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <Link href="/games/hollow-orbit" className="hover:text-[var(--text-primary)]">Hollow Orbit</Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <span className="font-semibold text-[var(--text-primary)]">How to Play</span>
      </nav>

      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="text-3xl font-black text-[var(--text-primary)]">
            How to Play Hollow Orbit
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Master inside-out gravity flips, mid-air steering, perfect landings, and 3-star par runs in under 60 seconds.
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

      <div className="space-y-6">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
            Core Steps
          </h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            {HOLLOW_ORBIT_GAME.howToPlay.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
            Controls Reference (Desktop, Mobile &amp; Gamepad)
          </h2>
          <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {HOLLOW_ORBIT_GAME.controls.map((c, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-xs"
              >
                <dt className="font-mono font-bold text-[var(--text-primary)]">{c.input}</dt>
                <dd className="text-[var(--text-secondary)]">{c.action}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
            Star Rating Rules
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
            <li><strong className="text-[var(--text-primary)]">1 Star:</strong> Reach the glowing Exit Gate safely.</li>
            <li><strong className="text-[var(--text-primary)]">2 Stars:</strong> Collect all 3 golden seeds and reach the Exit Gate.</li>
            <li><strong className="text-[var(--text-primary)]">3 Stars:</strong> Collect all 3 seeds AND finish within both Par Flips and Par Time.</li>
          </ul>
        </section>

        <Link
          href="/games/hollow-orbit"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--accent)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Hollow Orbit</span>
        </Link>
      </div>
    </div>
  );
}
