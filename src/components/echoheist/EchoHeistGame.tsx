"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  EchoHeistSimulation,
  getDailyVaultSeed,
  type EchoState,
  type GameMode,
  type LootState,
  type PowerUpType,
  type VaultGrid,
} from "@/lib/echoheist/core";
import { echoHeistAudio } from "@/lib/echoheist/audio";
import { useEchoHeistStore } from "@/lib/echoheist/store";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useFullscreen } from "@/hooks/useFullscreen";
import { CountdownOverlay } from "@/components/ui/GameFullscreenStage";
import { WebGLGuard } from "@/components/ui/WebGLGuard";
import { EchoHeistCanvas } from "./EchoHeistCanvas";
import { EchoHeistOverlays } from "./EchoHeistOverlays";
import { MobileTouchControls } from "./MobileTouchControls";
import type { EchoRuntimeRef } from "./runtime";

function createSeedForMode(mode: GameMode, runId: number): number {
  if (mode === "daily") return getDailyVaultSeed();
  if (mode === "tutorial") return 4201;
  // Deterministic non-Math.random session seed derived from timestamp + runId
  return ((Date.now() ^ Math.imul(runId, 2654435761)) >>> 0) || 1337;
}

function createRuntime(mode: GameMode, seed: number): EchoRuntimeRef {
  const sim = new EchoHeistSimulation({
    seed,
    mode,
    practiceInvincible: false,
  });

  const rt: EchoRuntimeRef = {
    sim,
    alpha: 0,
    elapsed: 0,
    accumulator: 0,
    lastStuckProgressTime: 0,
    lastLootCollectedCount: 0,
    keys: new Set<string>(),
    mobileMoveX: 0,
    mobileMoveY: 0,
    mobileSneak: false,
    queuedPowerUpPress: false,
    liveInput: { moveX: 0, moveY: 0, sneak: false, usePowerUp: false },
    hitStopRemaining: 0,
    cameraShake: 0,
    chromaticCatchPulse: 0,
    winFlashPulse: 0,
    echoBirthRevealTime: 0,
    echoBirthMaxTime: 1.8,
    pendingNextRoundReplay: null,
    roundWinDelay: 0,
    particleQueue: [],
    popups: [],
    phaseVfx: {
      active: false,
      startX: 0,
      startZ: 0,
      endX: 0,
      endZ: 0,
      wallX: null,
      wallZ: null,
      age: 0,
      maxAge: 0.45,
    },
    smokeShockwaveAge: 0,
    fpsSamples: [],
    fpsCheckTimer: 0,
    enqueueParticles: (req) => {
      rt.particleQueue.push(req);
    },
    enqueuePopup: () => {},
    triggerPowerUp: () => {
      rt.queuedPowerUpPress = true;
    },
  };
  return rt;
}

export interface EchoHeistGameProps {
  initialMode?: GameMode;
}

/**
 * Complete self-contained 100% client-side Echo Heist 3D game.
 * Lazy-loaded dynamically only after the user presses Play on /games/echo-heist.
 */
export default function EchoHeistGame({ initialMode }: EchoHeistGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    isFullscreen,
    isSupported,
    enter: enterFullscreen,
    toggle: toggleFullscreen,
  } = useFullscreen(containerRef);
  const { recordPlayed, recordBestScore } = useArcadeStorage();
  const [startCountdown, setStartCountdown] = useState<number | null>(null);

  const screen = useEchoHeistStore((s) => s.screen);
  const mode = useEchoHeistStore((s) => s.mode);
  const hud = useEchoHeistStore((s) => s.hud);
  const settings = useEchoHeistStore((s) => s.saveData.settings);
  const bestScore = useEchoHeistStore((s) => s.saveData.bestScore);
  const hydrate = useEchoHeistStore((s) => s.hydrate);
  const startModeAction = useEchoHeistStore((s) => s.startMode);
  const setScreen = useEchoHeistStore((s) => s.setScreen);
  const updateSettings = useEchoHeistStore((s) => s.updateSettings);

  const runCounterRef = useRef(1);
  const [initialBundle] = useState(() => {
    const rt = createRuntime("endless", createSeedForMode("endless", 1));
    const s = rt.sim.getState();
    return {
      rt,
      scene: {
        vault: s.vault,
        echoes: s.echoes,
        loot: s.loot,
        powerUp: s.powerUpPickup?.type ?? null,
      },
    };
  });
  const runtimeRef = useRef<EchoRuntimeRef>(initialBundle.rt);

  const [sceneSync, setSceneSync] = useState<{
    vault: VaultGrid;
    echoes: EchoState[];
    loot: LootState[];
    powerUp: PowerUpType | null;
  }>(initialBundle.scene);

  const handleVaultChanged = useCallback(
    (
      nextVault: VaultGrid,
      nextEchoes: EchoState[],
      nextLoot: LootState[],
      nextPowerUp: PowerUpType | null
    ) => {
      setSceneSync({
        vault: nextVault,
        echoes: nextEchoes,
        loot: nextLoot,
        powerUp: nextPowerUp,
      });
    },
    []
  );

  const launchMode = useCallback(
    (nextMode: GameMode) => {
      echoHeistAudio.unlock();
      void enterFullscreen();
      runCounterRef.current += 1;
      const seed = createSeedForMode(nextMode, runCounterRef.current);
      const nextRuntime = createRuntime(nextMode, seed);
      runtimeRef.current = nextRuntime;
      const st = nextRuntime.sim.getState();
      setSceneSync({
        vault: st.vault,
        echoes: st.echoes,
        loot: st.loot,
        powerUp: st.powerUpPickup?.type ?? null,
      });
      startModeAction(nextMode);
      setScreen("paused");
      setStartCountdown(3);
    },
    [enterFullscreen, setScreen, startModeAction]
  );

  // Automatic 3 -> 2 -> 1 countdown before gameplay begins in fullscreen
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

  const handleRestartRun = useCallback(() => {
    launchMode(mode);
  }, [launchMode, mode]);

  // Hydrate localStorage save & record game played in PlayGrid storage
  useEffect(() => {
    hydrate();
    recordPlayed("echo-heist");
    if (initialMode) {
      const id = window.requestAnimationFrame(() => launchMode(initialMode));
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, [hydrate, recordPlayed, initialMode, launchMode]);

  // Sync best score back to PlayGrid's arcade shelf
  useEffect(() => {
    if (bestScore > 0) {
      recordBestScore("echo-heist", bestScore);
    }
  }, [bestScore, recordBestScore]);

  // Sync Web Audio settings & pause ambient hum when paused/menu
  useEffect(() => {
    echoHeistAudio.setMuted(settings.muted);
    echoHeistAudio.setVolume(settings.volume);
    echoHeistAudio.setAmbientPaused(screen !== "playing");
  }, [settings.muted, settings.volume, screen]);

  // Clean up audio & listeners on unmount
  useEffect(() => {
    return () => {
      echoHeistAudio.setSlowMotionMuffle(false);
      echoHeistAudio.dispose();
    };
  }, []);

  // Desktop keyboard controls (WASD/Arrows, Shift sneak, Space/E gadget, P pause, R restart, M mute)
  useEffect(() => {
    const blockedKeys = new Set([
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "Space",
    ]);

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      if (blockedKeys.has(e.code)) {
        e.preventDefault();
      }
      echoHeistAudio.unlock();
      runtimeRef.current.keys.add(e.code);

      if (e.repeat) return;

      const curScreen = useEchoHeistStore.getState().screen;
      if (e.code === "Space" || e.code === "KeyE") {
        if (curScreen === "playing") {
          runtimeRef.current.triggerPowerUp();
        }
      } else if (e.code === "KeyP" || e.code === "Escape") {
        if (curScreen === "playing") setScreen("paused");
        else if (curScreen === "paused") setScreen("playing");
      } else if (e.code === "KeyR") {
        if (
          curScreen === "playing" ||
          curScreen === "paused" ||
          curScreen === "caught"
        ) {
          handleRestartRun();
        }
      } else if (e.code === "KeyM") {
        const curMuted = useEchoHeistStore.getState().saveData.settings.muted;
        updateSettings({ muted: !curMuted });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      runtimeRef.current.keys.delete(e.code);
    };

    const onBlur = () => {
      runtimeRef.current.keys.clear();
      const curScreen = useEchoHeistStore.getState().screen;
      if (curScreen === "playing") {
        setScreen("paused");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [handleRestartRun, setScreen, updateSettings]);

  return (
    <WebGLGuard gameTitle="Echo Heist">
    <div
      ref={containerRef}
      onContextMenu={screen === "playing" ? (e) => e.preventDefault() : undefined}
      className={`relative w-full overflow-hidden rounded-xl border border-slate-800 bg-[#060B18] shadow-xl ${
        screen === "playing" ? "game-surface-lock" : ""
      } ${
        isFullscreen
          ? "fixed inset-0 z-50 h-[100dvh] w-screen rounded-none border-none"
          : "aspect-[16/10] min-h-[min(420px,72dvh)] max-h-[82dvh] sm:aspect-[16/9]"
      }`}
      style={{ touchAction: "none" }}
    >
      <EchoHeistCanvas
        runtimeRef={runtimeRef}
        vault={sceneSync.vault}
        echoList={sceneSync.echoes}
        lootSlots={sceneSync.loot}
        powerUpType={sceneSync.powerUp}
        onVaultChanged={handleVaultChanged}
      />

      {startCountdown === null && (
        <EchoHeistOverlays
          vault={sceneSync.vault}
          isFullscreen={isFullscreen}
          fullscreenSupported={isSupported}
          onToggleFullscreen={toggleFullscreen}
          onStartMode={launchMode}
          onRestartRun={handleRestartRun}
          onUsePowerUp={() => runtimeRef.current.triggerPowerUp()}
        />
      )}

      {startCountdown !== null && startCountdown > 0 && (
        <CountdownOverlay count={startCountdown} title="Echo Heist" />
      )}

      {screen === "playing" && (
        <MobileTouchControls
          runtimeRef={runtimeRef}
          heldPowerUp={hud.heldPowerUp}
          sneaking={hud.sneaking}
        />
      )}
    </div>
    </WebGLGuard>
  );
}
