import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ChevronRight, Swords, Users } from "lucide-react";
import { BOUNCE_DUEL_GAME } from "@/data/games";
import { buildBreadcrumbJsonLd, getSiteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "How to Play Bounce Duel – Rules, Controls, Watch & Guess & Online Tips",
  description:
    "Learn how to play Bounce Duel: 10-heart neon ring battles, weapon recoil, shields, Sudden Death, Watch & Guess streaks, Solo Survival, and 2–4 player online rooms.",
  alternates: { canonical: `${getSiteUrl()}/games/bounce-duel/how-to-play` },
};

export default function BounceDuelHowToPlayPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Bounce Duel", path: "/games/bounce-duel" },
    { name: "How to Play", path: "/games/bounce-duel/how-to-play" },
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
          <Link href="/games/bounce-duel" className="hover:text-[var(--text-primary)]">Bounce Duel</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="font-semibold text-[var(--text-primary)]">How to Play</span>
        </nav>

        <header className="mb-6 border-b border-[var(--border)] pb-5">
          <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">
            How to Play Bounce Duel
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Master the 10-heart neon ring, weapon recoil, shields, and all 5 game modes in under 20 seconds.
          </p>
        </header>

        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">Arena Rules</h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-500" />
                <span><strong>10 Hearts &amp; 0.4s Invulnerability:</strong> Each ball starts with 10 hearts (customizable to 5 or 20). After taking damage, a brief blink window prevents instant chain-kills.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-500" />
                <span><strong>Physics Recoil &amp; Ricochets:</strong> Heavy weapons launch your ball backward, bullets bounce off the glowing ring, and Plasma Blade swings deflect enemy shots!</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-500" />
                <span><strong>Sudden Death at 40s:</strong> The glowing ring turns crimson and shrinks smoothly while item drops accelerate so every fight ends decisively.</span>
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">Controls</h2>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {BOUNCE_DUEL_GAME.controls.map((c) => (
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

          <div className="flex flex-wrap gap-3">
            <Link
              href="/games/bounce-duel"
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-black text-slate-950 hover:bg-cyan-300"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Play Bounce Duel</span>
            </Link>
            <Link
              href="/games/bounce-duel/weapons"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm font-bold text-[var(--text-primary)]"
            >
              <Swords className="h-4 w-4 text-cyan-500" />
              <span>All 11 Weapons</span>
            </Link>
            <Link
              href="/games/bounce-duel/multiplayer"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm font-bold text-[var(--text-primary)]"
            >
              <Users className="h-4 w-4 text-purple-500" />
              <span>Online Multiplayer</span>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
