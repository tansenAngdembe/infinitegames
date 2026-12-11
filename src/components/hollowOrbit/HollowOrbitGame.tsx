"use client";

import { useEffect, useRef, useState } from "react";
import { WORLDS_BY_ID } from "@/lib/hollowOrbit/core";
import { hollowOrbitAudio } from "@/lib/hollowOrbit/audio";
import { getTotalEarnedStars } from "@/lib/hollowOrbit/storage";
import { useHollowOrbitStore } from "@/lib/hollowOrbit/store";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useFullscreen } from "@/hooks/useFullscreen";
import { CountdownOverlay } from "@/components/ui/GameFullscreenStage";
import { WebGLGuard } from "@/components/ui/WebGLGuard";
import {
  HollowOrbitScene,
  type HollowOrbitInputRef,
} from "./HollowOrbitScene";
import { HollowOrbitHUD } from "./HollowOrbitHUD";
import { WorldMap3D } from "./WorldMap3D";

export interface HollowOrbitGameProps {
  initialMode?: "campaign" | "daily";
}

export default function HollowOrbitGame({
  initialMode,
}: HollowOrbitGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    isFullscreen,
    isSupported,
    enter: enterFullscreen,
    toggle: toggleFullscreen,
  } = useFullscreen(containerRef);
  const { recordPlayed, recordBestScore } = useArcadeStorage();

  const [startCountdown, setStartCountdown] = useState<number | null>(null);
  const lastRunNonceRef = useRef<number>(0);
  const screenshotFnRef = useRef<(() => void) | null>(null);

  const screen = useHollowOrbitStore((s) => s.screen);
  const level = useHollowOrbitStore((s) => s.level);
  const runNonce = useHollowOrbitStore((s) => s.runNonce);
  const save = useHollowOrbitStore((s) => s.save);
  const hydrate = useHollowOrbitStore((s) => s.hydrate);
  const setScreen = useHollowOrbitStore((s) => s.setScreen);
  const openModal = useHollowOrbitStore((s) => s.openModal);
  const retryLevel = useHollowOrbitStore((s) => s.retryLevel);
  const startDailyOrbit = useHollowOrbitStore((s) => s.startDailyOrbit);
  const updateSettings = useHollowOrbitStore((s) => s.updateSettings);
  const setCaption = useHollowOrbitStore((s) => s.setCaption);

  const inputRef = useRef<HollowOrbitInputRef>({
    left: false,
    right: false,
    flipQueued: false,
  });

  useEffect(() => {
    hydrate();
    recordPlayed("hollow-orbit");
    if (initialMode === "daily") {
      const id = window.requestAnimationFrame(() => startDailyOrbit());
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, [hydrate, recordPlayed, initialMode, startDailyOrbit]);

  // Sync earned stars to PlayGrid arcade shelf
  useEffect(() => {
    const stars = getTotalEarnedStars(save.records);
    if (stars > 0) {
      recordBestScore("hollow-orbit", stars);
    }
  }, [save.records, recordBestScore]);

  // Audio settings + visual caption listener
  useEffect(() => {
    hollowOrbitAudio.applySettings(
      save.settings.muted,
      save.settings.masterVolume,
      save.settings.sfxVolume,
      save.settings.musicVolume
    );
  }, [
    save.settings.muted,
    save.settings.masterVolume,
    save.settings.sfxVolume,
    save.settings.musicVolume,
  ]);

  useEffect(() => {
    let clearTimer: number | undefined;
    hollowOrbitAudio.setCaptionListener((cap) => {
      setCaption(cap);
      window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => setCaption(null), 1600);
    });
    return () => {
      window.clearTimeout(clearTimer);
      hollowOrbitAudio.setCaptionListener(null);
      hollowOrbitAudio.dispose();
    };
  }, [setCaption]);

  // Auto-enter fullscreen + 3-2-1 countdown on every run start
  useEffect(() => {
    if (screen === "playing" && runNonce !== lastRunNonceRef.current) {
      lastRunNonceRef.current = runNonce;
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
    const t = window.setTimeout(() => {
      setStartCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 550);
    return () => window.clearTimeout(t);
  }, [startCountdown, setScreen]);

  // Keyboard shortcuts
  useEffect(() => {
    const blocked = new Set(["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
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
      const st = useHollowOrbitStore.getState();
      if (st.screen === "playing" && blocked.has(e.code)) e.preventDefault();

      const theme = WORLDS_BY_ID[st.level.world];
      hollowOrbitAudio.unlock(theme.droneFreqHz);

      if (e.code === "KeyA" || e.code === "ArrowLeft") {
        inputRef.current.left = true;
      } else if (e.code === "KeyD" || e.code === "ArrowRight") {
        inputRef.current.right = true;
      } else if (e.code === "Space" && !e.repeat && st.screen === "playing") {
        inputRef.current.flipQueued = true;
      } else if (e.code === "KeyR" && !e.repeat) {
        if (st.screen === "playing" || st.screen === "fail" || st.screen === "paused") {
          retryLevel();
        }
      } else if ((e.code === "Escape" || e.code === "KeyP") && !e.repeat) {
        if (st.screen === "playing") setScreen("paused");
        else if (st.screen === "paused") setScreen("playing");
      } else if (e.code === "KeyM" && !e.repeat) {
        updateSettings({ muted: !st.save.settings.muted });
      } else if (e.code === "KeyI" && !e.repeat) {
        if (st.screen === "inspect") setScreen("playing");
        else if (st.screen === "playing" || st.screen === "paused" || st.screen === "menu") {
          openModal("inspect");
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "KeyA" || e.code === "ArrowLeft") inputRef.current.left = false;
      else if (e.code === "KeyD" || e.code === "ArrowRight") inputRef.current.right = false;
    };

    const onBlur = () => {
      inputRef.current.left = false;
      inputRef.current.right = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [openModal, retryLevel, setScreen, updateSettings]);

  return (
    <WebGLGuard gameTitle="Hollow Orbit">
    <div
      ref={containerRef}
      onContextMenu={screen === "playing" ? (e) => e.preventDefault() : undefined}
      style={{ touchAction: "none" }}
      className={`relative w-full overflow-hidden rounded-xl border border-cyan-500/35 bg-[#070D1D] shadow-2xl ${
        screen === "playing" ? "game-surface-lock" : ""
      } ${
        isFullscreen
          ? "fixed inset-0 z-50 h-[100dvh] w-screen rounded-none border-none"
          : "aspect-[16/10] min-h-[min(420px,72dvh)] max-h-[82dvh] sm:aspect-[16/9]"
      }`}
    >
      <HollowOrbitScene
        inputRef={inputRef}
        onRegisterScreenshot={(fn) => {
          screenshotFnRef.current = fn;
        }}
      />

      {startCountdown === null && (
        <HollowOrbitHUD
          inputRef={inputRef}
          isFullscreen={isFullscreen}
          fullscreenSupported={isSupported}
          onToggleFullscreen={toggleFullscreen}
          onSaveScreenshot={() => screenshotFnRef.current?.()}
        />
      )}

      {screen === "worldmap" && <WorldMap3D />}

      {startCountdown !== null && startCountdown > 0 && (
        <CountdownOverlay
          count={startCountdown}
          title={`World ${level.worldIndex}-${level.levelNumber} · ${level.name}`}
        />
      )}
    </div>
    </WebGLGuard>
  );
}
