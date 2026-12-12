import Link from "next/link";
import { ArrowLeft, Gamepad2 } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--accent)]">
        <Gamepad2 className="h-6 w-6" />
      </div>
      <h1 className="mt-5 text-2xl font-semibold text-[var(--text-primary)]">
        Page Not Found
      </h1>
      <p className="mt-2 text-sm text-[var(--text-secondary)]">
        We couldn&apos;t find the game or page you were looking for. Head back to
        the arcade to choose from our 10 playable browser games.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link
          href="/"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
        <Link
          href="/games"
          className="inline-flex h-10 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
        >
          View All Games
        </Link>
      </div>
    </div>
  );
}
