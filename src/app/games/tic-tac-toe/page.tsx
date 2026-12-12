import type { Metadata } from "next";
import { GAMES_BY_SLUG } from "@/data/games";
import { buildGameMetadata } from "@/lib/seo";
import { GamePageShell } from "@/components/games/GamePageShell";
import { GameStructuredData } from "@/components/games/GameStructuredData";
import { TicTacToeGame } from "@/components/games/TicTacToeGame";

const game = GAMES_BY_SLUG["tic-tac-toe"];

export const metadata: Metadata = buildGameMetadata(game);

export default function TicTacToePage() {
  return (
    <>
      <GameStructuredData game={game} />
      <GamePageShell game={game}>
        <TicTacToeGame />
      </GamePageShell>
    </>
  );
}
