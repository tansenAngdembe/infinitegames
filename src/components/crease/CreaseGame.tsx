"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  HelpCircle,
  Infinity as InfinityIcon,
  Layers,
  Lightbulb,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
  Star,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  applyCellEffects,
  applyFold,
  cloneSheet,
  computeCreaseStars,
  type FoldAction,
  getCandidateFolds,
  getTopCell,
  isWalkableCell,
  type SheetState,
  solveCreaseLevel,
} from "@/lib/crease/core";
import {
  buildSheetFromLevel,
  CREASE_LEVELS,
  CREASE_WORLDS,
  type CreaseLevelDef,
  generateDailyCrease,
  generateEndlessCrease,
  getCreaseLevel,
  getCreaseWorld,
} from "@/lib/crease/levels";
import {
  CREASE_CHARACTERS,
  getCreaseCharacter,
} from "@/lib/crease/characters";
import {
  type CreaseSaveData,
  getTotalCreaseStars,
  loadCreaseSave,
  writeCreaseSave,
} from "@/lib/crease/storage";
import { creaseAudio } from "@/lib/crease/audio";
import type { PaperExplorerAnim } from "./PaperExplorer3D";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";

const CreaseScene = dynamic(
  () => import("./CreaseScene").then((m) => m.CreaseScene),
  { ssr: false }
);

type GameMode = "campaign" | "daily" | "endless" | "practice";
type ViewScreen = "menu" | "worlds" | "playing" | "victory" | "settings";

interface CreaseGameProps {
  initialMode?: GameMode;
  initialWorldSlug?: string;
}

export function CreaseGame({ initialMode, initialWorldSlug }: CreaseGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { recordPlayed, recordBestScore } = useArcadeStorage();

  const [save, setSave] = useState<CreaseSaveData>(() => loadCreaseSave());
  const [screen, setScreen] = useState<ViewScreen>(initialMode ? "playing" : "menu");
  const [mode, setMode] = useState<GameMode>(initialMode ?? "campaign");
  const [levelDef, setLevelDef] = useState<CreaseLevelDef>(() => {
    if (initialMode === "daily") {
      return generateDailyCrease(new Date().toISOString().slice(0, 10)).level;
    }
    if (initialWorldSlug) {
      const found = CREASE_LEVELS.find((l) => l.worldSlug === initialWorldSlug);
      if (found) return found;
    }
    return CREASE_LEVELS[0];
  });

  const [sheet, setSheet] = useState<SheetState>(() => buildSheetFromLevel(levelDef));
  const [history, setHistory] = useState<SheetState[]>([]);
  const [selectedCreaseIdx, setSelectedCreaseIdx] = useState<number>(0);
  const [hintFold, setHintFold] = useState<FoldAction | null>(null);
  const [animatingFold, setAnimatingFold] = useState<{
    action: FoldAction;
    progress: number;
    invalid?: boolean;
  } | null>(null);
  const [explorerAnim, setExplorerAnim] = useState<PaperExplorerAnim>("idle");
  const lastStepTimeRef = useRef<number>(0);
  const animTimeoutRef = useRef<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [endlessStreak, setEndlessStreak] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [earnedStars, setEarnedStars] = useState<number>(3);
  const [copiedResult, setCopiedResult] = useState<boolean>(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(
    () => !loadCreaseSave().tutorialCompleted
  );

  const world = getCreaseWorld(levelDef.worldSlug);
  const character = getCreaseCharacter(save.selectedCharacter);
  const totalStars = getTotalCreaseStars(save);

  const candidateFolds = useMemo(
    () => getCandidateFolds(sheet, Boolean(levelDef.allowDiagonal)),
    [sheet, levelDef.allowDiagonal]
  );

  const previewFold =
    hintFold ?? candidateFolds[selectedCreaseIdx % Math.max(1, candidateFolds.length)] ?? null;

  useEffect(() => {
    creaseAudio.setSettings(save.settings.sfxVolume, save.settings.muted);
  }, [save.settings]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const requestFullscreenSafe = useCallback(() => {
    const el = containerRef.current;
    if (!el || document.fullscreenElement) return;
    el.requestFullscreen?.().catch(() => {});
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else el.requestFullscreen?.().catch(() => {});
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const startLevel = useCallback(
    (nextDef: CreaseLevelDef, nextMode: GameMode) => {
      requestFullscreenSafe();
      recordPlayed("crease");
      creaseAudio.play("ui");
      setMode(nextMode);
      setLevelDef(nextDef);
      setSheet(buildSheetFromLevel(nextDef));
      setHistory([]);
      setHintFold(null);
      setSelectedCreaseIdx(0);
      setAnimatingFold(null);
      setExplorerAnim("idle");
      setScreen("playing");
    },
    [recordPlayed, requestFullscreenSafe]
  );

  const handleVictory = useCallback(
    (finalSheet: SheetState) => {
      creaseAudio.play("victory");
      setExplorerAnim("victory");
      const stars = computeCreaseStars({
        foldsUsed: finalSheet.foldsUsed,
        foldLimit: finalSheet.foldLimit,
        parFolds: levelDef.par,
        starCollected: finalSheet.starCollected,
      });
      setEarnedStars(stars);

      const nextSave: CreaseSaveData = {
        ...save,
        tutorialCompleted: true,
        levels: { ...save.levels },
        dailyCompletedDates: { ...save.dailyCompletedDates },
      };

      if (mode === "campaign") {
        const prev = nextSave.levels[levelDef.id];
        nextSave.levels[levelDef.id] = {
          completed: true,
          stars: prev ? Math.max(prev.stars, stars) : stars,
          bestFolds: prev ? Math.min(prev.bestFolds, finalSheet.foldsUsed) : finalSheet.foldsUsed,
        };
      } else if (mode === "daily") {
        const today = new Date().toISOString().slice(0, 10);
        nextSave.dailyCompletedDates[today] = { folds: finalSheet.foldsUsed, stars };
      } else if (mode === "endless") {
        const newStreak = endlessStreak + 1;
        setEndlessStreak(newStreak);
        nextSave.endlessBestStreak = Math.max(nextSave.endlessBestStreak, newStreak);
      }

      setSave(nextSave);
      writeCreaseSave(nextSave);
      recordBestScore("crease", getTotalCreaseStars(nextSave));
      setScreen("victory");
    },
    [endlessStreak, levelDef, mode, recordBestScore, save]
  );

  const executeFold = useCallback(
    (action: FoldAction) => {
      if (animatingFold || screen !== "playing") return;
      const res = applyFold(sheet, action);
      const durMs = save.settings.reducedMotion ? 180 : 580;

      if (!res.ok || !res.nextState) {
        creaseAudio.play("invalid");
        showToast(res.reason ?? "Invalid fold.");
        // Gentle bounce-back animation
        const start = performance.now();
        const tick = (now: number) => {
          const u = Math.min(1, (now - start) / 260);
          setAnimatingFold({ action, progress: u, invalid: true });
          if (u < 1) requestAnimationFrame(tick);
          else setAnimatingFold(null);
        };
        requestAnimationFrame(tick);
        return;
      }

      creaseAudio.play("fold");
      setHintFold(null);
      const nextSheet = res.nextState;
      const start = performance.now();
      const tick = (now: number) => {
        const raw = Math.min(1, (now - start) / durMs);
        // Smooth ease-in-out
        const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
        setAnimatingFold({ action, progress: eased });
        if (raw < 1) {
          requestAnimationFrame(tick);
        } else {
          setAnimatingFold(null);
          setHistory((h) => [...h, sheet]);
          setSheet(nextSheet);
          if (getTopCell(nextSheet, nextSheet.player.x, nextSheet.player.y) === "exit") {
            handleVictory(nextSheet);
          }
        }
      };
      requestAnimationFrame(tick);
    },
    [animatingFold, handleVictory, save.settings.reducedMotion, screen, sheet, showToast]
  );

  const movePlayer = useCallback(
    (dx: number, dy: number) => {
      if (animatingFold || screen !== "playing") return;
      const nx = sheet.player.x + dx;
      const ny = sheet.player.y + dy;
      const top = getTopCell(sheet, nx, ny);
      if (!isWalkableCell(top, sheet.switchesActivated, sheet.hasKey)) {
        if (top === "spike" || top === "hazard") {
          creaseAudio.play("invalid");
          showToast("Spikes ahead! Fold clean paper over them first.");
        } else if (top === "door") {
          creaseAudio.play("invalid");
          showToast("Locked door — step on the switch or collect the key first.");
        }
        return;
      }

      const next = cloneSheet(sheet);
      next.player = { x: nx, y: ny };
      const prevStar = next.starCollected;
      const prevSw = next.switchesActivated;
      const prevKey = next.hasKey;
      applyCellEffects(next, next.player);
      const interacted =
        (!prevStar && next.starCollected) ||
        (!prevSw && next.switchesActivated) ||
        (!prevKey && next.hasKey);
      if (!prevStar && next.starCollected) creaseAudio.play("star");
      else if (!prevSw && next.switchesActivated) creaseAudio.play("switch");
      else creaseAudio.play("step");

      const now = performance.now();
      const isRunning = now - lastStepTimeRef.current < 260;
      lastStepTimeRef.current = now;
      if (animTimeoutRef.current !== null) window.clearTimeout(animTimeoutRef.current);

      if (interacted) {
        setExplorerAnim("interact");
        animTimeoutRef.current = window.setTimeout(() => setExplorerAnim("idle"), 280);
      } else {
        setExplorerAnim(isRunning ? "run" : "walk");
        animTimeoutRef.current = window.setTimeout(() => setExplorerAnim("idle"), 210);
      }
      setSheet(next);

      if (top === "exit") {
        handleVictory(next);
      }
    },
    [animatingFold, handleVictory, screen, sheet, showToast]
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0 || animatingFold) return;
    creaseAudio.play("undo");
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setSheet(prev);
    setHintFold(null);
  }, [animatingFold, history]);

  const handleReset = useCallback(() => {
    creaseAudio.play("undo");
    setSheet(buildSheetFromLevel(levelDef));
    setHistory([]);
    setHintFold(null);
  }, [levelDef]);

  const handleHint = useCallback(() => {
    const solved = solveCreaseLevel(sheet, Boolean(levelDef.allowDiagonal), 3);
    if (solved.solvable && solved.solutionFolds.length > 0) {
      creaseAudio.play("star");
      setHintFold(solved.solutionFolds[0]);
      const f = solved.solutionFolds[0];
      showToast(`Hint: Try a ${f.axis} fold at line ${f.index} (${f.side.replace(/_/g, " ")})!`);
    } else if (solved.solvable) {
      showToast("No more folds needed — walk right to the exit flag!");
    } else {
      showToast("Try Undo (Z) or Reset (R) to open a fresh path.");
    }
  }, [levelDef.allowDiagonal, sheet, showToast]);

  // Keyboard controls (WASD/Arrows walk, Tab cycle creases, Enter fold, Z undo, R reset, H hint)
  useEffect(() => {
    if (screen !== "playing") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === "KeyA" || e.code === "ArrowLeft") movePlayer(-1, 0);
      else if (e.code === "KeyD" || e.code === "ArrowRight") movePlayer(1, 0);
      else if (e.code === "KeyW" || e.code === "ArrowUp") movePlayer(0, -1);
      else if (e.code === "KeyS" || e.code === "ArrowDown") movePlayer(0, 1);
      else if (e.code === "Space") {
        creaseAudio.play("jump");
        if (animTimeoutRef.current !== null) window.clearTimeout(animTimeoutRef.current);
        setExplorerAnim("jump");
        animTimeoutRef.current = window.setTimeout(() => setExplorerAnim("idle"), 280);
      } else if (e.code === "Tab") {
        setHintFold(null);
        setSelectedCreaseIdx((i) => (i + 1) % Math.max(1, candidateFolds.length));
      } else if (e.code === "Enter" && previewFold) {
        executeFold(previewFold);
      } else if (e.code === "KeyZ") {
        handleUndo();
      } else if (e.code === "KeyR") {
        handleReset();
      } else if (e.code === "KeyH") {
        handleHint();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [candidateFolds.length, executeFold, handleHint, handleReset, handleUndo, movePlayer, previewFold, screen]);

  const copyShareResult = () => {
    const label =
      mode === "daily"
        ? `${levelDef.name}: ${sheet.foldsUsed} fold${sheet.foldsUsed === 1 ? "" : "s"}, ${earnedStars}/3 ★`
        : `Crease (${levelDef.name}): ${sheet.foldsUsed} fold${sheet.foldsUsed === 1 ? "" : "s"}, ${earnedStars}/3 ★`;
    const url = typeof window !== "undefined" ? `${window.location.origin}/games/crease` : "";
    navigator.clipboard?.writeText(`${label} — ${url}`).catch(() => {});
    setCopiedResult(true);
    window.setTimeout(() => setCopiedResult(false), 2000);
  };

  const updateSettings = (patch: Partial<CreaseSaveData["settings"]>) => {
    const next: CreaseSaveData = { ...save, settings: { ...save.settings, ...patch } };
    setSave(next);
    writeCreaseSave(next);
  };

  return (
    <div
      ref={containerRef}
      className={`relative flex w-full flex-col overflow-hidden rounded-2xl border border-amber-500/25 bg-[#1B1510] text-slate-100 shadow-2xl ${
        isFullscreen ? "h-[100dvh] rounded-none border-0" : "h-[min(84dvh,720px)] min-h-[540px]"
      }`}
    >
      {/* 1. MAIN MENU */}
      {screen === "menu" && (
        <div className="flex h-full flex-col items-center justify-center bg-gradient-to-b from-[#2E221B] via-[#1F1712] to-[#140F0C] p-6 text-center">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
            <span>3D Paper-Folding Puzzle Platformer</span>
            <span>•</span>
            <span>{totalStars} / 144 ★</span>
          </div>
          <h2 className="text-4xl font-black tracking-tight text-amber-50 sm:text-5xl">CREASE</h2>
          <p className="mt-2 max-w-md text-sm text-amber-100/75">
            Fold the world like real paper. Bridge gaps, bury spikes, and guide your paper explorer
            across 8 themed worlds and 48 solver-verified sheets.
          </p>

          {/* Character Selector Row */}
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {CREASE_CHARACTERS.map((c) => {
              const active = save.selectedCharacter === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    const next = { ...save, selectedCharacter: c.id };
                    setSave(next);
                    writeCreaseSave(next);
                    creaseAudio.play("ui");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "border-amber-300 bg-amber-400/20 text-white"
                      : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: c.accentColor }}
                  />
                  {c.name}
                </button>
              );
            })}
          </div>

          <div className="mt-6 grid w-full max-w-md grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => startLevel(CREASE_LEVELS[0], "campaign")}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-black text-slate-950 shadow-lg hover:bg-amber-300 sm:col-span-2"
            >
              <Play className="h-4 w-4 fill-current" /> Play Campaign (48 Levels)
            </button>
            <button
              type="button"
              onClick={() => setScreen("worlds")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/15"
            >
              <Layers className="h-4 w-4 text-amber-300" /> 8-World Desk Map
            </button>
            <button
              type="button"
              onClick={() =>
                startLevel(
                  generateDailyCrease(new Date().toISOString().slice(0, 10)).level,
                  "daily"
                )
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/15"
            >
              <Calendar className="h-4 w-4 text-cyan-300" /> Daily Crease
            </button>
            <button
              type="button"
              onClick={() => {
                setEndlessStreak(0);
                startLevel(generateEndlessCrease(0), "endless");
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/15"
            >
              <InfinityIcon className="h-4 w-4 text-emerald-300" /> Endless (Best {save.endlessBestStreak})
            </button>
            <Link
              href="/games/crease/fold-war"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              <Users className="h-4 w-4" /> Fold War (2p Online)
            </Link>
            <button
              type="button"
              onClick={() => startLevel(CREASE_LEVELS[0], "practice")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              <Lightbulb className="h-4 w-4 text-amber-300" /> Practice Mode
            </button>
            <button
              type="button"
              onClick={() => setScreen("settings")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              <Settings className="h-4 w-4" /> Settings
            </button>
          </div>
        </div>
      )}

      {/* 2. 8-WORLD DESK MAP (48 Levels) */}
      {screen === "worlds" && (
        <div className="flex h-full flex-col overflow-y-auto bg-[#1D1611] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-amber-50">8 Paper Worlds • 48 Sheets</h2>
              <p className="text-xs text-amber-200/70">Total Stars: {totalStars} / 144 ★</p>
            </div>
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
            >
              Back
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {CREASE_WORLDS.map((w) => {
              const unlocked = totalStars >= w.starsToUnlock;
              const wLevels = CREASE_LEVELS.filter((l) => l.worldSlug === w.slug);
              return (
                <div
                  key={w.slug}
                  className="rounded-2xl border border-white/10 bg-[#271E18] p-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded-sm border border-white/30"
                        style={{ backgroundColor: w.paperColor }}
                      />
                      <h3 className="text-sm font-bold text-white">
                        World {w.id}: {w.name}
                      </h3>
                    </div>
                    {!unlocked && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                        <Lock className="h-3 w-3" /> {w.starsToUnlock} ★
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-amber-100/65">{w.mechanic}</p>

                  <div className="mt-3 grid grid-cols-3 gap-1.5">
                    {wLevels.map((lvl) => {
                      const rec = save.levels[lvl.id];
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => startLevel(lvl, "campaign")}
                          className={`rounded-xl border p-2 text-left text-[11px] transition ${
                            unlocked
                              ? "border-white/15 bg-white/5 hover:border-amber-400/50 hover:bg-white/10"
                              : "cursor-not-allowed border-white/5 bg-black/20 opacity-45"
                          }`}
                        >
                          <div className="truncate font-bold text-white">
                            {lvl.worldLevelIndex}. {lvl.name}
                          </div>
                          <div className="mt-1 flex items-center gap-0.5">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`h-3 w-3 ${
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
              );
            })}
          </div>
        </div>
      )}

      {/* 3. SETTINGS */}
      {screen === "settings" && (
        <div className="flex h-full items-center justify-center bg-[#1B1510] p-6">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/15 bg-[#271E18] p-6 text-xs">
            <h2 className="text-lg font-bold text-white">Crease Settings & Accessibility</h2>
            <label className="flex items-center justify-between">
              <span>Colorblind Patterns & Palette</span>
              <input
                type="checkbox"
                checked={save.settings.colorblind}
                onChange={(e) => updateSettings({ colorblind: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between">
              <span>Reduced Motion (Faster Folds)</span>
              <input
                type="checkbox"
                checked={save.settings.reducedMotion}
                onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
              />
            </label>
            <div className="flex items-center justify-between">
              <span>3D Quality</span>
              <div className="flex gap-1.5">
                {(["low", "medium", "high"] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => updateSettings({ quality: q })}
                    className={`rounded-lg px-2.5 py-1 capitalize ${
                      save.settings.quality === q
                        ? "bg-amber-400 font-bold text-slate-950"
                        : "bg-white/10 text-slate-200"
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-slate-950"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* 4. ACTIVE 3D PAPER-FOLDING PLAY SCREEN */}
      {(screen === "playing" || screen === "victory") && (
        <div className="relative flex h-full flex-col">
          {/* Top HUD */}
          <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#1B1510]/95 px-3 py-2 text-xs">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setScreen("menu")}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-semibold text-amber-100 hover:bg-white/15"
              >
                Menu
              </button>
              <div>
                <div className="font-bold text-white">
                  {world.name} — {levelDef.name}
                </div>
                <div className="text-[11px] text-amber-200/70">
                  Par: {levelDef.par} fold{levelDef.par === 1 ? "" : "s"}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 font-bold text-amber-300">
                Folds: {sheet.foldsUsed} / {sheet.foldLimit}
              </span>
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-semibold text-white hover:bg-white/15 disabled:opacity-40"
                title="Undo (Z)"
              >
                <Undo2 className="h-3.5 w-3.5" /> Undo
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-semibold text-white hover:bg-white/15"
                title="Reset (R)"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
              <button
                type="button"
                onClick={handleHint}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 font-semibold text-cyan-200 hover:bg-cyan-500/25"
                title="Hint (H)"
              >
                <Lightbulb className="h-3.5 w-3.5" /> Hint
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ muted: !save.settings.muted })}
                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200"
                aria-label="Mute"
              >
                {save.settings.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setShowTutorial(true)}
                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200"
                aria-label="Tutorial"
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200"
                aria-label="Fullscreen"
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* 3D Paper Desk Viewport */}
          <div className="relative flex-1">
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-[#1B1510] text-sm text-amber-300">
                  Unfolding 3D Paper Sheet...
                </div>
              }
            >
              <CreaseScene
                sheet={sheet}
                world={world}
                character={character}
                previewFold={previewFold}
                animatingFold={animatingFold}
                explorerAnim={explorerAnim}
                colorblind={save.settings.colorblind}
                reducedMotion={save.settings.reducedMotion}
                quality={save.settings.quality}
              />
            </Suspense>

            {/* Plain-Language Feedback Toast */}
            {toast && (
              <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-4">
                <div className="rounded-full border border-amber-400/50 bg-[#1B1510]/95 px-4 py-1.5 text-xs font-bold text-amber-200 shadow-lg">
                  {toast}
                </div>
              </div>
            )}

            {/* Quick Fold & Move Controls Bar */}
            {screen === "playing" && (
              <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-wrap items-end justify-between gap-2 px-3">
                {/* Touch / Click Walk Pad */}
                <div className="pointer-events-auto grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-[#1B1510]/85 p-1.5 backdrop-blur-md">
                  <div />
                  <button
                    type="button"
                    aria-label="Walk Up"
                    onClick={() => movePlayer(0, -1)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-amber-200 hover:bg-white/20"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    aria-label="Walk Left"
                    onClick={() => movePlayer(-1, 0)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-amber-200 hover:bg-white/20"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Walk Down"
                    onClick={() => movePlayer(0, 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-amber-200 hover:bg-white/20"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Walk Right"
                    onClick={() => movePlayer(1, 0)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-amber-200 hover:bg-white/20"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Crease Fold Picker + Execute Fold Button */}
                <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-amber-400/35 bg-[#1B1510]/90 p-2 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => {
                      setHintFold(null);
                      setSelectedCreaseIdx((i) => (i + 1) % Math.max(1, candidateFolds.length));
                      creaseAudio.play("ui");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20"
                  >
                    {previewFold?.axis === "horizontal" ? (
                      <FlipVertical2 className="h-4 w-4 text-amber-300" />
                    ) : (
                      <FlipHorizontal2 className="h-4 w-4 text-amber-300" />
                    )}
                    Next Crease (Tab)
                  </button>
                  <button
                    type="button"
                    disabled={!previewFold || Boolean(animatingFold)}
                    onClick={() => previewFold && executeFold(previewFold)}
                    className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 shadow hover:bg-amber-300 disabled:opacity-40"
                  >
                    Fold Paper (Enter)
                  </button>
                </div>
              </div>
            )}

            {/* First-Time 30-Second Tutorial Overlay */}
            {showTutorial && screen === "playing" && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
                <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#231A14] p-6 text-sm shadow-2xl">
                  <h3 className="text-xl font-black text-amber-300">How to Play CREASE</h3>
                  <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs text-amber-50/90">
                    <li>Press <strong>Tab</strong> (or <strong>Next Crease</strong>) to aim the dotted crease line across a gap or spikes.</li>
                    <li>Press <strong>Enter</strong> (or <strong>Fold Paper</strong>) to fold one half of the paper smoothly on top of the other.</li>
                    <li>Walk with <strong>WASD / Arrows</strong> across the newly connected top layer to reach the green <strong>Exit Flag</strong>!</li>
                    <li>Use <strong>Hint (H)</strong> anytime to preview the optimal crease, and <strong>Undo (Z)</strong> for free retries.</li>
                  </ol>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTutorial(false);
                      const next = { ...save, tutorialCompleted: true };
                      setSave(next);
                      writeCreaseSave(next);
                    }}
                    className="mt-5 w-full rounded-xl bg-amber-400 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300"
                  >
                    Got It — Start Folding!
                  </button>
                </div>
              </div>
            )}

            {/* Victory Overlay */}
            {screen === "victory" && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
                <div className="w-full max-w-sm rounded-2xl border border-emerald-400/40 bg-[#1B221D] p-6 text-center shadow-2xl">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                  <h3 className="mt-2 text-2xl font-black text-white">Sheet Cleared!</h3>
                  <p className="mt-1 text-xs text-slate-300">
                    Folds Used: {sheet.foldsUsed} (Par {levelDef.par})
                  </p>
                  <div className="my-4 flex justify-center gap-2">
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
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={copyShareResult}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 py-2 text-xs font-bold text-white hover:bg-white/20"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedResult ? "Copied Result!" : "Copy Spoiler-Free Result"}
                    </button>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => startLevel(levelDef, mode)}
                        className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold text-white"
                      >
                        Replay
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (mode === "endless") {
                            startLevel(generateEndlessCrease(endlessStreak), "endless");
                          } else if (mode === "campaign" && levelDef.id < CREASE_LEVELS.length) {
                            startLevel(getCreaseLevel(levelDef.id + 1), "campaign");
                          } else {
                            setScreen("worlds");
                          }
                        }}
                        className="flex-1 rounded-xl bg-emerald-400 py-2.5 text-xs font-black text-slate-950"
                      >
                        Next Sheet →
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
