import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { CREASE_LEVELS, CREASE_WORLDS } from "@/lib/crease/levels";
import { buildBreadcrumbJsonLd, getSiteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Crease Worlds – All 8 Paper Worlds & 48 Levels",
  description:
    "Explore all 8 tactile 3D paper worlds in Crease: Notebook, Origami Garden, Newspaper City, Treasure Map, Blueprint, Wrapping Paper, Comic Book, and Gold Foil.",
  alternates: { canonical: `${getSiteUrl()}/games/crease/worlds` },
};

export default function CreaseWorldsPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Crease", path: "/games/crease" },
    { name: "Worlds", path: "/games/crease/worlds" },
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
          <span className="font-semibold text-[var(--text-primary)]">Worlds</span>
        </nav>

        <header className="mb-6 border-b border-[var(--border)] pb-5">
          <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">
            All 8 Crease Paper Worlds
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
            Each world introduces a custom procedural paper material and fresh folding mechanics across 6 solver-verified puzzles (48 levels total).
          </p>
        </header>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CREASE_WORLDS.map((world, idx) => {
            const worldLevels = CREASE_LEVELS.filter((l) => l.worldSlug === world.slug);
            return (
              <Link
                key={world.slug}
                href={`/games/crease/worlds/${world.slug}`}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs transition hover:border-amber-500/50"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
                    <span>World {idx + 1}</span>
                    <span
                      className="h-4 w-4 rounded-full border border-black/15"
                      style={{ backgroundColor: world.accentColor }}
                    />
                  </div>
                  <h2 className="mt-2 text-lg font-extrabold text-[var(--text-primary)] group-hover:text-amber-600 dark:group-hover:text-amber-400">
                    {world.name}
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    {world.mechanic}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {world.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs font-bold text-[var(--text-primary)]">
                  <span>{worldLevels.length} Levels</span>
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <span>Play World</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}
