import type { Metadata } from "next";
import { GAMES_BY_SLUG } from "@/data/games";
import { buildGameMetadata } from "@/lib/seo";
import { GamePageShell } from "@/components/games/GamePageShell";
import { GameStructuredData } from "@/components/games/GameStructuredData";
import { MemoryMatchGame } from "@/components/games/MemoryMatchGame";

const game = GAMES_BY_SLUG["memory-match"];

export const metadata: Metadata = buildGameMetadata(game);

export default function MemoryMatchPage() {
  return (
    <>
      <GameStructuredData game={game} />
      <GamePageShell game={game}>
        <MemoryMatchGame />
      </GamePageShell>
    </>
  );
}
