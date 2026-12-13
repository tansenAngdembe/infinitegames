import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { FEATURE_FLAGS } from "@/lib/featureFlags";
import { BaghChalOnlineClient } from "@/components/baghchal/BaghChalOnlineClient";

export const metadata: Metadata = {
  title: "Bagh-Chal Online Multiplayer – 2 Player Tigers & Goats Rooms",
  description:
    "Play traditional Nepali Bagh-Chal (Tigers and Goats) live online with a friend via private 6-character room codes, shareable invite links, or automatic Quick Match.",
};

export default function BaghChalMultiplayerPage() {
  if (!FEATURE_FLAGS.baghChal) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
      >
        <Link href="/" className="hover:text-[var(--text-primary)]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
        <Link href="/multiplayer" className="hover:text-[var(--text-primary)]">
          Multiplayer
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
        <span className="font-semibold text-[var(--text-primary)]">Bagh-Chal Online</span>
      </nav>

      <BaghChalOnlineClient />
    </div>
  );
}
