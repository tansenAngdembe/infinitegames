import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
      <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-8 shadow-xl sm:p-10">
        <span className="inline-block rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[var(--accent)]">
          404 · Not Found
        </span>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-[var(--text-primary)] sm:text-3xl">
          Experience Not Found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          The page or game link you followed doesn&apos;t exist or may have moved.
          Jump back into the PlayGrid library below.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/games"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] bg-[var(--accent)] px-5 text-sm font-extrabold text-[var(--accent-foreground)] transition-opacity hover:opacity-90"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Browse All Games</span>
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface-subtle)] px-5 text-sm font-extrabold text-[var(--text-primary)]"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Go Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
