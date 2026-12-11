import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Map as MapIcon, Users } from "lucide-react";
import { FEATURE_FLAGS } from "@/lib/featureFlags";
import { buildBreadcrumbJsonLd, getSiteUrl, SITE_NAME } from "@/lib/seo";
import { GameThumbnail } from "@/components/games/GameThumbnail";
import { LagstepMultiplayerClient } from "@/components/lagstep/multiplayer/LagstepMultiplayerClient";
import {
  ArenasThumbnailGrid,
  Characters3DShowcase,
} from "@/components/lagstep/multiplayer/LagstepShowcaseSections";

export const metadata: Metadata = (() => {
  const siteUrl = getSiteUrl();
  const canonical = `${siteUrl}/games/lagstep/multiplayer`;
  return {
    title: "Lagstep Multiplayer Online — 2–4 Player Race & Co-op 3D Vaults",
    description:
      "Play Lagstep online with 2–4 players in Race and Co-op modes across huge 42×42–48×48 3D vaults. Pick from 5 unique characters with real-time server locking, no login required.",
    alternates: { canonical },
    openGraph: {
      title: "Lagstep Multiplayer — 2–4 Player Online 3D Puzzle",
      description:
        "Steer your cyan Orb while your Runner follows 2 seconds later. Race rivals or team up in Co-op across giant 3D obstacle vaults.",
      url: canonical,
      siteName: SITE_NAME,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: "Lagstep Multiplayer Online",
      description: "2–4 player online Race & Co-op 3D puzzle vaults — no account required.",
    },
  };
})();

export default function LagstepMultiplayerPage() {
  if (!FEATURE_FLAGS.lagstepMultiplayer) {
    notFound();
  }

  const siteUrl = getSiteUrl();

  const videoGameLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: "Lagstep Multiplayer",
    description:
      "2–4 player real-time online 3D isometric puzzle game with Race and Co-op modes, 5 unique characters, and huge deterministic obstacle vaults.",
    url: `${siteUrl}/games/lagstep/multiplayer`,
    genre: ["Puzzle", "Multiplayer", "3D", "Co-op", "Race"],
    gamePlatform: "Web browser",
    playMode: ["MultiPlayer", "CoOp"],
    numberOfPlayers: { "@type": "QuantitativeValue", minValue: 2, maxValue: 4 },
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: SITE_NAME, url: siteUrl },
  };

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Lagstep", path: "/games/lagstep" },
    { name: "Multiplayer", path: "/games/lagstep/multiplayer" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(videoGameLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
        >
          <Link href="/" className="hover:text-[var(--text-primary)]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <Link href="/games/lagstep" className="hover:text-[var(--text-primary)]">
            Lagstep
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="font-semibold text-[var(--text-primary)]">Multiplayer</span>
        </nav>

        <header className="mb-6 grid grid-cols-1 items-center gap-6 border-b border-[var(--border)] pb-6 md:grid-cols-[1fr_280px]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-400">
              <Users className="h-3.5 w-3.5" /> 2–4 Players Online • Last Runner Standing
            </span>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Lagstep Online Multiplayer
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
              Create a room, invite friends with a 6-character code, or Quick Match into Last Runner
              Standing. 3 lives each, orb-triggered Trap Pads, and 5 unique 3D characters!
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
              <Link
                href="/games/lagstep/characters"
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[var(--text-primary)] hover:border-cyan-400/50"
              >
                5 Characters
              </Link>
              <Link
                href="/games/lagstep/arenas"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[var(--text-primary)] hover:border-cyan-400/50"
              >
                <MapIcon className="h-3.5 w-3.5" /> Arenas
              </Link>
            </div>
          </div>

          {/* Lagstep Multiplayer Hero Thumbnail */}
          <div className="overflow-hidden rounded-2xl border border-cyan-400/25 bg-[#0B0F1A] shadow-xl">
            <div className="aspect-[16/9] w-full">
              <GameThumbnail slug="lagstep" />
            </div>
          </div>
        </header>

        <section aria-label="Lagstep Multiplayer Arena" className="mb-12">
          <LagstepMultiplayerClient />
        </section>

        {/* 5 Playable Unique 3D Character Models */}
        <section className="mb-10 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)]">
                5 Playable Unique Characters
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Each runner features a unique 3D outfit, accent orb tint, dotted trail, and server-locked room uniqueness.
              </p>
            </div>
            <Link
              href="/games/lagstep/characters"
              className="text-xs font-semibold text-cyan-400 hover:underline"
            >
              Inspect in 3D Studio →
            </Link>
          </div>
          <Characters3DShowcase />
        </section>

        {/* Multiplayer Arenas with Thumbnails */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)]">
                Last Runner Standing Arenas
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Isometric neo-noir survival rooms with symmetric spawns, pulsing & sweeping lasers, spinning blades, and Trap Pads.
              </p>
            </div>
            <Link
              href="/games/lagstep/arenas"
              className="text-xs font-semibold text-cyan-400 hover:underline"
            >
              Full Arena Guide →
            </Link>
          </div>
          <ArenasThumbnailGrid />
        </section>
      </div>
    </>
  );
}
