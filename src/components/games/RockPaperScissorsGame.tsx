"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RotateCcw, Users } from "lucide-react";
import {
  describeRpsRound,
  determineRpsOutcome,
  getRandomRpsChoice,
  RPS_CHOICES,
  RPS_LABELS,
  type RpsChoice,
  type RpsOutcome,
  type RpsRound,
} from "@/lib/games/rockPaperScissors";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useGameAudio } from "@/hooks/useGameAudio";
import { ThreeStage, type ThreeStageContext } from "@/components/three/ThreeStage";
import { setupStudioScene } from "@/lib/three/studioLighting";
import {
  createMatteMaterial,
  createSatinMaterial,
} from "@/lib/three/materials";
import { createStylizedHandRig } from "@/lib/three/characters";
import { ParticleSystem3D } from "@/lib/three/particles";

function ChoiceMiniIcon({ choice }: { choice: RpsChoice }) {
  if (choice === "rock") {
    return (
      <svg viewBox="0 0 48 48" className="h-8 w-8" aria-hidden="true">
        <polygon
          points="24,6 40,16 37,35 23,42 10,33 12,16"
          fill="currentColor"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (choice === "paper") {
    return (
      <svg viewBox="0 0 48 48" className="h-8 w-8" aria-hidden="true">
        <rect
          x="12"
          y="7"
          width="24"
          height="34"
          rx="4"
          fill="currentColor"
          fillOpacity="0.14"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <line x1="17" y1="18" x2="31" y2="18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="17" y1="26" x2="31" y2="26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className="h-8 w-8" aria-hidden="true">
      <circle cx="16" cy="34" r="5" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="32" cy="34" r="5" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <line x1="19" y1="29" x2="34" y2="9" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
      <line x1="29" y1="29" x2="14" y2="9" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

interface RpsVisualBridge {
  phase: "idle" | "countdown" | "revealed";
  phaseStart: number;
  playerPose: RpsChoice;
  cpuPose: RpsChoice;
  outcome: RpsOutcome | null;
  pendingBurst: RpsOutcome | null;
}

export function RockPaperScissorsGame() {
  const [matchMode, setMatchMode] = useState<"endless" | "bo5">("endless");
  const [wins, setWins] = useState(0);
  const [losses, setLosses] = useState(0);
  const [draws, setDraws] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lastRound, setLastRound] = useState<RpsRound | null>(null);
  const [history, setHistory] = useState<RpsRound[]>([]);

  const { hydrated, getBestScore, recordBestScore } = useArcadeStorage();
  const bestStreak = hydrated ? getBestScore("rock-paper-scissors") ?? 0 : 0;
  const audio = useGameAudio("rock-paper-scissors");
  const roundTimersRef = useRef<number[]>([]);

  const visualRef = useRef<RpsVisualBridge>({
    phase: "idle",
    phaseStart: 0,
    playerPose: "rock",
    cpuPose: "rock",
    outcome: null,
    pendingBurst: null,
  });

  const clearRoundTimers = useCallback(() => {
    roundTimersRef.current.forEach((id) => window.clearTimeout(id));
    roundTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearRoundTimers();
  }, [clearRoundTimers]);

  const matchWinner: "player" | "cpu" | null =
    matchMode === "bo5"
      ? wins >= 3
        ? "player"
        : losses >= 3
        ? "cpu"
        : null
      : null;

  const playChoice = useCallback(
    (choice: RpsChoice) => {
      if (matchWinner) return;

      const cpu = getRandomRpsChoice();
      const outcome: RpsOutcome = determineRpsOutcome(choice, cpu);
      const round: RpsRound = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        player: choice,
        computer: cpu,
        outcome,
      };

      // Trigger 3D countdown bob -> crisp hand pose reveal synchronized with audio
      clearRoundTimers();
      visualRef.current = {
        phase: "countdown",
        phaseStart: performance.now(),
        playerPose: choice,
        cpuPose: cpu,
        outcome,
        pendingBurst: null,
      };

      audio.play("countdown");

      const revealId = window.setTimeout(() => {
        visualRef.current.phase = "revealed";
        visualRef.current.phaseStart = performance.now();
        visualRef.current.pendingBurst = outcome;
        audio.play("reveal");
        setLastRound(round);
        setHistory((prev) => [round, ...prev].slice(0, 8));

        if (outcome === "win") {
          setWins((w) => w + 1);
          setStreak((s) => {
            const next = s + 1;
            recordBestScore("rock-paper-scissors", next);
            return next;
          });
        } else if (outcome === "lose") {
          setLosses((l) => l + 1);
          setStreak(0);
        } else {
          setDraws((d) => d + 1);
        }
      }, 170);

      const outcomeId = window.setTimeout(() => {
        if (outcome === "win") audio.play("win");
        else if (outcome === "lose") audio.play("loss");
        else audio.play("draw");
      }, 280);

      roundTimersRef.current.push(revealId, outcomeId);
    },
    [matchWinner, recordBestScore, audio, clearRoundTimers]
  );

  const resetAll = useCallback(() => {
    clearRoundTimers();
    audio.play("newRound");
    visualRef.current = {
      phase: "idle",
      phaseStart: performance.now(),
      playerPose: "rock",
      cpuPose: "rock",
      outcome: null,
      pendingBurst: null,
    };
    setWins(0);
    setLosses(0);
    setDraws(0);
    setStreak(0);
    setLastRound(null);
    setHistory([]);
  }, [audio, clearRoundTimers]);

  const switchMode = (nextMode: "endless" | "bo5") => {
    setMatchMode(nextMode);
    resetAll();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.key === "1") playChoice("rock");
      if (e.key === "2") playChoice("paper");
      if (e.key === "3") playChoice("scissors");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playChoice]);

  // Three.js Articulated 3D Dual-Hand Arena
  const setupScene = useCallback((ctx: ThreeStageContext) => {
    const { scene, renderer, camera, profile, onFrame } = ctx;

    setupStudioScene(scene, renderer, profile, {
      backgroundColor: 0xf4efe9,
      shadowBounds: 7,
      keyPosition: [4, 9, 8],
      keyIntensity: 1.5,
    });

    camera.position.set(0, 2.25, 7.6);
    camera.lookAt(0, 0.2, 0);

    // Arena tabletop & dual sculpted pedestals
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.8, 0.4, 48),
      createMatteMaterial(0xebe4da, { roughness: 0.78 })
    );
    floor.position.y = -1.6;
    floor.receiveShadow = true;
    scene.add(floor);

    const buildPedestal = (x: number, ringColor: number) => {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.32, 1.48, 0.34, 32),
        createSatinMaterial(0xffffff, { roughness: 0.38, clearcoat: 0.25 })
      );
      base.position.set(x, -1.24, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      scene.add(base);

      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(1.33, 0.055, 10, 36),
        createSatinMaterial(ringColor, { roughness: 0.3, clearcoat: 0.4 })
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.set(x, -1.07, 0);
      scene.add(trim);
    };

    buildPedestal(-2.0, 0x466387);
    buildPedestal(2.0, 0xc77738);

    // Articulated 3D Hands (Player left, Computer right)
    const playerHand = createStylizedHandRig(0x466387);
    playerHand.group.position.set(-2.0, 0.15, 0);
    playerHand.group.rotation.y = 0.45;
    scene.add(playerHand.group);

    const cpuHand = createStylizedHandRig(0xc77738);
    cpuHand.group.position.set(2.0, 0.15, 0);
    cpuHand.group.rotation.y = -0.45;
    cpuHand.group.scale.x = -1; // mirrored right-side opponent hand
    scene.add(cpuHand.group);

    const particles = new ParticleSystem3D(100, profile.particleScale, "cube");
    scene.add(particles.mesh);

    let appliedPhase: string = "idle";

    onFrame((dt, elapsed) => {
      const vis = visualRef.current;
      const now = performance.now();
      const age = (now - vis.phaseStart) / 1000;

      if (vis.phase === "idle") {
        if (appliedPhase !== "idle") {
          playerHand.setPose("rock");
          cpuHand.setPose("rock");
          appliedPhase = "idle";
        }
        playerHand.group.position.set(-2.0, 0.15 + Math.sin(elapsed * 2.4) * 0.08, 0);
        playerHand.group.rotation.set(0, 0.45 + Math.sin(elapsed * 1.6) * 0.06, 0);

        cpuHand.group.position.set(2.0, 0.15 + Math.sin(elapsed * 2.4 + 1.2) * 0.08, 0);
        cpuHand.group.rotation.set(0, -0.45 - Math.sin(elapsed * 1.6) * 0.06, 0);
      } else if (vis.phase === "countdown") {
        if (appliedPhase !== "countdown") {
          playerHand.setPose("rock");
          cpuHand.setPose("rock");
          appliedPhase = "countdown";
        }
        const bob = Math.sin(age * Math.PI * 12) * 0.32;
        playerHand.group.position.set(-1.85, 0.2 + Math.abs(bob), 0.1);
        playerHand.group.rotation.set(0.18 + bob * 0.35, 0.55, -0.1);

        cpuHand.group.position.set(1.85, 0.2 + Math.abs(bob), 0.1);
        cpuHand.group.rotation.set(0.18 + bob * 0.35, -0.55, 0.1);
      } else {
        if (appliedPhase !== `revealed-${vis.phaseStart}`) {
          playerHand.setPose(vis.playerPose);
          cpuHand.setPose(vis.cpuPose);
          appliedPhase = `revealed-${vis.phaseStart}`;
        }

        const revealEase = Math.min(1, age / 0.22);
        const punch = Math.sin(revealEase * Math.PI) * 0.38;

        const playerWinLift =
          vis.outcome === "win" ? 0.28 + Math.sin(elapsed * 5) * 0.08 : 0;
        const cpuWinLift =
          vis.outcome === "lose" ? 0.28 + Math.sin(elapsed * 5) * 0.08 : 0;
        const playerLoseTilt = vis.outcome === "lose" ? -0.32 : 0;
        const cpuLoseTilt = vis.outcome === "win" ? -0.32 : 0;

        playerHand.group.position.set(
          -1.65 + punch,
          0.18 + playerWinLift + (vis.outcome === "draw" ? Math.sin(elapsed * 4) * 0.06 : 0),
          0.25
        );
        playerHand.group.rotation.set(
          playerLoseTilt,
          0.32 + (vis.outcome === "win" ? Math.sin(elapsed * 4) * 0.12 : 0),
          vis.outcome === "lose" ? 0.22 : 0
        );

        cpuHand.group.position.set(
          1.65 - punch,
          0.18 + cpuWinLift + (vis.outcome === "draw" ? Math.sin(elapsed * 4) * 0.06 : 0),
          0.25
        );
        cpuHand.group.rotation.set(
          cpuLoseTilt,
          -0.32 - (vis.outcome === "lose" ? Math.sin(elapsed * 4) * 0.12 : 0),
          vis.outcome === "win" ? -0.22 : 0
        );
      }

      if (vis.pendingBurst) {
        if (vis.pendingBurst === "win") {
          particles.burst({
            position: [-1.5, 0.9, 0.2],
            count: 28,
            colors: [0x2f7d57, 0xe5a432, 0x466387, 0xffffff],
            speed: 4.5,
            upwardBias: 3.2,
          });
        } else if (vis.pendingBurst === "lose") {
          particles.burst({
            position: [1.5, 0.9, 0.2],
            count: 22,
            colors: [0xc77738, 0xe5a432, 0xd9534f],
            speed: 4.0,
            upwardBias: 2.8,
          });
        } else {
          particles.burst({
            position: [0, 0.5, 0.2],
            count: 16,
            colors: [0x94a3b8, 0xe2e8f0, 0x526b8a],
            speed: 3.6,
            upwardBias: 2.4,
          });
        }
        vis.pendingBurst = null;
      }

      particles.update(dt);
    });
  }, []);

  return (
    <div className="mx-auto max-w-xl">
      {/* Mode Switch & Reset */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1">
          <button
            type="button"
            onClick={() => switchMode("endless")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              matchMode === "endless"
                ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Endless Mode
          </button>
          <button
            type="button"
            onClick={() => switchMode("bo5")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              matchMode === "bo5"
                ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Best of 5
          </button>
        </div>

        <button
          type="button"
          onClick={resetAll}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
        >
          <RotateCcw className="h-4 w-4" />
          Reset Score
        </button>
      </div>

      {/* Scoreboard */}
      <div className="mb-5 grid grid-cols-4 gap-2.5 text-center">
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Wins
          </p>
          <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {wins}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Draws
          </p>
          <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-[var(--text-secondary)]">
            {draws}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Losses
          </p>
          <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-rose-700 dark:text-rose-400">
            {losses}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Streak
          </p>
          <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-[var(--accent)]">
            {streak}
            <span className="ml-1 text-[10px] font-normal text-[var(--text-muted)]">
              /{Math.max(bestStreak, streak)}
            </span>
          </p>
        </div>
      </div>

      {/* Real-Time 3D Hand Arena */}
      <div className="mb-5 overflow-hidden rounded-[12px] border border-[var(--border-strong)] bg-[#F4EFE9] shadow-sm">
        <ThreeStage
          setup={setupScene}
          fov={38}
          ariaLabel="3D Rock Paper Scissors animated hands arena"
          className="aspect-[16/9] w-full"
        >
          {/* Subtle Player / CPU labels */}
          <div className="pointer-events-none absolute inset-x-0 top-3 flex items-center justify-between px-4 text-xs font-semibold">
            <span className="rounded-md bg-[var(--surface)]/90 px-2.5 py-1 text-[#466387] ring-1 ring-[var(--border)]">
              You{lastRound ? ` · ${RPS_LABELS[lastRound.player]}` : ""}
            </span>
            <span className="rounded-md bg-[var(--surface)]/90 px-2.5 py-1 text-[#B26428] ring-1 ring-[var(--border)]">
              CPU{lastRound ? ` · ${RPS_LABELS[lastRound.computer]}` : ""}
            </span>
          </div>
        </ThreeStage>

        <div className="border-t border-[var(--border)] bg-[var(--surface)] p-3.5">
          <div
            role="status"
            aria-live="polite"
            className={`rounded-lg px-3.5 py-2 text-center text-sm font-medium ${
              !lastRound
                ? "bg-[var(--bg)] text-[var(--text-secondary)]"
                : lastRound.outcome === "win"
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                : lastRound.outcome === "lose"
                ? "bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                : "bg-[var(--surface-subtle)] text-[var(--text-primary)]"
            }`}
          >
            {matchWinner
              ? matchWinner === "player"
                ? "Match Complete — You won the Best-of-5 series!"
                : "Match Complete — Computer won the Best-of-5 series."
              : lastRound
              ? describeRpsRound(
                  lastRound.player,
                  lastRound.computer,
                  lastRound.outcome
                )
              : "Choose Rock, Paper, or Scissors below to throw!"}
          </div>

          {matchWinner && (
            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={resetAll}
                className="tile-3d inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tactile 3D Choice Buttons */}
      <div className="grid grid-cols-3 gap-3">
        {RPS_CHOICES.map((choice, idx) => (
          <button
            key={choice}
            type="button"
            disabled={Boolean(matchWinner)}
            onClick={() => playChoice(choice)}
            className="tile-3d flex flex-col items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-3.5 text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--surface-subtle)]/50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChoiceMiniIcon choice={choice} />
            <span className="text-sm font-semibold">{RPS_LABELS[choice]}</span>
            <span className="text-[11px] text-[var(--text-muted)]">
              Key {idx + 1}
            </span>
          </button>
        ))}
      </div>

      {/* Recent Rounds */}
      {history.length > 0 && (
        <div className="mt-6 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4">
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Recent Rounds
          </p>
          <ul className="divide-y divide-[var(--border)] text-xs">
            {history.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between py-2 first:pt-0 last:pb-0"
              >
                <span className="text-[var(--text-secondary)]">
                  You:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {RPS_LABELS[r.player]}
                  </strong>{" "}
                  vs CPU:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {RPS_LABELS[r.computer]}
                  </strong>
                </span>
                <span
                  className={`rounded px-2 py-0.5 font-semibold uppercase ${
                    r.outcome === "win"
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : r.outcome === "lose"
                      ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                      : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  {r.outcome}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Play Live Online Multiplayer CTA */}
      <div className="mt-5 flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
        <div>
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Challenge a Friend or Online Opponent Live
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Private rooms, random matchmaking, Best of 3 &amp; Best of 5.
          </p>
        </div>
        <Link
          href="/games/rock-paper-scissors-multiplayer"
          className="tile-3d inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
        >
          <Users className="h-3.5 w-3.5" />
          Multiplayer
        </Link>
      </div>
    </div>
  );
}
