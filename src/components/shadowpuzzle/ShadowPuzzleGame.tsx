"use client";

import { useEffect, useRef, useState } from "react";
import {
  getLevelByIndex,
  getTotalStars,
  normalizeDeg,
} from "@/lib/shadowpuzzle/core";
import { shadowAudio } from "@/lib/shadowpuzzle/audio";
import { useShadowPuzzleStore } from "@/lib/shadowpuzzle/store";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useFullscreen } from "@/hooks/useFullscreen";
import { CountdownOverlay } from "@/components/ui/GameFullscreenStage";
import { WebGLGuard } from "@/components/ui/WebGLGuard";
import { ShadowOverlays } from "./ShadowOverlays";
import { ShadowScene, type ShadowInputRef } from "./ShadowScene";

export interface ShadowPuzzleGameProps {
  autoStartLevel?: number;
}

/**
 * Self-contained 3D Shadow Puzzle game shell:
 * - Keyboard controls (A/D or Left/Right walk, W/Up/Space jump, Q/E rotate selected object, P/Esc pause, R restart)
 * - Auto-pause when tab becomes hidden
 * - Howler audio synchronization & clean disposal
 * - PlayGrid star count sync
 */
export default function ShadowPuzzleGame({
  autoStartLevel,
}: ShadowPuzzleGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    isFullscreen,
    isSupported,
    enter: enterFullscreen,
    toggle: toggleFullscreen,
  } = useFullscreen(containerRef);
  const { recordPlayed, recordBestScore } = useArcadeStorage();
  const [startCountdown, setStartCountdown] = useState<number | null>(null);
  const lastCountdownNonceRef = useRef<number>(0);

  const screen = useShadowPuzzleStore((s) => s.screen);
  const currentLevelIndex = useShadowPuzzleStore((s) => s.currentLevelIndex);
  const runNonce = useShadowPuzzleStore((s) => s.runNonce);
  const poses = useShadowPuzzleStore((s) => s.poses);
  const lantern = useShadowPuzzleStore((s) => s.lantern);
  const save = useShadowPuzzleStore((s) => s.save);
  const hydrate = useShadowPuzzleStore((s) => s.hydrate);
  const startLevel = useShadowPuzzleStore((s) => s.startLevel);
  const restartLevel = useShadowPuzzleStore((s) => s.restartLevel);
  const setScreen = useShadowPuzzleStore((s) => s.setScreen);
  const setObjectPose = useShadowPuzzleStore((s) => s.setObjectPose);

  const inputRef = useRef<ShadowInputRef>({
    left: false,
    right: false,
    jumpHeld: false,
    jumpQueued: false,
  });

  const level = getLevelByIndex(currentLevelIndex);

  // Auto-enter fullscreen + trigger 3 -> 2 -> 1 countdown on every level start
  useEffect(() => {
    if (screen === "playing" && runNonce !== lastCountdownNonceRef.current) {
      lastCountdownNonceRef.current = runNonce;
      void enterFullscreen();
      const id = window.requestAnimationFrame(() => {
        setScreen("paused");
        setStartCountdown(3);
      });
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, [screen, runNonce, enterFullscreen, setScreen]);

  useEffect(() => {
    if (startCountdown === null) return;
    if (startCountdown <= 0) {
      const id = window.requestAnimationFrame(() => {
        setStartCountdown(null);
        setScreen("playing");
      });
      return () => window.cancelAnimationFrame(id);
    }
    const timer = window.setTimeout(() => {
      setStartCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 600);
    return () => window.clearTimeout(timer);
  }, [startCountdown, setScreen]);

  // Hydrate saved progression + settings
  useEffect(() => {
    hydrate();
    recordPlayed("shadow-puzzle");
    if (autoStartLevel) {
      const id = window.requestAnimationFrame(() => startLevel(autoStartLevel));
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, [hydrate, recordPlayed, autoStartLevel, startLevel]);

  // Sync earned star count to PlayGrid arcade shelf
  useEffect(() => {
    const stars = getTotalStars(save.progression.records);
    if (stars > 0) {
      recordBestScore("shadow-puzzle", stars);
    }
  }, [save.progression.records, recordBestScore]);

  // Sync Howler audio volume/mute & pause music on hidden tab
  useEffect(() => {
    shadowAudio.applySettings({
      muted: save.settings.muted,
      musicVolume: save.settings.musicVolume,
      sfxVolume: save.settings.sfxVolume,
    });
  }, [
    save.settings.muted,
    save.settings.musicVolume,
    save.settings.sfxVolume,
  ]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        shadowAudio.pauseMusic(true);
        if (useShadowPuzzleStore.getState().screen === "playing") {
          setScreen("paused");
        }
      } else {
        shadowAudio.pauseMusic(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      shadowAudio.dispose();
    };
  }, [setScreen]);

  // Desktop keyboard controls
  useEffect(() => {
    const blocked = new Set([
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Space",
    ]);

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.tagName === "TEXTAREA")
      ) {
        return;
      }
      if (blocked.has(e.code)) e.preventDefault();
      shadowAudio.unlock();

      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        inputRef.current.left = true;
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        inputRef.current.right = true;
      } else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        if (!e.repeat) inputRef.current.jumpQueued = true;
        inputRef.current.jumpHeld = true;
      } else if ((e.code === "KeyQ" || e.code === "KeyE") && !e.repeat) {
        const st = useShadowPuzzleStore.getState();
        if (st.screen === "playing" && st.selectedObjectId) {
          const lvl = getLevelByIndex(st.currentLevelIndex);
          const obj = lvl.objects.find((o) => o.id === st.selectedObjectId);
          if (obj && obj.control !== "fixed") {
            const cur = st.poses[obj.id] ?? { yaw: obj.yaw, roll: obj.roll };
            const delta = e.code === "KeyQ" ? 15 : -15;
            const nextPose =
              obj.control === "yaw"
                ? { yaw: normalizeDeg(cur.yaw + delta), roll: cur.roll }
                : { yaw: cur.yaw, roll: normalizeDeg(cur.roll + delta) };
            shadowAudio.play("rotate");
            setObjectPose(obj.id, nextPose, true);
          }
        }
      } else if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
        const cur = useShadowPuzzleStore.getState().screen;
        if (cur === "playing") setScreen("paused");
        else if (cur === "paused") setScreen("playing");
      } else if (e.code === "KeyR" && !e.repeat) {
        const cur = useShadowPuzzleStore.getState().screen;
        if (cur === "playing" || cur === "paused" || cur === "gameover") {
          restartLevel();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        inputRef.current.left = false;
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        inputRef.current.right = false;
      } else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        inputRef.current.jumpHeld = false;
      }
    };

    const onBlur = () => {
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.jumpHeld = false;
      inputRef.current.jumpQueued = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [restartLevel, setObjectPose, setScreen]);

  const lowQuality = save.settings.quality === "low";

  return (
    <WebGLGuard gameTitle="Shadow Puzzle 3D">
    <div
      ref={containerRef}
      onContextMenu={screen === "playing" ? (e) => e.preventDefault() : undefined}
      className={`relative w-full overflow-hidden rounded-xl border border-purple-900/60 bg-[#1A0E29] shadow-xl ${
        screen === "playing" ? "game-surface-lock" : ""
      } ${
        isFullscreen
          ? "fixed inset-0 z-50 h-[100dvh] w-screen rounded-none border-none"
          : "aspect-[16/10] min-h-[min(420px,72dvh)] max-h-[82dvh] sm:aspect-[16/9]"
      }`}
      style={{ touchAction: "none" }}
    >
      <ShadowScene
        level={level}
        poses={poses}
        lantern={lantern}
        runNonce={runNonce}
        inputRef={inputRef}
        lowQuality={lowQuality}
      />

      {startCountdown === null && (
        <ShadowOverlays
          inputRef={inputRef}
          isFullscreen={isFullscreen}
          fullscreenSupported={isSupported}
          onToggleFullscreen={toggleFullscreen}
        />
      )}

      {startCountdown !== null && startCountdown > 0 && (
        <CountdownOverlay
          count={startCountdown}
          title={`Puzzle ${level.index} · ${level.name}`}
        />
      )}

      {screen === "playing" && (
        <span className="sr-only" aria-live="polite">
          Playing Puzzle {level.index}: {level.name}
        </span>
      )}
    </div>
    </WebGLGuard>
  );
}
