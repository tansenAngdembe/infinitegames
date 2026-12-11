import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Map as MapIcon, Users } from "lucide-react";
import { ARENA_METADATA } from "@/lib/lagstep/maps";
import { buildBreadcrumbJsonLd, getSiteUrl, SITE_NAME } from "@/lib/seo";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: "Lagstep Arenas — Last Runner Standing Isometric 3D Rooms",
  description:
    "Explore Lagstep's Last Runner Standing multiplayer arenas: Neon Vault, Twin Blades, Trap Core, and Seeded Random Arenas built in the signature neo-noir isometric style.",
  alternates: { canonical: `${siteUrl}/games/lagstep/arenas` },
  openGraph: {
    title: "Lagstep Multiplayer Arenas — Last Runner Standing",
    description: "Compact isometric neo-noir survival arenas with Trap Pads, lasers, rail blades, and patrol bots.",
    url: `${siteUrl}/games/lagstep/arenas`,
    siteName: SITE_NAME,
  },
};

export default function LagstepArenasPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Lagstep", path: "/games/lagstep" },
    { name: "Arenas", path: "/games/lagstep/arenas" },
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
          <span className="font-semibold text-[var(--text-primary)]">Arenas</span>
        </nav>

        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl">
              Lagstep Multiplayer Arenas
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
              Three handcrafted Last Runner Standing arenas built with the same dark-navy grid
              tiles, back walls, pink-tipped laser posts, spinning gear blades, and orb-triggered
              Trap Pads as the solo vault—plus a deterministic seeded generator.
            </p>
          </div>
          <Link
            href="/games/lagstep/multiplayer"
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300"
          >
            <Users className="h-4 w-4" /> Play Last Runner Standing
          </Link>
        </header>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {ARENA_METADATA.map((arena) => (
            <article
              key={arena.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--text-primary)]">
                  <MapIcon className="h-5 w-5 text-cyan-400" />
                  {arena.name}
                </h2>
                <span className="rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-300">
                  {arena.sizeLabel}
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-amber-400">
                Difficulty: {arena.difficulty}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                {arena.description}
              </p>
              <ul className="mt-4 space-y-1.5 text-xs text-[var(--text-secondary)]">
                {arena.highlights.map((h, i) => (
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
