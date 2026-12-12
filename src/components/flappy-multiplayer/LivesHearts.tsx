"use client";

import { Heart, Shield } from "lucide-react";
import { INITIAL_LIVES } from "@/lib/multiplayer/gameConfig";

interface LivesHeartsProps {
  lives: number;
  maxLives?: number;
  invulnerable?: boolean;
  size?: "sm" | "md";
}

/**
 * Clean 3-life heart display with subtle recovery-protection badge.
 */
export function LivesHearts({
  lives,
  maxLives = INITIAL_LIVES,
  invulnerable = false,
  size = "md",
}: LivesHeartsProps) {
  const iconCls = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={`${lives} of ${maxLives} lives remaining${
        invulnerable ? ", temporary recovery shield active" : ""
      }`}
    >
      {Array.from({ length: maxLives }, (_, idx) => {
        const filled = idx < lives;
        return (
          <Heart
            key={idx}
            className={`${iconCls} transition-transform duration-200 ${
              filled
                ? "fill-rose-500 text-rose-600 dark:fill-rose-500 dark:text-rose-400"
                : "fill-transparent text-[var(--border-strong)] opacity-55"
            }`}
          />
        );
      })}
      {invulnerable && lives > 0 && (
        <span
          title="Temporary recovery protection"
          className="ml-0.5 inline-flex items-center gap-0.5 rounded bg-sky-100 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-800 dark:bg-sky-900/50 dark:text-sky-200"
        >
          <Shield className="h-2.5 w-2.5" />
          Safe
        </span>
      )}
    </span>
  );
}
