import type { Metadata } from "next";
import { GAMES_BY_SLUG } from "@/data/games";
import { buildGameMetadata } from "@/lib/seo";
import { GamePageShell } from "@/components/games/GamePageShell";
import { GameStructuredData } from "@/components/games/GameStructuredData";
import { SlidingPuzzleGame } from "@/components/games/SlidingPuzzleGame";

const game = GAMES_BY_SLUG["sliding-puzzle"];

export const metadata: Metadata = buildGameMetadata(game);

export default function SlidingPuzzlePage() {
  return (
    <>
      <GameStructuredData game={game} />
      <GamePageShell game={game}>
        <SlidingPuzzleGame />
      </GamePageShell>
    </>
  );
}
