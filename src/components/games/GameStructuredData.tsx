import type { GameMeta } from "@/types/game";
import { buildBreadcrumbJsonLd, buildGameJsonLd } from "@/lib/seo";

export function GameStructuredData({ game }: { game: GameMeta }) {
  const gameLd = buildGameJsonLd(game);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: game.title, path: `/games/${game.slug}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(gameLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
    </>
  );
}
