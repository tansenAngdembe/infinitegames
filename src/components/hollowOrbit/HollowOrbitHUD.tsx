"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  Compass,
  Copy,
  Eye,
  Flame,
  Globe2,
  HelpCircle,
  Infinity as InfinityIcon,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Star,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  buildShareResultText,
  getFailExplanation,
  WORLDS_BY_ID,
} from "@/lib/hollowOrbit/core";
import { getDailyOrbitLevel } from "@/lib/hollowOrbit/levels";
import {
  getTotalEarnedStars,
  type OrbitQuality,
} from "@/lib/hollowOrbit/storage";
import {
  useHollowOrbitStore,
  type InspectShadeMode,
} from "@/lib/hollowOrbit/store";
import { hollowOrbitAudio } from "@/lib/hollowOrbit/audio";
import type { HollowOrbitInputRef } from "./HollowOrbitScene";

interface HollowOrbitHUDProps {
  inputRef: React.MutableRefObject<HollowOrbitInputRef>;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onToggleFullscreen: () => void;
  onSaveScreenshot: () => void;
}

const TUTORIAL_STEPS = [
  "Step 1: Hold A / D (or Left / Right) to run along the curved inner planet and watch the horizon curve overhead.",
  "Step 2: Press Space (or tap screen) to FLIP GRAVITY and launch across the hollow core!",
  "Step 3: Steer lightly in mid-air to avoid the glowing sun and land smoothly on the far shell.",
  "Step 4: Collect golden seeds for bonus stars and reach the glowing cyan Exit Gate!",
];

export function HollowOrbitHUD({
  inputRef,
  isFullscreen,
  fullscreenSupported,
  onToggleFullscreen,
  onSaveScreenshot,
}: HollowOrbitHUDProps) {
  const screen = useHollowOrbitStore((s) => s.screen);
  const mode = useHollowOrbitStore((s) => s.mode);
  const level = useHollowOrbitStore((s) => s.level);
  const hud = useHollowOrbitStore((s) => s.hud);
  const tutorialActive = useHollowOrbitStore((s) => s.tutorialActive);
  const tutorialStep = useHollowOrbitStore((s) => s.tutorialStep);
  const captionText = useHollowOrbitStore((s) => s.captionText);
  const stuckHintVisible = useHollowOrbitStore((s) => s.stuckHintVisible);
  const failReason = useHollowOrbitStore((s) => s.failReason);
  const winResult = useHollowOrbitStore((s) => s.winResult);
  const inspectMode = useHollowOrbitStore((s) => s.inspectMode);
  const inspectTarget = useHollowOrbitStore((s) => s.inspectTarget);
  const inspectDof = useHollowOrbitStore((s) => s.inspectDof);
  const save = useHollowOrbitStore((s) => s.save);

  const setScreen = useHollowOrbitStore((s) => s.setScreen);
  const openModal = useHollowOrbitStore((s) => s.openModal);
  const closeModal = useHollowOrbitStore((s) => s.closeModal);
  const updateSettings = useHollowOrbitStore((s) => s.updateSettings);
  const startCampaignLevel = useHollowOrbitStore((s) => s.startCampaignLevel);
  const startDailyOrbit = useHollowOrbitStore((s) => s.startDailyOrbit);
  const startEndlessDescent = useHollowOrbitStore((s) => s.startEndlessDescent);
  const retryLevel = useHollowOrbitStore((s) => s.retryLevel);
  const nextLevel = useHollowOrbitStore((s) => s.nextLevel);
  const skipTutorial = useHollowOrbitStore((s) => s.skipTutorial);
  const setInspectMode = useHollowOrbitStore((s) => s.setInspectMode);
  const setInspectTarget = useHollowOrbitStore((s) => s.setInspectTarget);
  const setInspectDof = useHollowOrbitStore((s) => s.setInspectDof);

  const [copiedShare, setCopiedShare] = useState(false);

  const theme = WORLDS_BY_ID[level.world];
  const totalStars = getTotalEarnedStars(save.records);
  const dailyInfo = getDailyOrbitLevel();
  const dailyBest = save.dailyBests[dailyInfo.dateKey];
  const failInfo = getFailExplanation(failReason);

  // Mini planet radar coordinates (normalized to 76x76 SVG)
  const mapR = 30;
  const exNormX = (hud.explorerX / level.shellRadius) * mapR;
  const exNormY = -(hud.explorerY / level.shellRadius) * mapR;
  const exitNormX = Math.cos(level.exitAngle) * mapR;
  const exitNormY = -Math.sin(level.exitAngle) * mapR;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between overflow-hidden select-none"
      style={{ fontSize: `${save.settings.uiScale * 100}%` }}
    >
      {/* ===================== PLAYING HUD ===================== */}
      {screen === "playing" && (
        <>
          <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-[#060B18]/90 to-transparent px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span
                className="rounded-full border px-3 py-1 text-xs font-black text-white shadow"
                style={{
                  borderColor: `${theme.accentColor}80`,
                  backgroundColor: "rgba(10, 16, 34, 0.88)",
                }}
              >
                {mode === "daily"
                  ? "Daily Orbit"
                  : mode === "endless"
                    ? level.name
                    : `W${level.worldIndex}-${level.levelNumber} · ${level.name}`}
              </span>
              <span
                data-testid="ho-seed-counter"
                className="rounded-full border border-amber-400/45 bg-amber-950/75 px-2.5 py-1 text-xs font-extrabold text-amber-200"
              >
                Seeds: {hud.seedsCollected}/{hud.totalSeeds}
              </span>
              <span className="rounded-full border border-cyan-400/40 bg-slate-950/85 px-2.5 py-1 text-xs font-extrabold text-cyan-200">
                Flips: {hud.flipsUsed} (Par {level.parFlips})
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {save.settings.showTimer && (
                <span className="rounded-full border border-slate-700 bg-slate-950/85 px-2.5 py-1 font-mono text-xs font-bold text-white">
                  {hud.elapsedSec.toFixed(1)}s
                </span>
              )}
              <button
                type="button"
                onClick={() => openModal("inspect")}
                title="Inspect Mode (I)"
                aria-label="Open Inspect Mode"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-950/85 text-cyan-300 hover:bg-slate-800"
              >
                <Eye className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => retryLevel()}
                title="Restart (R)"
                aria-label="Restart level"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-950/85 text-slate-200 hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              {fullscreenSupported && (
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-950/85 text-slate-200 hover:bg-slate-800"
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
                onClick={() =>
                  updateSettings({ muted: !save.settings.muted })
                }
                aria-label={save.settings.muted ? "Unmute audio" : "Mute audio"}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-950/85 text-slate-200 hover:bg-slate-800"
              >
                {save.settings.muted ? (
                  <VolumeX className="h-4 w-4 text-red-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-cyan-300" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setScreen("paused")}
                aria-label="Pause game"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-950/85 text-slate-200 hover:bg-slate-800"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Interactive Tutorial Banner */}
          {tutorialActive && tutorialStep < TUTORIAL_STEPS.length && (
            <div className="pointer-events-auto mx-auto mt-1 flex max-w-lg items-center gap-3 rounded-xl border border-cyan-400/50 bg-[#081226]/92 px-4 py-2 text-xs text-cyan-100 shadow-xl">
              <span className="font-semibold">{TUTORIAL_STEPS[tutorialStep]}</span>
              <button
                type="button"
                onClick={skipTutorial}
                className="shrink-0 rounded-md bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-300 hover:text-white"
              >
                Skip
              </button>
            </div>
          )}

          {/* Contextual 20s Stuck Hint */}
          {stuckHintVisible && !tutorialActive && (
            <div className="mx-auto mt-1 max-w-md rounded-xl border border-amber-400/50 bg-amber-950/85 px-3.5 py-1.5 text-center text-xs font-semibold text-amber-100">
              Hint: Press Space (or tap anywhere) to flip gravity across the hollow core toward the Exit Gate!
            </div>
          )}

          {/* Sun Heat Warning */}
          {hud.heatProximity > 0.35 && (
            <div className="mx-auto mt-1 flex items-center gap-1.5 rounded-full border border-orange-400/60 bg-orange-950/85 px-3 py-1 text-xs font-black text-orange-200">
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              <span>HEAT ZONE — STEER WIDE!</span>
            </div>
          )}

          {/* Mini Hollow Planet Radar Map (bottom-right) */}
          <div className="pointer-events-none absolute bottom-16 right-3 hidden rounded-full border border-slate-700/80 bg-slate-950/85 p-1.5 shadow-xl sm:block">
            <svg width="76" height="76" viewBox="-38 -38 76 76" aria-label="Mini planet map">
              <circle cx="0" cy="0" r={mapR} fill="none" stroke="#475569" strokeWidth="2.5" />
              <circle cx="0" cy="0" r="6" fill={theme.sunColor} opacity="0.85" />
              <circle cx={exitNormX} cy={exitNormY} r="4" fill="#22D3EE" />
              <circle cx={exNormX} cy={exNormY} r="3.8" fill="#FDE047" stroke="#0F172A" strokeWidth="1" />
            </svg>
          </div>

          {/* Bottom Controls + Visual Audio Captions */}
          <footer className="pointer-events-auto flex flex-wrap items-end justify-between gap-2 bg-gradient-to-t from-[#060B18]/92 to-transparent px-3 pb-3 pt-4">
            {/* Mobile / Touch Thumb Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Steer Left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  hollowOrbitAudio.unlock(theme.droneFreqHz);
                  inputRef.current.left = true;
                }}
                onPointerUp={() => (inputRef.current.left = false)}
                onPointerLeave={() => (inputRef.current.left = false)}
                onPointerCancel={() => (inputRef.current.left = false)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-cyan-400/50 bg-slate-950/85 text-cyan-200 active:bg-cyan-500/40"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                data-testid="ho-flip-btn"
                aria-label="Flip Gravity"
                onPointerDown={(e) => {
                  e.preventDefault();
                  hollowOrbitAudio.unlock(theme.droneFreqHz);
                  inputRef.current.flipQueued = true;
                }}
                className="rounded-full bg-gradient-to-r from-cyan-400 to-amber-400 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 shadow-lg active:scale-95"
              >
                Flip Gravity (Space)
              </button>
              <button
                type="button"
                aria-label="Steer Right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  hollowOrbitAudio.unlock(theme.droneFreqHz);
                  inputRef.current.right = true;
                }}
                onPointerUp={() => (inputRef.current.right = false)}
                onPointerLeave={() => (inputRef.current.right = false)}
                onPointerCancel={() => (inputRef.current.right = false)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-cyan-400/50 bg-slate-950/85 text-cyan-200 active:bg-cyan-500/40"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {save.settings.audioCaptions && captionText && (
                <span className="rounded-lg border border-slate-700 bg-slate-950/90 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                  {captionText}
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  updateSettings({
                    planetViewCamera: !save.settings.planetViewCamera,
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950/85 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-slate-800"
              >
                <Compass className="h-3.5 w-3.5 text-cyan-400" />
                <span>{save.settings.planetViewCamera ? "Planet Cam" : "Chase Cam"}</span>
              </button>
            </div>
          </footer>
        </>
      )}

      {/* ===================== BLENDER-STYLE INSPECT MODE ===================== */}
      {screen === "inspect" && (
        <div className="pointer-events-auto flex items-center justify-between gap-2 bg-[#070D1D]/90 px-4 py-2.5 text-xs text-slate-100 backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-black uppercase tracking-wider text-cyan-300">
              Inspect Mode
            </span>
            {(["material", "clay", "wireframe"] as InspectShadeMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setInspectMode(m)}
                className={`rounded-lg px-2.5 py-1 font-bold capitalize ${
                  inspectMode === m
                    ? "bg-cyan-400 text-slate-950"
                    : "border border-slate-700 bg-slate-900 text-slate-200"
                }`}
              >
                {m}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                setInspectTarget(
                  inspectTarget === "character" ? "planet" : "character"
                )
              }
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-bold text-amber-200"
            >
              Focus: {inspectTarget === "character" ? "Explorer" : "Planet"}
            </button>
            <label className="flex items-center gap-1.5">
              <span className="text-slate-300">DoF</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={inspectDof}
                onChange={(e) => setInspectDof(Number(e.target.value))}
                className="w-20 accent-cyan-400"
              />
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSaveScreenshot}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1 font-black text-slate-950"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Save PNG</span>
            </button>
            <button
              type="button"
              onClick={closeModal}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 font-bold text-white"
            >
              Exit
            </button>
          </div>
        </div>
      )}

      {/* ===================== MAIN MENU ===================== */}
      {screen === "menu" && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#060C1A]/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-cyan-400/35 bg-[#0B1328]/95 p-6 text-slate-100 shadow-2xl">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-amber-300">
                <Globe2 className="h-3.5 w-3.5" />
                <span>8 Hollow Worlds · 40 Levels · {totalStars}/120 ★</span>
              </span>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">
                HOLLOW ORBIT
              </h2>
              <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-slate-300">
                Run inside a hollow planet where the horizon curves overhead. Flip gravity across the glowing central sun, collect golden seeds, and land cleanly at the Exit Gate.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                data-testid="ho-continue-btn"
                onClick={() => {
                  hollowOrbitAudio.unlock(theme.droneFreqHz);
                  startCampaignLevel(save.lastLevelId || "1-1");
                }}
                className="flex items-center justify-between rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 p-3.5 text-left text-slate-950 shadow-lg hover:brightness-110"
              >
                <div>
                  <div className="text-sm font-black">
                    {save.tutorialCompleted ? `Continue (${save.lastLevelId})` : "Play Level 1-1"}
                  </div>
                  <div className="text-[11px] font-semibold opacity-80">
                    {save.tutorialCompleted ? "Resume campaign" : "Guided gravity-flip tutorial"}
                  </div>
                </div>
                <Play className="h-5 w-5 shrink-0 fill-current" />
              </button>

              <button
                type="button"
                data-testid="ho-worldmap-btn"
                onClick={() => setScreen("worldmap")}
                className="flex items-center justify-between rounded-xl border border-cyan-400/45 bg-cyan-500/15 p-3.5 text-left text-cyan-100 hover:bg-cyan-500/25"
              >
                <div>
                  <div className="text-sm font-black text-cyan-300">3D World Map</div>
                  <div className="text-[11px] text-cyan-100/80">
                    8 themed hollow planets · 40 levels
                  </div>
                </div>
                <Globe2 className="h-5 w-5 shrink-0 text-cyan-300" />
              </button>

              <button
                type="button"
                data-testid="ho-daily-btn"
                onClick={() => {
                  hollowOrbitAudio.unlock(theme.droneFreqHz);
                  startDailyOrbit();
                }}
                className="flex items-center justify-between rounded-xl border border-amber-400/45 bg-amber-500/15 p-3.5 text-left text-amber-100 hover:bg-amber-500/25"
              >
                <div>
                  <div className="text-sm font-black text-amber-300">
                    Daily Orbit ({dailyInfo.dateKey})
                  </div>
                  <div className="text-[11px] text-amber-100/80">
                    {dailyBest
                      ? `Best: ${dailyBest.bestTimeSec.toFixed(1)}s · ${dailyBest.stars}★`
                      : "Same UTC hollow world for everyone"}
                  </div>
                </div>
                <Calendar className="h-5 w-5 shrink-0 text-amber-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  hollowOrbitAudio.unlock(theme.droneFreqHz);
                  startEndlessDescent(1);
                }}
                className="flex items-center justify-between rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/15 p-3.5 text-left text-fuchsia-100 hover:bg-fuchsia-500/25"
              >
                <div>
                  <div className="text-sm font-black text-fuchsia-300">
                    Endless Descent
                  </div>
                  <div className="text-[11px] text-fuchsia-100/80">
                    Rising difficulty · Best streak: {save.endlessBestStreak}
                  </div>
                </div>
                <InfinityIcon className="h-5 w-5 shrink-0 text-fuchsia-300" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => startCampaignLevel(save.lastLevelId || "1-1", true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  <Timer className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Time Trial</span>
                </button>
                <button
                  type="button"
                  onClick={() => openModal("inspect")}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  <Eye className="h-3.5 w-3.5 text-amber-300" />
                  <span>Inspect Mode</span>
                </button>
                <button
                  type="button"
                  onClick={() => openModal("stats")}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  <span>My Stars</span>
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openModal("howto")}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>How to Play</span>
                </button>
                <button
                  type="button"
                  onClick={() => openModal("settings")}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Settings</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== FAIL SCREEN (INSTANT <1s RETRY) ===================== */}
      {screen === "fail" && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-red-400/45 bg-[#120A16] p-5 text-center text-slate-100 shadow-2xl">
            <h3 className="text-xl font-black text-red-300">{failInfo.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {failInfo.hint}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={retryLevel}
                className="flex-1 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-2.5 text-sm font-black text-slate-950"
              >
                Instant Retry (R)
              </button>
              <button
                type="button"
                onClick={() => setScreen("menu")}
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200"
              >
                Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== WIN SCREEN ===================== */}
      {screen === "win" && winResult && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/45 bg-[#0B1328] p-5 text-center text-slate-100 shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-widest text-cyan-300">
              World {level.worldIndex}-{level.levelNumber} · {level.name}
            </div>
            <h3 className="mt-1 text-2xl font-black text-white">Orbit Cleared!</h3>
            <div className="my-3 flex justify-center gap-2">
              {[1, 2, 3].map((st) => (
                <Star
                  key={st}
                  className={`h-8 w-8 ${
                    winResult.stars >= st
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-700"
                  }`}
                />
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-950/80 p-3 text-xs">
              <div>
                <div className="text-slate-400">Time</div>
                <div className="font-mono text-sm font-black text-white">
                  {winResult.timeSec.toFixed(1)}s
                </div>
              </div>
              <div>
                <div className="text-slate-400">Flips</div>
                <div className="font-mono text-sm font-black text-cyan-300">
                  {winResult.flipsUsed}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Seeds</div>
                <div className="font-mono text-sm font-black text-amber-300">
                  {winResult.seedsCollected}/{winResult.totalSeeds}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const url =
                  typeof window !== "undefined" ? window.location.href : "";
                const text = buildShareResultText(level, winResult, url);
                void navigator.clipboard?.writeText(text).then(() => {
                  setCopiedShare(true);
                  setTimeout(() => setCopiedShare(false), 1800);
                });
              }}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 py-2 text-xs font-bold text-amber-200"
            >
              {copiedShare ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedShare ? "Result Copied!" : "Copy Result"}</span>
            </button>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={retryLevel}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-slate-200"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={nextLevel}
                className="flex-1 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-2 text-xs font-black text-slate-950"
              >
                Next Level
              </button>
            </div>
            <button
              type="button"
              onClick={() => setScreen("worldmap")}
              className="mt-2 w-full py-1.5 text-xs font-semibold text-slate-400 hover:text-white"
            >
              World Map
            </button>
          </div>
        </div>
      )}

      {/* ===================== PAUSE / SETTINGS / HOWTO / STATS ===================== */}
      {screen === "paused" && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs space-y-2 rounded-2xl border border-cyan-400/35 bg-[#0B1328] p-5 text-center shadow-2xl">
            <h3 className="text-lg font-black text-white">Paused</h3>
            <button
              type="button"
              onClick={() => setScreen("playing")}
              className="w-full rounded-xl bg-cyan-400 py-2 text-sm font-black text-slate-950"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={retryLevel}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-slate-200"
            >
              Restart Level
            </button>
            <button
              type="button"
              onClick={() => openModal("inspect")}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-cyan-200"
            >
              Inspect Mode
            </button>
            <button
              type="button"
              onClick={() => openModal("settings")}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-slate-200"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="w-full rounded-xl border border-red-500/40 bg-red-950/40 py-2 text-xs font-bold text-red-200"
            >
              Main Menu
            </button>
          </div>
        </div>
      )}

      {screen === "settings" && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-slate-950/88 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-cyan-400/35 bg-[#0B1328] p-5 text-xs text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">Hollow Orbit Settings</h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg bg-slate-800 px-3 py-1 font-bold text-white"
              >
                Close
              </button>
            </div>
            <label className="block">
              <span className="font-bold">Graphics Quality</span>
              <select
                aria-label="Hollow Orbit graphics quality"
                value={save.settings.quality}
                onChange={(e) =>
                  updateSettings({ quality: e.target.value as OrbitQuality })
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-semibold text-white"
              >
                <option value="low">Low (Mobile / Integrated GPU)</option>
                <option value="medium">Medium (Balanced Bloom)</option>
                <option value="high">High (Crisp PBR + Bloom)</option>
                <option value="ultra">Ultra (2x DPR + Full Post-FX)</option>
              </select>
            </label>
            <label className="block">
              <div className="flex justify-between font-bold">
                <span>Master Volume</span>
                <span>{Math.round(save.settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={save.settings.masterVolume}
                onChange={(e) =>
                  updateSettings({ masterVolume: Number(e.target.value) })
                }
                className="mt-1 w-full accent-cyan-400"
              />
            </label>
            <label className="block">
              <div className="flex justify-between font-bold">
                <span>UI Scale</span>
                <span>{Math.round(save.settings.uiScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.9}
                max={1.2}
                step={0.05}
                value={save.settings.uiScale}
                onChange={(e) =>
                  updateSettings({ uiScale: Number(e.target.value) })
                }
                className="mt-1 w-full accent-cyan-400"
              />
            </label>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.showArcPreview}
                  onChange={(e) =>
                    updateSettings({ showArcPreview: e.target.checked })
                  }
                  className="accent-cyan-400"
                />
                <span>Arc Preview</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.assistMode}
                  onChange={(e) =>
                    updateSettings({ assistMode: e.target.checked })
                  }
                  className="accent-emerald-400"
                />
                <span>Assist Mode</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.colorblindMode}
                  onChange={(e) =>
                    updateSettings({ colorblindMode: e.target.checked })
                  }
                  className="accent-amber-400"
                />
                <span>Colorblind Safe</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.reducedMotion}
                  onChange={(e) =>
                    updateSettings({ reducedMotion: e.target.checked })
                  }
                  className="accent-cyan-400"
                />
                <span>Reduced Motion</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.audioCaptions}
                  onChange={(e) =>
                    updateSettings({ audioCaptions: e.target.checked })
                  }
                  className="accent-cyan-400"
                />
                <span>Audio Captions</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.planetViewCamera}
                  onChange={(e) =>
                    updateSettings({ planetViewCamera: e.target.checked })
                  }
                  className="accent-cyan-400"
                />
                <span>Fixed Planet View</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {screen === "howto" && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-cyan-400/35 bg-[#0B1328] p-5 text-xs text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">How to Play Hollow Orbit</h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg bg-slate-800 px-3 py-1 font-bold text-white"
              >
                Close
              </button>
            </div>
            <p className="leading-relaxed text-slate-300">
              You run along the INSIDE of a hollow planet. Press <strong>Space</strong> (or tap) to flip gravity and launch across the open core toward the opposite curved shell. Steer lightly with <strong>A / D</strong> to curve around the central sun and drifting rocks, grab golden seeds, and land on the green marker!
            </p>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950/80 p-3 font-mono text-[11px]">
              <strong className="text-cyan-300">Space / Click / Tap</strong><span>Flip Gravity</span>
              <strong className="text-cyan-300">A / D / Arrows</strong><span>Run &amp; Air Steer</span>
              <strong className="text-cyan-300">R / Esc</strong><span>Instant Retry / Pause</span>
              <strong className="text-cyan-300">I / M</strong><span>Inspect Mode / Mute</span>
            </div>
          </div>
        </div>
      )}

      {screen === "stats" && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-amber-400/40 bg-[#0B1328] p-5 text-xs text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">My Stars &amp; Records</h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg bg-slate-800 px-3 py-1 font-bold text-white"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-950/75 p-3 text-center">
              <div>
                <div className="text-slate-400">Total Stars</div>
                <div className="text-xl font-black text-amber-300">{totalStars}/120</div>
              </div>
              <div>
                <div className="text-slate-400">Levels Cleared</div>
                <div className="text-xl font-black text-cyan-300">
                  {Object.keys(save.records).length}/40
                </div>
              </div>
              <div>
                <div className="text-slate-400">Endless Streak</div>
                <div className="text-lg font-black text-fuchsia-300">
                  {save.endlessBestStreak}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Saved Ghosts</div>
                <div className="text-lg font-black text-emerald-300">
                  {Object.keys(save.ghosts).length}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
