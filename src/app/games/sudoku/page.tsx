import type { Metadata } from "next";
import { GAMES_BY_SLUG } from "@/data/games";
import { buildGameMetadata } from "@/lib/seo";
import { GamePageShell } from "@/components/games/GamePageShell";
import { GameStructuredData } from "@/components/games/GameStructuredData";
import { SudokuGame } from "@/components/games/SudokuGame";

const game = GAMES_BY_SLUG["sudoku"];

export const metadata: Metadata = buildGameMetadata(game);

export default function SudokuPage() {
  return (
    <>
      <GameStructuredData game={game} />
      <GamePageShell game={game}>
        <SudokuGame />
      </GamePageShell>
    </>
  );
}
