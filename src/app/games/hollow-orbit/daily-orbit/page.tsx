import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { HollowOrbitLauncher } from "@/components/hollowOrbit/HollowOrbitLauncher";
import { getSiteUrl, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = {
  title: `Daily Orbit — Today's Seeded Hollow Orbit Challenge | ${SITE_NAME}`,
  description:
    "Play today's deterministic UTC Daily Orbit in Hollow Orbit. Every player gets the exact same hollow planet, hazards, and golden seeds—save your local best and share your result.",
  alternates: {
    canonical: `${getSiteUrl()}/games/hollow-orbit/daily-orbit`,
  },
};

export default function HollowOrbitDailyPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
      >
        <Link href="/" className="hover:text-[var(--text-primary)]">Home</Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <Link href="/games/hollow-orbit" className="hover:text-[var(--text-primary)]">Hollow Orbit</Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <span className="font-semibold text-[var(--text-primary)]">Daily Orbit</span>
      </nav>

      <header className="mb-5 border-b border-[var(--border)] pb-5">
        <h1 className="text-3xl font-black text-[var(--text-primary)]">
          Hollow Orbit — Daily Orbit Challenge
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          One shared hollow planet every UTC day. Complete today&apos;s seeded gravity course with all 3 golden seeds, beat par flips, and share your result string—no account required.
        </p>
      </header>

      <HollowOrbitLauncher initialMode="daily" />
    </div>
  );
}
