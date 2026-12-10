"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  AlertCircle,
  ArrowLeft,
  Flame,
  Globe2,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Users,
  X,
} from "lucide-react";
import { BIRDS_BY_ID, type BirdId } from "@/lib/multiplayer/birds";
import {
  ENVIRONMENTS_BY_ID,
  INITIAL_LIVES,
  LEVELS_BY_ID,
  pickRandomEnvironment,
  RECOVERY_INVULN_MS,
  type CountryEnvironmentId,
  type FlappyGameMode,
  type FlappyLevelId,
} from "@/lib/multiplayer/gameConfig";
import {
  getStoredBirdId,
  getStoredGameMode,
  getStoredLevel,
  getStoredNickname,
  setStoredBirdId,
  setStoredGameMode,
  setStoredLevel,
  setStoredNickname,
} from "@/lib/multiplayer/client";
import { sanitizeNickname } from "@/lib/multiplayer/protocol";
import {
  checkMultiplayerCollision,
  computeSafeRecoveryY,
  createLevelObstacle,
  getLevelDifficulty,
  MP_BIRD_X,
  MP_FLAP_VELOCITY,
  MP_FLAPPY_HEIGHT,
  MP_FLAPPY_WIDTH,
  MP_GRAVITY,
  MP_GROUND_HEIGHT,
  MP_MAX_FALL_SPEED,
  MP_PILLAR_WIDTH,
  MP_START_BIRD_Y,
  updateObstacleMotion,
  type SharedObstacle,
} from "@/lib/multiplayer/physics";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useGameAudio } from "@/hooks/useGameAudio";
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
import { BirdBadgeSvg } from "@/components/flappy-multiplayer/BirdBadgeSvg";
import { BirdSelector } from "@/components/flappy-multiplayer/BirdSelector";
import { LivesHearts } from "@/components/flappy-multiplayer/LivesHearts";
import { MatchSettingsSelector } from "@/components/flappy-multiplayer/MatchSettingsSelector";

type FlappyPhase = "setup" | "countdown" | "playing" | "gameover";

interface SinglePlayerEngine {
  birdY: number;
  velocity: number;
  wingPhase: number;
  obstacles: SharedObstacle[];
  passedIds: Set<number>;
  nextObstacleId: number;
  elapsedSeconds: number;
  score: number;
  lives: number;
  invulnerableUntil: number;
  status: Exclude<FlappyPhase, "setup">;
  shake: number;
  crashSpin: number;
  level: FlappyLevelId;
  gameMode: FlappyGameMode;
  environmentId: CountryEnvironmentId;
}

function createInitialEngine(
  level: FlappyLevelId,
  gameMode: FlappyGameMode,
  environmentId: CountryEnvironmentId
): SinglePlayerEngine {
  return {
    birdY: MP_START_BIRD_Y,
    velocity: 0,
    wingPhase: 0,
    obstacles: [],
    passedIds: new Set<number>(),
    nextObstacleId: 1,
    elapsedSeconds: 0,
    score: 0,
    lives: INITIAL_LIVES,
    invulnerableUntil: 0,
    status: "countdown",
    shake: 0,
    crashSpin: 0,
    level,
    gameMode,
    environmentId,
  };
}

/**
 * Lightweight 2D Canvas fallback renderer themed to the active country world
 * and Fire Flame Mode rims for devices without WebGL or in 2D Lite Mode.
 */
function SinglePlayerFallback2D({
  engineRef,
  birdId,
  onFlap,
}: {
  engineRef: React.MutableRefObject<SinglePlayerEngine>;
  birdId: BirdId;
  onFlap: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;
    let disposed = false;

    const draw = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) return;

      const canvas = canvasRef.current;
      const e = engineRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const envSpec =
        ENVIRONMENTS_BY_ID[e.environmentId] ?? ENVIRONMENTS_BY_ID.china;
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

      const flicker = Math.sin(now * 0.014) * 3;
      for (const p of e.obstacles) {
        ctx.fillStyle = envSpec.pillarHex;
        ctx.fillRect(p.x, 0, MP_PILLAR_WIDTH, p.gapTop);
        const botY = p.gapTop + p.gapHeight;
        ctx.fillRect(p.x, botY, MP_PILLAR_WIDTH, Math.max(0, groundY - botY));

        ctx.fillStyle = envSpec.capHex;
        ctx.fillRect(p.x - 4, Math.max(0, p.gapTop - 12), MP_PILLAR_WIDTH + 8, 12);
        ctx.fillRect(p.x - 4, botY, MP_PILLAR_WIDTH + 8, 12);

        if (p.hasFire) {
          ctx.fillStyle = envSpec.flameTintHex;
          for (const fx of [p.x + 8, p.x + MP_PILLAR_WIDTH - 8]) {
            ctx.beginPath();
            ctx.moveTo(fx - 7, p.gapTop - 12);
            ctx.lineTo(fx, p.gapTop - 28 - flicker);
            ctx.lineTo(fx + 7, p.gapTop - 12);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(fx - 7, botY + 12);
            ctx.lineTo(fx, botY + 28 + flicker);
            ctx.lineTo(fx + 7, botY + 12);
            ctx.fill();
          }
        }
      }

      const spec = BIRDS_BY_ID[birdId];
      const invuln = performance.now() < e.invulnerableUntil;
      ctx.save();
      ctx.globalAlpha = invuln
        ? 0.45 + Math.abs(Math.sin(now * 0.018)) * 0.55
        : 1;
      ctx.fillStyle = spec.bodyHex;
      ctx.beginPath();
      ctx.arc(MP_BIRD_X, e.birdY, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [birdId, engineRef]);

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

export function FlappyGame() {
  const [phase, setPhase] = useState<FlappyPhase>("setup");
  const [selectedBird, setSelectedBird] = useState<BirdId>("sunny");
  const [nickname, setNickname] = useState<string>("");
  const [level, setLevel] = useState<FlappyLevelId>(1);
  const [gameMode, setGameMode] = useState<FlappyGameMode>("classic");
  const [environmentId, setEnvironmentId] =
    useState<CountryEnvironmentId>("china");
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [lifeLostNotice, setLifeLostNotice] = useState<string | null>(null);

  const [hud, setHud] = useState<{
    score: number;
    lives: number;
    invulnerable: boolean;
    status: Exclude<FlappyPhase, "setup">;
  }>({
    score: 0,
    lives: INITIAL_LIVES,
    invulnerable: false,
    status: "countdown",
  });

  const engineRef = useRef<SinglePlayerEngine>(
    createInitialEngine(1, "classic", "china")
  );
  const selectedBirdRef = useRef<BirdId>("sunny");
  const envIdRef = useRef<CountryEnvironmentId>("china");
  const bestAtRunStartRef = useRef<number>(0);
  const countdownTimerRef = useRef<number | null>(null);
  const gameOverTimerRef = useRef<number | null>(null);
  const lifeNoticeTimerRef = useRef<number | null>(null);
  const hudSigRef = useRef<string>("");

  const fullscreenContainerRef = useRef<HTMLDivElement>(null);
  const {
    isFullscreen,
    error: fullscreenError,
    enter: enterFullscreen,
    toggle: toggleFullscreen,
    clearError: clearFullscreenError,
  } = useFullscreen(fullscreenContainerRef);

  const { hydrated, getBestScore, recordBestScore } = useArcadeStorage();
  const bestScore = hydrated ? getBestScore("flappy-game") ?? 0 : 0;
  const audio = useGameAudio("flappy-game");

  // Load saved local preferences & pick initial random country environment on mount
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const savedBird = getStoredBirdId();
      const savedNick = getStoredNickname();
      const savedLevel = getStoredLevel();
      const savedMode = getStoredGameMode();
      const randomEnv = pickRandomEnvironment();

      setSelectedBird(savedBird);
      selectedBirdRef.current = savedBird;
      if (savedNick) setNickname(savedNick);
      setLevel(savedLevel);
      setGameMode(savedMode);
      setEnvironmentId(randomEnv);
      envIdRef.current = randomEnv;
      engineRef.current = createInitialEngine(savedLevel, savedMode, randomEnv);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    selectedBirdRef.current = selectedBird;
  }, [selectedBird]);

  useEffect(() => {
    envIdRef.current = environmentId;
  }, [environmentId]);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
      }
      if (gameOverTimerRef.current !== null) {
        window.clearTimeout(gameOverTimerRef.current);
      }
      if (lifeNoticeTimerRef.current !== null) {
        window.clearTimeout(lifeNoticeTimerRef.current);
      }
    };
  }, []);

  const syncHud = useCallback(
    (force = false) => {
      const e = engineRef.current;
      const invuln = e.status === "playing" && performance.now() < e.invulnerableUntil;
      const sig = `${e.score}:${e.lives}:${invuln ? 1 : 0}:${e.status}`;
      if (!force && sig === hudSigRef.current) return;
      hudSigRef.current = sig;
      setHud({
        score: e.score,
        lives: e.lives,
        invulnerable: invuln,
        status: e.status,
      });
      if (e.score > 0) {
        recordBestScore("flappy-game", e.score);
      }
    },
    [recordBestScore]
  );

  const showLifeBanner = useCallback((msg: string) => {
    setLifeLostNotice(msg);
    if (lifeNoticeTimerRef.current !== null) {
      window.clearTimeout(lifeNoticeTimerRef.current);
    }
    lifeNoticeTimerRef.current = window.setTimeout(() => {
      setLifeLostNotice(null);
      lifeNoticeTimerRef.current = null;
    }, 1700);
  }, []);

  const clearCountdownTimer = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  /**
   * Starts a 3-second countdown (3 -> 2 -> 1 -> GO!) before launching flight physics
   * so the player always has time to see the random country environment and get ready.
   */
  const beginRun = useCallback(
    (options?: { keepCurrentEnvironment?: boolean }) => {
      clearCountdownTimer();
      if (gameOverTimerRef.current !== null) {
        window.clearTimeout(gameOverTimerRef.current);
        gameOverTimerRef.current = null;
      }

      const cleanNick = sanitizeNickname(nickname);
      if (cleanNick.length >= 2) {
        setStoredNickname(cleanNick);
        setNickname(cleanNick);
      }

      // Every new game session picks a fresh random country environment avoiding immediate repeat
      const nextEnv = options?.keepCurrentEnvironment
        ? envIdRef.current
        : pickRandomEnvironment(envIdRef.current);
      setEnvironmentId(nextEnv);
      envIdRef.current = nextEnv;

      bestAtRunStartRef.current = bestScore;
      const next = createInitialEngine(level, gameMode, nextEnv);
      const diff = getLevelDifficulty(level, gameMode, 0);
      const obs1 = createLevelObstacle(
        1,
        MP_FLAPPY_WIDTH + 90,
        level,
        gameMode,
        0,
        Math.random,
        null,
        false
      );
      const obs2 = createLevelObstacle(
        2,
        MP_FLAPPY_WIDTH + 90 + diff.pillarSpacing,
        level,
        gameMode,
        0,
        Math.random,
        obs1,
        true
      );
      next.obstacles = [obs1, obs2];
      next.nextObstacleId = 3;
      next.status = "countdown";

      engineRef.current = next;
      setLifeLostNotice(null);
      setPhase("countdown");
      setCountdownSeconds(3);
      void enterFullscreen();
      syncHud(true);

      let remaining = 3;
      countdownTimerRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining > 0) {
          setCountdownSeconds(remaining);
          return;
        }

        clearCountdownTimer();
        setCountdownSeconds(null);
        if (engineRef.current.status === "countdown") {
          engineRef.current.status = "playing";
          engineRef.current.velocity = MP_FLAP_VELOCITY * 0.72;
          engineRef.current.wingPhase = 1;
          audio.play("flap");
          setPhase("playing");
          syncHud(true);
        }
      }, 1000);
    },
    [audio, bestScore, clearCountdownTimer, enterFullscreen, gameMode, level, nickname, syncHud]
  );

  const enterArenaFromSetup = () => {
    beginRun({ keepCurrentEnvironment: true });
  };

  const restartNewSession = useCallback(() => {
    beginRun({ keepCurrentEnvironment: false });
  }, [beginRun]);

  const returnToSetup = () => {
    clearCountdownTimer();
    if (gameOverTimerRef.current !== null) {
      window.clearTimeout(gameOverTimerRef.current);
      gameOverTimerRef.current = null;
    }
    const nextEnv = pickRandomEnvironment(envIdRef.current);
    setEnvironmentId(nextEnv);
    envIdRef.current = nextEnv;
    engineRef.current = createInitialEngine(level, gameMode, nextEnv);
    setCountdownSeconds(null);
    setLifeLostNotice(null);
    setPhase("setup");
    syncHud(true);
  };

  const flap = useCallback(() => {
    const e = engineRef.current;
    if (e.status === "playing") {
      e.velocity = MP_FLAP_VELOCITY;
      e.wingPhase = 1;
      audio.play("flap");
    }
  }, [audio]);

  useEffect(() => {
    if (phase === "setup") return;
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "BUTTON")
      ) {
        return;
      }
      if (
        ev.key === " " ||
        ev.key === "ArrowUp" ||
        ev.key === "w" ||
        ev.key === "W"
      ) {
        ev.preventDefault();
        if (engineRef.current.status === "gameover") {
          restartNewSession();
        } else {
          flap();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flap, phase, restartNewSession]);

  // Real-Time Three.js Single-Player 3D Country World + Chosen 3D Bird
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

      const birdHolder = new THREE.Group();
      scene.add(birdHolder);
      let birdRig: StylizedBirdRig = createBirdRigById(selectedBirdRef.current);
      birdRig.group.scale.setScalar(0.56);
      birdHolder.add(birdRig.group);

      const particles = new ParticleSystem3D(100, profile.particleScale, "sphere");
      scene.add(particles.mesh);

      const birdWorldX = flappyToWorldX(MP_BIRD_X);

      onFrame((dt, elapsed) => {
        const e = engineRef.current;

        // Swap 3D country environment cleanly on new session
        if (activeEnv.environmentId !== e.environmentId) {
          activeEnv.dispose();
          activeEnv = buildCountryEnvironment3D(scene, e.environmentId, 6);
        }

        // Swap 3D bird rig if changed
        if (birdRig.id !== selectedBirdRef.current) {
          birdHolder.remove(birdRig.group);
          disposeObject3D(birdRig.group);
          birdRig = createBirdRigById(selectedBirdRef.current);
          birdRig.group.scale.setScalar(0.56);
          birdHolder.add(birdRig.group);
        }

        activeEnv.update(dt, elapsed);

        if (e.status === "playing") {
          e.elapsedSeconds += dt;
          const diff = getLevelDifficulty(
            e.level,
            e.gameMode,
            e.elapsedSeconds
          );

          // Frame-rate-independent trapezoidal delta-time integration
          const prevVy = e.velocity;
          e.velocity = Math.min(MP_MAX_FALL_SPEED, prevVy + MP_GRAVITY * dt);
          e.birdY += (prevVy + e.velocity) * 0.5 * dt;
          e.wingPhase = Math.max(0, e.wingPhase - dt * 3.8);

          let scored = false;
          for (const p of e.obstacles) {
            p.x -= diff.scrollSpeed * dt;
            if (!e.passedIds.has(p.id) && p.x + MP_PILLAR_WIDTH < MP_BIRD_X) {
              e.passedIds.add(p.id);
              e.score += 1;
              scored = true;
            }
          }
          updateObstacleMotion(e.obstacles, e.elapsedSeconds);
          e.obstacles = e.obstacles.filter((p) => p.x + MP_PILLAR_WIDTH > -24);

          const lastObstacle = e.obstacles[e.obstacles.length - 1];
          if (
            !lastObstacle ||
            lastObstacle.x < MP_FLAPPY_WIDTH - diff.pillarSpacing
          ) {
            e.obstacles.push(
              createLevelObstacle(
                e.nextObstacleId++,
                MP_FLAPPY_WIDTH + 24,
                e.level,
                e.gameMode,
                e.elapsedSeconds,
                Math.random,
                lastObstacle ?? null,
                true
              )
            );
          }

          const now = performance.now();
          const isInvulnerable = now < e.invulnerableUntil;

          if (isInvulnerable) {
            // Keep bird safely inside bounds during temporary recovery shield
            if (e.birdY < 24) {
              e.birdY = 24;
              e.velocity = Math.max(0, e.velocity);
            } else if (e.birdY > 440) {
              e.birdY = 440;
              e.velocity = MP_FLAP_VELOCITY * 0.5;
            }
          } else if (checkMultiplayerCollision(e.birdY, e.obstacles)) {
            audio.play("collision");
            if (e.lives > 1) {
              // Non-fatal hit: deduct 1 life, enable 1.8s recovery shield, safe reposition
              e.lives -= 1;
              e.invulnerableUntil = now + RECOVERY_INVULN_MS;
              e.birdY = computeSafeRecoveryY(e.obstacles);
              e.velocity = MP_FLAP_VELOCITY * 0.52;
              e.shake = 0.24;
              particles.burst({
                position: [birdWorldX, flappyToWorldY(e.birdY), 0.2],
                count: 14,
                colors: [0xf59e0b, 0xfef3c7, 0xe11d48],
                speed: 3.4,
                upwardBias: 1.9,
              });
              showLifeBanner(
                `Lost 1 life — ${e.lives} ${e.lives === 1 ? "life" : "lives"} left! Recovery shield active.`
              );
              syncHud(true);
            } else {
              // Final life lost -> Game Over
              e.lives = 0;
              e.status = "gameover";
              e.shake = 0.42;
              e.crashSpin = 1;
              particles.burst({
                position: [birdWorldX, flappyToWorldY(e.birdY), 0.2],
                count: 20,
                colors: [
                  BIRDS_BY_ID[selectedBirdRef.current].bodyHex,
                  0xfbf0d9,
                  0xd9513f,
                  0xffffff,
                ],
                speed: 4.2,
                upwardBias: 2.2,
              });

              const isNewBest =
                e.score > 0 && e.score > bestAtRunStartRef.current;
              if (gameOverTimerRef.current !== null) {
                window.clearTimeout(gameOverTimerRef.current);
              }
              gameOverTimerRef.current = window.setTimeout(() => {
                gameOverTimerRef.current = null;
                if (isNewBest) {
                  audio.play("newHighScore");
                } else {
                  audio.play("gameOver");
                }
              }, 230);
              setPhase("gameover");
              syncHud(true);
            }
          }

          if (scored && e.status === "playing") {
            audio.play("score");
            particles.burst({
              position: [birdWorldX + 0.35, flappyToWorldY(e.birdY) + 0.25, 0.2],
              count: 12,
              colors: [0xf5c85b, 0xfff5d6, 0x52b788],
              speed: 3.6,
              upwardBias: 2.5,
              size: 0.7,
              life: 0.52,
            });
            syncHud(true);
          } else {
            // Only triggers React state if invulnerable flag expires
            syncHud(false);
          }
        }

        // Update 3D Bird Rig
        const bob = e.status === "countdown" ? Math.sin(elapsed * 4.5) * 0.16 : 0;
        birdRig.group.position.set(birdWorldX, flappyToWorldY(e.birdY) + bob, 0.25);

        const invulnNow =
          e.status === "playing" && performance.now() < e.invulnerableUntil;
        if (e.status === "gameover") {
          birdRig.setOpacity(0.85);
          birdRig.group.rotation.z = Math.max(
            -1.45,
            birdRig.group.rotation.z - dt * 5
          );
          birdRig.group.rotation.x = Math.sin(elapsed * 12) * 0.15 * e.crashSpin;
          e.crashSpin = Math.max(0, e.crashSpin - dt * 1.6);
        } else {
          birdRig.setOpacity(
            invulnNow ? 0.42 + Math.abs(Math.sin(elapsed * 16)) * 0.58 : 1.0
          );
          const targetPitch =
            e.status === "countdown"
              ? 0
              : Math.max(-0.78, Math.min(0.48, -e.velocity / 560));
          birdRig.group.rotation.z +=
            (targetPitch - birdRig.group.rotation.z) * Math.min(1, dt * 14);
          birdRig.group.rotation.x = 0;
        }

        const flapAngle =
          e.status === "countdown"
            ? Math.sin(elapsed * 7.5) * 0.42
            : e.wingPhase > 0
            ? Math.sin(e.wingPhase * Math.PI) * 0.95
            : -0.18;
        birdRig.leftWing.rotation.x = flapAngle;
        birdRig.rightWing.rotation.x = -flapAngle;
        birdRig.tail.rotation.z = Math.sin(elapsed * 6) * 0.1;

        activeEnv.syncObstacles(e.obstacles, elapsed);

        if (e.shake > 0.005) {
          camera.position.set(
            baseCam.x + (Math.random() - 0.5) * e.shake,
            baseCam.y + (Math.random() - 0.5) * e.shake,
            baseCam.z
          );
          e.shake = Math.max(0, e.shake - dt * 1.8);
        } else {
          camera.position.lerp(baseCam, Math.min(1, dt * 8));
        }

        particles.update(dt);
      });

      return () => {
        activeEnv.dispose();
        disposeObject3D(birdHolder);
      };
    },
    [audio, showLifeBanner, syncHud]
  );

  const envSpec = ENVIRONMENTS_BY_ID[environmentId];
  const levelCfg = LEVELS_BY_ID[level];
  const displayNickname = sanitizeNickname(nickname) || "Solo Pilot";

  const wrapperClassName = isFullscreen
    ? "fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-[var(--bg)] p-3 sm:p-4"
    : "mx-auto max-w-4xl";

  // ---------------------------------------------------------------------------
  // VIEW 1: SINGLE PLAYER PRE-FLIGHT SETUP (10 Birds, Nickname, 5 Levels, Mode, World)
  // ---------------------------------------------------------------------------
  if (phase === "setup") {
    return (
      <div ref={fullscreenContainerRef} className={wrapperClassName}>
        <div
          className={`space-y-5 ${
            isFullscreen ? "min-h-0 flex-1 overflow-y-auto" : ""
          }`}
        >
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-[var(--text-primary)]">
                Single Player Mode
              </span>
              <span className="text-[var(--text-muted)]">
                Best Score:{" "}
                <strong className="font-mono text-[var(--text-primary)]">
                  {bestScore}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-pressed={isFullscreen}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    Exit Fullscreen
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    Fullscreen
                  </>
                )}
              </button>
              <Link
                href="/games/flappy-multiplayer"
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--accent)] px-2.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
              >
                <Users className="h-3.5 w-3.5" />
                4P Multiplayer
              </Link>
            </div>
          </div>

          {fullscreenError && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {fullscreenError}
              </span>
              <button
                type="button"
                onClick={clearFullscreenError}
                aria-label="Dismiss notice"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Quick Launch Bar — Play Button right next to the 3D Game Preview Frame */}
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="mb-4 flex flex-col justify-between gap-3 border-b border-[var(--border)] pb-4 md:flex-row md:items-end">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  1. Pick Your 3D Bird &amp; Start Flying
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  <strong>{levelCfg.name}</strong> ({levelCfg.difficultyLabel}) ·{" "}
                  {gameMode === "fire" ? "Fire Flame Mode" : "Classic Mode"} ·{" "}
                  {envSpec.country}: {envSpec.title} · 3 Lives
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <div className="w-full sm:w-48">
                  <label
                    htmlFor="sp-nickname"
                    className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Player Nickname
                  </label>
                  <input
                    id="sp-nickname"
                    type="text"
                    maxLength={16}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Solo Pilot"
                    className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={enterArenaFromSetup}
                  className="tile-3d inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                >
                  <Play className="h-4 w-4" />
                  Play Now
                </button>
              </div>
            </div>

            <BirdSelector
              selectedBird={selectedBird}
              onSelect={(bid) => {
                setSelectedBird(bid);
                setStoredBirdId(bid);
              }}
            />
          </div>

          {/* Step 2: 5 Levels, Classic / Fire Flame Mode & Random Country Preview */}
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  2. Customize Level &amp; Mode
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Every run starts with a 3-second countdown, 3 lives, and one
                  of 8 random country 3D worlds.
                </p>
              </div>
            </div>

            <MatchSettingsSelector
              level={level}
              gameMode={gameMode}
              environmentId={environmentId}
              onChangeLevel={(next) => {
                setLevel(next);
                setStoredLevel(next);
              }}
              onChangeGameMode={(next) => {
                setGameMode(next);
                setStoredGameMode(next);
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 2: ACTIVE 3D GAMEPLAY & GAME OVER
  // ---------------------------------------------------------------------------
  return (
    <div ref={fullscreenContainerRef} className={wrapperClassName}>
      {/* Top Game HUD Bar */}
      <div
        className={`${
          isFullscreen ? "mb-2.5 shrink-0" : "mb-4"
        } flex flex-wrap items-center justify-between gap-2.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <BirdBadgeSvg birdId={selectedBird} className="h-8 w-8" />
            <div className="leading-tight">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {displayNickname}
              </p>
              <LivesHearts
                lives={hud.lives}
                maxLives={INITIAL_LIVES}
                invulnerable={hud.invulnerable}
                size="sm"
              />
            </div>
          </div>

          <div className="h-6 w-px bg-[var(--border)]" />

          <div className="flex items-center gap-3 text-xs">
            <span>
              <span className="text-[var(--text-muted)]">Score </span>
              <strong className="font-mono text-sm tabular-nums text-[var(--text-primary)]">
                {hud.score}
              </strong>
            </span>
            <span>
              <span className="text-[var(--text-muted)]">Best </span>
              <strong className="font-mono text-sm tabular-nums text-[var(--text-primary)]">
                {Math.max(bestScore, hud.score)}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isFullscreen ? "Exit" : "Fullscreen"}
            </span>
          </button>

          <button
            type="button"
            onClick={restartNewSession}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>

          <button
            type="button"
            onClick={returnToSetup}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Menu
          </button>
        </div>
      </div>

      {/* Match Context Badges: Level, Mode, Random Country Environment */}
      <div
        className={`${
          isFullscreen ? "mb-2 shrink-0" : "mb-3"
        } flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium`}
      >
        <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 font-semibold text-[var(--text-primary)]">
          {levelCfg.name} · {levelCfg.difficultyLabel}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 font-semibold ${
            gameMode === "fire"
              ? "bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200"
              : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
          }`}
        >
          {gameMode === "fire" && <Flame className="h-3 w-3" />}
          {gameMode === "fire" ? "Fire Flame Mode" : "Classic Mode"}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[var(--text-secondary)]">
          <Globe2 className="h-3 w-3 text-[var(--accent)]" />
          {envSpec.country}: {envSpec.title}
        </span>
      </div>

      {fullscreenError && (
        <div className="mb-2 flex shrink-0 items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200">
          <span>{fullscreenError}</span>
          <button
            type="button"
            onClick={clearFullscreenError}
            aria-label="Dismiss notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Aspect-Locked 3D Stage */}
      <div
        className={
          isFullscreen
            ? "flex min-h-0 flex-1 items-center justify-center overflow-hidden"
            : ""
        }
      >
        <div
          style={{ backgroundColor: envSpec.skyHex }}
          className={`relative mx-auto aspect-[440/520] overflow-hidden rounded-[12px] border shadow-sm transition-colors ${
            hud.invulnerable
              ? "border-sky-400 ring-2 ring-sky-400/35"
              : "border-[var(--border-strong)]"
          } ${
            isFullscreen
              ? "h-full max-h-[calc(100dvh-9rem)] w-auto max-w-full"
              : "w-full max-w-[440px]"
          }`}
        >
          <ThreeStage
            setup={setupScene}
            fov={42}
            ariaLabel={`3D Sky Hopper — ${envSpec.country} ${envSpec.title}`}
            fallback={
              <SinglePlayerFallback2D
                engineRef={engineRef}
                birdId={selectedBird}
                onFlap={flap}
              />
            }
            onPointerDown={(e) => {
              e.preventDefault();
              if (engineRef.current.status === "playing") {
                flap();
              }
            }}
            className="h-full w-full cursor-pointer"
          />

          {/* 3-2-1 Pre-Flight Countdown Overlay (3 seconds) */}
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
                  Get Ready · {levelCfg.name} ({levelCfg.difficultyLabel}) · 3
                  Lives
                </p>
              </div>
            </div>
          )}

          {/* In-flight Score & Hearts Overlay */}
          {hud.status === "playing" && (
            <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
              <div className="rounded-full bg-[var(--surface)]/92 px-3 py-1.5 shadow-xs ring-1 ring-[var(--border)]">
                <LivesHearts
                  lives={hud.lives}
                  maxLives={INITIAL_LIVES}
                  invulnerable={hud.invulnerable}
                />
              </div>
              <span className="rounded-full bg-[var(--surface)]/92 px-4 py-1 font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border)]">
                {hud.score}
              </span>
            </div>
          )}

          {/* Brief Life-Lost Feedback Banner */}
          {lifeLostNotice && hud.status === "playing" && (
            <div className="pointer-events-none absolute inset-x-4 bottom-5 flex justify-center">
              <div className="rounded-lg border border-amber-300 bg-[var(--surface)]/95 px-3.5 py-1.5 text-center text-xs font-semibold text-amber-800 shadow-sm dark:border-amber-700/60 dark:text-amber-200">
                {lifeLostNotice}
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {hud.status === "gameover" && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#1C2430]/55 p-6 text-center backdrop-blur-[2px]">
              <div className="w-full max-w-xs rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-md">
                <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  Game Over · 0 / 3 Lives
                </p>
                <p className="mt-1 font-mono text-4xl font-bold tabular-nums text-[var(--text-primary)]">
                  {hud.score}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Best Score: {Math.max(bestScore, hud.score)}
                </p>
                <p className="mt-2 rounded-md bg-[var(--bg)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]">
                  {levelCfg.name} ({levelCfg.difficultyLabel}) ·{" "}
                  {gameMode === "fire" ? "Fire Flame Mode" : "Classic Mode"}
                  <br />
                  {envSpec.country} — {envSpec.title}
                </p>

                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={restartNewSession}
                    className="tile-3d inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Play Again (New Country)
                  </button>
                  <button
                    type="button"
                    onClick={returnToSetup}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Change Bird, Level or Mode
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {!isFullscreen && (
        <p className="mt-3 text-center text-xs text-[var(--text-muted)]">
          Tap, click anywhere on the stage, or press Space / Up Arrow to flap.
        </p>
      )}
    </div>
  );
}
