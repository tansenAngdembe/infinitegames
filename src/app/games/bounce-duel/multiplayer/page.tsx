import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { buildBreadcrumbJsonLd, getSiteUrl } from "@/lib/seo";
import { BounceDuelOnlineClient } from "@/components/bounceduel/BounceDuelOnlineClient";

export const metadata: Metadata = {
  title: "Bounce Duel Online Multiplayer – 2 to 4 Player Free-For-All",
  description:
    "Play Bounce Duel online with 2 to 4 players in your browser! Create a private room code or join Quick Match, lock a unique 3D ball character, and fight to be the last ball standing.",
  alternates: { canonical: `${getSiteUrl()}/games/bounce-duel/multiplayer` },
};

export default function BounceDuelMultiplayerPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Bounce Duel", path: "/games/bounce-duel" },
    { name: "Multiplayer", path: "/games/bounce-duel/multiplayer" },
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
          <span className="font-semibold text-[var(--text-primary)]">Online Multiplayer</span>
        </nav>

        <header className="mb-6 border-b border-[var(--border)] pb-5">
          <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">
            Bounce Duel Online — 2 to 4 Player Arena
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-[var(--text-secondary)]">
            Create a private room with a 6-character code or click Quick Match to battle 2–4 real players. Every player locks a unique ball character atomically on the server.
          </p>
        </header>

        <BounceDuelOnlineClient />
      </div>
    </>
  );
}
