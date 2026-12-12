"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Calendar,
  Camera,
  Copy,
  Eye,
  Film,
  Flame,
  Gamepad2,
  Heart,
  HelpCircle,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Sliders,
  Swords,
  Trophy,
  Users,
  Video,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { BALL_CHARACTERS, type BallId, getBallDef } from "@/lib/bounceduel/characters";
import {
  type AiDifficulty,
  type ArenaSizePreset,
  createDuelState,
  decodeShareDuel,
  type DuelState,
  encodeShareDuel,
  generateDuelOfTheDay,
  type ItemRatePreset,
  type MatchConfig,
  type PlayerInput,
  SIM_DT,
  stepDuelState,
} from "@/lib/bounceduel/core";
import { COMBAT_WEAPON_IDS, getWeaponDef, type WeaponId } from "@/lib/bounceduel/weapons";
import {
  type BounceDuelSaveData,
  loadBounceDuelSave,
  writeBounceDuelSave,
} from "@/lib/bounceduel/storage";
import { bounceDuelAudio } from "@/lib/bounceduel/audio";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";

const BounceDuelScene = dynamic(
  () => import("./BounceDuelScene").then((m) => m.BounceDuelScene),
  { ssr: false }
);

type PlayMode = "watch" | "daily" | "solo" | "survival" | "local2p" | "replay";
type ScreenView = "menu" | "pick" | "playing" | "custom" | "replays" | "settings";

interface BounceDuelGameProps {
  initialMode?: "watch" | "daily" | "solo" | "local2p";
}

function makeRandomWatchConfig(
  hearts = 10,
  arenaSize: ArenaSizePreset = "standard",
  itemRate: ItemRatePreset = "normal",
  startingWeapon: WeaponId | "random" = "random"
): MatchConfig {
  const seed = Math.floor(Math.random() * 900_000) + 100_000;
  const b1 = BALL_CHARACTERS[seed % BALL_CHARACTERS.length].id;
  const b2 = BALL_CHARACTERS[(seed + 1 + (seed % 5)) % BALL_CHARACTERS.length].id;
  const w1 =
    startingWeapon === "random"
      ? COMBAT_WEAPON_IDS[seed % COMBAT_WEAPON_IDS.length]
      : startingWeapon;
  const w2 =
    startingWeapon === "random"
      ? COMBAT_WEAPON_IDS[(seed + 3) % COMBAT_WEAPON_IDS.length]
      : startingWeapon;
  return {
    seed,
    hearts,
    arenaSize,
    itemRate,
    startingWeapon: "random",
    fighters: [
      { id: "f1", ballId: b1, name: getBallDef(b1).name, isAi: true, aiDifficulty: "hard", startingWeapon: w1 },
      { id: "f2", ballId: b2, name: getBallDef(b2).name, isAi: true, aiDifficulty: "hard", startingWeapon: w2 },
    ],
  };
}

export function BounceDuelGame({ initialMode }: BounceDuelGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const { recordPlayed, recordBestScore } = useArcadeStorage();

  const [save, setSave] = useState<BounceDuelSaveData>(() => loadBounceDuelSave());
  const [screen, setScreen] = useState<ScreenView>("menu");
  const [mode, setMode] = useState<PlayMode>(initialMode ?? "watch");
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>("medium");
  const [survivalWave, setSurvivalWave] = useState(1);

  // Custom match settings
  const [customHearts, setCustomHearts] = useState<5 | 10 | 20>(10);
  const [customArena, setCustomArena] = useState<ArenaSizePreset>("standard");
  const [customItems, setCustomItems] = useState<ItemRatePreset>("normal");
  const [customWeapon, setCustomWeapon] = useState<WeaponId | "random">("random");

  // Watch & Guess / Daily state
  const [activeConfig, setActiveConfig] = useState<MatchConfig>(() => makeRandomWatchConfig());
  const [pickedBallId, setPickedBallId] = useState<BallId | null>(null);
  const [dailyNumber, setDailyNumber] = useState<number | null>(null);

  // Simulation state stored in ref for 60Hz loop + lightweight UI tick snapshot
  const stateRef = useRef<DuelState>(createDuelState(activeConfig));
  const [, setHudTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const [freeCamera, setFreeCamera] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [caption, setCaption] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const resultRecordedRef = useRef(false);

  // Keyboard & touch input refs
  const keysRef = useRef<Set<string>>(new Set());
  const touchMoveRef = useRef({ x: 0, z: 0, dash: false });
  const touchP2Ref = useRef({ x: 0, z: 0, dash: false });
  const lastCountdownIntRef = useRef(3);

  useEffect(() => {
    bounceDuelAudio.setSettings(save.settings.sfxVolume, save.settings.muted);
  }, [save.settings]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // Support shareable duel URL (?duel=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("duel");
    if (code) {
      const decoded = decodeShareDuel(code);
      if (decoded) {
        setActiveConfig(decoded);
        setMode("watch");
        setPickedBallId(null);
        setDailyNumber(null);
        stateRef.current = createDuelState(decoded);
        setScreen("pick");
        return;
      }
    }
    if (initialMode === "daily") {
      const today = new Date().toISOString().slice(0, 10);
      const d = generateDuelOfTheDay(today);
      setActiveConfig(d.config);
      setDailyNumber(d.duelNumber);
      setMode("daily");
      stateRef.current = createDuelState(d.config);
      setScreen("pick");
    }
  }, [initialMode]);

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

  const launchMatch = useCallback(
    (cfg: MatchConfig, nextMode: PlayMode, goToPick = false) => {
      requestFullscreenSafe();
      recordPlayed("bounce-duel");
      setActiveConfig(cfg);
      setMode(nextMode);
      setPaused(false);
      setSlowMo(false);
      setFreeCamera(false);
      resultRecordedRef.current = false;
      lastCountdownIntRef.current = 3;
      stateRef.current = createDuelState(cfg);
      if (nextMode === "solo" && !save.tutorialSeen) {
        setShowTutorial(true);
      } else {
        setShowTutorial(false);
      }
      setScreen(goToPick ? "pick" : "playing");
      setHudTick((t) => t + 1);
    },
    [recordPlayed, requestFullscreenSafe, save.tutorialSeen]
  );

  const startWatchAndGuess = useCallback(() => {
    setPickedBallId(null);
    setDailyNumber(null);
    launchMatch(
      makeRandomWatchConfig(customHearts, customArena, customItems, customWeapon),
      "watch",
      true
    );
  }, [customArena, customHearts, customItems, customWeapon, launchMatch]);

  const startDuelOfTheDay = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    const { duelNumber, config } = generateDuelOfTheDay(today);
    setPickedBallId(null);
    setDailyNumber(duelNumber);
    launchMatch(config, "daily", true);
  }, [launchMatch]);

  const startSoloDuel = useCallback(
    (survival = false, waveNum = 1) => {
      const playerBall = save.selectedBall;
      const seed = Math.floor(Math.random() * 900_000) + 100_000;
      const enemies: MatchConfig["fighters"] = [];
      const enemyCount = survival ? Math.min(3, 1 + Math.floor((waveNum - 1) / 2)) : 1;
      for (let i = 0; i < enemyCount; i++) {
        const candidates = BALL_CHARACTERS.filter(
          (b) => b.id !== playerBall && !enemies.some((e) => e.ballId === b.id)
        );
        const pick = candidates[(seed + i) % candidates.length];
        enemies.push({
          id: `ai_${i}`,
          ballId: pick.id,
          name: survival ? `${pick.name} (W${waveNum})` : `${pick.name} AI`,
          isAi: true,
          aiDifficulty: survival ? (waveNum >= 3 ? "hard" : "medium") : aiDifficulty,
        });
      }
      setSurvivalWave(waveNum);
      launchMatch(
        {
          seed,
          hearts: customHearts,
          arenaSize: customArena,
          itemRate: customItems,
          startingWeapon: customWeapon,
          fighters: [
            {
              id: "p1",
              ballId: playerBall,
              name: "You",
              isAi: false,
            },
            ...enemies,
          ],
        },
        survival ? "survival" : "solo",
        false
      );
    },
    [aiDifficulty, customArena, customHearts, customItems, customWeapon, launchMatch, save.selectedBall]
  );

  const startLocal2P = useCallback(() => {
    const p1Ball = save.selectedBall;
    const p2Ball = BALL_CHARACTERS.find((b) => b.id !== p1Ball)?.id ?? "red";
    const seed = Math.floor(Math.random() * 900_000) + 100_000;
    launchMatch(
      {
        seed,
        hearts: customHearts,
        arenaSize: customArena,
        itemRate: customItems,
        startingWeapon: customWeapon,
        fighters: [
          { id: "p1", ballId: p1Ball, name: "P1 (WASD)", isAi: false },
          { id: "p2", ballId: p2Ball, name: "P2 (Arrows)", isAi: false },
        ],
      },
      "local2p",
      false
    );
  }, [customArena, customHearts, customItems, customWeapon, launchMatch, save.selectedBall]);

  // Keyboard listeners
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        if (screen === "playing") e.preventDefault();
      }
      keysRef.current.add(e.code);
      if (screen === "playing") {
        if (e.code === "KeyP" || e.code === "Escape") setPaused((p) => !p);
        if (e.code === "KeyM") {
          setSave((prev) => {
            const next = { ...prev, settings: { ...prev.settings, muted: !prev.settings.muted } };
            writeBounceDuelSave(next);
            return next;
          });
        }
        if (e.code === "KeyR" && stateRef.current.phase === "finished") {
          launchMatch(activeConfig, mode, false);
        }
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [activeConfig, launchMatch, mode, screen]);

  // Fixed-timestep 60 Hz simulation loop
  useEffect(() => {
    if (screen !== "playing") return;
    let rafId = 0;
    let lastTime = performance.now();
    let acc = 0;
    let uiFrame = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      if (paused) return;

      const s = stateRef.current;
      const timeScale = slowMo ? 0.35 : s.slowMoTimer > 0 ? 0.32 : 1;
      acc += rawDt * timeScale;

      // Read keyboard + gamepad + touch inputs
      const keys = keysRef.current;
      let p1x = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
      let p1z = (keys.has("KeyS") ? 1 : 0) - (keys.has("KeyW") ? 1 : 0);
      let p1Dash = keys.has("Space");

      // In Solo/Survival, Arrow keys also control P1
      if (mode === "solo" || mode === "survival") {
        p1x += (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0);
        p1z += (keys.has("ArrowDown") ? 1 : 0) - (keys.has("ArrowUp") ? 1 : 0);
      }

      // Gamepad support for P1
      const gp = navigator.getGamepads?.()?.[0];
      if (gp) {
        if (Math.abs(gp.axes[0] ?? 0) > 0.2) p1x = gp.axes[0];
        if (Math.abs(gp.axes[1] ?? 0) > 0.2) p1z = gp.axes[1];
        if (gp.buttons[0]?.pressed) p1Dash = true;
      }

      if (Math.abs(touchMoveRef.current.x) > 0.05 || Math.abs(touchMoveRef.current.z) > 0.05) {
        p1x = touchMoveRef.current.x;
        p1z = touchMoveRef.current.z;
      }
      if (touchMoveRef.current.dash) {
        p1Dash = true;
        touchMoveRef.current.dash = false;
      }

      const inputs: Record<string, PlayerInput> = {
        p1: { moveX: p1x, moveZ: p1z, dash: p1Dash, fire: true },
      };

      if (mode === "local2p") {
        let p2x = (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0);
        let p2z = (keys.has("ArrowDown") ? 1 : 0) - (keys.has("ArrowUp") ? 1 : 0);
        let p2Dash = keys.has("Enter") || keys.has("ShiftRight");
        if (Math.abs(touchP2Ref.current.x) > 0.05 || Math.abs(touchP2Ref.current.z) > 0.05) {
          p2x = touchP2Ref.current.x;
          p2z = touchP2Ref.current.z;
        }
        if (touchP2Ref.current.dash) {
          p2Dash = true;
          touchP2Ref.current.dash = false;
        }
        inputs.p2 = { moveX: p2x, moveZ: p2z, dash: p2Dash, fire: true };
      }

      let stepped = false;
      while (acc >= SIM_DT) {
        const prevPhase = s.phase;
        stepDuelState(s, inputs);
        acc -= SIM_DT;
        stepped = true;

        // Countdown audio
        if (s.phase === "countdown") {
          const ceilSec = Math.ceil(s.countdownLeft);
          if (ceilSec < lastCountdownIntRef.current && ceilSec > 0) {
            lastCountdownIntRef.current = ceilSec;
            bounceDuelAudio.playCountdown(false);
          }
        } else if (prevPhase === "countdown" && s.phase === "fighting") {
          bounceDuelAudio.playCountdown(true);
        }

        // Dispatch SFX + optional captions from events
        for (const ev of s.events) {
          if (ev.type === "bounce_wall" || ev.type === "bounce_ball") {
            bounceDuelAudio.playBounce(ev.intensity ?? 0.5);
          } else if (ev.type === "fire" && ev.weapon) {
            bounceDuelAudio.playWeapon(ev.weapon);
          } else if (ev.type === "hit") {
            bounceDuelAudio.playHit((ev.damage ?? 1) >= 2);
            if (save.settings.captions) setCaption(`Hit! -${ev.damage ?? 1} heart`);
          } else if (ev.type === "shield_block" || ev.type === "shield_break") {
            bounceDuelAudio.playShield(ev.type === "shield_break");
            if (save.settings.captions) setCaption(ev.type === "shield_break" ? "Shield shattered!" : "Shield blocked!");
          } else if (ev.type === "explosion") {
            bounceDuelAudio.playExplosion();
          } else if (ev.type === "pickup") {
            bounceDuelAudio.playPickup();
            if (ev.text) setCaption(ev.text);
          } else if (ev.type === "dash") {
            bounceDuelAudio.playDash();
          } else if (ev.type === "sudden_death" && ev.text) {
            setCaption(ev.text);
          } else if (ev.type === "ko" && ev.text) {
            setCaption(ev.text);
          }
        }

        // Record match result once
        if (s.phase === "finished" && !resultRecordedRef.current) {
          resultRecordedRef.current = true;
          bounceDuelAudio.playVictory();
          const nextSave: BounceDuelSaveData = {
            ...save,
            dailyPicks: { ...save.dailyPicks },
            replays: [...save.replays],
          };

          if ((mode === "watch" || mode === "daily") && pickedBallId && s.winnerBallId) {
            const correct = pickedBallId === s.winnerBallId;
            nextSave.totalGuesses += 1;
            if (correct) {
              nextSave.correctGuesses += 1;
              nextSave.guessStreak += 1;
              nextSave.bestGuessStreak = Math.max(nextSave.bestGuessStreak, nextSave.guessStreak);
              nextSave.guessPoints += 100 + nextSave.guessStreak * 25;
            } else {
              nextSave.guessStreak = 0;
            }
            if (mode === "daily" && dailyNumber) {
              const today = new Date().toISOString().slice(0, 10);
              nextSave.dailyPicks[today] = {
                picked: pickedBallId,
                winner: s.winnerBallId,
                correct,
                duelNumber: dailyNumber,
              };
            }
            recordBestScore("bounce-duel", nextSave.guessPoints);
          } else if (mode === "solo" && s.winnerId === "p1") {
            nextSave.soloWins += 1;
          } else if (mode === "survival" && s.winnerId === "p1") {
            nextSave.bestSurvivalWave = Math.max(nextSave.bestSurvivalWave, survivalWave);
            recordBestScore("bounce-duel", nextSave.bestSurvivalWave);
          }

          // Save compact deterministic replay if 2-fighter Watch/Daily duel
          if ((mode === "watch" || mode === "daily") && activeConfig.fighters.length === 2) {
            const code = encodeShareDuel(activeConfig);
            if (code) {
              nextSave.replays.unshift({
                id: `${Date.now()}`,
                label: `${activeConfig.fighters[0].name} vs ${activeConfig.fighters[1].name}`,
                shareCode: code,
                winnerName: s.winnerName ?? "Winner",
                createdAt: Date.now(),
              });
              nextSave.replays = nextSave.replays.slice(0, 10);
            }
          }

          setSave(nextSave);
          writeBounceDuelSave(nextSave);
        }
      }

      uiFrame++;
      if (stepped && uiFrame % 3 === 0) {
        setHudTick((v) => v + 1);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeConfig, dailyNumber, mode, paused, pickedBallId, recordBestScore, save, screen, slowMo, survivalWave]);

  const handleCopyResult = useCallback(() => {
    const s = stateRef.current;
    const shareCode = encodeShareDuel(activeConfig);
    const shareUrl =
      typeof window !== "undefined" && shareCode
        ? `${window.location.origin}/games/bounce-duel?duel=${shareCode}`
        : "";
    const pickedName = pickedBallId ? getBallDef(pickedBallId).name : null;
    const correct = pickedBallId && s.winnerBallId === pickedBallId;
    const text =
      mode === "daily" && dailyNumber && pickedName
        ? `Bounce Duel #${dailyNumber}: I picked ${pickedName}. ${correct ? "Correct!" : "Missed!"} ${shareUrl}`
        : `Bounce Duel: ${s.winnerName ?? "Winner"} won with ${s.winnerHeartsLeft} hearts left! ${shareUrl}`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedMsg("Result & replay link copied!");
      window.setTimeout(() => setCopiedMsg(null), 2400);
    }).catch(() => {});
  }, [activeConfig, dailyNumber, mode, pickedBallId]);

  const handleSaveClip = useCallback(() => {
    const canvas = canvasElRef.current;
    if (!canvas || typeof MediaRecorder === "undefined" || !canvas.captureStream) {
      setCopiedMsg("Clip recording is not supported in this browser.");
      window.setTimeout(() => setCopiedMsg(null), 2500);
      return;
    }
    if (recording) return;
    try {
      const stream = canvas.captureStream(30);
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
          ? "video/webm;codecs=vp9"
          : "video/webm",
      });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        setRecording(false);
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `bounce-duel-${activeConfig.seed}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setCopiedMsg("Saved 8s WebM video clip!");
        window.setTimeout(() => setCopiedMsg(null), 2600);
      };
      setRecording(true);
      recorder.start();
      window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 8000);
    } catch {
      setRecording(false);
      setCopiedMsg("Could not start clip recorder.");
      window.setTimeout(() => setCopiedMsg(null), 2400);
    }
  }, [activeConfig.seed, recording]);

  const s = stateRef.current;

  return (
    <div
      ref={containerRef}
      className="relative h-[620px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#070B16] text-white shadow-2xl sm:h-[680px]"
    >
      {/* 1. MAIN MENU */}
      {screen === "menu" && (
        <div className="flex h-full flex-col items-center justify-center overflow-y-auto bg-[radial-gradient(circle_at_top,#172554_0%,#070B16_68%)] p-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-3 py-1 text-xs font-extrabold tracking-wider text-cyan-200 uppercase">
            <Swords className="h-3.5 w-3.5" />
            <span>Neon 3D Physics Arena · 11 Weapons · 6 Balls</span>
          </span>

          <h2 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">
            BOUNCE DUEL
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-slate-300 sm:text-sm">
            Watch AI balls clash and guess the winner, battle solo through survival waves,
            or fight 2–4 players online!
          </p>

          {/* Stats Bar */}
          <div className="mt-4 flex flex-wrap justify-center gap-3 text-xs font-bold">
            <span className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-amber-300">
              Guess Score: {save.guessPoints}
            </span>
            <span className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-1 text-rose-300">
              Streak: {save.guessStreak} (Best {save.bestGuessStreak})
            </span>
            <span className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-emerald-300">
              Best Wave: {save.bestSurvivalWave}
            </span>
          </div>

          {/* Ball Selector */}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {BALL_CHARACTERS.map((b) => {
              const active = save.selectedBall === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    const next = { ...save, selectedBall: b.id };
                    setSave(next);
                    writeBounceDuelSave(next);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                    active
                      ? "border-white bg-white/15 text-white shadow"
                      : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  <span
                    className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] text-slate-950"
                    style={{ backgroundColor: b.color }}
                  >
                    {b.icon}
                  </span>
                  {b.name}
                </button>
              );
            })}
          </div>

          {/* Primary Mode Buttons */}
          <div className="mt-5 grid w-full max-w-lg grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={startWatchAndGuess}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-black text-slate-950 shadow-lg hover:bg-cyan-300 sm:col-span-2"
            >
              <Eye className="h-4 w-4" /> Watch &amp; Guess (Who Will Win?)
            </button>
            <button
              type="button"
              onClick={startDuelOfTheDay}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25"
            >
              <Calendar className="h-4 w-4" /> Duel of the Day
            </button>
            <button
              type="button"
              onClick={() => startSoloDuel(false)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-extrabold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Gamepad2 className="h-4 w-4" /> Play Solo ({aiDifficulty})
            </button>
            <button
              type="button"
              onClick={() => startSoloDuel(true, 1)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs font-extrabold text-rose-200 hover:bg-rose-500/25"
            >
              <Flame className="h-4 w-4" /> Endless Survival Waves
            </button>
            <button
              type="button"
              onClick={startLocal2P}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/15"
            >
              <Swords className="h-4 w-4 text-sky-300" /> Local 2 Player
            </button>
            <Link
              href="/games/bounce-duel/multiplayer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-purple-400/40 bg-purple-500/20 px-4 py-2.5 text-xs font-extrabold text-purple-200 hover:bg-purple-500/30 sm:col-span-2"
            >
              <Users className="h-4 w-4" /> Online Multiplayer (2–4 Players)
            </Link>
            <button
              type="button"
              onClick={() => setScreen("custom")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              <Sliders className="h-4 w-4" /> Custom Match
            </button>
            <button
              type="button"
              onClick={() => setScreen("replays")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              <Film className="h-4 w-4" /> Replays ({save.replays.length})
            </button>
            <button
              type="button"
              onClick={() => setScreen("settings")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 sm:col-span-2"
            >
              <Settings className="h-4 w-4" /> Settings &amp; Accessibility
            </button>
          </div>
        </div>
      )}

      {/* 2. WATCH & GUESS — "WHO WILL WIN?" PICK SCREEN */}
      {screen === "pick" && (
        <div className="flex h-full flex-col items-center justify-center bg-[radial-gradient(circle_at_center,#1E1B4B_0%,#070B16_70%)] p-6 text-center">
          <span className="text-xs font-extrabold tracking-widest text-cyan-300 uppercase">
            {mode === "daily" && dailyNumber ? `Duel of the Day #${dailyNumber}` : "Watch & Guess"}
          </span>
          <h2 className="mt-1 text-4xl font-black tracking-tight text-white sm:text-5xl">
            Who will win?
          </h2>
          <p className="mt-1.5 text-xs text-slate-300">
            Check both starting weapons and pick your champion to start the 3D fight!
          </p>

          <div className="mt-6 grid w-full max-w-xl grid-cols-2 gap-4">
            {activeConfig.fighters.map((f) => {
              const b = getBallDef(f.ballId);
              const w = getWeaponDef(f.startingWeapon ?? "pistol");
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setPickedBallId(f.ballId);
                    launchMatch(activeConfig, mode, false);
                  }}
                  className="group flex flex-col items-center rounded-2xl border-2 border-white/15 bg-slate-900/80 p-5 transition hover:scale-[1.03] hover:border-cyan-400"
                >
                  <div
                    className="flex h-16 w-16 items-center justify-center rounded-full text-2xl font-black text-slate-950 shadow-lg"
                    style={{
                      backgroundColor: b.color,
                      boxShadow: `0 0 28px ${b.color}88`,
                    }}
                  >
                    {b.icon}
                  </div>
                  <div className="mt-3 text-xl font-black text-white">{b.name}</div>
                  <div className="text-xs text-slate-400">{b.title}</div>
                  <div
                    className="mt-3 rounded-lg px-2.5 py-1 text-xs font-extrabold text-slate-950"
                    style={{ backgroundColor: w.color }}
                  >
                    {w.name}
                  </div>
                  <span className="mt-3 text-xs font-bold text-cyan-300 group-hover:underline">
                    Pick {b.name} →
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={startWatchAndGuess}
              className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold hover:bg-white/15"
            >
              Shuffle Matchup
            </button>
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-white/10"
            >
              Back to Menu
            </button>
          </div>
        </div>
      )}

      {/* 3. CUSTOM MATCH SETTINGS */}
      {screen === "custom" && (
        <div className="flex h-full flex-col justify-between overflow-y-auto bg-[#0A1020] p-6">
          <div className="space-y-4">
            <h2 className="text-2xl font-black">Custom Match Settings</h2>

            <div>
              <label className="text-xs font-bold text-slate-300">Starting Hearts</label>
              <div className="mt-1.5 flex gap-2">
                {([5, 10, 20] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setCustomHearts(h)}
                    className={`rounded-lg px-4 py-2 text-xs font-black ${
                      customHearts === h ? "bg-cyan-400 text-slate-950" : "bg-slate-800 text-slate-200"
                    }`}
                  >
                    {h} Hearts
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300">Arena Size</label>
              <div className="mt-1.5 flex gap-2">
                {(["compact", "standard", "large"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setCustomArena(sz)}
                    className={`rounded-lg px-4 py-2 text-xs font-black capitalize ${
                      customArena === sz ? "bg-cyan-400 text-slate-950" : "bg-slate-800 text-slate-200"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300">Item Spawn Rate</label>
              <div className="mt-1.5 flex gap-2">
                {(["low", "normal", "chaos"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setCustomItems(r)}
                    className={`rounded-lg px-4 py-2 text-xs font-black capitalize ${
                      customItems === r ? "bg-cyan-400 text-slate-950" : "bg-slate-800 text-slate-200"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300">Solo AI Difficulty</label>
              <div className="mt-1.5 flex gap-2">
                {(["easy", "medium", "hard"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setAiDifficulty(d)}
                    className={`rounded-lg px-4 py-2 text-xs font-black capitalize ${
                      aiDifficulty === d ? "bg-emerald-400 text-slate-950" : "bg-slate-800 text-slate-200"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300">Starting Weapon</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCustomWeapon("random")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    customWeapon === "random" ? "bg-amber-400 text-slate-950" : "bg-slate-800 text-slate-200"
                  }`}
                >
                  Random
                </button>
                {COMBAT_WEAPON_IDS.map((wid) => (
                  <button
                    key={wid}
                    type="button"
                    onClick={() => setCustomWeapon(wid)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                      customWeapon === wid ? "bg-amber-400 text-slate-950" : "bg-slate-800 text-slate-200"
                    }`}
                  >
                    {getWeaponDef(wid).name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={startWatchAndGuess}
              className="rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-black text-slate-950"
            >
              Start Watch &amp; Guess
            </button>
            <button
              type="button"
              onClick={() => startSoloDuel(false)}
              className="rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-black text-slate-950"
            >
              Start Solo Fight
            </button>
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {/* 4. REPLAYS LIST */}
      {screen === "replays" && (
        <div className="flex h-full flex-col justify-between overflow-y-auto bg-[#0A1020] p-6">
          <div>
            <h2 className="text-2xl font-black">Saved Deterministic Replays</h2>
            <p className="mt-1 text-xs text-slate-400">
              Every Watch &amp; Guess duel saves its compact seed for instant 3D playback with free camera and slow motion.
            </p>
            <div className="mt-4 space-y-2">
              {save.replays.length === 0 ? (
                <p className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-400">
                  No replays yet — watch a duel first!
                </p>
              ) : (
                save.replays.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3"
                  >
                    <div>
                      <div className="text-sm font-extrabold">{r.label}</div>
                      <div className="text-xs text-slate-400">Winner: {r.winnerName}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const cfg = decodeShareDuel(r.shareCode);
                        if (cfg) launchMatch(cfg, "replay", false);
                      }}
                      className="rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-black text-slate-950"
                    >
                      Watch Replay
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setScreen("menu")}
            className="mt-4 w-fit rounded-xl bg-slate-800 px-5 py-2 text-xs font-bold"
          >
            Back
          </button>
        </div>
      )}

      {/* 5. SETTINGS & ACCESSIBILITY */}
      {screen === "settings" && (
        <div className="flex h-full flex-col justify-between overflow-y-auto bg-[#0A1020] p-6">
          <div className="space-y-4">
            <h2 className="text-2xl font-black">Settings &amp; Accessibility</h2>
            <div>
              <label className="text-xs font-bold text-slate-300">3D Graphics Quality</label>
              <div className="mt-1.5 flex gap-2">
                {(["low", "medium", "high"] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      const next = { ...save, settings: { ...save.settings, quality: q } };
                      setSave(next);
                      writeBounceDuelSave(next);
                    }}
                    className={`rounded-lg px-4 py-2 text-xs font-black capitalize ${
                      save.settings.quality === q ? "bg-cyan-400 text-slate-950" : "bg-slate-800 text-slate-200"
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(
                [
                  ["reducedMotion", "Reduced Motion (No shake/camera orbit)"],
                  ["calmMode", "Calm Mode (Lowers bloom & flashes)"],
                  ["colorblind", "Color-Blind Safe Palette & Shapes"],
                  ["captions", "Visual Audio Captions"],
                  ["muted", "Mute Audio"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    const next = {
                      ...save,
                      settings: { ...save.settings, [key]: !save.settings[key] },
                    };
                    setSave(next);
                    writeBounceDuelSave(next);
                  }}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-xs font-bold ${
                    save.settings[key]
                      ? "border-cyan-400 bg-cyan-500/20 text-white"
                      : "border-slate-800 bg-slate-900 text-slate-300"
                  }`}
                >
                  <span>{label}</span>
                  <span>{save.settings[key] ? "ON" : "OFF"}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setScreen("menu")}
            className="mt-4 w-fit rounded-xl bg-slate-800 px-5 py-2 text-xs font-bold"
          >
            Back
          </button>
        </div>
      )}

      {/* 6. ACTIVE 3D ARENA + STACKED 10-HEART HUD */}
      {screen === "playing" && (
        <>
          <BounceDuelScene
            stateRef={stateRef}
            quality={save.settings.quality}
            colorblind={save.settings.colorblind}
            reducedMotion={save.settings.reducedMotion}
            calmMode={save.settings.calmMode}
            freeCamera={freeCamera}
            onCanvasReady={(el) => {
              canvasElRef.current = el;
            }}
          />

          {/* Top Stacked Heart Bars HUD */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-1.5 bg-gradient-to-b from-slate-950/90 via-slate-950/40 to-transparent p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1.5">
                {s.balls.map((b) => {
                  const def = getBallDef(b.ballId);
                  const wDef = getWeaponDef(b.weapon);
                  const lowHp = b.alive && b.hearts <= 2;
                  const maxDisplay = Math.min(20, b.maxHearts);
                  return (
                    <div
                      key={b.id}
                      className={`flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/75 px-2.5 py-1 backdrop-blur-xs ${
                        lowHp ? "animate-pulse border-rose-500/70" : ""
                      }`}
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black text-slate-950"
                        style={{ backgroundColor: save.settings.colorblind ? def.colorblindColor : def.color }}
                      >
                        {def.icon}
                      </span>
                      <span className="w-16 truncate text-xs font-black">{b.name}</span>
                      <div className="flex flex-wrap gap-0.5">
                        {Array.from({ length: maxDisplay }).map((_, idx) => (
                          <Heart
                            key={idx}
                            className={`h-3.5 w-3.5 transition-transform ${
                              idx < b.hearts
                                ? "scale-100 fill-current"
                                : "scale-75 text-slate-700"
                            }`}
                            style={{
                              color:
                                idx < b.hearts
                                  ? save.settings.colorblind
                                    ? def.colorblindColor
                                    : def.color
                                  : undefined,
                            }}
                          />
                        ))}
                      </div>
                      {b.shieldHp > 0 && (
                        <Shield className="h-3.5 w-3.5 text-sky-400" />
                      )}
                      <span
                        className="ml-1 hidden rounded px-1.5 py-0.5 text-[10px] font-black text-slate-950 sm:inline"
                        style={{ backgroundColor: wDef.color }}
                      >
                        {wDef.name}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Right Controls & Timer */}
              <div className="pointer-events-auto flex items-center gap-1.5">
                <span className="rounded-lg bg-slate-950/80 px-2.5 py-1 text-xs font-black tabular-nums text-cyan-300">
                  {s.elapsed.toFixed(1)}s
                </span>
                <button
                  type="button"
                  aria-label="Toggle Slow Motion"
                  onClick={() => setSlowMo((v) => !v)}
                  className={`rounded-lg p-1.5 text-xs font-bold ${
                    slowMo ? "bg-amber-400 text-slate-950" : "bg-slate-900/80 text-white"
                  }`}
                >
                  <Zap className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Toggle Free Camera"
                  onClick={() => setFreeCamera((v) => !v)}
                  className={`rounded-lg p-1.5 text-xs font-bold ${
                    freeCamera ? "bg-cyan-400 text-slate-950" : "bg-slate-900/80 text-white"
                  }`}
                >
                  <Camera className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Save Clip"
                  onClick={handleSaveClip}
                  className={`rounded-lg p-1.5 text-xs font-bold ${
                    recording ? "animate-pulse bg-rose-500 text-white" : "bg-slate-900/80 text-white"
                  }`}
                >
                  <Video className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Mute"
                  onClick={() => {
                    const next = { ...save, settings: { ...save.settings, muted: !save.settings.muted } };
                    setSave(next);
                    writeBounceDuelSave(next);
                  }}
                  className="rounded-lg bg-slate-900/80 p-1.5 text-white"
                >
                  {save.settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  aria-label="Pause"
                  onClick={() => setPaused((p) => !p)}
                  className="rounded-lg bg-slate-900/80 p-1.5 text-white"
                >
                  {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  aria-label="Fullscreen"
                  onClick={toggleFullscreen}
                  className="rounded-lg bg-slate-900/80 p-1.5 text-white"
                >
                  {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setScreen("menu")}
                  className="rounded-lg bg-slate-900/80 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  Menu
                </button>
              </div>
            </div>

            {caption && (
              <div className="mx-auto rounded-full bg-slate-950/80 px-3 py-1 text-xs font-extrabold text-amber-300">
                {caption}
              </div>
            )}
          </div>

          {/* 3-2-1 Countdown Overlay */}
          {s.phase === "countdown" && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <div className="text-7xl font-black text-cyan-300 drop-shadow-[0_0_24px_rgba(56,189,248,0.8)]">
                {Math.max(1, Math.ceil(s.countdownLeft))}
              </div>
              {pickedBallId && (
                <div className="mt-2 rounded-full bg-slate-950/80 px-4 py-1 text-xs font-bold text-amber-300">
                  Your pick: {getBallDef(pickedBallId).name}
                </div>
              )}
            </div>
          )}

          {/* 20-Second Solo Interactive Tutorial Banner */}
          {showTutorial && (
            <div className="absolute bottom-20 left-1/2 z-20 w-[92%] max-w-md -translate-x-1/2 rounded-2xl border border-cyan-400/50 bg-slate-950/92 p-4 text-xs shadow-xl">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-black text-cyan-300">
                  <HelpCircle className="h-4 w-4" /> Quick Solo Guide
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowTutorial(false);
                    const next = { ...save, tutorialSeen: true };
                    setSave(next);
                    writeBounceDuelSave(next);
                  }}
                  className="rounded bg-cyan-400 px-2.5 py-1 font-black text-slate-950"
                >
                  Got it!
                </button>
              </div>
              <p className="mt-1.5 text-slate-300">
                Move with <strong>WASD / Arrows</strong>, press <strong>Space</strong> to dash &amp; dodge,
                and grab glowing arena pickups! Your weapon fires automatically at the nearest rival.
              </p>
            </div>
          )}

          {/* Touch Controls for Solo / Survival / Local 2P (Mobile & Tablet) */}
          {(mode === "solo" || mode === "survival" || mode === "local2p") && s.phase === "fighting" && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex items-end justify-between px-4 sm:hidden">
              <div className="pointer-events-auto grid grid-cols-3 gap-1">
                <div />
                <button
                  type="button"
                  onTouchStart={() => { touchMoveRef.current.z = -1; }}
                  onTouchEnd={() => { touchMoveRef.current.z = 0; }}
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900/80 text-sm font-black"
                >
                  ↑
                </button>
                <div />
                <button
                  type="button"
                  onTouchStart={() => { touchMoveRef.current.x = -1; }}
                  onTouchEnd={() => { touchMoveRef.current.x = 0; }}
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900/80 text-sm font-black"
                >
                  ←
                </button>
                <button
                  type="button"
                  onTouchStart={() => { touchMoveRef.current.z = 1; }}
                  onTouchEnd={() => { touchMoveRef.current.z = 0; }}
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900/80 text-sm font-black"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onTouchStart={() => { touchMoveRef.current.x = 1; }}
                  onTouchEnd={() => { touchMoveRef.current.x = 0; }}
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900/80 text-sm font-black"
                >
                  →
                </button>
              </div>
              <button
                type="button"
                onTouchStart={() => { touchMoveRef.current.dash = true; }}
                className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-cyan-400 text-xs font-black text-slate-950 shadow-lg"
              >
                DASH
              </button>
            </div>
          )}

          {/* Winner Banner & Actions */}
          {s.phase === "finished" && (
            <div className="absolute inset-x-0 bottom-4 z-20 mx-auto w-[92%] max-w-lg rounded-2xl border border-cyan-400/40 bg-slate-950/92 p-5 text-center shadow-2xl backdrop-blur-md">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300 uppercase">
                <Trophy className="h-4 w-4" />
                <span>
                  {mode === "watch" || mode === "daily"
                    ? pickedBallId === s.winnerBallId
                      ? "Correct Pick! +Points & Streak!"
                      : "Nice Try — Better Luck Next Duel!"
                    : "Match Complete"}
                </span>
              </div>
              <h3 className="mt-1 text-2xl font-black text-white">
                {s.winnerName} won with {s.winnerHeartsLeft} {s.winnerHeartsLeft === 1 ? "heart" : "hearts"} left!
              </h3>

              {copiedMsg && (
                <p className="mt-1.5 text-xs font-bold text-emerald-400">{copiedMsg}</p>
              )}

              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {mode === "survival" && s.winnerId === "p1" ? (
                  <button
                    type="button"
                    onClick={() => startSoloDuel(true, survivalWave + 1)}
                    className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-slate-950"
                  >
                    Next Wave (Wave {survivalWave + 1}) →
                  </button>
                ) : mode === "watch" || mode === "daily" ? (
                  <button
                    type="button"
                    onClick={startWatchAndGuess}
                    className="rounded-xl bg-cyan-400 px-4 py-2 text-xs font-black text-slate-950"
                  >
                    Next Random Duel
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => launchMatch(activeConfig, mode, false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-black text-slate-950"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Rematch
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => launchMatch(activeConfig, "replay", false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold"
                >
                  <Film className="h-3.5 w-3.5" /> Replay
                </button>
                <button
                  type="button"
                  onClick={handleCopyResult}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Result
                </button>
                <button
                  type="button"
                  onClick={handleSaveClip}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold"
                >
                  <Video className="h-3.5 w-3.5" /> {recording ? "Recording…" : "Save Clip"}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
