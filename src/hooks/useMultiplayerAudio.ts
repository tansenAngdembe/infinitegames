"use client";

import { useCallback, useEffect, useMemo } from "react";
import type {
  FlappyMultiplayerSfxEvent,
  PlaySoundOptions,
  SoundId,
} from "@/lib/audio/AudioEvents";
import { AudioManager } from "@/lib/audio/AudioManager";

/**
 * Connects Flappy Multiplayer to the central PlayGrid Howler.js AudioManager.
 * Shares the cheerful Sky Hopper background music and exposes all 15 typed
 * multiplayer SFX events without duplicate playback.
 */
export function useMultiplayerAudio() {
  useEffect(() => {
    AudioManager.enterGame("flappy-game");
    return () => {
      AudioManager.leaveGame("flappy-game");
    };
  }, []);

  const play = useCallback(
    (event: FlappyMultiplayerSfxEvent, options?: PlaySoundOptions) => {
      const soundId = `flappy-multiplayer:${event}` as SoundId;
      return AudioManager.play(soundId, options);
    },
    []
  );

  return useMemo(() => ({ play }), [play]);
}
