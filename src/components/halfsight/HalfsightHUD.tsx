"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Check,
  Compass,
  Copy,
  Eye,
  Heart,
  HelpCircle,
  Infinity as InfinityIcon,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Settings,
  Shield,
  Skull,
  Star,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  CAMPAIGN_ENTRIES,
  formatDurationMMSS,
  getDailySeedInfo,
  QUICK_CHAT_PHRASES,
  selectBiomeForLevel,
  TUTORIAL_LEVELS,
  type PingKind,
} from "@/lib/halfsight/core";
import { halfsightAudio } from "@/lib/halfsight/audio";
import {
  FLICKER_MAX_CHARGES,
  useHalfsightStore,
} from "@/lib/halfsight/store";
import type { HalfsightQuality } from "@/lib/halfsight/storage";

interface HalfsightHUDProps {
  playerPosRef: React.MutableRefObject<{ x: number; y: number; z: number; yaw: number }>;
  fps: number | null;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onToggleFullscreen: () => void;
  onSwapLens: () => void;
  onSendPing: (kind: PingKind) => void;
  onSendQuickChat: (phraseId: number) => void;
  onMpNextRound: () => void;
  onMpRetry: () => void;
  onMpLeave: () => void;
}

const PING_OPTIONS: Array<{ kind: PingKind; label: string; color: string }> = [
  { kind: "go", label: "Go", color: "border-emerald-400 bg-emerald-500/20 text-emerald-200" },
  { kind: "wait", label: "Wait", color: "border-amber-400 bg-amber-500/20 text-amber-200" },
  { kind: "danger", label: "Danger Here", color: "border-red-400 bg-red-500/20 text-red-200" },
  { kind: "wall", label: "Wall Here", color: "border-sky-400 bg-sky-500/20 text-sky-200" },
  { kind: "look", label: "Look Here", color: "border-purple-400 bg-purple-500/20 text-purple-200" },
  { kind: "safe", label: "Safe Here", color: "border-green-400 bg-green-500/20 text-green-200" },
];

export function HalfsightHUD({
  playerPosRef,
  fps,
  isFullscreen,
  fullscreenSupported,
  onToggleFullscreen,
  onSwapLens,
  onSendPing,
  onSendQuickChat,
  onMpNextRound,
  onMpRetry,
  onMpLeave,
}: HalfsightHUDProps) {
  const screen = useHalfsightStore((s) => s.screen);
  const mode = useHalfsightStore((s) => s.mode);
  const level = useHalfsightStore((s) => s.level);
  const lens = useHalfsightStore((s) => s.lens);
  const flickerCharges = useHalfsightStore((s) => s.flickerCharges);
  const blinkRemaining = useHalfsightStore((s) => s.blinkRemaining);
  const swapTransition = useHalfsightStore((s) => s.swapTransition);
  const elapsedSec = useHalfsightStore((s) => s.elapsedSec);
  const deaths = useHalfsightStore((s) => s.deaths);
  const activeCheckpointIndex = useHalfsightStore((s) => s.activeCheckpointIndex);
  const toastText = useHalfsightStore((s) => s.toastText);
  const deathOverlaySec = useHalfsightStore((s) => s.deathOverlaySec);
  const result = useHalfsightStore((s) => s.result);
  const shareString = useHalfsightStore((s) => s.shareString);
  const pingWheelOpen = useHalfsightStore((s) => s.pingWheelOpen);
  const chatToasts = useHalfsightStore((s) => s.chatToasts);
  const mpRoom = useHalfsightStore((s) => s.mpRoom);
  const mpPlayerId = useHalfsightStore((s) => s.mpPlayerId);
  const save = useHalfsightStore((s) => s.save);

  const setScreen = useHalfsightStore((s) => s.setScreen);
  const openSettings = useHalfsightStore((s) => s.openSettings);
  const openHowTo = useHalfsightStore((s) => s.openHowTo);
  const closeModal = useHalfsightStore((s) => s.closeModal);
  const updateSettings = useHalfsightStore((s) => s.updateSettings);
  const startTutorial = useHalfsightStore((s) => s.startTutorial);
  const startCampaignLevel = useHalfsightStore((s) => s.startCampaignLevel);
  const startEndless = useHalfsightStore((s) => s.startEndless);
  const startDaily = useHalfsightStore((s) => s.startDaily);
  const restartSoloLevel = useHalfsightStore((s) => s.restartSoloLevel);
  const nextSoloLevel = useHalfsightStore((s) => s.nextSoloLevel);
  const setPingWheelOpen = useHalfsightStore((s) => s.setPingWheelOpen);

  const [copiedShare, setCopiedShare] = useState(false);
  const [compassDeg, setCompassDeg] = useState(0);
  const [quickChatOpen, setQuickChatOpen] = useState(false);

  const isMp = mode === "coop" || mode === "versus";
  const isHost = Boolean(mpRoom && mpPlayerId && mpRoom.hostPlayerId === mpPlayerId);
  const meMp = mpRoom?.players.find((p) => p.playerId === mpPlayerId);
  const dailyInfo = getDailySeedInfo();
  const dailyBest = save.dailyBests[dailyInfo.dateKey];
  const biome = selectBiomeForLevel(level);

  // Update mini compass arrow pointing toward Exit at ~10 Hz
  useEffect(() => {
    if (screen !== "playing") return;
    const id = window.setInterval(() => {
      const p = playerPosRef.current;
      const dx = level.exit.x - p.x;
      const dz = level.exit.z - p.z;
      const worldAngle = Math.atan2(dx, -dz);
      const rel = ((worldAngle + p.yaw) * 180) / Math.PI;
      setCompassDeg(rel);
    }, 100);
    return () => window.clearInterval(id);
  }, [screen, level.exit.x, level.exit.z, playerPosRef]);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between overflow-hidden select-none">
      {/* 0.5s Near-Black Blink overlay on Solo lens swap */}
      {screen === "playing" && blinkRemaining > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-black transition-opacity duration-75"
          style={{
            opacity: Math.min(0.92, (blinkRemaining / 0.5) * 0.96),
          }}
        />
      )}

      {/* Cinematic Radial + Scanline Dissolve Transition on Lens Swap */}
      {screen === "playing" &&
        swapTransition > 0 &&
        !save.settings.reducedMotion &&
        !save.settings.reduceEffects && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10"
              style={{
                background:
                  lens === "oracle"
                    ? `radial-gradient(circle at center, transparent ${(1 - swapTransition) * 85}%, rgba(239,68,68,0.42) ${(1 - swapTransition) * 100 + 12}%, transparent 100%)`
                    : `radial-gradient(circle at center, transparent ${(1 - swapTransition) * 85}%, rgba(56,189,248,0.42) ${(1 - swapTransition) * 100 + 12}%, transparent 100%)`,
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 z-10 h-20"
              style={{
                top: `${(1 - swapTransition) * 100}%`,
                background:
                  lens === "oracle"
                    ? "linear-gradient(to bottom, transparent, rgba(251,146,60,0.55), transparent)"
                    : "linear-gradient(to bottom, transparent, rgba(56,189,248,0.55), transparent)",
              }}
            />
          </>
        )}

      {/* Death flash overlay */}
      {screen === "playing" && (deathOverlaySec > 0 || (isMp && meMp && !meMp.alive)) && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-red-950/45 backdrop-blur-[1px]">
          <div className="flex items-center gap-2 rounded-2xl border border-red-400/50 bg-[#1B070C]/92 px-5 py-3 text-sm font-extrabold text-red-200 shadow-2xl">
            <Skull className="h-5 w-5 text-red-400" />
            <span>
              {isMp && meMp && !meMp.alive
                ? "Eliminated! Respawning at checkpoint..."
                : "Hit a hidden trap! Respawning..."}
            </span>
          </div>
        </div>
      )}

      {/* ===================== PLAYING HUD ===================== */}
      {screen === "playing" && (
        <>
          {/* Top Bar */}
          <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-[#060A16]/90 to-transparent px-3 py-2.5">
            <div className="flex items-center gap-2">
              {/* Lens Pill */}
              <div
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-black uppercase tracking-wider shadow ${
                  lens === "omniscient"
                    ? "border-fuchsia-400/60 bg-fuchsia-950/85 text-fuchsia-200"
                    : lens === "oracle"
                      ? "border-red-400/60 bg-red-950/85 text-red-200"
                      : "border-sky-400/60 bg-sky-950/85 text-sky-200"
                }`}
              >
                {lens === "oracle" ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
                ) : lens === "omniscient" ? (
                  <Eye className="h-3.5 w-3.5 text-fuchsia-300" />
                ) : (
                  <Shield className="h-3.5 w-3.5 text-sky-300" />
                )}
                <span>
                  {lens === "omniscient"
                    ? "Guide · All Sight"
                    : lens === "oracle"
                      ? "Oracle · Traps"
                      : "Architect · Walls"}
                </span>
              </div>

              <span className="hidden rounded-full border border-slate-700 bg-slate-950/80 px-2.5 py-1 text-xs font-bold text-slate-200 sm:inline">
                {level.name}
              </span>
              <span className="hidden rounded-full border border-sky-400/25 bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-sky-200/80 lg:inline">
                {biome.name}
              </span>
              {save.settings.showFps && fps !== null && (
                <span className="rounded-full border border-emerald-400/40 bg-emerald-950/80 px-2 py-0.5 font-mono text-[10px] font-black text-emerald-300">
                  {fps} FPS
                </span>
              )}

              {activeCheckpointIndex > 0 && (
                <span className="rounded-full border border-emerald-400/40 bg-emerald-950/80 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                  CP {activeCheckpointIndex}
                </span>
              )}
            </div>

            {/* Center Stats + Mini Exit Compass */}
            <div className="flex items-center gap-2">
              <div
                className="flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-slate-950/85 px-2.5 py-1 text-xs font-bold text-amber-200"
                title="Compass pointing toward Exit"
              >
                <Compass
                  className="h-3.5 w-3.5 text-amber-400 transition-transform duration-100"
                  style={{ transform: `rotate(${compassDeg}deg)` }}
                />
                <span>EXIT</span>
              </div>

              <div className="rounded-full border border-slate-700 bg-slate-950/85 px-3 py-1 font-mono text-xs font-extrabold text-white">
                {formatDurationMMSS(isMp && mpRoom ? mpRoom.elapsedSec : elapsedSec)}
              </div>

              {isMp && mpRoom ? (
                <div className="flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-950/80 px-2.5 py-1 text-xs font-extrabold text-rose-200">
                  <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
                  <span>
                    {mpRoom.teamLives}/{mpRoom.maxTeamLives}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1 rounded-full border border-slate-700 bg-slate-950/85 px-2.5 py-1 text-xs font-bold text-slate-300">
                  <Skull className="h-3.5 w-3.5 text-red-400" />
                  <span>{deaths}</span>
                </div>
              )}
            </div>

            {/* Top-right Controls */}
            <div className="flex items-center gap-1.5">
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
                  <Volume2 className="h-4 w-4 text-sky-300" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  halfsightAudio.play("click");
                  setScreen("paused");
                }}
                aria-label="Pause game"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-950/85 text-slate-200 hover:bg-slate-800"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Toast / Tutorial Hint */}
          {toastText && (
            <div className="mx-auto mt-1 max-w-lg px-3">
              <div className="rounded-xl border border-sky-400/30 bg-[#0B1328]/88 px-3.5 py-1.5 text-center text-xs font-semibold text-sky-100 shadow">
                {toastText}
              </div>
            </div>
          )}

          {/* Multiplayer Player List + Quick Chat Feed */}
          {isMp && mpRoom && (
            <div className="pointer-events-none absolute right-3 top-14 flex w-48 flex-col gap-1.5">
              {mpRoom.players.map((p) => (
                <div
                  key={p.playerId}
                  className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-950/80 px-2.5 py-1 text-[11px]"
                >
                  <span className="truncate font-bold text-white">
                    {p.nickname}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                      p.lens === "omniscient"
                        ? "bg-fuchsia-500/25 text-fuchsia-300"
                        : p.lens === "oracle"
                          ? "bg-red-500/25 text-red-300"
                          : "bg-sky-500/25 text-sky-300"
                    }`}
                  >
                    {mpRoom.mode === "versus" ? `${p.role} · ${p.score}` : p.lens}
                  </span>
                </div>
              ))}
              {chatToasts.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-amber-400/30 bg-slate-950/90 px-2 py-1 text-[11px] text-amber-100"
                >
                  <strong className="text-amber-300">{c.playerName}:</strong>{" "}
                  {c.text}
                </div>
              ))}
            </div>
          )}

          {/* Ping Wheel (Hold C or click Ping button) */}
          {pingWheelOpen && (
            <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/45 backdrop-blur-[1px]">
              <div className="w-72 rounded-2xl border border-sky-400/40 bg-[#0B1226]/95 p-4 shadow-2xl">
                <div className="mb-2.5 text-center text-xs font-extrabold uppercase tracking-wider text-sky-300">
                  {isMp && meMp?.role === "guide"
                    ? "Send Signal (Guide — You Can Lie!)"
                    : "Ping Wheel (World Marker · 5s)"}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PING_OPTIONS.map((opt) => (
                    <button
                      key={opt.kind}
                      type="button"
                      onClick={() => {
                        onSendPing(opt.kind);
                        setPingWheelOpen(false);
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-extrabold transition hover:brightness-125 ${opt.color}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setPingWheelOpen(false)}
                  className="mt-3 w-full rounded-lg bg-slate-800 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Multiplayer Countdown / Round End / Won / Failed Overlays */}
          {isMp && mpRoom && mpRoom.phase === "countdown" && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-950/55">
              <div className="text-center">
                <div className="text-xs font-bold uppercase tracking-widest text-sky-300">
                  {mpRoom.mode === "versus"
                    ? `Versus Round ${mpRoom.roundNumber}/${mpRoom.totalRounds}`
                    : "Co-op Expedition Starting"}
                </div>
                <div className="mt-1 text-6xl font-black text-white drop-shadow">
                  {mpRoom.countdownSeconds}
                </div>
              </div>
            </div>
          )}

          {isMp &&
            mpRoom &&
            (mpRoom.phase === "round-end" ||
              mpRoom.phase === "won" ||
              mpRoom.phase === "failed") && (
              <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
                <div className="w-full max-w-md rounded-2xl border border-sky-400/35 bg-[#0F172A] p-5 text-slate-100 shadow-2xl">
                  <h3 className="text-center text-xl font-black text-white">
                    {mpRoom.phase === "failed"
                      ? "Team Out of Lives"
                      : mpRoom.mode === "versus" && mpRoom.phase === "round-end"
                        ? `Round ${mpRoom.roundNumber} Complete`
                        : "Sector Escaped!"}
                  </h3>

                  {mpRoom.versusSummary && (
                    <div className="mt-3 space-y-2 rounded-xl border border-fuchsia-400/30 bg-fuchsia-950/30 p-3 text-xs">
                      <div className="font-extrabold text-fuchsia-200">
                        Guide: {mpRoom.versusSummary.guideName} · Lies Told:{" "}
                        {mpRoom.versusSummary.liesTold} · Traps From Lies:{" "}
                        {mpRoom.versusSummary.runnerDeathsFromLies}
                      </div>
                      <div className="text-slate-300">
                        Runners Escaped: {mpRoom.versusSummary.runnersEscaped} ·
                        Guide Delta:{" "}
                        {mpRoom.versusSummary.guidePointsDelta >= 0 ? "+" : ""}
                        {mpRoom.versusSummary.guidePointsDelta} pts
                      </div>
                      {mpRoom.versusSummary.events.length > 0 && (
                        <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-slate-300">
                          {mpRoom.versusSummary.events.map((ev, i) => (
                            <li key={i}>{ev}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className="mt-3 space-y-1.5">
                    {mpRoom.players.map((p) => (
                      <div
                        key={p.playerId}
                        className="flex items-center justify-between rounded-lg bg-slate-900 px-3 py-1.5 text-xs"
                      >
                        <span className="font-bold text-white">
                          {p.nickname} ({p.role.toUpperCase()})
                        </span>
                        <span className="font-mono text-amber-300">
                          {mpRoom.mode === "versus"
                            ? `${p.score} pts`
                            : `${p.deaths} deaths`}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {isHost && mpRoom.phase === "round-end" && (
                      <button
                        type="button"
                        onClick={onMpNextRound}
                        className="rounded-xl bg-gradient-to-r from-fuchsia-500 to-sky-500 px-4 py-2 text-xs font-black text-white"
                      >
                        Next Round (Rotate Guide)
                      </button>
                    )}
                    {isHost &&
                      (mpRoom.phase === "won" || mpRoom.phase === "failed") && (
                        <button
                          type="button"
                          onClick={onMpRetry}
                          className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950"
                        >
                          Play Again
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={onMpLeave}
                      className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-200"
                    >
                      Back to Menu
                    </button>
                  </div>
                </div>
              </div>
            )}

          {/* Bottom Bar: Flicker Meter (Solo) + Ping / Quick-Chat / Controls Hint */}
          <footer className="pointer-events-auto flex flex-wrap items-end justify-between gap-2 bg-gradient-to-t from-[#060A16]/92 to-transparent px-3 pb-3 pt-4">
            {/* Solo Flicker Charge Bar */}
            {!isMp && !level.lockedLens ? (
              <div className="flex items-center gap-2.5 rounded-xl border border-amber-400/35 bg-slate-950/90 px-3 py-2 shadow-lg">
                <button
                  type="button"
                  data-testid="hs-swap-lens-btn"
                  disabled={flickerCharges < 1}
                  onClick={onSwapLens}
                  className="rounded-lg bg-gradient-to-r from-sky-500 to-red-500 px-3 py-1.5 text-xs font-black text-white shadow hover:brightness-110 disabled:opacity-40"
                >
                  Swap Lens (Q)
                </button>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: FLICKER_MAX_CHARGES }).map((_, i) => {
                      const fill = Math.max(0, Math.min(1, flickerCharges - i));
                      return (
                        <div
                          key={i}
                          className="h-2.5 w-9 overflow-hidden rounded-full border border-amber-300/40 bg-slate-900"
                        >
                          <div
                            className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-100"
                            style={{ width: `${fill * 100}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <span className="text-[10px] font-bold text-amber-200/80">
                    Flicker Charges ({Math.floor(flickerCharges)}/3)
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-700/70 bg-slate-950/85 px-3 py-2 text-[11px] font-semibold text-slate-300">
                {level.lockedLens
                  ? `Tutorial Lens Locked: ${level.lockedLens.toUpperCase()}`
                  : isMp
                    ? `Assigned Lens: ${lens.toUpperCase()}`
                    : ""}
              </div>
            )}

            {/* Ping & Quick-Chat Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPingWheelOpen(!pingWheelOpen)}
                className="flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-slate-950/90 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-slate-800"
              >
                <Radio className="h-3.5 w-3.5 text-sky-400" />
                <span>Ping (C)</span>
              </button>

              {isMp && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setQuickChatOpen((o) => !o)}
                    className="rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
                  >
                    Quick Chat
                  </button>
                  {quickChatOpen && (
                    <div className="absolute bottom-11 right-0 z-30 w-52 rounded-xl border border-slate-700 bg-[#0F172A] p-1.5 shadow-2xl">
                      {QUICK_CHAT_PHRASES.map((phrase, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            onSendQuickChat(idx);
                            setQuickChatOpen(false);
                          }}
                          className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-slate-200 hover:bg-slate-800"
                        >
                          {phrase}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <span className="hidden rounded-xl border border-slate-800 bg-slate-950/80 px-2.5 py-2 text-[10px] font-semibold text-slate-400 md:inline">
                WASD Move · Drag Look · Shift Sprint · Space Jump · V Camera
              </span>
            </div>
          </footer>
        </>
      )}

      {/* ===================== MAIN MENU ===================== */}
      {screen === "menu" && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#070C1B]/88 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-sky-400/30 bg-[#0D1528]/95 p-6 text-slate-100 shadow-2xl">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sky-300">
                <Eye className="h-3.5 w-3.5" />
                <span>One World · Two Perspectives</span>
              </div>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">
                HALFSIGHT
              </h2>
              <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-300">
                Architect sees walls. Oracle sees traps. Both are always real. Swap lenses in Solo Flicker, tether together in Co-op, or deceive runners in Versus Misdirection.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                data-testid="hs-solo-btn"
                onClick={() => {
                  halfsightAudio.unlock();
                  halfsightAudio.play("click");
                  if (!save.tutorialCompleted) {
                    startTutorial(0);
                  } else {
                    setScreen("campaign");
                  }
                }}
                className="flex items-center justify-between rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 p-3.5 text-left text-white shadow-lg transition hover:brightness-110"
              >
                <div>
                  <div className="text-sm font-black">Solo · Flicker</div>
                  <div className="text-[11px] text-sky-100/90">
                    12 Campaign levels + Endless
                  </div>
                </div>
                <Play className="h-5 w-5 shrink-0" />
              </button>

              <button
                type="button"
                data-testid="hs-daily-btn"
                onClick={() => {
                  halfsightAudio.unlock();
                  halfsightAudio.play("click");
                  startDaily();
                }}
                className="flex items-center justify-between rounded-xl border border-amber-400/50 bg-amber-500/15 p-3.5 text-left text-amber-100 transition hover:bg-amber-500/25"
              >
                <div>
                  <div className="text-sm font-black text-amber-300">
                    Daily Challenge ({dailyInfo.dateKey})
                  </div>
                  <div className="text-[11px] text-amber-100/80">
                    {dailyBest
                      ? `Best: ${formatDurationMMSS(dailyBest.timeSec)} · ${dailyBest.deaths} deaths`
                      : "Same UTC maze for everyone today"}
                  </div>
                </div>
                <Calendar className="h-5 w-5 shrink-0 text-amber-400" />
              </button>

              <button
                type="button"
                data-testid="hs-mp-btn"
                onClick={() => {
                  halfsightAudio.unlock();
                  halfsightAudio.play("click");
                  setScreen("lobby");
                }}
                className="flex items-center justify-between rounded-xl border border-fuchsia-400/45 bg-fuchsia-500/15 p-3.5 text-left text-fuchsia-100 transition hover:bg-fuchsia-500/25"
              >
                <div>
                  <div className="text-sm font-black text-fuchsia-300">
                    Co-op &amp; Versus Online
                  </div>
                  <div className="text-[11px] text-fuchsia-100/80">
                    2–4p Rope Co-op · 2–6p Misdirection
                  </div>
                </div>
                <Users className="h-5 w-5 shrink-0 text-fuchsia-300" />
              </button>

              <button
                type="button"
                data-testid="hs-tutorial-btn"
                onClick={() => {
                  halfsightAudio.unlock();
                  halfsightAudio.play("click");
                  startTutorial(0);
                }}
                className="flex items-center justify-between rounded-xl border border-emerald-400/40 bg-emerald-500/15 p-3.5 text-left text-emerald-100 transition hover:bg-emerald-500/25"
              >
                <div>
                  <div className="text-sm font-black text-emerald-300">
                    Guided Tutorial (3 Lessons)
                  </div>
                  <div className="text-[11px] text-emerald-100/80">
                    {save.tutorialCompleted
                      ? "Completed · Replay anytime"
                      : "Recommended first run"}
                  </div>
                </div>
                <BookOpen className="h-5 w-5 shrink-0 text-emerald-300" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setScreen("campaign")}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  Campaign (12)
                </button>
                <button
                  type="button"
                  onClick={() => startEndless(1)}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  <InfinityIcon className="h-3.5 w-3.5 text-sky-400" />
                  <span>Endless</span>
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={openHowTo}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>How to Play</span>
                </button>
                <button
                  type="button"
                  onClick={openSettings}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Settings</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== CAMPAIGN SELECTOR ===================== */}
      {screen === "campaign" && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#070C1B]/92 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-sky-400/30 bg-[#0D1528] p-5 text-slate-100 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-black text-white">
                Solo Flicker Campaign (12 Sectors)
              </h3>
              <button
                type="button"
                onClick={() => setScreen("menu")}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-bold text-slate-200"
              >
                Back
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CAMPAIGN_ENTRIES.map((entry) => {
                const unlocked = entry.index <= save.unlockedCampaign;
                const best = save.campaignBests[entry.index];
                return (
                  <button
                    key={entry.index}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => startCampaignLevel(entry.index)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      unlocked
                        ? "border-sky-400/35 bg-slate-900/90 hover:border-sky-400"
                        : "border-slate-800 bg-slate-950/60 opacity-45"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-black">
                      <span className="text-sky-300">#{entry.index}</span>
                      <span className="uppercase text-slate-400">{entry.tier}</span>
                    </div>
                    <div className="mt-0.5 truncate text-xs font-bold text-white">
                      {entry.name}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px]">
                      <span className="flex gap-0.5">
                        {[1, 2, 3].map((st) => (
                          <Star
                            key={st}
                            className={`h-3 w-3 ${
                              best && best.stars >= st
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-600"
                            }`}
                          />
                        ))}
                      </span>
                      <span className="font-mono text-slate-400">
                        {best ? formatDurationMMSS(best.timeSec) : unlocked ? "Play" : "Locked"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================== PAUSE MENU ===================== */}
      {screen === "paused" && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs space-y-2.5 rounded-2xl border border-sky-400/35 bg-[#0D1528] p-5 text-center shadow-2xl">
            <h3 className="text-lg font-black text-white">Paused</h3>
            <button
              type="button"
              onClick={() => setScreen("playing")}
              className="w-full rounded-xl bg-sky-500 py-2 text-sm font-black text-slate-950"
            >
              Resume
            </button>
            {!isMp && (
              <button
                type="button"
                onClick={restartSoloLevel}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restart Sector</span>
              </button>
            )}
            <button
              type="button"
              onClick={openSettings}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-slate-200"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => {
                if (isMp) onMpLeave();
                else setScreen("menu");
              }}
              className="w-full rounded-xl border border-red-500/40 bg-red-950/40 py-2 text-xs font-bold text-red-200"
            >
              Exit to Menu
            </button>
          </div>
        </div>
      )}

      {/* ===================== RESULTS SCREEN ===================== */}
      {screen === "results" && result && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-[#0D1528] p-5 text-center text-slate-100 shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-widest text-amber-300">
              {level.name}
            </div>
            <h3 className="mt-1 text-2xl font-black text-white">
              Sector Cleared!
            </h3>
            <div className="my-3 flex justify-center gap-1.5">
              {[1, 2, 3].map((st) => (
                <Star
                  key={st}
                  className={`h-8 w-8 ${
                    result.stars >= st
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-700"
                  }`}
                />
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-950/75 p-3 text-xs">
              <div>
                <div className="text-slate-400">Time</div>
                <div className="font-mono text-sm font-black text-white">
                  {formatDurationMMSS(result.timeSec)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Deaths</div>
                <div className="font-mono text-sm font-black text-red-300">
                  {result.deaths}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Swaps</div>
                <div className="font-mono text-sm font-black text-sky-300">
                  {result.swapsUsed}
                </div>
              </div>
            </div>

            {shareString && (
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(shareString).then(() => {
                    setCopiedShare(true);
                    setTimeout(() => setCopiedShare(false), 1800);
                  });
                }}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200"
              >
                {copiedShare ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedShare ? "Copied Share String!" : shareString}</span>
              </button>
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={restartSoloLevel}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-slate-200"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={nextSoloLevel}
                className="flex-1 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-2 text-xs font-black text-slate-950"
              >
                {mode === "tutorial" &&
                useHalfsightStore.getState().tutorialIndex < TUTORIAL_LEVELS.length - 1
                  ? "Next Lesson"
                  : mode === "daily"
                    ? "Replay Daily"
                    : "Next Sector"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="mt-2 w-full rounded-lg py-1.5 text-xs font-semibold text-slate-400 hover:text-white"
            >
              Back to Menu
            </button>
          </div>
        </div>
      )}

      {/* ===================== SETTINGS MODAL ===================== */}
      {screen === "settings" && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-slate-950/88 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-sky-400/35 bg-[#0D1528] p-5 text-xs text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">Halfsight Settings</h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg bg-slate-800 px-3 py-1 font-bold text-white"
              >
                Close
              </button>
            </div>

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
                className="mt-1 w-full accent-sky-400"
              />
            </label>

            <label className="block">
              <div className="flex justify-between font-bold">
                <span>SFX Volume</span>
                <span>{Math.round(save.settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={save.settings.sfxVolume}
                onChange={(e) =>
                  updateSettings({ sfxVolume: Number(e.target.value) })
                }
                className="mt-1 w-full accent-sky-400"
              />
            </label>

            <label className="block">
              <div className="flex justify-between font-bold">
                <span>Mouse Sensitivity</span>
                <span>{save.settings.mouseSensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.1}
                value={save.settings.mouseSensitivity}
                onChange={(e) =>
                  updateSettings({ mouseSensitivity: Number(e.target.value) })
                }
                className="mt-1 w-full accent-sky-400"
              />
            </label>

            <label className="block">
              <div className="flex justify-between font-bold">
                <span>Field of View (FOV)</span>
                <span>{save.settings.fov}°</span>
              </div>
              <input
                type="range"
                min={55}
                max={85}
                step={1}
                value={save.settings.fov}
                onChange={(e) =>
                  updateSettings({ fov: Number(e.target.value) })
                }
                className="mt-1 w-full accent-sky-400"
              />
            </label>

            <label className="block">
              <span className="font-bold">Graphics Quality Preset</span>
              <select
                aria-label="Halfsight graphics quality"
                value={save.settings.quality}
                onChange={(e) => {
                  const q = e.target.value as HalfsightQuality;
                  updateSettings({
                    quality: q,
                    shadowsEnabled: q !== "low",
                    postProcessing: q !== "low",
                    bloomEnabled: q !== "low",
                  });
                }}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-semibold text-white"
              >
                <option value="low">Low (Integrated GPU · 60 FPS)</option>
                <option value="medium">Medium (PBR + Shadows + Bloom)</option>
                <option value="high">High (PMREM IBL + Light Cones + Grain)</option>
                <option value="ultra">Ultra (2K Shadows + Max Dust + Full Bloom)</option>
              </select>
            </label>

            <label className="block">
              <div className="flex justify-between font-bold">
                <span>Resolution Scale</span>
                <span>{Math.round(save.settings.resolutionScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.25}
                step={0.05}
                value={save.settings.resolutionScale}
                onChange={(e) =>
                  updateSettings({ resolutionScale: Number(e.target.value) })
                }
                className="mt-1 w-full accent-sky-400"
              />
            </label>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.shadowsEnabled}
                  onChange={(e) =>
                    updateSettings({ shadowsEnabled: e.target.checked })
                  }
                  className="accent-sky-400"
                />
                <span>Dynamic Shadows</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.postProcessing}
                  onChange={(e) =>
                    updateSettings({ postProcessing: e.target.checked })
                  }
                  className="accent-sky-400"
                />
                <span>Post-Processing</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.bloomEnabled}
                  onChange={(e) =>
                    updateSettings({ bloomEnabled: e.target.checked })
                  }
                  className="accent-sky-400"
                />
                <span>Emissive Bloom</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.showFps}
                  onChange={(e) =>
                    updateSettings({ showFps: e.target.checked })
                  }
                  className="accent-emerald-400"
                />
                <span>Show FPS Counter</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.reduceEffects}
                  onChange={(e) =>
                    updateSettings({ reduceEffects: e.target.checked })
                  }
                  className="accent-amber-400"
                />
                <span>Reduce Effects</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.invertY}
                  onChange={(e) => updateSettings({ invertY: e.target.checked })}
                  className="accent-sky-400"
                />
                <span>Invert Look Y</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.colorblindPalette}
                  onChange={(e) =>
                    updateSettings({ colorblindPalette: e.target.checked })
                  }
                  className="accent-amber-400"
                />
                <span>Colorblind Palette</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.reducedMotion}
                  onChange={(e) =>
                    updateSettings({ reducedMotion: e.target.checked })
                  }
                  className="accent-sky-400"
                />
                <span>Reduced Motion</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={save.settings.firstPerson}
                  onChange={(e) =>
                    updateSettings({ firstPerson: e.target.checked })
                  }
                  className="accent-sky-400"
                />
                <span>First-Person View (V)</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ===================== HOW TO PLAY MODAL ===================== */}
      {screen === "howto" && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-slate-950/88 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-sky-400/35 bg-[#0D1528] p-5 text-xs text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">How to Play Halfsight</h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg bg-slate-800 px-3 py-1 font-bold text-white"
              >
                Close
              </button>
            </div>
            <p className="leading-relaxed text-slate-300">
              Every maze contains solid walls AND lethal traps (spikes, sweeping lasers, rail sweepers, collapsing tiles, and void pits) — but each lens reveals only half of reality. Walls ALWAYS block you and traps ALWAYS kill you, even when hidden!
            </p>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950/80 p-3 font-mono text-[11px]">
              <div><strong className="text-sky-300">WASD / Arrows</strong></div><div>Move</div>
              <div><strong className="text-sky-300">Mouse Drag</strong></div><div>Rotate Camera</div>
              <div><strong className="text-sky-300">Shift</strong></div><div>Sprint</div>
              <div><strong className="text-sky-300">Space</strong></div><div>Jump</div>
              <div><strong className="text-amber-300">Q / Tab</strong></div><div>Swap Lens (Solo)</div>
              <div><strong className="text-emerald-300">Hold C</strong></div><div>Ping Wheel</div>
              <div><strong className="text-sky-300">V</strong></div><div>1st / 3rd Person</div>
              <div><strong className="text-sky-300">Esc / P</strong></div><div>Pause</div>
            </div>
            <p className="rounded-lg border border-amber-400/30 bg-amber-950/40 p-2 text-[11px] text-amber-200">
              Desktop-first notice: Halfsight is designed for keyboard + mouse or gamepad. Touch-only screens have limited camera control.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
