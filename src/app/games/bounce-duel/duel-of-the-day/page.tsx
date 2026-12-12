import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { buildBreadcrumbJsonLd, getSiteUrl } from "@/lib/seo";
import { BounceDuelLauncher } from "@/components/bounceduel/BounceDuelLauncher";

export const metadata: Metadata = {
  title: "Duel of the Day – Today's Seeded Bounce Duel Guessing Match",
  description:
    "Pick the winner in today's deterministic Duel of the Day! Same seeded 3D ball fight for everyone, with streak tracking and spoiler-free result sharing.",
  alternates: { canonical: `${getSiteUrl()}/games/bounce-duel/duel-of-the-day` },
};

export default function BounceDuelDailyPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Bounce Duel", path: "/games/bounce-duel" },
    { name: "Duel of the Day", path: "/games/bounce-duel/duel-of-the-day" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
        >
          <Link href="/" className="hover:text-[var(--text-primary)]">Home</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <Link href="/games/bounce-duel" className="hover:text-[var(--text-primary)]">Bounce Duel</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="font-semibold text-[var(--text-primary)]">Duel of the Day</span>
        </nav>

        <header className="mb-6 border-b border-[var(--border)] pb-5">
          <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">
            Bounce Duel — Duel of the Day
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
            One deterministic seeded matchup every calendar day—exact same bounce physics for every player worldwide. Pick your champion, watch the clash, and share your spoiler-free score!
          </p>
        </header>

        <BounceDuelLauncher initialMode="daily" />
      </div>
    </>
  );
}
