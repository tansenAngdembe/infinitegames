import type { Metadata } from "next";
import { GAMES_BY_SLUG } from "@/data/games";
import { buildGameMetadata } from "@/lib/seo";
import { GamePageShell } from "@/components/games/GamePageShell";
import { GameStructuredData } from "@/components/games/GameStructuredData";
import { Game2048 } from "@/components/games/Game2048";

const game = GAMES_BY_SLUG["2048"];

export const metadata: Metadata = buildGameMetadata(game);

export default function Game2048Page() {
  return (
    <>
      <GameStructuredData game={game} />
      <GamePageShell game={game}>
        <Game2048 />
      </GamePageShell>
    </>
  );
}
