import type { Metadata } from "next";
import { GAMES_BY_SLUG } from "@/data/games";
import { buildGameMetadata } from "@/lib/seo";
import { GamePageShell } from "@/components/games/GamePageShell";
import { GameStructuredData } from "@/components/games/GameStructuredData";
import { WordGuessGame } from "@/components/games/WordGuessGame";

const game = GAMES_BY_SLUG["word-guess"];

export const metadata: Metadata = buildGameMetadata(game);

export default function WordGuessPage() {
  return (
    <>
      <GameStructuredData game={game} />
      <GamePageShell game={game}>
        <WordGuessGame />
      </GamePageShell>
    </>
  );
}
