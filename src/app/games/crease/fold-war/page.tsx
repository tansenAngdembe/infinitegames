import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { buildBreadcrumbJsonLd, getSiteUrl } from "@/lib/seo";
import { FoldWarClient } from "@/components/crease/FoldWarClient";

export const metadata: Metadata = {
  title: "Crease: Fold War – 2-Player Online Paper Folding Duel",
  description:
    "Play 2-player online Fold War in Crease. Take 10-second turns folding a shared 3D sheet of paper with unique characters, private room codes, and anti-trap fairness.",
  alternates: { canonical: `${getSiteUrl()}/games/crease/fold-war` },
};

export default function CreaseFoldWarPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Crease", path: "/games/crease" },
    { name: "Fold War", path: "/games/crease/fold-war" },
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
          <span className="font-semibold text-[var(--text-primary)]">Fold War (2P Online)</span>
        </nav>

        <header className="mb-6 border-b border-[var(--border)] pb-5">
          <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">
            Crease: Fold War — 2-Player Online Duel
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-[var(--text-secondary)]">
            Create a private room or join Quick Match to duel a friend on a shared 3D sheet of paper.
            Every turn lasts 10 seconds—fold to reach your exit flag first while the server guarantees neither player is ever trapped.
          </p>
        </header>

        <FoldWarClient />
      </div>
    </>
  );
}
