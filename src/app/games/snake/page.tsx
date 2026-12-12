import type { Metadata } from "next";
import { GAMES_BY_SLUG } from "@/data/games";
import { buildGameMetadata } from "@/lib/seo";
import { GamePageShell } from "@/components/games/GamePageShell";
import { GameStructuredData } from "@/components/games/GameStructuredData";
import { SnakeGame } from "@/components/games/SnakeGame";

const game = GAMES_BY_SLUG["snake"];

export const metadata: Metadata = buildGameMetadata(game);

export default function SnakePage() {
  return (
    <>
      <GameStructuredData game={game} />
      <GamePageShell game={game}>
        <SnakeGame />
      </GamePageShell>
    </>
  );
}
