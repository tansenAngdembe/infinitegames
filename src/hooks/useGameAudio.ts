"use client";

import { useCallback, useEffect, useMemo } from "react";
import type { GameSlug } from "@/types/game";
import type {
  GameSfxEventMap,
  PlaySoundOptions,
  SoundId,
} from "@/lib/audio/AudioEvents";
import { AudioManager } from "@/lib/audio/AudioManager";

/**
 * Connects a game component to the centralized PlayGrid AudioManager.
 * - Preloads essential SFX and starts optional background music on mount
 * - Cleans up music and unloads game assets cleanly when leaving the route
 * - Exposes strongly-typed play() bound to that game's event catalog
 */
export function useGameAudio<G extends GameSlug>(game: G) {
  useEffect(() => {
    AudioManager.enterGame(game);
    return () => {
      AudioManager.leaveGame(game);
    };
  }, [game]);

  const play = useCallback(
    (event: GameSfxEventMap[G], options?: PlaySoundOptions) => {
      const soundId = `${game}:${event}` as SoundId;
      return AudioManager.play(soundId, options);
    },
    [game]
  );

  const unlock = useCallback(() => {
    AudioManager.unlockAudioContext();
  }, []);

  const stopMusic = useCallback(() => {
    AudioManager.stopMusic(false);
  }, []);

  const startMusic = useCallback(() => {
    AudioManager.requestMusic(game);
  }, [game]);

  return useMemo(
    () => ({
      play,
      unlock,
      stopMusic,
      startMusic,
    }),
    [play, unlock, stopMusic, startMusic]
  );
}
