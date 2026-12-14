"use client";

import type { GameMeta } from "@/types/game";
import { GameTile } from "@/components/ui/library/GameTile";

interface GameCardProps {
  game: GameMeta;
  compact?: boolean;
}

export function GameCard({ game }: GameCardProps) {
  return <GameTile game={game} />;
}
