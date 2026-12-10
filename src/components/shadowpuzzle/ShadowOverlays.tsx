"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import gsap from "gsap";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  ChevronRight,
  Flame,
  Grid,
  Lightbulb,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  getLevelByIndex,
  getTotalStars,
  LEVELS,
  normalizeDeg,
  THEMES,
  THEME_ORDER,
} from "@/lib/shadowpuzzle/core";
import { shadowAudio } from "@/lib/shadowpuzzle/audio";
import { useShadowPuzzleStore } from "@/lib/shadowpuzzle/store";
import type { ShadowQuality } from "@/lib/shadowpuzzle/storage";
import type { ShadowInputRef } from "./ShadowScene";

interface ShadowOverlaysProps {
  inputRef: MutableRefObject<ShadowInputRef>;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onToggleFullscreen: () => void;
}

export function ShadowOverlays({
  inputRef,
  isFullscreen,
  fullscreenSupported,
  onToggleFullscreen,
}: ShadowOverlaysProps) {
  const screen = useShadowPuzzleStore((s) => s.screen);
  const previousScreen = useShadowPuzzleStore((s) => s.previousScreen);
  const currentLevelIndex = useShadowPuzzleStore((s) => s.currentLevelIndex);
  const poses = useShadowPuzzleStore((s) => s.poses);
  const selectedObjectId = useShadowPuzzleStore((s) => s.selectedObjectId);
  const movesUsed = useShadowPuzzleStore((s) => s.movesUsed);
  const lanternRemaining = useShadowPuzzleStore((s) => s.lanternRemaining);
  const lanternMax = useShadowPuzzleStore((s) => s.lanternMax);
  const hintText = useShadowPuzzleStore((s) => s.hintText);
  const completion = useShadowPuzzleStore((s) => s.completion);
  const save = useShadowPuzzleStore((s) => s.save);

  const setScreen = useShadowPuzzleStore((s) => s.setScreen);
  const startLevel = useShadowPuzzleStore((s) => s.startLevel);
  const restartLevel = useShadowPuzzleStore((s) => s.restartLevel);
  const nextLevel = useShadowPuzzleStore((s) => s.nextLevel);
  const setObjectPose = useShadowPuzzleStore((s) => s.setObjectPose);
  const resetSelectedObject = useShadowPuzzleStore((s) => s.resetSelectedObject);
  const showNextHint = useShadowPuzzleStore((s) => s.showNextHint);
  const updateSettings = useShadowPuzzleStore((s) => s.updateSettings);

  const panelRef = useRef<HTMLDivElement>(null);

  const level = getLevelByIndex(currentLevelIndex);
  const theme = THEMES[level.theme];
  const lanternRatio = Math.max(
    0,
    Math.min(1, lanternRemaining / Math.max(1, lanternMax))
  );
  const lowEnergy = lanternRatio < 0.25;
  const totalStars = getTotalStars(save.progression.records);

  const selectedObj = level.objects.find((o) => o.id === selectedObjectId);
  const canRotateSelected = Boolean(
    selectedObj && selectedObj.control !== "fixed"
  );

  // Live star preview in HUD
  const liveStars =
    movesUsed <= level.moveLimits.excellent &&
    lanternRatio >= level.energyStars.three
      ? 3
      : movesUsed <= level.moveLimits.good &&
          lanternRatio >= level.energyStars.two
        ? 2
        : 1;

  // Smooth GSAP entrance for modals & screens
  useEffect(() => {
    if (!panelRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        panelRef.current,
        { opacity: 0, y: 12, scale: 0.98 },
        { opacity: 1, y: 0, scale: 1, duration: 0.26, ease: "power2.out" }
      );
    });
    return () => ctx.revert();
  }, [screen]);

  const nudgeSelected = (deltaRoll: number) => {
    if (!selectedObj || selectedObj.control === "fixed") return;
    shadowAudio.unlock();
    const cur = poses[selectedObj.id] ?? {
      yaw: selectedObj.yaw,
      roll: selectedObj.roll,
    };
    const nextPose =
      selectedObj.control === "yaw"
        ? { yaw: normalizeDeg(cur.yaw + deltaRoll), roll: cur.roll }
        : { yaw: cur.yaw, roll: normalizeDeg(cur.roll + deltaRoll) };
    shadowAudio.play("rotate");
    setObjectPose(selectedObj.id, nextPose, true);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden text-amber-50">
      {/* ================================================================= */}
      {/* GAMEPLAY HUD                                                      */}
      {/* ================================================================= */}
      {screen === "playing" && (
        <>
          {/* Top Bar */}
          <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
            {/* Top-left: Lantern + Theme & Puzzle Name */}
            <div className="flex items-center gap-2 rounded-full border border-amber-300/35 bg-[#1B0E2D]/85 px-3 py-1.5 shadow-lg backdrop-blur-xs">
              <Flame
                className={`h-4 w-4 ${
                  lowEnergy ? "animate-pulse text-red-400" : "text-amber-400"
                }`}
                aria-hidden="true"
              />
              <span className="text-xs font-bold tracking-wide text-amber-100">
                {theme.name}, Puzzle {level.index}
              </span>
              <span className="hidden text-xs text-purple-200/75 sm:inline">
                · {level.name}
              </span>
            </div>

            {/* Top-right: Moves, Hint, Mute, Fullscreen, Pause */}
            <div className="flex items-center gap-1.5">
              <div className="rounded-full border border-purple-300/30 bg-[#1B0E2D]/85 px-3 py-1.5 text-xs font-bold tabular-nums text-amber-100">
                Moves: {movesUsed}
              </div>

              <button
                type="button"
                onClick={() => {
                  shadowAudio.play("click");
                  showNextHint();
                }}
                aria-label="Show puzzle hint"
                title="Show Hint"
                className="flex h-8 items-center gap-1 rounded-full border border-amber-400/45 bg-[#1B0E2D]/85 px-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-950/70"
              >
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Hint</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  updateSettings({ muted: !save.settings.muted })
                }
                aria-label={save.settings.muted ? "Unmute audio" : "Mute audio"}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-purple-300/30 bg-[#1B0E2D]/85 text-amber-100 hover:bg-purple-950/80"
              >
                {save.settings.muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-amber-300" />
                )}
              </button>

              {fullscreenSupported && (
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  aria-label={
                    isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-purple-300/30 bg-[#1B0E2D]/85 text-amber-100 hover:bg-purple-950/80"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  shadowAudio.play("click");
                  setScreen("paused");
                }}
                aria-label="Pause game"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-purple-300/30 bg-[#1B0E2D]/85 text-amber-100 hover:bg-purple-950/80"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Tutorial or Hint Banner */}
          {(hintText || level.tutorial) && (
            <div className="mx-auto mt-1 max-w-md px-3">
              <div className="rounded-xl border border-amber-300/40 bg-[#1B0E2D]/88 px-3.5 py-2 text-center text-xs leading-relaxed text-amber-100 shadow-md backdrop-blur-xs">
                {hintText ? (
                  <>
                    <strong className="text-amber-300">Hint: </strong>
                    {hintText}
                  </>
                ) : (
                  level.tutorial
                )}
              </div>
            </div>
          )}

          {/* Selected Object Quick-Rotate Bar (accessible alternative to 3D drag) */}
          {canRotateSelected && selectedObj && (
            <div className="pointer-events-auto absolute right-3 top-14 flex items-center gap-1 rounded-full border border-amber-300/35 bg-[#1B0E2D]/85 px-2.5 py-1 text-[11px] shadow-md backdrop-blur-xs">
              <span className="hidden max-w-[100px] truncate font-semibold text-amber-200 md:inline">
                {selectedObj.label}
              </span>
              <button
                type="button"
                onClick={() => nudgeSelected(15)}
                aria-label="Rotate object left"
                title="Rotate Left (Q)"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-purple-900/70 text-amber-200 hover:bg-purple-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => nudgeSelected(-15)}
                aria-label="Rotate object right"
                title="Rotate Right (E)"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-purple-900/70 text-amber-200 hover:bg-purple-800"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  shadowAudio.play("click");
                  resetSelectedObject();
                }}
                aria-label="Reset selected object"
                title="Reset Object"
                className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-purple-200 hover:bg-purple-800/70"
              >
                Reset
              </button>
            </div>
          )}

          {/* Bottom Bar: Mobile Walk/Jump Controls + Lantern Battery Bar + Stars */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-[#120820]/95 via-[#120820]/65 to-transparent px-3 pb-3 pt-4 sm:px-5">
            {/* Touch / On-screen Character Controls (visible on touch/mobile & small screens) */}
            <div
              className="pointer-events-auto flex items-center justify-between lg:hidden"
              style={{ touchAction: "none" }}
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Walk left"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    shadowAudio.unlock();
                    inputRef.current.left = true;
                  }}
                  onPointerUp={() => {
                    inputRef.current.left = false;
                  }}
                  onPointerLeave={() => {
                    inputRef.current.left = false;
                  }}
                  onPointerCancel={() => {
                    inputRef.current.left = false;
                  }}
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-cyan-300/50 bg-[#1B0E2D]/85 text-cyan-200 active:bg-cyan-500/40"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Walk right"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    shadowAudio.unlock();
                    inputRef.current.right = true;
                  }}
                  onPointerUp={() => {
                    inputRef.current.right = false;
                  }}
                  onPointerLeave={() => {
                    inputRef.current.right = false;
                  }}
                  onPointerCancel={() => {
                    inputRef.current.right = false;
                  }}
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-cyan-300/50 bg-[#1B0E2D]/85 text-cyan-200 active:bg-cyan-500/40"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>

              <button
                type="button"
                aria-label="Jump"
                onPointerDown={(e) => {
                  e.preventDefault();
                  shadowAudio.unlock();
                  inputRef.current.jumpHeld = true;
                  inputRef.current.jumpQueued = true;
                }}
                onPointerUp={() => {
                  inputRef.current.jumpHeld = false;
                }}
                onPointerLeave={() => {
                  inputRef.current.jumpHeld = false;
                }}
                onPointerCancel={() => {
                  inputRef.current.jumpHeld = false;
                }}
                className="flex h-12 w-16 items-center justify-center gap-1 rounded-full border border-amber-300/60 bg-amber-500/30 text-xs font-bold text-amber-100 active:bg-amber-400/50"
              >
                <ArrowUp className="h-4 w-4" />
                <span>Jump</span>
              </button>
            </div>

            {/* Lantern Energy Bar + Star Progress */}
            <div className="pointer-events-auto flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                <Flame
                  className={`h-4 w-4 ${
                    lowEnergy ? "animate-pulse text-red-400" : "text-amber-400"
                  }`}
                />
                <span className="hidden sm:inline">Lantern</span>
                <span className="tabular-nums text-[11px] text-amber-100">
                  {Math.ceil(lanternRemaining)}s
                </span>
              </div>

              <div
                role="progressbar"
                aria-label="Lantern energy remaining"
                aria-valuenow={Math.round(lanternRatio * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="relative h-3.5 flex-1 overflow-hidden rounded-full border border-amber-300/35 bg-[#120820]/90"
              >
                <div
                  className={`h-full rounded-full transition-all duration-150 ${
                    lowEnergy
                      ? "bg-gradient-to-r from-red-500 to-orange-400"
                      : "bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300"
                  }`}
                  style={{ width: `${lanternRatio * 100}%` }}
                />
              </div>

              <div
                aria-label={`Projected star rating: ${liveStars} of 3`}
                className="flex items-center gap-0.5"
              >
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-4 w-4 ${
                      s <= liveStars
                        ? "fill-amber-400 text-amber-400"
                        : "text-purple-400/40"
                    }`}
                  />
                ))}
              </div>
            </div>

            <p className="hidden text-center text-[11px] text-purple-200/80 lg:block">
              Drag floating objects to rotate shadows · A/D or Arrows to walk ·
              Space to jump · Walk on the shadows to the golden Exit
            </p>
          </div>
        </>
      )}

      {/* ================================================================= */}
      {/* MAIN MENU                                                         */}
      {/* ================================================================= */}
      {screen === "menu" && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#140924]/70 p-4 backdrop-blur-[2px]">
          <div
            ref={panelRef}
            className="w-full max-w-md rounded-2xl border border-amber-300/35 bg-[#1C0F30]/94 p-6 text-center shadow-[0_0_60px_rgba(255,180,60,0.2)]"
          >
            <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300">
              <Flame className="h-3.5 w-3.5" />
              20 Puzzles · 5 Magical Realms
            </div>
            <h2 className="mt-2.5 text-3xl font-black tracking-tight text-white">
              SHADOW PUZZLE 3D
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-purple-200/85">
              Rotate floating 3D heirlooms in the lantern&apos;s glow to cast
              walkable shadow bridges and guide your tiny luminous companion to
              the golden door.
            </p>

            {totalStars > 0 && (
              <div className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-[#120820]/70 px-3.5 py-1 text-xs font-semibold text-amber-200">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span>
                  {totalStars} / {LEVELS.length * 3} Stars ·{" "}
                  {save.progression.unlockedCount}/{LEVELS.length} Unlocked
                </span>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="shadow-play-btn"
                onClick={() => {
                  shadowAudio.unlock();
                  shadowAudio.play("click");
                  startLevel(save.lastLevelIndex);
                }}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-[0_0_25px_rgba(251,191,36,0.35)] hover:from-amber-300 hover:to-yellow-200"
              >
                <Play className="h-4 w-4 fill-current" />
                {save.lastLevelIndex > 1
                  ? `Continue · Puzzle ${save.lastLevelIndex}`
                  : "Play Puzzle 1"}
              </button>

              <button
                type="button"
                onClick={() => {
                  shadowAudio.unlock();
                  shadowAudio.play("click");
                  setScreen("levels");
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-purple-400/40 bg-purple-950/65 px-4 py-2.5 text-xs font-bold text-purple-100 hover:bg-purple-900/75"
              >
                <Grid className="h-4 w-4 text-amber-300" />
                Level Selection (20 Levels)
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    shadowAudio.play("click");
                    setScreen("how-to-play");
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-purple-400/30 bg-[#140924]/80 px-3 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-950/80"
                >
                  <BookOpen className="h-3.5 w-3.5 text-cyan-300" />
                  How to Play
                </button>
                <button
                  type="button"
                  onClick={() => {
                    shadowAudio.play("click");
                    setScreen("settings");
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-purple-400/30 bg-[#140924]/80 px-3 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-950/80"
                >
                  <Settings className="h-3.5 w-3.5 text-amber-300" />
                  Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* LEVEL SELECTION (20 LEVELS ACROSS 5 THEMES)                       */}
      {/* ================================================================= */}
      {screen === "levels" && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center overflow-y-auto bg-[#120820]/88 p-3 sm:p-5 backdrop-blur-xs">
          <div
            ref={panelRef}
            className="my-auto flex max-h-[92%] w-full max-w-3xl flex-col rounded-2xl border border-purple-400/35 bg-[#1B0E2E] p-4 sm:p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-purple-500/25 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  Select Puzzle
                </h2>
                <p className="text-xs text-purple-200/75">
                  {totalStars} / {LEVELS.length * 3} Stars Earned · 5 Realms
                </p>
              </div>
              <button
                type="button"
                aria-label="Back to menu"
                onClick={() => {
                  shadowAudio.play("click");
                  setScreen("menu");
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-purple-400/30 text-purple-200 hover:bg-purple-900/60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto pr-1">
              {THEME_ORDER.map((themeId) => {
                const th = THEMES[themeId];
                const themeLevels = LEVELS.filter((l) => l.theme === themeId);
                return (
                  <div key={themeId}>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                        {th.name}
                      </span>
                      <span className="text-[11px] text-purple-300/75">
                        {th.subtitle}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {themeLevels.map((lvl) => {
                        const unlocked =
                          lvl.index <= save.progression.unlockedCount;
                        const rec = save.progression.records[lvl.id];
                        const isCurrent = lvl.index === currentLevelIndex;
                        return (
                          <button
                            key={lvl.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => {
                              shadowAudio.unlock();
                              shadowAudio.play("click");
                              startLevel(lvl.index);
                            }}
                            className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-all ${
                              !unlocked
                                ? "cursor-not-allowed border-purple-800/40 bg-[#120820]/50 opacity-55"
                                : isCurrent
                                  ? "border-amber-400 bg-purple-900/60 shadow-[0_0_15px_rgba(251,191,36,0.2)]"
                                  : "border-purple-500/35 bg-[#150A26]/80 hover:border-amber-300/60 hover:bg-purple-900/45"
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span className="text-xs font-extrabold text-white">
                                #{lvl.index}
                              </span>
                              {!unlocked ? (
                                <Lock className="h-3.5 w-3.5 text-purple-400" />
                              ) : (
                                <div className="flex gap-0.5">
                                  {[1, 2, 3].map((st) => (
                                    <Star
                                      key={st}
                                      className={`h-3 w-3 ${
                                        (rec?.bestStars ?? 0) >= st
                                          ? "fill-amber-400 text-amber-400"
                                          : "text-purple-500/40"
                                      }`}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>
                            <span className="mt-1 line-clamp-1 text-[11px] font-medium text-purple-100">
                              {lvl.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* HOW TO PLAY MODAL                                                 */}
      {/* ================================================================= */}
      {screen === "how-to-play" && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#120820]/85 p-4 backdrop-blur-xs">
          <div
            ref={panelRef}
            className="w-full max-w-md rounded-2xl border border-purple-400/35 bg-[#1B0E2E] p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">How to Play</h2>
              <button
                type="button"
                aria-label="Close how to play"
                onClick={() => setScreen("menu")}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-purple-400/30 text-purple-200 hover:bg-purple-900/60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="list-decimal space-y-2.5 pl-4 text-xs leading-relaxed text-purple-100">
              <li>
                <strong className="text-amber-300">Rotate 3D Objects:</strong>{" "}
                Click/touch and drag any glowing heirloom (or use the{" "}
                <kbd className="rounded bg-purple-900 px-1">Q</kbd>/
                <kbd className="rounded bg-purple-900 px-1">E</kbd> keys) to
                reshape its real-time shadow on the wall.
              </li>
              <li>
                <strong className="text-cyan-300">Walk on Shadows:</strong> Use{" "}
                <kbd className="rounded bg-purple-900 px-1">A</kbd>/
                <kbd className="rounded bg-purple-900 px-1">D</kbd> or Arrow
                keys (or on-screen touch arrows) to walk and{" "}
                <kbd className="rounded bg-purple-900 px-1">Space</kbd> to jump
                across shadow platforms.
              </li>
              <li>
                <strong className="text-purple-300">Linked Mechanisms:</strong>{" "}
                In later realms, rotating one object turns linked gears or
                slides platforms automatically.
              </li>
              <li>
                <strong className="text-amber-300">Beat the Lantern:</strong>{" "}
                Reach the golden Exit Door before your lantern fades—fewer moves
                and higher remaining energy earn 3 Stars!
              </li>
            </ol>
            <button
              type="button"
              onClick={() => startLevel(save.lastLevelIndex)}
              className="mt-4 w-full rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              Start Playing
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SETTINGS MODAL                                                    */}
      {/* ================================================================= */}
      {screen === "settings" && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#120820]/85 p-4 backdrop-blur-xs">
          <div
            ref={panelRef}
            className="w-full max-w-sm rounded-2xl border border-purple-400/35 bg-[#1B0E2E] p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Settings</h2>
              <button
                type="button"
                aria-label="Close settings"
                onClick={() =>
                  setScreen(previousScreen === "paused" ? "paused" : "menu")
                }
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-purple-400/30 text-purple-200 hover:bg-purple-900/60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-purple-100">
              <label className="flex items-center justify-between">
                <span>Mute All Audio</span>
                <input
                  type="checkbox"
                  checked={save.settings.muted}
                  onChange={(e) => updateSettings({ muted: e.target.checked })}
                  className="h-4 w-4 accent-amber-400"
                />
              </label>

              <label className="flex items-center justify-between gap-3">
                <span>Music Volume</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.musicVolume}
                  onChange={(e) =>
                    updateSettings({ musicVolume: Number(e.target.value) })
                  }
                  className="w-32 accent-amber-400"
                />
              </label>

              <label className="flex items-center justify-between gap-3">
                <span>SFX Volume</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.sfxVolume}
                  onChange={(e) =>
                    updateSettings({ sfxVolume: Number(e.target.value) })
                  }
                  className="w-32 accent-amber-400"
                />
              </label>

              <div className="flex items-center justify-between">
                <span>3D Quality</span>
                <select
                  aria-label="3D graphics quality"
                  value={save.settings.quality}
                  onChange={(e) =>
                    updateSettings({
                      quality: e.target.value as ShadowQuality,
                    })
                  }
                  className="rounded-lg border border-purple-400/35 bg-[#120820] px-2.5 py-1 text-xs text-white"
                >
                  <option value="auto">Auto</option>
                  <option value="high">High (Bloom + 2K Shadows)</option>
                  <option value="low">Performance (Mobile)</option>
                </select>
              </div>

              <label className="flex items-center justify-between">
                <span>Walkable Shadow Rim Guide</span>
                <input
                  type="checkbox"
                  checked={save.settings.showShadowGuide}
                  onChange={(e) =>
                    updateSettings({ showShadowGuide: e.target.checked })
                  }
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* PAUSE MENU                                                        */}
      {/* ================================================================= */}
      {screen === "paused" && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#120820]/80 p-4 backdrop-blur-xs">
          <div
            ref={panelRef}
            className="w-full max-w-xs rounded-2xl border border-purple-400/35 bg-[#1B0E2E] p-6 text-center shadow-2xl"
          >
            <h2 className="text-xl font-extrabold text-white">Paused</h2>
            <p className="mt-1 text-xs text-purple-200/80">
              Lantern timer is paused ({Math.ceil(lanternRemaining)}s left)
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  shadowAudio.play("click");
                  setScreen("playing");
                }}
                className="flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  shadowAudio.play("click");
                  restartLevel();
                }}
                className="rounded-xl border border-purple-400/35 bg-purple-950/70 px-4 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-900/70"
              >
                Restart Level
              </button>
              <button
                type="button"
                onClick={() => {
                  shadowAudio.play("click");
                  setScreen("settings");
                }}
                className="rounded-xl border border-purple-400/35 bg-purple-950/70 px-4 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-900/70"
              >
                Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  shadowAudio.play("click");
                  setScreen("levels");
                }}
                className="rounded-xl border border-purple-500/25 px-4 py-2 text-xs font-semibold text-purple-300 hover:text-white"
              >
                Level Selection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VICTORY SCREEN                                                    */}
      {/* ================================================================= */}
      {screen === "victory" && completion && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#120820]/82 p-4 backdrop-blur-xs">
          <div
            ref={panelRef}
            className="w-full max-w-sm rounded-2xl border border-amber-300/50 bg-[#1B0E2E] p-6 text-center shadow-[0_0_55px_rgba(251,191,36,0.28)]"
          >
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
              Puzzle {level.index} Complete!
            </p>
            <h2 className="mt-1 text-2xl font-black text-white">
              Congratulations!
            </h2>

            {/* 3-Star Rating */}
            <div className="mt-4 flex items-center justify-center gap-2">
              {[1, 2, 3].map((st) => (
                <Star
                  key={st}
                  className={`h-9 w-9 transition-transform ${
                    st <= completion.stars
                      ? "scale-110 fill-amber-400 text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.7)]"
                      : "text-purple-500/35"
                  }`}
                />
              ))}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-purple-500/30 bg-[#120820]/70 p-3 text-xs">
              <div>
                <p className="text-[10px] text-purple-300">Score</p>
                <p className="font-extrabold text-amber-300 tabular-nums">
                  {completion.score.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-purple-300">Moves</p>
                <p className="font-extrabold text-white tabular-nums">
                  {completion.movesUsed}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-purple-300">Lantern</p>
                <p className="font-extrabold text-emerald-300 tabular-nums">
                  {completion.energyPercent}%
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              {level.index < LEVELS.length && (
                <button
                  type="button"
                  onClick={() => {
                    shadowAudio.play("click");
                    nextLevel();
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
                >
                  <span>Next Level (Puzzle {level.index + 1})</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    shadowAudio.play("click");
                    restartLevel();
                  }}
                  className="rounded-xl border border-purple-400/35 bg-purple-950/70 px-3 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-900/70"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => {
                    shadowAudio.play("click");
                    setScreen("levels");
                  }}
                  className="rounded-xl border border-purple-400/35 bg-purple-950/70 px-3 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-900/70"
                >
                  Levels
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* GAME OVER SCREEN (LANTERN EXPIRED)                                */}
      {/* ================================================================= */}
      {screen === "gameover" && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#120820]/85 p-4 backdrop-blur-xs">
          <div
            ref={panelRef}
            className="w-full max-w-xs rounded-2xl border border-red-400/45 bg-[#1B0E2E] p-6 text-center shadow-2xl"
          >
            <Flame className="mx-auto h-10 w-10 text-red-400" />
            <h2 className="mt-2 text-xl font-black text-white">
              Lantern Expired
            </h2>
            <p className="mt-1.5 text-xs text-purple-200/80">
              The magical flame faded before you reached the exit. Rotate the
              shadows and try again!
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  shadowAudio.play("click");
                  restartLevel();
                }}
                className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
              >
                Retry Puzzle {level.index}
              </button>
              <button
                type="button"
                onClick={() => {
                  shadowAudio.play("click");
                  setScreen("levels");
                }}
                className="rounded-xl border border-purple-400/35 bg-purple-950/70 px-4 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-900/70"
              >
                Return to Levels
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
