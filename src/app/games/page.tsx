import { Suspense } from "react";
import type { Metadata } from "next";
import { CatalogClient } from "@/components/games/CatalogClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "All Free Online Games – Arcade, Puzzle & Brain Games",
  description:
    "Explore all 10 free browser games on PlayGrid. Filter by Puzzle, Arcade, Brain Games, Classic Games, and Casual Games with instant play on mobile and desktop.",
  path: "/games",
  keywords: [
    "all free browser games",
    "free puzzle games",
    "free arcade games online",
    "free mini games directory",
  ],
});

export default function AllGamesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-[var(--text-secondary)]">
          Loading game directory...
        </div>
      }
    >
      <CatalogClient />
    </Suspense>
  );
}
