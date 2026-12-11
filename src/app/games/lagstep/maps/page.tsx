import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Map as MapIcon, Users } from "lucide-react";
import { ARENA_METADATA } from "@/lib/lagstep/maps";
import { buildBreadcrumbJsonLd, getSiteUrl, SITE_NAME } from "@/lib/seo";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: "Lagstep Multiplayer Maps — Giant 42×42 to 48×48 3D Vaults",
  description:
    "Explore Lagstep's big multiplayer maps: Neon Courtyard, Switch Foundry, Prism Spire, and Seeded Procedural Vaults with lasers, blades, conveyors, pressure plates, teleporters, and guard robots.",
  alternates: { canonical: `${siteUrl}/games/lagstep/maps` },
  openGraph: {
    title: "Lagstep Big Multiplayer Maps",
    description: "42×42 to 48×48 deterministic 3D obstacle arenas for Race & Co-op.",
    url: `${siteUrl}/games/lagstep/maps`,
    siteName: SITE_NAME,
  },
};

export default function LagstepMapsPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Lagstep", path: "/games/lagstep" },
    { name: "Maps", path: "/games/lagstep/maps" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <nav className="mb-4 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
          <Link href="/" className="hover:text-[var(--text-primary)]">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link href="/games/lagstep" className="hover:text-[var(--text-primary)]">Lagstep</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-[var(--text-primary)]">Maps</span>
        </nav>

        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl">
              Lagstep Big Multiplayer Maps
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
              Three handcrafted multi-zone arenas plus a solver-verified seeded procedural vault
              generator. Every hazard runs deterministically from the synchronized match clock.
            </p>
          </div>
          <Link
            href="/games/lagstep/multiplayer"
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300"
          >
            <Users className="h-4 w-4" /> Launch Multiplayer Lobby
          </Link>
        </header>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {ARENA_METADATA.map((map) => (
            <article
              key={map.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--text-primary)]">
                  <MapIcon className="h-5 w-5 text-cyan-400" />
                  {map.name}
                </h2>
                <span className="rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-300">
                  {map.sizeLabel}
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-amber-400">
                Difficulty: {map.difficulty}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                {map.description}
              </p>
              <ul className="mt-4 space-y-1.5 text-xs text-[var(--text-secondary)]">
                {map.highlights.map((h, i) => (
                  <li key={i}>• {h}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}
