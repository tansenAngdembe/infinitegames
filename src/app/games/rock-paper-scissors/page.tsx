import type { Metadata } from "next";
import { GAMES_BY_SLUG } from "@/data/games";
import { buildGameMetadata } from "@/lib/seo";
import { GamePageShell } from "@/components/games/GamePageShell";
import { GameStructuredData } from "@/components/games/GameStructuredData";
import { RockPaperScissorsGame } from "@/components/games/RockPaperScissorsGame";

const game = GAMES_BY_SLUG["rock-paper-scissors"];

export const metadata: Metadata = buildGameMetadata(game);

export default function RockPaperScissorsPage() {
  return (
    <>
      <GameStructuredData game={game} />
      <GamePageShell game={game}>
        <RockPaperScissorsGame />
      </GamePageShell>
    </>
  );
}
