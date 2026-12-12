import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { buildBreadcrumbJsonLd, getSiteUrl } from "@/lib/seo";
import { CreaseLauncher } from "@/components/crease/CreaseLauncher";

export const metadata: Metadata = {
  title: "Daily Crease – Today's 3D Paper Folding Puzzle",
  description:
    "Solve today's deterministic Daily Crease sheet—same puzzle for everyone, computed locally with spoiler-free result sharing.",
  alternates: { canonical: `${getSiteUrl()}/games/crease/daily-crease` },
};

export default function DailyCreasePage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Crease", path: "/games/crease" },
    { name: "Daily Crease", path: "/games/crease/daily-crease" },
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
          <Link href="/games/crease" className="hover:text-[var(--text-primary)]">Crease</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="font-semibold text-[var(--text-primary)]">Daily Crease</span>
        </nav>

        <header className="mb-6 border-b border-[var(--border)] pb-5">
          <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">
            Daily Crease
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
            One fresh, solver-verified paper sheet every day—deterministically seeded from today&apos;s date so everyone solves the exact same fold puzzle. Beat par and copy your spoiler-free score card!
          </p>
        </header>

        <CreaseLauncher initialMode="daily" />
      </div>
    </>
  );
}
