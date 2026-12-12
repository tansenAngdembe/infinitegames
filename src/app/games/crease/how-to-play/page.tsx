import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ChevronRight, Layers, Users } from "lucide-react";
import { CREASE_GAME } from "@/data/games";
import { buildBreadcrumbJsonLd, getSiteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "How to Play Crease – Paper Folding Rules, Controls & Tips",
  description:
    "Learn how to fold paper sheets, hide spikes, flip switches, beat par for 3 stars, and win 2-player online Fold War in Crease.",
  alternates: { canonical: `${getSiteUrl()}/games/crease/how-to-play` },
};

export default function CreaseHowToPlayPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Crease", path: "/games/crease" },
    { name: "How to Play", path: "/games/crease/how-to-play" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
        >
          <Link href="/" className="hover:text-[var(--text-primary)]">Home</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <Link href="/games/crease" className="hover:text-[var(--text-primary)]">Crease</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="font-semibold text-[var(--text-primary)]">How to Play</span>
        </nav>

        <header className="mb-6 border-b border-[var(--border)] pb-5">
          <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">
            How to Play Crease
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Master the deterministic 3D paper-folding rules, special paper tiles, and 2-player Fold War strategy.
          </p>
        </header>

        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">Core Folding Rules</h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <span><strong>Top Layer Wins:</strong> Every cell on the sheet holds a stack of paper layers. Only the top visible layer determines whether a tile is walkable floor, a spike, a switch, a door, or the exit flag.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <span><strong>Hinged 3D Folds Carry You:</strong> If your explorer is standing on the half of the sheet being folded, they ride the hinge cleanly onto the mirrored destination tile!</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <span><strong>Cover Hazards:</strong> Folding safe paper on top of spikes covers them so you can walk right over.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <span><strong>Locked &amp; One-Way Paper:</strong> Heavy metallic locked tiles cannot be folded across; colored one-way tiles only fold in their printed arrow direction.</span>
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">Controls</h2>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {CREASE_GAME.controls.map((c) => (
                <div
                  key={c.input}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3"
                >
                  <div className="text-xs font-extrabold text-[var(--text-primary)]">{c.input}</div>
                  <div className="text-xs text-[var(--text-secondary)]">{c.action}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">2-Player Fold War Rules</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              In Fold War, two players share one sheet of paper with opposite exit flags. Each turn lasts
              10 seconds: fold the sheet along any legal crease to bring your own flag closer—or disrupt
              your rival&apos;s bridge. Our server checks every fold with a built-in anti-trap solver so
              neither player can ever be permanently stranded.
            </p>
          </section>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/games/crease"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-400"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Play Crease Now</span>
            </Link>
            <Link
              href="/games/crease/worlds"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm font-bold text-[var(--text-primary)]"
            >
              <Layers className="h-4 w-4 text-amber-500" />
              <span>Browse 8 Worlds</span>
            </Link>
            <Link
              href="/games/crease/fold-war"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm font-bold text-[var(--text-primary)]"
            >
              <Users className="h-4 w-4 text-amber-500" />
              <span>Open Fold War</span>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
