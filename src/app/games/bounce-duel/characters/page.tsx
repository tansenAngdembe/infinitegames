import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { BALL_CHARACTERS } from "@/lib/bounceduel/characters";
import { buildBreadcrumbJsonLd, getSiteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Bounce Duel Characters – All 6 Expressive 3D Balls",
  description:
    "Meet all 6 playable 3D balls in Bounce Duel: Red, Blue, Green, Yellow, Purple, and Orange—each with dynamic facial expressions, 3D accessories, and unique online locking.",
  alternates: { canonical: `${getSiteUrl()}/games/bounce-duel/characters` },
};

export default function BounceDuelCharactersPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Bounce Duel", path: "/games/bounce-duel" },
    { name: "Characters", path: "/games/bounce-duel/characters" },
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
          <span className="font-semibold text-[var(--text-primary)]">Characters</span>
        </nav>

        <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">
              All 6 Bounce Duel Ball Characters
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
              Every ball features glossy 3D shading, a signature accessory, color-blind shape icon, and reactive cartoon expressions during hits, dodges, and KOs.
            </p>
          </div>
          <Link
            href="/games/bounce-duel"
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-black text-slate-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Play Bounce Duel
          </Link>
        </header>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {BALL_CHARACTERS.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-full text-xl font-black text-slate-950 shadow"
                  style={{ backgroundColor: b.color }}
                >
                  {b.icon}
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-[var(--text-primary)]">{b.name}</h2>
                  <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">
                    {b.title} · {b.accessory}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                {b.personality}
              </p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
