import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { LAGSTEP_CHARACTERS } from "@/lib/lagstep/characters";
import { buildBreadcrumbJsonLd, getSiteUrl, SITE_NAME } from "@/lib/seo";
import { CharacterViewerClient } from "@/components/chibi/CharacterViewerClient";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: "Lagstep Characters — Ember, Frost, Moss, Volt & Shade",
  description:
    "Meet all 5 playable 3D Lagstep runners: Ember, Frost, Moss, Volt, and Shade. Each features a unique accent color, orb trail, victory pose, and server-locked multiplayer uniqueness.",
  alternates: { canonical: `${siteUrl}/games/lagstep/characters` },
  openGraph: {
    title: "Lagstep Characters — 5 Unique 3D Runners",
    description: "Explore Ember, Frost, Moss, Volt, and Shade for Lagstep Solo & 2–4p Multiplayer.",
    url: `${siteUrl}/games/lagstep/characters`,
    siteName: SITE_NAME,
  },
};

export default function LagstepCharactersPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Lagstep", path: "/games/lagstep" },
    { name: "Characters", path: "/games/lagstep/characters" },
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
          <span className="font-semibold text-[var(--text-primary)]">Characters</span>
        </nav>

        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl">
              Lagstep Character Roster
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
              Five stylized 3D runners with unique outfits, orb tints, trail colors, and colorblind
              shape icons. All cosmetic—zero pay-to-win advantages.
            </p>
          </div>
          <Link
            href="/games/lagstep/multiplayer"
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300"
          >
            <Users className="h-4 w-4" /> Play 2–4p Online
          </Link>
        </header>

        <div className="mb-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {LAGSTEP_CHARACTERS.map((char) => (
            <article
              key={char.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">{char.name}</h2>
                <span
                  className="h-3.5 w-3.5 rounded-full"
                  style={{ backgroundColor: char.accentColor }}
                />
              </div>
              <p className="mt-1 text-xs font-semibold text-cyan-400">{char.personality}</p>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {char.bio}
              </p>
            </article>
          ))}
        </div>

        <section>
          <h2 className="mb-3 text-xl font-bold text-[var(--text-primary)]">
            Interactive 3D Studio Preview (Ember)
          </h2>
          <CharacterViewerClient />
        </section>
      </div>
    </>
  );
}
