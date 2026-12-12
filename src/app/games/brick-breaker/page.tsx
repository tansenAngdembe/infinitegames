import type { Metadata } from "next";
import { GAMES_BY_SLUG } from "@/data/games";
import { buildGameMetadata } from "@/lib/seo";
import { GamePageShell } from "@/components/games/GamePageShell";
import { GameStructuredData } from "@/components/games/GameStructuredData";
import { BrickBreakerGame } from "@/components/games/BrickBreakerGame";

const game = GAMES_BY_SLUG["brick-breaker"];

export const metadata: Metadata = buildGameMetadata(game);

export default function BrickBreakerPage() {
  return (
    <>
      <GameStructuredData game={game} />
      <GamePageShell game={game}>
        <BrickBreakerGame />
      </GamePageShell>
    </>
  );
}
