"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Layers,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  ShieldAlert,
  Star,
  Trophy,
} from "lucide-react";
import {
  computeStars,
  createInitialSimState,
  getLagstepLevel,
  LAGSTEP_LEVELS,
  type LagstepSimState,
} from "@/lib/lagstep/core";
import {
  getTotalLagstepStars,
  type LagstepSaveData,
  loadLagstepSave,
  saveLagstepProgress,
} from "@/lib/lagstep/storage";
import type { LagstepInputRef } from "./LagstepScene";
import { useGameAudio } from "@/hooks/useGameAudio";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";

const LagstepScene = dynamic(
  () => import("./LagstepScene").then((m) => m.LagstepScene),
  { ssr: false }
);

function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function LagstepGame() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { play } = useGameAudio("lagstep");
  const { recordPlayed, recordBestScore } = useArcadeStorage();

  const [save, setSave] = useState<LagstepSaveData>(() => loadLagstepSave());
  const [levelId, setLevelId] = useState<number>(() => loadLagstepSave().lastLevelId || 1);
  const level = getLagstepLevel(levelId);

  const simRef = useRef<LagstepSimState>(createInitialSimState(level));
  const inputRef = useRef<LagstepInputRef>({ x: 0, z: 0 });
  const keysHeldRef = useRef<Set<string>>(new Set());
  const touchDirRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });

  const [phase, setPhase] = useState<"menu" | "countdown" | "playing" | "caught" | "victory">("menu");
  const [countdown, setCountdown] = useState<number>(3);
  const [caughtBy, setCaughtBy] = useState<"laser" | "blade">("laser");
  const [deaths, setDeaths] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showLevelPicker, setShowLevelPicker] = useState<boolean>(false);
  const [earnedStars, setEarnedStars] = useState<number>(3);

  const [hud, setHud] = useState({
    time: 0,
    keysCollected: 0,
    keysTotal: level.keys.length,
    doorUnlocked: level.keys.length === 0,
    status: "playing" as LagstepSimState["status"],
  });

  const syncInputVector = useCallback(() => {
    const keys = keysHeldRef.current;
    let kx = 0;
    let kz = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) kz -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) kz += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) kx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) kx += 1;
    const tx = touchDirRef.current.x;
    const tz = touchDirRef.current.z;
    inputRef.current.x = Math.abs(tx) > 0.05 ? tx : kx;
    inputRef.current.z = Math.abs(tz) > 0.05 ? tz : kz;
  }, []);

  const resetRoom = useCallback((targetLevelId: number, autoStart: boolean) => {
    const lvl = getLagstepLevel(targetLevelId);
    setLevelId(targetLevelId);
    simRef.current = createInitialSimState(lvl);
    setHud({
      time: 0,
      keysCollected: 0,
      keysTotal: lvl.keys.length,
      doorUnlocked: lvl.keys.length === 0,
      status: "playing",
    });
    setShowLevelPicker(false);
    if (autoStart) {
      setCountdown(3);
      setPhase("countdown");
    } else {
      setPhase("menu");
    }
  }, []);

  const requestFullscreenSafe = useCallback(() => {
    const el = containerRef.current;
    if (!el || document.fullscreenElement) return;
    el.requestFullscreen?.().catch(() => {});
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const startRoom = useCallback(
    (targetLevelId = levelId) => {
      play("uiClick");
      recordPlayed("lagstep");
      requestFullscreenSafe();
      setDeaths(0);
      resetRoom(targetLevelId, true);
    },
    [levelId, play, recordPlayed, requestFullscreenSafe, resetRoom]
  );

  const retryRoom = useCallback(() => {
    play("uiClick");
    const lvl = getLagstepLevel(levelId);
    simRef.current = createInitialSimState(lvl);
    setHud({
      time: 0,
      keysCollected: 0,
      keysTotal: lvl.keys.length,
      doorUnlocked: lvl.keys.length === 0,
      status: "playing",
    });
    setPhase("playing");
  }, [levelId, play]);

  // 3-2-1 Countdown
  useEffect(() => {
    if (phase !== "countdown") return;
    if (countdown <= 0) {
      setPhase("playing");
      return;
    }
    const id = window.setTimeout(() => {
      setCountdown((c) => c - 1);
    }, 650);
    return () => window.clearTimeout(id);
  }, [phase, countdown]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        if (phase === "playing" || phase === "countdown") {
          e.preventDefault();
        }
      }
      if (e.code === "KeyR" && (phase === "playing" || phase === "caught")) {
        retryRoom();
        return;
      }
      if (e.code === "KeyF" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        toggleFullscreen();
        return;
      }
      if ((e.code === "Enter" || e.code === "Space") && phase === "caught") {
        e.preventDefault();
        retryRoom();
        return;
      }
      if ((e.code === "Enter" || e.code === "Space") && phase === "victory") {
        e.preventDefault();
        const nextId = levelId < LAGSTEP_LEVELS.length ? levelId + 1 : 1;
        startRoom(nextId);
        return;
      }
      keysHeldRef.current.add(e.code);
      syncInputVector();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
      syncInputVector();
    };

    const onBlur = () => {
      keysHeldRef.current.clear();
      touchDirRef.current = { x: 0, z: 0 };
      syncInputVector();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [levelId, phase, retryRoom, startRoom, syncInputVector, toggleFullscreen]);

  const handleSimEvent = useCallback(
    (ev: "key" | "doorOpen" | "laserHit" | "bladeHit" | "victory") => {
      if (ev === "key") play("key");
      else if (ev === "doorOpen") play("doorOpen");
      else if (ev === "laserHit") {
        play("laserHit");
        setCaughtBy("laser");
        setDeaths((d) => d + 1);
        setPhase("caught");
      } else if (ev === "bladeHit") {
        play("bladeHit");
        setCaughtBy("blade");
        setDeaths((d) => d + 1);
        setPhase("caught");
      } else if (ev === "victory") {
        play("victory");
        const finalTime = simRef.current.time;
        const stars = computeStars(finalTime, level.parTime, deaths);
        setEarnedStars(stars);
        const updated = saveLagstepProgress(level.id, finalTime, stars);
        setSave(updated);
        recordBestScore("lagstep", getTotalLagstepStars(updated));
        setPhase("victory");
      }
    },
    [deaths, level.id, level.parTime, play, recordBestScore]
  );

  const setPadDir = (dx: number, dz: number) => {
    touchDirRef.current = { x: dx, z: dz };
    syncInputVector();
  };

  const totalStars = getTotalLagstepStars(save);
  const maxStars = LAGSTEP_LEVELS.length * 3;

  return (
    <div
      ref={containerRef}
      className={`relative flex w-full flex-col overflow-hidden rounded-2xl border border-[#1E293B] bg-[#0B0F1A] text-slate-100 shadow-2xl ${
        isFullscreen ? "h-[100dvh] rounded-none border-0" : "h-[min(82dvh,720px)] min-h-[540px]"
      }`}
    >
      {/* Clean Minimal Top Bar matching reference UI: Level N (left) | Time 0:00 (right) */}
      <div className="z-20 flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="text-base font-semibold tracking-tight text-slate-200 sm:text-lg">
            Level {level.id}
          </span>
          {hud.keysTotal > 0 && (
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
              Key {hud.keysCollected}/{hud.keysTotal}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <span className="text-base font-semibold tabular-nums text-amber-400 sm:text-lg">
            Time {formatClock(hud.time)}
          </span>
          <button
            type="button"
            onClick={() => setShowLevelPicker((v) => !v)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10"
            title="Select Level"
            aria-label="Select Level"
          >
            <Layers className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={retryRoom}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10"
            title="Retry Level (R)"
            aria-label="Retry Level"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10"
            title="Toggle Fullscreen (F)"
            aria-label="Toggle Fullscreen"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* 3D Isometric Three.js Viewport */}
      <div className="relative flex-1">
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#0B0F1A] text-sm text-cyan-300">
              Initializing 3D Vault...
            </div>
          }
        >
          <LagstepScene
            level={level}
            simRef={simRef}
            inputRef={inputRef}
            paused={phase !== "playing"}
            onSimEvent={handleSimEvent}
            onHudTick={setHud}
          />
        </Suspense>

        {/* Mobile / Tablet Touch D-Pad */}
        {phase === "playing" && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 lg:hidden">
            <div className="pointer-events-auto grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-[#0B0F1A]/80 p-2 backdrop-blur-md">
              <div />
              <button
                type="button"
                aria-label="Move Up"
                onPointerDown={() => setPadDir(0, -1)}
                onPointerUp={() => setPadDir(0, 0)}
                onPointerLeave={() => setPadDir(0, 0)}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300 active:bg-cyan-500/30"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Move Left"
                onPointerDown={() => setPadDir(-1, 0)}
                onPointerUp={() => setPadDir(0, 0)}
                onPointerLeave={() => setPadDir(0, 0)}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300 active:bg-cyan-500/30"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Move Down"
                onPointerDown={() => setPadDir(0, 1)}
                onPointerUp={() => setPadDir(0, 0)}
                onPointerLeave={() => setPadDir(0, 0)}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300 active:bg-cyan-500/30"
              >
                <ArrowDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                onPointerDown={() => setPadDir(1, 0)}
                onPointerUp={() => setPadDir(0, 0)}
                onPointerLeave={() => setPadDir(0, 0)}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300 active:bg-cyan-500/30"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}

        {/* Start Overlay */}
        {phase === "menu" && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B0F1A]/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-cyan-400/30 bg-[#111829]/95 p-6 text-center shadow-2xl">
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
                <span>Level {level.id} of {LAGSTEP_LEVELS.length}</span>
                <span>•</span>
                <span>
                  {totalStars}/{maxStars} ★
                </span>
              </div>
              <h2 className="text-3xl font-extrabold tracking-tight text-white">LAGSTEP</h2>
              <p className="mt-2 text-sm text-slate-300">
                Your body is <span className="font-semibold text-cyan-300">2.0 s</span> behind your
                orb. Steer with <span className="font-semibold text-white">WASD / Arrows</span>.
              </p>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={() => startRoom(levelId)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#32D9F5] px-6 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:brightness-110"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Play Level {level.id}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLevelPicker(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  <Layers className="h-4 w-4" />
                  <span>Levels</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3-2-1 Countdown Overlay */}
        {phase === "countdown" && (
          <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0B0F1A]/50 backdrop-blur-[2px]">
            <div className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300">
              {level.name}
            </div>
            <div className="mt-2 text-7xl font-black text-white drop-shadow-[0_0_24px_rgba(50,217,245,0.75)]">
              {countdown > 0 ? countdown : "GO!"}
            </div>
          </div>
        )}

        {/* Caught Overlay */}
        {phase === "caught" && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B0F1A]/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-[#141A2E]/95 p-6 text-center shadow-2xl">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/20 text-rose-400">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold text-white">
                {caughtBy === "laser" ? "Hit by Laser" : "Hit by Spinning Blade"}
              </h3>
              <p className="mt-1.5 text-sm text-slate-300">
                Plan where the hazards will be 2.0 seconds from now.
              </p>
              <button
                type="button"
                onClick={retryRoom}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-rose-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Retry Level (R)</span>
              </button>
            </div>
          </div>
        )}

        {/* Victory Overlay */}
        {phase === "victory" && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B0F1A]/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-emerald-400/40 bg-[#111B30]/95 p-6 text-center shadow-2xl">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                <Trophy className="h-6 w-6" />
              </div>
              <h3 className="text-2xl font-extrabold text-white">Level {level.id} Cleared!</h3>
              <p className="mt-1 text-xs text-slate-400">
                Time {formatClock(hud.time)} (Par {formatClock(level.parTime)}) • Retries: {deaths}
              </p>

              <div className="my-4 flex items-center justify-center gap-2">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-8 w-8 ${
                      s <= earnedStars
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-600"
                    }`}
                  />
                ))}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => startRoom(levelId)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    startRoom(levelId < LAGSTEP_LEVELS.length ? levelId + 1 : 1)
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-300"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {levelId < LAGSTEP_LEVELS.length ? "Next Level" : "Play Again"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Level Picker Drawer */}
        {showLevelPicker && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0B0F1A]/85 p-4 backdrop-blur-md">
            <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-[#121A30] p-5 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white">Select Level</h3>
                  <p className="text-xs text-slate-400">
                    Total Stars: {totalStars} / {maxStars}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLevelPicker(false)}
                  className="rounded-lg border border-white/15 px-3 py-1 text-xs font-semibold text-slate-300 hover:bg-white/10"
                >
                  Close
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {LAGSTEP_LEVELS.map((lvl) => {
                  const rec = save.levels[lvl.id];
                  const active = lvl.id === levelId;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => startRoom(lvl.id)}
                      className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-cyan-400/60 bg-cyan-500/15"
                          : "border-white/10 bg-white/5 hover:border-cyan-400/40 hover:bg-white/10"
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-white">Level {lvl.id}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {lvl.name.split("—")[1]?.trim() ?? lvl.name}
                          {rec ? ` • ${formatClock(rec.bestTime)}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              rec && s <= rec.stars
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-600"
                            }`}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Status Pill + Legend + Tagline (matching reference UI screenshot) */}
      <div className="z-20 flex flex-col items-center gap-2.5 bg-[#0B0F1A] px-4 pb-4 pt-2 text-center">
        <div
          className={`inline-flex items-center justify-center rounded-full border px-6 py-2 text-xs font-semibold tracking-wide transition sm:text-sm ${
            hud.doorUnlocked
              ? "border-emerald-400/80 bg-emerald-500/10 text-emerald-200"
              : "border-[#32D9F5] bg-[#132136] text-slate-100"
          }`}
        >
          {hud.doorUnlocked
            ? "Exit unlocked — lead your body to the green portal"
            : "Your body is 2.0 s behind your orb"}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F43F5E]" />
            Laser
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#94A3B8]" />
            Blade
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
            Key
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#22D39A]" />
            Exit
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#32D9F5]" />
            Orb
          </span>
        </div>

        <p className="text-xs text-slate-400">
          Plan where the world will be, not where it is
        </p>
      </div>
    </div>
  );
}
