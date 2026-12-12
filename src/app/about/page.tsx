import type { Metadata } from "next";
import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "About Us – PlayGrid Online Mini Games Arcade",
  description:
    "Learn about PlayGrid, our commitment to fast, free, family-friendly browser games with zero registration and responsive controls on desktop and mobile.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <article className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          About PlayGrid
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
          PlayGrid is an independent online mini-games arcade built to deliver
          classic puzzle, brain, and arcade games directly in your browser—with
          no downloads, no mandatory accounts, and no cluttered pop-ups.
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[var(--text-secondary)]">
          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Our Philosophy
            </h2>
            <p className="mt-2">
              Great browser games should load in a fraction of a second and feel
              great whether you have two minutes on a smartphone or twenty
              minutes on a desktop monitor. Every title on PlayGrid is crafted
              with original artwork, clean controls, and local progress saving
              so your scores and favorites stay right where you left them.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              100% Free, Family-Friendly Gaming
            </h2>
            <p className="mt-2">
              All 10 games in our library—including Snake, 2048, Sudoku, Word
              Guess, Brick Breaker, Tic Tac Toe, Memory Card Match, Sliding
              Puzzle, Rock Paper Scissors, and Sky Hopper—are completely free to
              play. PlayGrid does not include gambling, real-money wagering,
              loot boxes, or paid paywalls.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              How We Support PlayGrid
            </h2>
            <p className="mt-2">
              To keep PlayGrid free and fast for everyone, we reserve clearly
              labeled advertising placements outside active game areas. We never
              overlay ads on top of gameplay controls or interfere with keyboard
              and touch input.
            </p>
          </section>
        </div>

        <div className="mt-8 flex flex-wrap gap-3 border-t border-[var(--border)] pt-6">
          <Link
            href="/games"
            className="inline-flex h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
          >
            Browse All 10 Games
          </Link>
          <Link
            href="/contact"
            className="inline-flex h-10 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
          >
            Contact Us
          </Link>
        </div>
      </article>
    </div>
  );
}
