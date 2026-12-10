"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import {
  Award,
  BookOpen,
  Calendar,
  Camera,
  Check,
  Clock,
  Copy,
  Eye,
  Flame,
  Gauge,
  Gem,
  GraduationCap,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  getLocalDateKey,
  type GameMode,
  type PowerUpType,
  type VaultGrid,
} from "@/lib/echoheist/core";
import { echoHeistAudio } from "@/lib/echoheist/audio";
import { formatShareResult, t, type I18nKey } from "@/lib/echoheist/i18n";
import { useEchoHeistStore } from "@/lib/echoheist/store";
import type { QualityPreset, UiScaleOption } from "@/lib/echoheist/storage";
import { CatchReplayMiniCanvas } from "./CatchReplayMiniCanvas";

interface EchoHeistOverlaysProps {
  vault: VaultGrid;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onToggleFullscreen: () => void;
  onStartMode: (mode: GameMode) => void;
  onRestartRun: () => void;
  onUsePowerUp: () => void;
}

function getPowerUpLabel(type: PowerUpType | null): string {
  if (type === "smoke") return t("powerup.smoke.name");
  if (type === "decoy") return t("powerup.decoy.name");
  if (type === "phase") return t("powerup.phase.name");
  return t("hud.powerUpEmpty");
}

function HowToPlayMiniDemo() {
  return (
    <svg
      viewBox="0 0 320 110"
      role="img"
      aria-label="Looping diagram showing your Round 1 thief path becoming a neon patrolling Echo guard in Round 2"
      className="w-full rounded-lg border border-slate-700/80 bg-[#060B18]"
    >
      {/* Floor grid lines */}
      <g stroke="#1E293B" strokeWidth="1">
        <line x1="0" y1="36" x2="320" y2="36" />
        <line x1="0" y1="72" x2="320" y2="72" />
        <line x1="80" y1="0" x2="80" y2="110" />
        <line x1="160" y1="0" x2="160" y2="110" />
        <line x1="240" y1="0" x2="240" y2="110" />
      </g>
      {/* Cover pillar */}
      <rect x="142" y="34" width="36" height="42" rx="4" fill="#1D2C4F" stroke="#38BDF8" strokeOpacity="0.4" />
      {/* Recorded Echo Path */}
      <path
        d="M36 55 Q110 18 160 18 Q220 18 282 55"
        fill="none"
        stroke="#A855F7"
        strokeWidth="2.5"
        strokeDasharray="6 5"
      />
      {/* Thief Safe Flanking Path */}
      <path
        d="M36 55 Q110 92 160 92 Q220 92 282 55"
        fill="none"
        stroke="#22D3EE"
        strokeWidth="2.5"
      />
      {/* Echo Vision Cone */}
      <polygon points="154,18 212,6 212,34" fill="#A855F7" fillOpacity="0.3" />
      <circle cx="154" cy="18" r="8" fill="#A855F7" />
      {/* Thief */}
      <circle cx="156" cy="92" r="8" fill="#22D3EE" stroke="#FFFFFF" strokeWidth="1.5" />
      {/* Amber Gem */}
      <polygon points="222,82 230,90 222,98 214,90" fill="#F59E0B" />
      {/* Green Exit */}
      <circle cx="282" cy="55" r="10" fill="none" stroke="#22C55E" strokeWidth="3" />
      <text x="12" y="16" fill="#C084FC" fontSize="9" fontWeight="700">
        ECHO (YOUR PAST RUN)
      </text>
      <text x="12" y="104" fill="#67E8F9" fontSize="9" fontWeight="700">
        YOU (USE COVER WALLS)
      </text>
    </svg>
  );
}

export function EchoHeistOverlays({
  vault,
  isFullscreen,
  fullscreenSupported,
  onToggleFullscreen,
  onStartMode,
  onRestartRun,
  onUsePowerUp,
}: EchoHeistOverlaysProps) {
  const screen = useEchoHeistStore((s) => s.screen);
  const modal = useEchoHeistStore((s) => s.modal);
  const mode = useEchoHeistStore((s) => s.mode);
  const hud = useEchoHeistStore((s) => s.hud);
  const saveData = useEchoHeistStore((s) => s.saveData);
  const slowMoEnabled = useEchoHeistStore((s) => s.slowMoEnabled);
  const showEchoPaths = useEchoHeistStore((s) => s.showEchoPaths);
  const tutorialStep = useEchoHeistStore((s) => s.tutorialStep);
  const comboBanner = useEchoHeistStore((s) => s.comboBanner);
  const activeCaption = useEchoHeistStore((s) => s.activeCaption);
  const stuckHintKey = useEchoHeistStore((s) => s.stuckHintKey);
  const catchAnalysis = useEchoHeistStore((s) => s.catchAnalysis);
  const lastWinBreakdown = useEchoHeistStore((s) => s.lastWinBreakdown);
  const isNewBest = useEchoHeistStore((s) => s.isNewBest);
  const autoReducedQuality = useEchoHeistStore((s) => s.autoReducedQuality);

  const setScreen = useEchoHeistStore((s) => s.setScreen);
  const setModal = useEchoHeistStore((s) => s.setModal);
  const updateSettings = useEchoHeistStore((s) => s.updateSettings);
  const toggleSlowMo = useEchoHeistStore((s) => s.toggleSlowMo);
  const toggleShowEchoPaths = useEchoHeistStore((s) => s.toggleShowEchoPaths);
  const completeTutorial = useEchoHeistStore((s) => s.completeTutorial);

  const [copied, setCopied] = useState(false);
  const [displayWinScore, setDisplayWinScore] = useState(0);

  const panelRef = useRef<HTMLDivElement>(null);
  const lootPillRef = useRef<HTMLDivElement>(null);
  const comboRef = useRef<HTMLDivElement>(null);

  const settings = saveData.settings;
  const todayKey = getLocalDateKey();
  const dailyBestToday = saveData.dailyBest[todayKey] ?? 0;

  // GSAP smooth screen entrance animations (respects reducedMotion!)
  useEffect(() => {
    if (!panelRef.current || settings.reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        panelRef.current,
        { opacity: 0, y: 14, scale: 0.98 },
        { opacity: 1, y: 0, scale: 1, duration: 0.28, ease: "power2.out" }
      );
    });
    return () => ctx.revert();
  }, [screen, modal, settings.reducedMotion]);

  // Loot counter pop animation
  useEffect(() => {
    if (!lootPillRef.current || settings.reducedMotion || hud.lootCollected === 0)
      return;
    gsap.fromTo(
      lootPillRef.current,
      { scale: 1.22 },
      { scale: 1, duration: 0.24, ease: "back.out(2)" }
    );
  }, [hud.lootCollected, settings.reducedMotion]);

  // Combo banner pop animation
  useEffect(() => {
    if (!comboRef.current || !comboBanner || settings.reducedMotion) return;
    gsap.fromTo(
      comboRef.current,
      { opacity: 0, y: 12, scale: 0.88 },
      { opacity: 1, y: 0, scale: 1, duration: 0.22, ease: "back.out(1.8)" }
    );
  }, [comboBanner, settings.reducedMotion]);

  // Animated score tick-up on round victory
  useEffect(() => {
    if (screen !== "round_win" || !lastWinBreakdown) return;
    const target = lastWinBreakdown.totalScore;
    if (settings.reducedMotion) {
      const id = window.requestAnimationFrame(() => setDisplayWinScore(target));
      return () => window.cancelAnimationFrame(id);
    }
    const obj = { val: Math.max(0, target - 450) };
    const tween = gsap.to(obj, {
      val: target,
      duration: 0.75,
      ease: "power2.out",
      onUpdate: () => setDisplayWinScore(Math.round(obj.val)),
    });
    return () => {
      tween.kill();
    };
  }, [screen, lastWinBreakdown, settings.reducedMotion]);

  const handleCopyShare = async () => {
    const url =
      typeof window !== "undefined"
        ? window.location.href
        : "https://playgrid.games/games/echo-heist";
    const text = formatShareResult({
      round: hud.round,
      score: hud.score.totalScore,
      mode,
      url,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  // Compute screen-edge danger vignette direction
  const dangerOp =
    screen === "playing" && hud.dangerProximity > 0.28
      ? Math.min(0.75, (hud.dangerProximity - 0.28) * 1.1)
      : 0;
  const edgeDirX = Math.cos(hud.dangerAngle);
  const edgeDirY = Math.sin(hud.dangerAngle);

  const tutorialTitleKey = `tutorial.step${tutorialStep}.title` as I18nKey;
  const tutorialBodyKey = `tutorial.step${tutorialStep}.body` as I18nKey;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden text-slate-100"
      style={{
        fontSize: `${settings.uiScale * 100}%`,
      }}
    >
      {/* Directional Edge Danger Pulse Indicator */}
      {dangerOp > 0.02 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-150"
          style={{
            opacity: dangerOp,
            boxShadow: `inset ${-edgeDirX * 26}px ${-edgeDirY * 26}px 38px rgba(239, 68, 68, 0.72)`,
          }}
        />
      )}

      {/* TOP COMPACT HUD (Always visible during gameplay) */}
      {screen !== "menu" && (
        <header
          aria-label="Game status HUD"
          className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-slate-950/90 via-slate-950/55 to-transparent px-3 py-2.5 sm:px-4"
        >
          {/* Left Metrics: Round, Loot, Gadget, Timer */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-slate-950/80 px-2.5 py-1 text-xs font-bold tracking-wide text-cyan-200">
              <span>
                {t("hud.round")} {hud.round}
              </span>
              <span className="text-[10px] font-medium uppercase text-slate-400">
                · {t(`mode.${mode}` as I18nKey)}
              </span>
            </div>

            <div
              ref={lootPillRef}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums ${
                hud.exitUnlocked
                  ? "border-emerald-400/70 bg-emerald-950/80 text-emerald-200"
                  : "border-amber-400/45 bg-slate-950/80 text-amber-300"
              }`}
            >
              <Gem className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {hud.exitUnlocked
                  ? t("hud.exitOpen")
                  : `${hud.lootCollected}/${hud.lootTotal}`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                echoHeistAudio.unlock();
                onUsePowerUp();
              }}
              disabled={!hud.heldPowerUp || screen !== "playing"}
              title="Press Space or E to activate gadget"
              aria-label={`Held gadget: ${getPowerUpLabel(hud.heldPowerUp)}`}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                hud.heldPowerUp
                  ? "border-purple-400/60 bg-purple-950/75 text-purple-100 hover:bg-purple-900/80"
                  : "border-slate-700/70 bg-slate-950/70 text-slate-400"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{getPowerUpLabel(hud.heldPowerUp)}</span>
              {hud.heldPowerUp && (
                <kbd className="hidden rounded bg-slate-900 px-1 text-[10px] text-slate-300 sm:inline">
                  Space
                </kbd>
              )}
            </button>

            <div
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums ${
                hud.timerUnderPressure
                  ? "animate-pulse border-red-500/70 bg-red-950/80 text-red-200"
                  : "border-slate-700/70 bg-slate-950/80 text-slate-200"
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{hud.timerText}</span>
            </div>

            <div className="hidden items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-950/80 px-2.5 py-1 text-xs font-bold tabular-nums text-white md:flex">
              <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>{hud.score.totalScore.toLocaleString()}</span>
            </div>

            {hud.dangerProximity > 0.45 && screen === "playing" && (
              <div className="flex animate-pulse items-center gap-1 rounded-lg border border-red-500/70 bg-red-950/85 px-2 py-1 text-[11px] font-bold text-red-200">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("hud.dangerAlert")}</span>
              </div>
            )}
          </div>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-1.5">
            {mode === "practice" && (
              <>
                <button
                  type="button"
                  onClick={toggleSlowMo}
                  aria-pressed={slowMoEnabled}
                  className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold ${
                    slowMoEnabled
                      ? "border-cyan-400 bg-cyan-950/80 text-cyan-200"
                      : "border-slate-700 bg-slate-950/80 text-slate-300 hover:bg-slate-900"
                  }`}
                >
                  <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t("hud.slowMo")}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleShowEchoPaths}
                  aria-pressed={showEchoPaths}
                  className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold ${
                    showEchoPaths
                      ? "border-purple-400 bg-purple-950/80 text-purple-200"
                      : "border-slate-700 bg-slate-950/80 text-slate-300 hover:bg-slate-900"
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t("hud.echoPaths")}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() =>
                updateSettings({ fixedMapCamera: !settings.fixedMapCamera })
              }
              aria-label={
                settings.fixedMapCamera
                  ? "Switch to follow camera"
                  : "Switch to full-map camera"
              }
              title={
                settings.fixedMapCamera ? t("hud.cameraMap") : t("hud.cameraFollow")
              }
              className="flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-slate-950/80 px-2 text-xs font-medium text-slate-200 hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">
                {settings.fixedMapCamera
                  ? t("hud.cameraMap")
                  : t("hud.cameraFollow")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ muted: !settings.muted })}
              aria-label={settings.muted ? t("hud.unmute") : t("hud.mute")}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-950/80 text-slate-200 hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {settings.muted ? (
                <VolumeX className="h-4 w-4 text-rose-400" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              )}
            </button>

            {fullscreenSupported && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-950/80 text-slate-200 hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setScreen(screen === "paused" ? "playing" : "paused")
              }
              aria-label={t("hud.pause")}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-950/80 text-slate-200 hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Pause className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>
      )}

      {/* Active Power-Up Countdown Pill (Smoke / Decoy) */}
      {(hud.smokeRemainingSec > 0 || hud.decoyRemainingSec > 0) &&
        screen === "playing" && (
          <div className="mx-auto mt-1 flex w-fit items-center gap-2 rounded-full border border-cyan-400/50 bg-slate-950/85 px-3 py-1 text-xs font-bold text-cyan-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {hud.smokeRemainingSec > 0 && (
              <span>Smoke Blind: {hud.smokeRemainingSec.toFixed(1)}s</span>
            )}
            {hud.decoyRemainingSec > 0 && (
              <span>Holo Decoy: {hud.decoyRemainingSec.toFixed(1)}s</span>
            )}
          </div>
        )}

      {/* Combo Text Pop */}
      {comboBanner && screen === "playing" && (
        <div
          key={comboBanner.id}
          ref={comboRef}
          className="mx-auto mt-2 w-fit rounded-full border border-amber-400/60 bg-amber-950/85 px-3.5 py-1 text-xs font-extrabold tracking-wider text-amber-200 shadow-lg"
        >
          {t(comboBanner.labelKey)}
        </div>
      )}

      {/* Contextual 15-second Stuck Hint */}
      {stuckHintKey && screen === "playing" && (
        <div
          role="status"
          className="mx-auto mt-2 max-w-md rounded-lg border border-cyan-400/50 bg-slate-950/90 px-3.5 py-2 text-center text-xs text-cyan-100 shadow-lg"
        >
          {t(stuckHintKey)}
        </div>
      )}

      {/* Visual Audio Captions Bar */}
      {settings.audioCaptions && activeCaption && (
        <div
          role="status"
          aria-live="polite"
          className="absolute bottom-20 left-1/2 -translate-x-1/2 rounded-md border border-slate-600/80 bg-slate-950/90 px-3 py-1 text-xs font-medium text-slate-200 lg:bottom-4"
        >
          {activeCaption}
        </div>
      )}

      {/* INTERACTIVE 5-STEP TUTORIAL BANNER */}
      {mode === "tutorial" &&
        (screen === "playing" || screen === "round_intro") && (
          <aside
            aria-label="Interactive tutorial instructions"
            className="pointer-events-auto absolute bottom-36 left-1/2 z-20 w-[92%] max-w-md -translate-x-1/2 rounded-xl border border-amber-400/60 bg-slate-950/92 p-3.5 shadow-2xl backdrop-blur-sm lg:bottom-5"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                {t(tutorialTitleKey)}
              </span>
              <button
                type="button"
                onClick={() => {
                  completeTutorial();
                  onStartMode("endless");
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <SkipForward className="h-3 w-3" aria-hidden="true" />
                {t("tutorial.skip")}
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">
              {t(tutorialBodyKey)}
            </p>
            <div className="mt-2.5 flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((step) => (
                <span
                  key={step}
                  className={`h-1.5 flex-1 rounded-full ${
                    step <= tutorialStep ? "bg-amber-400" : "bg-slate-700"
                  }`}
                />
              ))}
            </div>
          </aside>
        )}

      {/* CINEMATIC "MEET YOUR ECHO" BANNER */}
      {screen === "round_intro" && (
        <div
          ref={panelRef}
          className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center"
        >
          <div className="mx-auto w-fit rounded-2xl border border-purple-400/60 bg-slate-950/88 px-6 py-4 shadow-[0_0_45px_rgba(168,85,247,0.35)] backdrop-blur-xs">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-purple-300">
              Round {hud.round} · {hud.echoCount} Active{" "}
              {hud.echoCount === 1 ? "Echo" : "Echoes"}
            </p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">
              {t("banner.meetEcho")}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {t("banner.meetEchoSub")}
            </p>
          </div>
        </div>
      )}

      {/* ROUND WIN SCORE TICK-UP BANNER */}
      {screen === "round_win" && lastWinBreakdown && (
        <div
          ref={panelRef}
          className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center"
        >
          <div className="mx-auto w-fit rounded-2xl border border-emerald-400/65 bg-slate-950/90 px-7 py-5 shadow-[0_0_45px_rgba(34,197,94,0.35)] backdrop-blur-xs">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
              {t("banner.vaultCleared")}
            </p>
            <p className="mt-1 text-3xl font-black tabular-nums text-white">
              {displayWinScore.toLocaleString()} pts
            </p>
            <p className="mt-1 text-xs text-slate-300">{t("banner.nextRound")}</p>
          </div>
        </div>
      )}

      {/* TUTORIAL COMPLETED MODAL */}
      {screen === "tutorial_complete" && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
          <div
            ref={panelRef}
            className="w-full max-w-md rounded-2xl border border-emerald-400/50 bg-[#0B1224] p-6 text-center shadow-2xl"
          >
            <Award className="mx-auto h-10 w-10 text-emerald-400" />
            <h2 className="mt-3 text-xl font-bold text-white">
              {t("tutorial.done.title")}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {t("tutorial.done.body")}
            </p>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => onStartMode("endless")}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400"
              >
                <Play className="h-4 w-4 fill-current" />
                {t("tutorial.done.cta")}
              </button>
              <button
                type="button"
                onClick={() => setScreen("menu")}
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                {t("menu.mainMenu")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {screen === "paused" && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Game paused"
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0B1224] p-6 shadow-2xl"
          >
            <h2 className="text-center text-xl font-bold text-white">
              Heist Paused
            </h2>
            <p className="mt-1 text-center text-xs text-slate-400">
              Round {hud.round} · {hud.score.totalScore.toLocaleString()} pts
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setScreen("playing")}
                className="flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400"
              >
                <Play className="h-4 w-4 fill-current" />
                {t("menu.resume")}
              </button>
              <button
                type="button"
                onClick={onRestartRun}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" />
                {t("menu.restart")}
              </button>
              <button
                type="button"
                onClick={() => setModal("settings")}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                <Settings className="h-4 w-4" />
                {t("menu.settings")}
              </button>
              <button
                type="button"
                onClick={() => setScreen("menu")}
                className="rounded-xl border border-slate-800 px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white"
              >
                {t("menu.mainMenu")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER SCREEN (With Catch Replay + Plain-Language Hint + Share Result) */}
      {screen === "caught" && catchAnalysis && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center overflow-y-auto bg-slate-950/82 p-3 sm:p-5 backdrop-blur-xs">
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Game over summary"
            className="my-auto w-full max-w-lg rounded-2xl border border-red-500/45 bg-[#0B1224] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-red-400">
                  {catchAnalysis.reason === "touch"
                    ? t("banner.caughtTouch")
                    : t("banner.caught")}
                </p>
                <h2 className="mt-0.5 text-xl font-black text-white">
                  Caught by Echo #{catchAnalysis.echoNumber} (Round{" "}
                  {catchAnalysis.echoBornRound})
                </h2>
              </div>
              {isNewBest && (
                <span className="rounded-full border border-amber-400/60 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                  {t("gameover.newBest")}
                </span>
              )}
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {t("gameover.replayLabel")}
                </p>
                <CatchReplayMiniCanvas
                  vault={vault}
                  analysis={catchAnalysis}
                  reducedMotion={settings.reducedMotion}
                />
              </div>

              <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Final Score</span>
                    <span className="font-black text-white tabular-nums">
                      {hud.score.totalScore.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Loot ({hud.score.lootScore / 100}×100)</span>
                    <span className="text-amber-300 tabular-nums">
                      +{hud.score.lootScore}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Rounds Survived</span>
                    <span className="text-emerald-300 tabular-nums">
                      +{hud.score.roundsScore}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Time + No-Gadget</span>
                    <span className="text-cyan-300 tabular-nums">
                      +{hud.score.timeBonus + hud.score.noPowerUpBonus}
                    </span>
                  </div>
                </div>

                {hud.mostDangerousEcho && (
                  <div className="border-t border-slate-800 pt-2">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                      <Flame className="h-3 w-3" aria-hidden="true" />
                      {t("banner.mostDangerous")}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-white">
                      Echo #{hud.mostDangerousEcho.echoNumber} ·{" "}
                      {hud.mostDangerousEcho.colorName} (R
                      {hud.mostDangerousEcho.bornRound})
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Plain-Language Tactical Hint */}
            <div className="mt-3 rounded-lg border border-cyan-500/35 bg-cyan-950/40 px-3 py-2 text-xs text-cyan-100">
              <strong className="font-semibold text-cyan-300">Tip: </strong>
              {t(catchAnalysis.hintKey)}
            </div>

            {/* One-Tap Retry + Copy Result + Menu */}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onRestartRun}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <RotateCcw className="h-4 w-4" />
                {t("gameover.retry")}
              </button>
              <button
                type="button"
                onClick={handleCopyShare}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-100 hover:bg-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" />
                    {t("gameover.copied")}
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    {t("gameover.copyResult")}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setScreen("menu")}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                {t("menu.mainMenu")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN MENU OVERLAY */}
      {screen === "menu" && !modal && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center overflow-y-auto bg-slate-950/72 p-4 backdrop-blur-[2px]">
          <div
            ref={panelRef}
            className="my-auto w-full max-w-md rounded-2xl border border-cyan-400/35 bg-[#0B1224]/95 p-6 shadow-[0_0_60px_rgba(6,182,212,0.18)]"
          >
            <div className="text-center">
              <span className="inline-block rounded-full border border-cyan-400/40 bg-cyan-950/70 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                Solo 3D Stealth Arcade
              </span>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-white">
                {t("game.title")}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {t("game.subtitle")}
              </p>
            </div>

            {saveData.bestScore > 0 && (
              <div className="mt-4 flex items-center justify-center gap-4 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
                <span className="text-slate-400">
                  Best:{" "}
                  <strong className="text-amber-300 tabular-nums">
                    {saveData.bestScore.toLocaleString()}
                  </strong>
                </span>
                <span className="text-slate-600">|</span>
                <span className="text-slate-400">
                  Best Round:{" "}
                  <strong className="text-cyan-300 tabular-nums">
                    {saveData.bestRound}
                  </strong>
                </span>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onStartMode(saveData.tutorialCompleted ? "endless" : "tutorial")
                }
                className="flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-[0_0_25px_rgba(6,182,212,0.35)] transition-colors hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200"
              >
                <Play className="h-4 w-4 fill-current" />
                {saveData.tutorialCompleted
                  ? t("menu.playEndless")
                  : `${t("menu.playEndless")} (Includes 60s Tutorial)`}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onStartMode("daily")}
                  className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-amber-400/40 bg-amber-950/35 px-3 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-950/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {t("menu.dailyVault")}
                  </span>
                  <span className="text-[10px] font-normal text-amber-300/80">
                    {dailyBestToday > 0
                      ? `Today: ${dailyBestToday.toLocaleString()}`
                      : todayKey}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onStartMode("practice")}
                  className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-purple-400/40 bg-purple-950/35 px-3 py-2.5 text-xs font-bold text-purple-200 hover:bg-purple-950/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Gauge className="h-3.5 w-3.5" />
                    {t("menu.practice")}
                  </span>
                  <span className="text-[10px] font-normal text-purple-300/80">
                    Slow-Mo + Paths
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModal("how-to-play")}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <BookOpen className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Guide</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModal("scores")}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <Trophy className="h-3.5 w-3.5 text-amber-300" />
                  <span>Scores</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModal("settings")}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-300" />
                  <span>Settings</span>
                </button>
              </div>

              {!saveData.tutorialCompleted && (
                <button
                  type="button"
                  onClick={() => onStartMode("endless")}
                  className="text-center text-[11px] font-medium text-slate-400 hover:text-cyan-300"
                >
                  Skip tutorial and jump straight into Endless →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODALS: HOW TO PLAY / SETTINGS / MY BEST SCORES */}
      {modal && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-slate-950/82 p-4 backdrop-blur-xs">
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={modal}
            className="my-auto w-full max-w-md rounded-2xl border border-slate-700 bg-[#0B1224] p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {modal === "how-to-play"
                  ? t("menu.howToPlay")
                  : modal === "settings"
                    ? t("menu.settings")
                    : t("menu.bestScores")}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModal(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modal === "how-to-play" && (
              <div className="space-y-3 text-xs text-slate-300">
                <HowToPlayMiniDemo />
                <ul className="space-y-2">
                  <li className="flex gap-2">
                    <Gem className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      <strong className="text-white">Steal All Loot:</strong>{" "}
                      Grab every glowing amber gem to unlock the green exit portal.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" />
                    <span>
                      <strong className="text-white">Face Your Past Runs:</strong>{" "}
                      Each round spawns a neon Echo replaying your exact previous
                      path (up to 6 active). Cover walls block their vision cones!
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                    <span>
                      <strong className="text-white">Vault Gadgets (Space/E):</strong>{" "}
                      Smoke Bomb blinds all Echoes 3s · Holo Decoy attracts cones
                      4s · Phase Step dashes through one thin cover wall.
                    </span>
                  </li>
                </ul>
                <button
                  type="button"
                  onClick={() => onStartMode("tutorial")}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                >
                  <GraduationCap className="h-4 w-4" />
                  Launch Interactive 5-Step Tutorial
                </button>
              </div>
            )}

            {modal === "settings" && (
              <div className="space-y-3 text-xs text-slate-200">
                <label className="flex items-center justify-between gap-2">
                  <span>{t("settings.sound")}</span>
                  <input
                    type="checkbox"
                    checked={!settings.muted}
                    onChange={(e) =>
                      updateSettings({ muted: !e.target.checked })
                    }
                    className="h-4 w-4 accent-cyan-400"
                  />
                </label>

                <label className="flex items-center justify-between gap-3">
                  <span>{t("settings.volume")}</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.volume}
                    onChange={(e) =>
                      updateSettings({ volume: Number(e.target.value) })
                    }
                    className="w-36 accent-cyan-400"
                  />
                </label>

                <div className="flex items-center justify-between gap-2">
                  <span>
                    {t("settings.quality")}
                    {autoReducedQuality && settings.quality === "auto"
                      ? " (Auto-Low)"
                      : ""}
                  </span>
                  <select
                    aria-label="3D graphics quality"
                    value={settings.quality}
                    onChange={(e) =>
                      updateSettings({
                        quality: e.target.value as QualityPreset,
                      })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                  >
                    <option value="auto">Auto (Target 60 FPS)</option>
                    <option value="high">High (Bloom + Dust)</option>
                    <option value="low">Performance (Mobile)</option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span>{t("settings.uiScale")}</span>
                  <select
                    aria-label="HUD text scale"
                    value={String(settings.uiScale)}
                    onChange={(e) =>
                      updateSettings({
                        uiScale: Number(e.target.value) as UiScaleOption,
                      })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                  >
                    <option value="0.9">Compact (90%)</option>
                    <option value="1">Standard (100%)</option>
                    <option value="1.15">Large (115%)</option>
                  </select>
                </div>

                <label className="flex items-center justify-between gap-2">
                  <span>{t("settings.colorBlind")}</span>
                  <input
                    type="checkbox"
                    checked={settings.colorBlindMode}
                    onChange={(e) =>
                      updateSettings({ colorBlindMode: e.target.checked })
                    }
                    className="h-4 w-4 accent-cyan-400"
                  />
                </label>

                <label className="flex items-center justify-between gap-2">
                  <span>{t("settings.reducedMotion")}</span>
                  <input
                    type="checkbox"
                    checked={settings.reducedMotion}
                    onChange={(e) =>
                      updateSettings({ reducedMotion: e.target.checked })
                    }
                    className="h-4 w-4 accent-cyan-400"
                  />
                </label>

                <label className="flex items-center justify-between gap-2">
                  <span>{t("settings.captions")}</span>
                  <input
                    type="checkbox"
                    checked={settings.audioCaptions}
                    onChange={(e) =>
                      updateSettings({ audioCaptions: e.target.checked })
                    }
                    className="h-4 w-4 accent-cyan-400"
                  />
                </label>

                <label className="flex items-center justify-between gap-2">
                  <span>{t("settings.camera")}</span>
                  <input
                    type="checkbox"
                    checked={settings.fixedMapCamera}
                    onChange={(e) =>
                      updateSettings({ fixedMapCamera: e.target.checked })
                    }
                    className="h-4 w-4 accent-cyan-400"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => onStartMode("tutorial")}
                  className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-slate-800"
                >
                  {t("settings.replayTutorial")}
                </button>
              </div>
            )}

            {modal === "scores" && (
              <div className="space-y-3 text-xs">
                {saveData.topScores.length === 0 ? (
                  <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-center text-slate-400">
                    No local runs recorded yet. Complete a heist to claim your
                    first spot on the Top 10!
                  </p>
                ) : (
                  <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-800">
                    <table className="w-full text-left">
                      <thead className="bg-slate-900/90 text-[10px] uppercase text-slate-400">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Score</th>
                          <th className="px-3 py-2">Round</th>
                          <th className="px-3 py-2">Mode</th>
                          <th className="px-3 py-2">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80 text-slate-200">
                        {saveData.topScores.map((entry, idx) => (
                          <tr key={entry.id}>
                            <td className="px-3 py-2 font-bold text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2 font-bold text-amber-300 tabular-nums">
                              {entry.score.toLocaleString()}
                            </td>
                            <td className="px-3 py-2 tabular-nums">
                              R{entry.round}
                            </td>
                            <td className="px-3 py-2 capitalize">
                              {entry.mode}
                            </td>
                            <td className="px-3 py-2 text-slate-400">
                              {entry.date}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
