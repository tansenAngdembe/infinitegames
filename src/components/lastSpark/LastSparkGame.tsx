"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Canvas } from "@react-three/fiber";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BatteryCharging,
  BookOpen,
  CheckCircle2,
  Compass,
  Hand,
  Info,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Star,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  ALL_COLLECTIBLES,
  getLastSparkLevel,
  LAST_SPARK_LEVELS,
  WORLD_THEMES,
} from "@/lib/lastSpark/levels";
import {
  createInitialPuzzleState,
  type PuzzleRuntimeState,
} from "@/lib/lastSpark/puzzleLogic";
import {
  computeLastSparkStars,
  defaultLastSparkSave,
  getTotalLastSparkStars,
  loadLastSparkSave,
  recordLevelCompletion,
  writeLastSparkSave,
} from "@/lib/lastSpark/storage";
import { lastSparkAudio } from "@/lib/lastSpark/audio";
import type { LastSparkSaveData, WorldId } from "@/lib/lastSpark/types";
import type { SparkHudSnapshot, SparkInputState } from "./LastSparkScene";
import { SparkRobot } from "./SparkRobot";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";

const LastSparkScene = dynamic(
  () => import("./LastSparkScene").then((m) => m.LastSparkScene),
  { ssr: false }
);

type ScreenMode =
  | "menu"
  | "intro"
  | "playing"
  | "paused"
  | "level_select"
  | "collection"
  | "settings"
  | "credits"
  | "completed"
  | "ending";

export function LastSparkGame() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { recordPlayed, recordBestScore } = useArcadeStorage();

  const [save, setSave] = useState<LastSparkSaveData>(() => loadLastSparkSave());
  const [screen, setScreen] = useState<ScreenMode>("menu");
  const [levelId, setLevelId] = useState<number>(() =>
    Math.min(10, loadLastSparkSave().highestUnlockedLevel || 1)
  );
  const level = getLastSparkLevel(levelId);
  const theme = WORLD_THEMES[level.worldId];

  const [puzzleState, setPuzzleState] = useState<PuzzleRuntimeState>(() =>
    createInitialPuzzleState(level)
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [introStep, setIntroStep] = useState(0);
  const [endingStep, setEndingStep] = useState(0);
  const [foundInRun, setFoundInRun] = useState<string[]>([]);
  const [completionInfo, setCompletionInfo] = useState<{
    timeSec: number;
    batteryPct: number;
    stars: number;
  } | null>(null);

  const [hud, setHud] = useState<SparkHudSnapshot>({
    batteryPct: 85,
    prompt: null,
    doorUnlocked: false,
    elapsedSec: 0,
    carriedLabel: null,
    statusBanner: null,
  });

  const inputRef = useRef<SparkInputState>({
    moveX: 0,
    moveZ: 0,
    jump: false,
    sprint: false,
    interactRequested: false,
    cameraYawDelta: 0,
  });
  const keysHeldRef = useRef<Set<string>>(new Set());
  const touchDirRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const dragPointerRef = useRef<{ id: number; lastX: number } | null>(null);

  // Sync audio settings
  useEffect(() => {
    lastSparkAudio.setSettings(
      save.settings.musicVolume,
      save.settings.sfxVolume,
      save.settings.muted
    );
  }, [save.settings]);

  useEffect(() => {
    return () => {
      lastSparkAudio.stopAmbience();
    };
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const requestFullscreenSafe = useCallback(() => {
    const el = containerRef.current;
    if (!el || document.fullscreenElement) return;
    el.requestFullscreen?.().catch(() => {
      // Gracefully ignore if browser blocks fullscreen
    });
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else el.requestFullscreen?.().catch(() => {});
  }, []);

  const launchLevel = useCallback(
    (targetId: number) => {
      requestFullscreenSafe();
      const target = getLastSparkLevel(targetId);
      setLevelId(target.id);
      setPuzzleState(createInitialPuzzleState(target));
      setFoundInRun([]);
      setCompletionInfo(null);
      setHud({
        batteryPct: 85,
        prompt: null,
        doorUnlocked: false,
        elapsedSec: 0,
        carriedLabel: null,
        statusBanner: target.storyHint,
      });
      recordPlayed("last-spark");
      lastSparkAudio.startWorldAmbience(target.worldId);
      setScreen("playing");
    },
    [recordPlayed, requestFullscreenSafe]
  );

  const startNewGame = () => {
    lastSparkAudio.play("ui");
    requestFullscreenSafe();
    const fresh = defaultLastSparkSave();
    fresh.settings = save.settings;
    writeLastSparkSave(fresh);
    setSave(fresh);
    setIntroStep(0);
    setScreen("intro");
  };

  const continueGame = () => {
    lastSparkAudio.play("ui");
    requestFullscreenSafe();
    if (!save.introSeen && save.highestUnlockedLevel === 1 && !save.levels[1]) {
      setIntroStep(0);
      setScreen("intro");
    } else {
      launchLevel(save.highestUnlockedLevel);
    }
  };

  // Opening cinematic sequence
  useEffect(() => {
    if (screen !== "intro") return;
    const timers = [
      window.setTimeout(() => setIntroStep(1), 1100),
      window.setTimeout(() => setIntroStep(2), 2600),
      window.setTimeout(() => setIntroStep(3), 4300),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [screen]);

  // Ending cinematic sequence
  useEffect(() => {
    if (screen !== "ending") return;
    setEndingStep(0);
    const timers = [
      window.setTimeout(() => setEndingStep(1), 1600),
      window.setTimeout(() => setEndingStep(2), 3400),
      window.setTimeout(() => setEndingStep(3), 5200),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [screen]);

  // Keyboard movement + interact + pause
  useEffect(() => {
    if (screen !== "playing" && screen !== "paused") return;

    const syncMove = () => {
      const k = keysHeldRef.current;
      let mx = 0;
      let mz = 0;
      if (k.has("KeyW") || k.has("ArrowUp")) mz -= 1;
      if (k.has("KeyS") || k.has("ArrowDown")) mz += 1;
      if (k.has("KeyA") || k.has("ArrowLeft")) mx -= 1;
      if (k.has("KeyD") || k.has("ArrowRight")) mx += 1;
      inputRef.current.moveX = Math.abs(touchDirRef.current.x) > 0.05 ? touchDirRef.current.x : mx;
      inputRef.current.moveZ = Math.abs(touchDirRef.current.z) > 0.05 ? touchDirRef.current.z : mz;
      inputRef.current.sprint = k.has("ShiftLeft") || k.has("ShiftRight");
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        setScreen((s) => (s === "playing" ? "paused" : "playing"));
        return;
      }
      if (screen !== "playing") return;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === "Space") {
        inputRef.current.jump = true;
      }
      if (e.code === "KeyE") {
        inputRef.current.interactRequested = true;
      }
      keysHeldRef.current.add(e.code);
      syncMove();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
      syncMove();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      keysHeldRef.current.clear();
    };
  }, [screen]);

  const handleCollectibleFound = useCallback((id: string) => {
    setFoundInRun((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const handleLevelComplete = useCallback(
    (timeSec: number, batteryPct: number) => {
      const stars = computeLastSparkStars({
        timeSec,
        parTimeSec: level.parTimeSec,
        batteryPct,
        collectedInLevel: foundInRun.length,
        totalCollectiblesInLevel: level.collectibles.length,
      });
      const updated = recordLevelCompletion({
        levelId: level.id,
        timeSec,
        batteryPct,
        stars,
        newCollectibleIds: foundInRun,
      });
      setSave(updated);
      recordBestScore("last-spark", getTotalLastSparkStars(updated));
      setCompletionInfo({ timeSec, batteryPct, stars });

      if (level.id === 10) {
        setScreen("ending");
      } else {
        setScreen("completed");
      }
    },
    [foundInRun, level, recordBestScore]
  );

  const updateSettings = (patch: Partial<LastSparkSaveData["settings"]>) => {
    const next: LastSparkSaveData = {
      ...save,
      settings: { ...save.settings, ...patch },
    };
    setSave(next);
    writeLastSparkSave(next);
  };

  const totalStars = getTotalLastSparkStars(save);

  return (
    <div
      ref={containerRef}
      className={`relative flex w-full flex-col overflow-hidden rounded-2xl border border-cyan-500/25 bg-[#080D1A] text-slate-100 shadow-2xl ${
        isFullscreen ? "h-[100dvh] rounded-none border-0" : "h-[min(84dvh,720px)] min-h-[540px]"
      }`}
    >
      {/* 1. MAIN MENU WITH LIVE 3D SPARK CHARACTER */}
      {screen === "menu" && (
        <div className="relative flex h-full w-full flex-col md:flex-row">
          <div className="relative flex-1 bg-gradient-to-b from-[#0C162D] via-[#091020] to-[#060912]">
            <Canvas dpr={[1, 1.5]} camera={{ position: [0.4, 1.1, 3.2], fov: 36 }}>
              <ambientLight intensity={0.7} color="#93C5FD" />
              <directionalLight position={[-3, 4, 3]} intensity={1.8} color="#E0F2FE" />
              <pointLight position={[1.5, 1.2, 1.5]} color="#38BDF8" intensity={3.2} distance={7} />
              <group position={[0, -0.7, 0]} rotation={[0, 0.35, 0]}>
                <SparkRobot animState="idle" expression="happy" scale={1.08} />
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
                  <ringGeometry args={[0.58, 0.68, 32]} />
                  <meshBasicMaterial color="#38BDF8" transparent opacity={0.6} />
                </mesh>
              </group>
            </Canvas>
            <div className="pointer-events-none absolute bottom-4 left-4 rounded-xl border border-cyan-400/25 bg-black/55 px-3 py-1.5 text-xs text-cyan-200 backdrop-blur-md">
              Unit SPARK • {totalStars}/30 ★ • {save.collectedIds.length}/{ALL_COLLECTIBLES.length} Discoveries
            </div>
          </div>

          <div className="flex w-full flex-col justify-center gap-3 border-t border-white/10 bg-[#0B1224]/95 p-6 md:w-80 md:border-l md:border-t-0">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-cyan-400">
                3D Sci-Fi Puzzle Adventure
              </div>
              <h2 className="mt-1 text-3xl font-black tracking-tight text-white">LAST SPARK</h2>
              <p className="mt-1 text-xs text-slate-400">
                Restore an abandoned space station across 5 worlds and 10 handcrafted puzzle sectors.
              </p>
            </div>

            <div className="mt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={continueGame}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#22D3EE] px-5 py-3 text-sm font-bold text-slate-950 shadow-lg hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" />
                {save.highestUnlockedLevel > 1 || save.levels[1]
                  ? `Continue (Level ${save.highestUnlockedLevel})`
                  : "Start Adventure"}
              </button>
              <button
                type="button"
                onClick={startNewGame}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                <RotateCcw className="h-4 w-4" /> New Game
              </button>
              <button
                type="button"
                onClick={() => {
                  lastSparkAudio.play("ui");
                  setScreen("level_select");
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                <Layers className="h-4 w-4" /> Worlds & Levels (10)
              </button>
              <button
                type="button"
                onClick={() => {
                  lastSparkAudio.play("ui");
                  setScreen("collection");
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                <BookOpen className="h-4 w-4" /> Collection ({save.collectedIds.length}/{ALL_COLLECTIBLES.length})
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setScreen("settings")}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                >
                  <Settings className="h-3.5 w-3.5" /> Settings
                </button>
                <button
                  type="button"
                  onClick={() => setScreen("credits")}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                >
                  <Info className="h-3.5 w-3.5" /> Credits
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. OPENING STORY CINEMATIC */}
      {screen === "intro" && (
        <div className="flex h-full w-full flex-col items-center justify-center bg-black p-6 text-center">
          <div className="mb-6 h-4 w-4 animate-ping rounded-full bg-cyan-400" />
          <div className="max-w-lg space-y-4">
            {introStep >= 0 && (
              <p className="font-mono text-xs uppercase tracking-[0.25em] text-cyan-400">
                [ EMERGENCY STANDBY DISENGAGED ]
              </p>
            )}
            {introStep >= 1 && (
              <p className="font-mono text-lg font-bold text-rose-400">
                POWER CRITICAL. CREW STATUS: UNKNOWN.
              </p>
            )}
            {introStep >= 2 && (
              <p className="text-sm leading-relaxed text-slate-300">
                Inside the dark Maintenance Bay, a tiny cyan energy core flickers back to life.
                SPARK stands up, looks around the silent station, and begins the journey to
                restore the Central Reactor.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              const updated = { ...save, introSeen: true };
              setSave(updated);
              writeLastSparkSave(updated);
              launchLevel(1);
            }}
            className="mt-8 rounded-xl bg-cyan-400 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300"
          >
            {introStep >= 3 ? "Begin Level 1: First Spark" : "Skip Intro →"}
          </button>
        </div>
      )}

      {/* 3. LEVEL & WORLD SELECTION (5 Worlds x 2 Levels) */}
      {screen === "level_select" && (
        <div className="flex h-full flex-col overflow-y-auto bg-[#0A1020] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-extrabold text-white">5 Worlds • 10 Handcrafted Sectors</h2>
              <p className="text-xs text-slate-400">Total Stars: {totalStars} / 30 ★</p>
            </div>
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              Back to Menu
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {([1, 2, 3, 4, 5] as WorldId[]).map((wId) => {
              const wTheme = WORLD_THEMES[wId];
              const wLevels = LAST_SPARK_LEVELS.filter((l) => l.worldId === wId);
              return (
                <div
                  key={wId}
                  className="rounded-2xl border border-white/10 bg-[#111A30] p-4"
                >
                  <div className="mb-2 flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: wTheme.accentColor }}
                    />
                    <h3 className="text-sm font-bold text-white">{wTheme.name}</h3>
                  </div>
                  <p className="mb-3 text-[11px] text-slate-400">{wTheme.subtitle}</p>
                  <div className="space-y-2">
                    {wLevels.map((lvl) => {
                      const unlocked = lvl.id <= save.highestUnlockedLevel;
                      const rec = save.levels[lvl.id];
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => launchLevel(lvl.id)}
                          className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                            unlocked
                              ? "border-white/15 bg-white/5 hover:border-cyan-400/50 hover:bg-white/10"
                              : "cursor-not-allowed border-white/5 bg-black/20 opacity-50"
                          }`}
                        >
                          <div>
                            <div className="font-bold text-white">{lvl.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {rec
                                ? `Best ${rec.bestTimeSec.toFixed(1)}s • ${rec.bestBatteryPct}% Batt`
                                : unlocked
                                  ? "Ready to explore"
                                  : "Complete previous level"}
                            </div>
                          </div>
                          {unlocked ? (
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
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-slate-500" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. COLLECTION & STORY ARCHIVE */}
      {screen === "collection" && (
        <div className="flex h-full flex-col overflow-y-auto bg-[#0A1020] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-extrabold text-white">Station Archive & Collectibles</h2>
              <p className="text-xs text-slate-400">
                Discovered {save.collectedIds.length} of {ALL_COLLECTIBLES.length} Memory Fragments,
                Crystals, Badges & Logs
              </p>
            </div>
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              Back
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ALL_COLLECTIBLES.map((item) => {
              const found = save.collectedIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-4 ${
                    found
                      ? "border-pink-400/35 bg-pink-500/10"
                      : "border-white/10 bg-white/5 opacity-60"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">
                      {found ? item.title : "Undiscovered Fragment"}
                    </span>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">
                      {item.levelName}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-300">
                    {found ? item.lore : "Explore this station sector to uncover this memory."}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. SETTINGS & CREDITS */}
      {screen === "settings" && (
        <div className="flex h-full flex-col items-center justify-center bg-[#0A1020] p-6">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/15 bg-[#111A30] p-6">
            <h2 className="text-xl font-bold text-white">Settings</h2>
            <div className="space-y-3 text-xs">
              <label className="block">
                <span className="text-slate-300">
                  Music Volume ({Math.round(save.settings.musicVolume * 100)}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.musicVolume}
                  onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
                  className="mt-1 w-full accent-cyan-400"
                />
              </label>
              <label className="block">
                <span className="text-slate-300">
                  SFX Volume ({Math.round(save.settings.sfxVolume * 100)}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.sfxVolume}
                  onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
                  className="mt-1 w-full accent-cyan-400"
                />
              </label>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Graphics Quality</span>
                <div className="flex gap-1.5">
                  {(["low", "medium", "high", "ultra"] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => updateSettings({ quality: q })}
                      className={`rounded-lg px-3 py-1 capitalize ${
                        save.settings.quality === q
                          ? "bg-cyan-400 font-bold text-slate-950"
                          : "bg-white/10 text-slate-300"
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="w-full rounded-xl bg-cyan-400 py-2.5 text-sm font-bold text-slate-950"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {screen === "credits" && (
        <div className="flex h-full flex-col items-center justify-center bg-[#0A1020] p-6 text-center">
          <div className="max-w-md space-y-3 rounded-2xl border border-white/15 bg-[#111A30] p-6">
            <h2 className="text-2xl font-black text-white">LAST SPARK</h2>
            <p className="text-xs text-slate-300">
              Built with Three.js, React Three Fiber, Rapier 3D Physics, and Web Audio synthesis
              for PlayGrid Arcade.
            </p>
            <p className="text-xs text-cyan-300">
              5 Worlds • 10 Handcrafted Levels • 6 Puzzle Mechanics • 10 Story Collectibles
            </p>
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="mt-3 rounded-xl bg-white/10 px-5 py-2 text-xs font-bold text-white hover:bg-white/20"
            >
              Back to Main Menu
            </button>
          </div>
        </div>
      )}

      {/* 6. ACTIVE 3D GAMEPLAY + HUD + PAUSE + COMPLETION */}
      {(screen === "playing" || screen === "paused" || screen === "completed") && (
        <div
          className="relative flex h-full w-full flex-col"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button")) return;
            dragPointerRef.current = { id: e.pointerId, lastX: e.clientX };
          }}
          onPointerMove={(e) => {
            if (dragPointerRef.current && dragPointerRef.current.id === e.pointerId) {
              const dx = e.clientX - dragPointerRef.current.lastX;
              dragPointerRef.current.lastX = e.clientX;
              inputRef.current.cameraYawDelta += dx * 0.0065;
            }
          }}
          onPointerUp={() => {
            dragPointerRef.current = null;
          }}
        >
          {/* Top HUD */}
          <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#080D1A]/90 px-3 py-2 text-xs backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <Compass className="h-4 w-4 text-cyan-400" />
              <div>
                <div className="font-bold text-white">
                  {theme.name} — {level.name}
                </div>
                <div className="text-[11px] text-slate-300">{level.objective}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Battery Gauge */}
              <div
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-bold tabular-nums ${
                  hud.batteryPct < 20
                    ? "animate-pulse border-amber-400 bg-amber-500/20 text-amber-300"
                    : "border-cyan-400/35 bg-cyan-500/15 text-cyan-200"
                }`}
              >
                <BatteryCharging className="h-4 w-4" />
                <span>{hud.batteryPct}%</span>
              </div>

              <button
                type="button"
                onClick={() => updateSettings({ muted: !save.settings.muted })}
                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/15"
                aria-label="Toggle Mute"
              >
                {save.settings.muted ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setScreen((s) => (s === "playing" ? "paused" : "playing"))}
                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/15"
                aria-label="Pause"
              >
                <Pause className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/15"
                aria-label="Fullscreen"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* 3D Canvas */}
          <div className="relative flex-1">
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-[#080D1A] text-sm text-cyan-300">
                  Initializing Rapier 3D & Station Sector...
                </div>
              }
            >
              <LastSparkScene
                level={level}
                paused={screen !== "playing"}
                puzzleState={puzzleState}
                onUpdatePuzzle={setPuzzleState}
                inputRef={inputRef}
                onHudUpdate={setHud}
                onCollectibleFound={handleCollectibleFound}
                onLevelComplete={handleLevelComplete}
                quality={save.settings.quality}
              />
            </Suspense>

            {/* Story / Status Toast */}
            {hud.statusBanner && (
              <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-4">
                <div className="max-w-lg rounded-xl border border-cyan-400/35 bg-[#080F20]/90 px-4 py-2 text-center text-xs font-medium text-cyan-100 shadow-lg backdrop-blur-md">
                  {hud.statusBanner}
                </div>
              </div>
            )}

            {/* Context Interaction Prompt */}
            {hud.prompt && screen === "playing" && (
              <div className="pointer-events-none absolute inset-x-0 bottom-16 z-20 flex justify-center px-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/60 bg-[#0B1428]/95 px-4 py-2 text-xs font-bold text-white shadow-xl">
                  <Zap className="h-3.5 w-3.5 text-cyan-400" />
                  <span>{hud.prompt}</span>
                </div>
              </div>
            )}

            {/* Desktop Controls Hint & Mobile Virtual Controls */}
            {screen === "playing" && (
              <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-3">
                {/* Mobile D-Pad */}
                <div className="pointer-events-auto grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-[#080D1A]/80 p-2 backdrop-blur-md lg:hidden">
                  <div />
                  <button
                    type="button"
                    aria-label="Forward"
                    onPointerDown={() => {
                      touchDirRef.current = { x: 0, z: -1 };
                      inputRef.current.moveZ = -1;
                    }}
                    onPointerUp={() => {
                      touchDirRef.current = { x: 0, z: 0 };
                      inputRef.current.moveZ = 0;
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300"
                  >
                    <ArrowUp className="h-5 w-5" />
                  </button>
                  <div />
                  <button
                    type="button"
                    aria-label="Left"
                    onPointerDown={() => {
                      touchDirRef.current = { x: -1, z: 0 };
                      inputRef.current.moveX = -1;
                    }}
                    onPointerUp={() => {
                      touchDirRef.current = { x: 0, z: 0 };
                      inputRef.current.moveX = 0;
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Back"
                    onPointerDown={() => {
                      touchDirRef.current = { x: 0, z: 1 };
                      inputRef.current.moveZ = 1;
                    }}
                    onPointerUp={() => {
                      touchDirRef.current = { x: 0, z: 0 };
                      inputRef.current.moveZ = 0;
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300"
                  >
                    <ArrowDown className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Right"
                    onPointerDown={() => {
                      touchDirRef.current = { x: 1, z: 0 };
                      inputRef.current.moveX = 1;
                    }}
                    onPointerUp={() => {
                      touchDirRef.current = { x: 0, z: 0 };
                      inputRef.current.moveX = 0;
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300"
                  >
                    <ArrowRight className="h-5 w-5" />
                  </button>
                </div>

                {/* Mobile Jump & Interact */}
                <div className="pointer-events-auto flex gap-2 lg:hidden">
                  <button
                    type="button"
                    onPointerDown={() => {
                      inputRef.current.jump = true;
                    }}
                    className="flex h-12 w-16 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-xs font-bold text-white"
                  >
                    Jump
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => {
                      inputRef.current.interactRequested = true;
                    }}
                    className="flex h-12 w-20 items-center justify-center gap-1 rounded-xl bg-cyan-400 text-xs font-bold text-slate-950"
                  >
                    <Hand className="h-4 w-4" /> Use
                  </button>
                </div>

                {/* Desktop Hint */}
                <div className="mx-auto hidden rounded-xl border border-white/10 bg-[#080D1A]/80 px-4 py-1.5 text-xs text-slate-300 backdrop-blur-md lg:block">
                  <span className="font-bold text-cyan-300">WASD</span> Move •{" "}
                  <span className="font-bold text-cyan-300">Drag</span> Camera •{" "}
                  <span className="font-bold text-amber-300">Space</span> Jump •{" "}
                  <span className="font-bold text-emerald-300">E</span> Interact •{" "}
                  <span className="font-bold text-slate-200">Shift</span> Run •{" "}
                  <span className="font-bold text-slate-200">ESC</span> Pause
                </div>
              </div>
            )}

            {/* Pause Menu */}
            {screen === "paused" && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
                <div className="w-full max-w-xs space-y-2.5 rounded-2xl border border-white/15 bg-[#10182C] p-6 text-center shadow-2xl">
                  <h3 className="text-xl font-extrabold text-white">Paused</h3>
                  <button
                    type="button"
                    onClick={() => setScreen("playing")}
                    className="w-full rounded-xl bg-cyan-400 py-2.5 text-sm font-bold text-slate-950"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => launchLevel(level.id)}
                    className="w-full rounded-xl border border-white/15 bg-white/5 py-2 text-sm font-semibold text-white"
                  >
                    Restart Level
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen("level_select")}
                    className="w-full rounded-xl border border-white/15 bg-white/5 py-2 text-sm font-semibold text-white"
                  >
                    Level Selection
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen("menu")}
                    className="w-full rounded-xl border border-white/15 bg-white/5 py-2 text-sm font-semibold text-slate-300"
                  >
                    Main Menu
                  </button>
                </div>
              </div>
            )}

            {/* Level Completed Screen */}
            {screen === "completed" && completionInfo && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
                <div className="w-full max-w-sm rounded-2xl border border-emerald-400/40 bg-[#101A2F] p-6 text-center shadow-2xl">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                  <h3 className="mt-2 text-2xl font-extrabold text-white">Sector Restored!</h3>
                  <p className="mt-1 text-xs text-slate-300">
                    Time: {completionInfo.timeSec.toFixed(1)}s • Battery Remaining:{" "}
                    {Math.round(completionInfo.batteryPct)}%
                  </p>
                  <div className="my-4 flex justify-center gap-2">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`h-8 w-8 ${
                          s <= completionInfo.stars
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-600"
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => launchLevel(level.id)}
                      className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-white"
                    >
                      Replay
                    </button>
                    <button
                      type="button"
                      onClick={() => launchLevel(Math.min(10, level.id + 1))}
                      className="flex-1 rounded-xl bg-emerald-400 py-2.5 text-sm font-bold text-slate-950"
                    >
                      Next Level →
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 7. FINAL ENDING CINEMATIC (Level 10 Completion) */}
      {screen === "ending" && (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#081529] via-[#060B18] to-black p-6 text-center">
          <div className="mb-6 h-16 w-16 rounded-full bg-cyan-400/20 p-3 shadow-[0_0_50px_rgba(56,189,248,0.65)]">
            <div className="h-full w-full animate-pulse rounded-full bg-cyan-300" />
          </div>
          <div className="max-w-lg space-y-4">
            {endingStep >= 0 && (
              <p className="font-mono text-xs uppercase tracking-[0.25em] text-cyan-300">
                [ CENTRAL REACTOR AT 100% OUTPUT ]
              </p>
            )}
            {endingStep >= 1 && (
              <p className="text-sm text-slate-200">
                Warm light floods every corridor, turbine bay, greenhouse dome, and lab chamber
                across the station. The main computer recognizes SPARK&apos;s chest core signature.
              </p>
            )}
            {endingStep >= 2 && (
              <p className="font-mono text-2xl font-black tracking-wide text-cyan-300">
                &quot;WELCOME BACK, SPARK.&quot;
              </p>
            )}
            {endingStep >= 3 && (
              <div className="pt-4">
                <div className="text-4xl font-black tracking-[0.2em] text-white">LAST SPARK</div>
                <p className="mt-2 text-xs text-slate-400">
                  Thank you for playing! Total Stars: {totalStars}/30 ★
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setScreen("menu")}
            className="mt-8 rounded-xl bg-cyan-400 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300"
          >
            Return to Main Menu
          </button>
        </div>
      )}
    </div>
  );
}
