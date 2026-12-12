"use client";

import { useCallback, useEffect, useRef } from "react";
import * as THREE from "three";
import {
  Crown,
  Flame,
  Globe2,
  Maximize2,
  Minimize2,
  WifiOff,
} from "lucide-react";
import { BIRDS_BY_ID } from "@/lib/multiplayer/birds";
import {
  ENVIRONMENTS_BY_ID,
  INITIAL_LIVES,
  LEVELS_BY_ID,
  type CountryEnvironmentId,
  type FlappyGameMode,
  type FlappyLevelId,
} from "@/lib/multiplayer/gameConfig";
import {
  MP_BIRD_X,
  MP_FLAP_VELOCITY,
  MP_FLAPPY_HEIGHT,
  MP_FLAPPY_WIDTH,
  MP_GRAVITY,
  MP_GROUND_HEIGHT,
  MP_MAX_FALL_SPEED,
  MP_PILLAR_WIDTH,
  MP_START_BIRD_Y,
} from "@/lib/multiplayer/physics";
import type {
  GameStateSnapshot,
  MatchPlayerSnapshot,
} from "@/lib/multiplayer/protocol";
import { ThreeStage, type ThreeStageContext } from "@/components/three/ThreeStage";
import { setupStudioScene } from "@/lib/three/studioLighting";
import { disposeObject3D } from "@/lib/three/materials";
import { createBirdRigById, type StylizedBirdRig } from "@/lib/three/birds";
import {
  buildCountryEnvironment3D,
  flappyToWorldX,
  flappyToWorldY,
} from "@/lib/three/environments";
import { ParticleSystem3D } from "@/lib/three/particles";
import { BirdBadgeSvg } from "./BirdBadgeSvg";
import { LivesHearts } from "./LivesHearts";

interface FlappyMultiplayerArenaProps {
  localPlayerId: string;
  level: FlappyLevelId;
  gameMode: FlappyGameMode;
  environmentId: CountryEnvironmentId;
  /** High-frequency mutable snapshot updated at 20Hz without causing React re-renders */
  gameStateRef: React.MutableRefObject<GameStateSnapshot | null>;
  /** Lightweight HUD player summaries — only re-renders when score, lives, alive, connected, or rank changes */
  hudPlayers: MatchPlayerSnapshot[];
  countdownSeconds: number | null;
  onFlap: () => void;
  /** Mutable refs for one-shot 3D particle bursts without React re-renders */
  pendingScoreBurstRef: React.MutableRefObject<string | null>;
  pendingHitBurstRef: React.MutableRefObject<string | null>;
  pendingElimBurstRef: React.MutableRefObject<string | null>;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

interface SmoothedBirdVisual {
  playerId: string;
  y: number;
  vy: number;
  wingPhase: number;
  alive: boolean;
  lastFlapSeq: number;
  rig: StylizedBirdRig;
}

/**
 * Lightweight 2D Canvas fallback renderer themed to the active country environment
 * (including flame rim markers in Fire Flame Mode).
 */
function FallbackCanvas2D({
  stateRef,
  localPlayerId,
  environmentId,
  onFlap,
}: {
  stateRef: React.MutableRefObject<GameStateSnapshot | null>;
  localPlayerId: string;
  environmentId: CountryEnvironmentId;
  onFlap: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;
    let disposed = false;
    const envSpec = ENVIRONMENTS_BY_ID[environmentId] ?? ENVIRONMENTS_BY_ID.china;

    const draw = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) return;

      const canvas = canvasRef.current;
      const snap = stateRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          if (
            canvas.width !== MP_FLAPPY_WIDTH * dpr ||
            canvas.height !== MP_FLAPPY_HEIGHT * dpr
          ) {
            canvas.width = MP_FLAPPY_WIDTH * dpr;
            canvas.height = MP_FLAPPY_HEIGHT * dpr;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          ctx.fillStyle = envSpec.skyHex;
          ctx.fillRect(0, 0, MP_FLAPPY_WIDTH, MP_FLAPPY_HEIGHT);

          const groundY = MP_FLAPPY_HEIGHT - MP_GROUND_HEIGHT;
          ctx.fillStyle = envSpec.turfHex;
          ctx.fillRect(0, groundY, MP_FLAPPY_WIDTH, 8);
          ctx.fillStyle = envSpec.groundHex;
          ctx.fillRect(0, groundY + 8, MP_FLAPPY_WIDTH, MP_GROUND_HEIGHT - 8);

          if (snap) {
            const flicker = Math.sin(now * 0.014) * 3;
            for (const p of snap.obstacles) {
              ctx.fillStyle = envSpec.pillarHex;
              ctx.fillRect(p.x, 0, MP_PILLAR_WIDTH, p.gapTop);
              const botY = p.gapTop + p.gapHeight;
              ctx.fillRect(
                p.x,
                botY,
                MP_PILLAR_WIDTH,
                Math.max(0, groundY - botY)
              );

              // Cap trim
              ctx.fillStyle = envSpec.capHex;
              ctx.fillRect(p.x - 4, Math.max(0, p.gapTop - 12), MP_PILLAR_WIDTH + 8, 12);
              ctx.fillRect(p.x - 4, botY, MP_PILLAR_WIDTH + 8, 12);

              // Subtle outer-rim flames in Fire Flame Mode (never inside safe passage)
              if (p.hasFire) {
                ctx.fillStyle = envSpec.flameTintHex;
                for (const fx of [p.x + 8, p.x + MP_PILLAR_WIDTH - 8]) {
                  // Upper flame rising upward away from gap
                  ctx.beginPath();
                  ctx.moveTo(fx - 7, p.gapTop - 12);
                  ctx.lineTo(fx, p.gapTop - 28 - flicker);
                  ctx.lineTo(fx + 7, p.gapTop - 12);
                  ctx.fill();
                  // Lower flame pointing downward away from gap
                  ctx.beginPath();
                  ctx.moveTo(fx - 7, botY + 12);
                  ctx.lineTo(fx, botY + 28 + flicker);
                  ctx.lineTo(fx + 7, botY + 12);
                  ctx.fill();
                }
              }
            }

            const sorted = [...snap.players].sort((a, b) =>
              a.playerId === localPlayerId
                ? 1
                : b.playerId === localPlayerId
                ? -1
                : 0
            );
            for (const pl of sorted) {
              const spec = BIRDS_BY_ID[pl.birdId];
              const isLocal = pl.playerId === localPlayerId;
              ctx.save();
              const pulse = pl.invulnerable
                ? 0.45 + Math.abs(Math.sin(now * 0.018)) * 0.5
                : 1;
              ctx.globalAlpha = (!pl.alive ? 0.3 : isLocal ? 1 : 0.74) * pulse;
              ctx.fillStyle = spec.bodyHex;
              ctx.beginPath();
              ctx.arc(MP_BIRD_X, pl.y, 14, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = envSpec.isNight ? "#F8FAFC" : "#20242C";
              ctx.font = "600 11px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText(pl.nickname, MP_BIRD_X, pl.y - 20);
              ctx.restore();
            }
          }
        }
      }
    };
    rafId = window.requestAnimationFrame(draw);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [stateRef, localPlayerId, environmentId]);

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={(e) => {
        e.preventDefault();
        onFlap();
      }}
      className="block h-full w-full cursor-pointer touch-none select-none"
    />
  );
}

export function FlappyMultiplayerArena({
  localPlayerId,
  level,
  gameMode,
  environmentId,
  gameStateRef,
  hudPlayers,
  countdownSeconds,
  onFlap,
  pendingScoreBurstRef,
  pendingHitBurstRef,
  pendingElimBurstRef,
  isFullscreen = false,
  onToggleFullscreen,
}: FlappyMultiplayerArenaProps) {
  const countdownRef = useRef<number | null>(countdownSeconds);
  const envIdRef = useRef<CountryEnvironmentId>(environmentId);
  const localPredictRef = useRef<{
    y: number;
    vy: number;
    flapStamp: number;
    initialized: boolean;
  }>({
    y: MP_START_BIRD_Y,
    vy: 0,
    flapStamp: 0,
    initialized: false,
  });

  // Direct DOM ref map for 60fps floating nameplates with zero React re-renders
  const labelDomMapRef = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    envIdRef.current = environmentId;
  }, [environmentId]);

  useEffect(() => {
    countdownRef.current = countdownSeconds;
    if (countdownSeconds !== null && countdownSeconds > 0) {
      localPredictRef.current.y = MP_START_BIRD_Y;
      localPredictRef.current.vy = 0;
      localPredictRef.current.initialized = true;
    }
  }, [countdownSeconds]);

  const handleLocalFlap = useCallback(() => {
    if (countdownRef.current !== null && countdownRef.current > 0) return;
    const snap = gameStateRef.current;
    const me = snap?.players.find((p) => p.playerId === localPlayerId);
    if (me && !me.alive) return;

    localPredictRef.current.vy = MP_FLAP_VELOCITY;
    localPredictRef.current.flapStamp = performance.now();
    onFlap();
  }, [gameStateRef, localPlayerId, onFlap]);

  // Keyboard controls (Space / ArrowUp / W)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "BUTTON")
      ) {
        return;
      }
      if (
        e.key === " " ||
        e.key === "ArrowUp" ||
        e.key === "w" ||
        e.key === "W"
      ) {
        e.preventDefault();
        handleLocalFlap();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleLocalFlap]);

  // Real-Time Three.js 4-Player 3D Country World (loads ONLY the active country environment!)
  const setupScene = useCallback(
    (ctx: ThreeStageContext) => {
      const { scene, renderer, camera, profile, onFrame } = ctx;
      const envSpec =
        ENVIRONMENTS_BY_ID[envIdRef.current] ?? ENVIRONMENTS_BY_ID.china;

      setupStudioScene(scene, renderer, profile, {
        backgroundColor: new THREE.Color(envSpec.skyHex).getHex(),
        shadowBounds: 10,
        keyPosition: [6, 12, 10],
        keyIntensity: envSpec.isNight ? 1.25 : 1.5,
        fog: [16, 38],
      });

      const baseCam = new THREE.Vector3(0, 0.2, 13.8);
      camera.position.copy(baseCam);
      camera.lookAt(0, 0, 0);

      let activeEnv = buildCountryEnvironment3D(scene, envIdRef.current, 6);

      // Dynamic 3D Bird Rigs (up to 4 unique birds)
      const birdMap = new Map<string, SmoothedBirdVisual>();
      const birdsGroup = new THREE.Group();
      scene.add(birdsGroup);

      const particles = new ParticleSystem3D(
        100,
        profile.particleScale,
        "sphere"
      );
      scene.add(particles.mesh);

      const birdWorldX = flappyToWorldX(MP_BIRD_X);
      let shake = 0;

      onFrame((dt, elapsed) => {
        // Hot-swap country 3D world cleanly if a new match environment arrives
        if (activeEnv.environmentId !== envIdRef.current) {
          activeEnv.dispose();
          activeEnv = buildCountryEnvironment3D(scene, envIdRef.current, 6);
        }

        activeEnv.update(dt, elapsed);

        const snap = gameStateRef.current;
        const isCountingDown =
          countdownRef.current !== null && countdownRef.current > 0;

        if (snap) {
          const activeIds = new Set<string>();
          snap.players.forEach((pl, idx) => {
            activeIds.add(pl.playerId);
            let vis = birdMap.get(pl.playerId);
            if (!vis || vis.rig.id !== pl.birdId) {
              if (vis) {
                birdsGroup.remove(vis.rig.group);
                disposeObject3D(vis.rig.group);
              }
              const rig = createBirdRigById(pl.birdId);
              rig.group.scale.setScalar(0.56);
              birdsGroup.add(rig.group);
              vis = {
                playerId: pl.playerId,
                y: pl.y,
                vy: pl.vy,
                wingPhase: 0,
                alive: pl.alive,
                lastFlapSeq: pl.lastFlapSeq,
                rig,
              };
              birdMap.set(pl.playerId, vis);
            }

            const isLocal = pl.playerId === localPlayerId;
            if (isLocal) {
              if (
                !localPredictRef.current.initialized ||
                !pl.alive ||
                isCountingDown ||
                Math.abs(localPredictRef.current.y - pl.y) > 44
              ) {
                localPredictRef.current.y = pl.y;
                localPredictRef.current.vy = pl.vy;
                localPredictRef.current.initialized = true;
              }

              if (pl.alive && !isCountingDown) {
                const prevVy = localPredictRef.current.vy;
                const nextVy = Math.min(
                  MP_MAX_FALL_SPEED,
                  prevVy + MP_GRAVITY * dt
                );
                localPredictRef.current.vy = nextVy;
                localPredictRef.current.y += (prevVy + nextVy) * 0.5 * dt;
                localPredictRef.current.y +=
                  (pl.y - localPredictRef.current.y) * Math.min(1, dt * 11);
                vis.y = localPredictRef.current.y;
                vis.vy = localPredictRef.current.vy;
                if (performance.now() - localPredictRef.current.flapStamp < 180) {
                  vis.wingPhase = 1;
                }
              } else {
                vis.y = pl.y;
                vis.vy = pl.vy;
              }
            } else {
              vis.y += (pl.y - vis.y) * Math.min(1, dt * 15);
              vis.vy = pl.vy;
              if (pl.lastFlapSeq > vis.lastFlapSeq) {
                vis.lastFlapSeq = pl.lastFlapSeq;
                vis.wingPhase = 1;
              }
            }

            vis.wingPhase = Math.max(0, vis.wingPhase - dt * 3.8);
            vis.alive = pl.alive;

            const zLane = isLocal ? 0.35 : -0.25 - (idx % 3) * 0.28;
            const bob = isCountingDown ? Math.sin(elapsed * 4.5 + idx) * 0.16 : 0;
            vis.rig.group.position.set(
              birdWorldX + (isLocal ? 0 : -0.06 * ((idx % 3) + 1)),
              flappyToWorldY(vis.y) + bob,
              zLane
            );

            // 60fps direct DOM nameplate sync
            const labelEl = labelDomMapRef.current.get(pl.playerId);
            if (labelEl) {
              const topPct = Math.max(
                4,
                Math.min(86, ((vis.y - 26) / MP_FLAPPY_HEIGHT) * 100)
              );
              labelEl.style.top = `${topPct.toFixed(2)}%`;
            }

            if (!pl.alive) {
              vis.rig.setOpacity(0.26);
              vis.rig.group.rotation.z = -1.25;
            } else if (!pl.connected) {
              vis.rig.setOpacity(0.45);
              vis.rig.group.rotation.z = 0;
            } else {
              const baseOpacity = isLocal ? 1.0 : 0.84;
              const invulnPulse = pl.invulnerable
                ? 0.42 + Math.abs(Math.sin(elapsed * 16)) * 0.58
                : 1.0;
              vis.rig.setOpacity(baseOpacity * invulnPulse);
              const pitch = Math.max(-0.78, Math.min(0.48, -vis.vy / 560));
              vis.rig.group.rotation.z +=
                (pitch - vis.rig.group.rotation.z) * Math.min(1, dt * 14);
            }

            const flapAngle = isCountingDown
              ? Math.sin(elapsed * 7 + idx) * 0.4
              : vis.wingPhase > 0
              ? Math.sin(vis.wingPhase * Math.PI) * 0.92
              : -0.18;
            vis.rig.leftWing.rotation.x = flapAngle;
            vis.rig.rightWing.rotation.x = -flapAngle;
            vis.rig.tail.rotation.z = Math.sin(elapsed * 6 + idx) * 0.1;

            // One-shot particle bursts
            if (pendingScoreBurstRef.current === pl.playerId) {
              pendingScoreBurstRef.current = null;
              particles.burst({
                position: [birdWorldX + 0.3, flappyToWorldY(vis.y) + 0.25, zLane],
                count: isLocal ? 12 : 6,
                colors: [0xf5c85b, 0xfff5d6, BIRDS_BY_ID[pl.birdId].bodyHex],
                speed: 3.4,
                upwardBias: 2.4,
                size: 0.68,
                life: 0.5,
              });
            }
            if (pendingHitBurstRef.current === pl.playerId) {
              pendingHitBurstRef.current = null;
              if (isLocal) shake = 0.24;
              particles.burst({
                position: [birdWorldX, flappyToWorldY(vis.y), zLane],
                count: 12,
                colors: [0xf59e0b, 0xfef3c7, 0xe11d48],
                speed: 3.2,
                upwardBias: 1.8,
                size: 0.62,
                life: 0.45,
              });
            }
            if (pendingElimBurstRef.current === pl.playerId) {
              pendingElimBurstRef.current = null;
              if (isLocal) shake = 0.38;
              particles.burst({
                position: [birdWorldX, flappyToWorldY(vis.y), zLane],
                count: 18,
                colors: [BIRDS_BY_ID[pl.birdId].bodyHex, 0xffffff, 0xd9513f],
                speed: 4.0,
                upwardBias: 2.2,
              });
            }
          });

          for (const [id, vis] of birdMap.entries()) {
            if (!activeIds.has(id)) {
              birdsGroup.remove(vis.rig.group);
              disposeObject3D(vis.rig.group);
              birdMap.delete(id);
            }
          }

          activeEnv.syncObstacles(snap.obstacles, elapsed);
        }

        if (shake > 0.005) {
          camera.position.set(
            baseCam.x + (Math.random() - 0.5) * shake,
            baseCam.y + (Math.random() - 0.5) * shake,
            baseCam.z
          );
          shake = Math.max(0, shake - dt * 1.8);
        } else {
          camera.position.lerp(baseCam, Math.min(1, dt * 8));
        }

        particles.update(dt);
      });

      return () => {
        activeEnv.dispose();
        for (const vis of birdMap.values()) {
          disposeObject3D(vis.rig.group);
        }
        birdMap.clear();
      };
    },
    [
      gameStateRef,
      localPlayerId,
      pendingElimBurstRef,
      pendingHitBurstRef,
      pendingScoreBurstRef,
    ]
  );

  const rankedPlayers = [...hudPlayers].sort(
    (a, b) => a.rank - b.rank || b.score - a.score
  );
  const localPlayer = hudPlayers.find((p) => p.playerId === localPlayerId);
  const leftPct = (MP_BIRD_X / MP_FLAPPY_WIDTH) * 100;
  const levelCfg = LEVELS_BY_ID[level];
  const envSpec = ENVIRONMENTS_BY_ID[environmentId];

  return (
    <div
      className={
        isFullscreen
          ? "flex min-h-0 flex-1 flex-col gap-3 overflow-hidden lg:flex-row lg:items-stretch lg:justify-center lg:gap-5"
          : "grid gap-5 lg:grid-cols-12 lg:items-start"
      }
    >
      {/* Main 3D Arena Column */}
      <div
        className={
          isFullscreen
            ? "flex min-h-0 flex-1 flex-col items-center justify-center"
            : "lg:col-span-8"
        }
      >
        {/* Match Context Strip: Level, Mode, Country Environment + Controls */}
        <div
          className={`mb-2 flex w-full flex-wrap items-center justify-between gap-2 ${
            isFullscreen ? "max-w-[680px]" : ""
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
            <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-semibold text-[var(--text-primary)]">
              {levelCfg.name} · {levelCfg.difficultyLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                gameMode === "fire"
                  ? "bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200"
                  : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              {gameMode === "fire" && <Flame className="h-3 w-3" />}
              {gameMode === "fire" ? "Fire Flame Mode" : "Classic Mode"}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[var(--text-secondary)]">
              <Globe2 className="h-3 w-3 text-[var(--accent)]" />
              {envSpec.country}: {envSpec.title}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={
                  isFullscreen ? "Exit fullscreen mode" : "Enter fullscreen mode"
                }
                title={isFullscreen ? "Exit Fullscreen (Esc)" : "Fullscreen"}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3 w-3" />
                    <span className="hidden sm:inline">Exit</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3 w-3" />
                    <span className="hidden sm:inline">Fullscreen</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Aspect-Locked Responsive 3D Stage */}
        <div
          style={{ backgroundColor: envSpec.skyHex }}
          className={`relative mx-auto aspect-[440/520] overflow-hidden rounded-[12px] border shadow-sm transition-colors ${
            localPlayer?.invulnerable
              ? "border-sky-400 ring-2 ring-sky-400/35"
              : "border-[var(--border-strong)]"
          } ${
            isFullscreen
              ? "h-full max-h-[calc(100dvh-11.5rem)] w-auto max-w-full lg:max-h-[calc(100dvh-7rem)]"
              : "w-full max-w-[460px]"
          }`}
        >
          <ThreeStage
            setup={setupScene}
            fov={42}
            ariaLabel={`4-Player 3D Flappy Multiplayer Arena — ${envSpec.country} ${envSpec.title}`}
            fallback={
              <FallbackCanvas2D
                stateRef={gameStateRef}
                localPlayerId={localPlayerId}
                environmentId={environmentId}
                onFlap={handleLocalFlap}
              />
            }
            onPointerDown={(e) => {
              e.preventDefault();
              handleLocalFlap();
            }}
            className="h-full w-full cursor-pointer"
          />

          {/* 60fps Ref-Driven Player Name Labels over Birds */}
          {hudPlayers.length > 0 && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {hudPlayers.map((pl) => {
                const isLocal = pl.playerId === localPlayerId;
                const initialTopPct = Math.max(
                  4,
                  Math.min(86, ((pl.y - 26) / MP_FLAPPY_HEIGHT) * 100)
                );
                return (
                  <div
                    key={pl.playerId}
                    ref={(el) => {
                      if (el) {
                        labelDomMapRef.current.set(pl.playerId, el);
                      } else {
                        labelDomMapRef.current.delete(pl.playerId);
                      }
                    }}
                    style={{
                      top: `${initialTopPct}%`,
                      left: `${leftPct}%`,
                      transform: "translate(-50%, -100%)",
                    }}
                    className={`absolute whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-xs will-change-[top] ${
                      !pl.alive
                        ? "bg-slate-700/60 text-white/80 line-through"
                        : isLocal
                        ? "bg-[var(--accent)] text-white ring-1 ring-white/80"
                        : "bg-[var(--surface)]/88 text-[var(--text-primary)] ring-1 ring-[var(--border)]"
                    }`}
                  >
                    {pl.nickname}
                  </div>
                );
              })}
            </div>
          )}

          {/* Top Local HUD: Score + 3-Life Hearts Pill */}
          {localPlayer && countdownSeconds === null && (
            <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
              <div className="rounded-full bg-[var(--surface)]/92 px-3 py-1.5 shadow-xs ring-1 ring-[var(--border)]">
                <LivesHearts
                  lives={localPlayer.lives}
                  maxLives={localPlayer.maxLives ?? INITIAL_LIVES}
                  invulnerable={localPlayer.invulnerable}
                />
              </div>
              <span className="rounded-full bg-[var(--surface)]/92 px-4 py-1 font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border)]">
                {localPlayer.score}
              </span>
            </div>
          )}

          {/* Synchronized Countdown Overlay */}
          {countdownSeconds !== null && countdownSeconds > 0 && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#182230]/40 backdrop-blur-[1px]">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 px-8 py-5 text-center shadow-lg">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--accent)]">
                  {envSpec.country} · {envSpec.title}
                </p>
                <p className="mt-1 font-mono text-5xl font-bold tabular-nums text-[var(--text-primary)]">
                  {countdownSeconds}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  {levelCfg.name} ({levelCfg.difficultyLabel}) ·{" "}
                  {gameMode === "fire" ? "Fire Flame Mode" : "Classic Mode"} · 3
                  Lives
                </p>
              </div>
            </div>
          )}

          {/* Eliminated Spectator Pill */}
          {localPlayer && !localPlayer.alive && (
            <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center px-4">
              <div className="rounded-lg border border-rose-300 bg-[var(--surface)]/95 px-4 py-2 text-center shadow-md">
                <p className="text-xs font-semibold text-rose-600">
                  Eliminated (0/3 Lives) · Final Score: {localPlayer.score}{" "}
                  (Rank #{localPlayer.rank})
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Spectating remaining competitors until match ends...
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live 4-Player Scoreboard, Rankings & Per-Player Hearts */}
      <div
        className={`rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3.5 sm:p-4 ${
          isFullscreen
            ? "shrink-0 lg:w-76 lg:self-center"
            : "lg:col-span-4"
        }`}
      >
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Live Standings
        </h2>
        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
          Server-validated scores, lives &amp; rankings
        </p>

        <ul
          className={`mt-2.5 ${
            isFullscreen
              ? "grid grid-cols-2 gap-2 lg:grid-cols-1"
              : "space-y-2"
          }`}
        >
          {rankedPlayers.map((pl) => {
            const isLocal = pl.playerId === localPlayerId;
            return (
              <li
                key={pl.playerId}
                className={`flex items-center justify-between gap-2 rounded-[10px] border p-2 ${
                  isLocal
                    ? "border-[var(--accent)] bg-[var(--surface)] ring-1 ring-[var(--accent)]/25"
                    : "border-[var(--border)] bg-[var(--surface)]"
                } ${!pl.alive ? "opacity-70" : ""}`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${
                      pl.rank === 1
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300"
                        : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {pl.rank === 1 ? (
                      <Crown className="h-3.5 w-3.5" />
                    ) : (
                      `#${pl.rank}`
                    )}
                  </span>
                  <BirdBadgeSvg
                    birdId={pl.birdId}
                    className="h-7 w-7 shrink-0 sm:h-8 sm:w-8"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {pl.nickname}
                      {isLocal && (
                        <span className="ml-1 text-[10px] font-medium text-[var(--accent)]">
                          (You)
                        </span>
                      )}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <LivesHearts
                        lives={pl.lives}
                        maxLives={pl.maxLives ?? INITIAL_LIVES}
                        invulnerable={pl.invulnerable}
                        size="sm"
                      />
                      {!pl.connected && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-600">
                          <WifiOff className="h-2.5 w-2.5" />
                          Reconnecting
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span className="font-mono text-base font-bold tabular-nums text-[var(--text-primary)] sm:text-lg">
                  {pl.score}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
