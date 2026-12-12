"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  createInitialSnakeState,
  getTickIntervalMs,
  GRID_SIZE,
  isOppositeDirection,
  stepSnakeState,
  type Direction,
  type GridPoint,
  type SnakeState,
} from "@/lib/games/snake";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useGameAudio } from "@/hooks/useGameAudio";
import { ThreeStage, type ThreeStageContext } from "@/components/three/ThreeStage";
import { setupStudioScene } from "@/lib/three/studioLighting";
import {
  createCheckerTexture,
  createMatteMaterial,
  createRoundedBoxGeometry,
  createSatinMaterial,
} from "@/lib/three/materials";
import {
  createAppleMesh,
  createSnakeHeadRig,
} from "@/lib/three/characters";
import { ParticleSystem3D } from "@/lib/three/particles";

function gridToWorld(pt: GridPoint, out: THREE.Vector3): THREE.Vector3 {
  const half = (GRID_SIZE - 1) / 2;
  out.set(pt.x - half, 0.42, pt.y - half);
  return out;
}

function directionToYaw(dir: Direction): number {
  switch (dir) {
    case "RIGHT":
      return Math.PI / 2;
    case "LEFT":
      return -Math.PI / 2;
    case "UP":
      return Math.PI;
    case "DOWN":
      return 0;
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

interface SnakeVisualBridge {
  prevSnake: GridPoint[];
  currSnake: GridPoint[];
  tickTimestamp: number;
  tickDurationMs: number;
  shakeIntensity: number;
  pendingBurst: { point: GridPoint; isGolden: boolean } | null;
}

export function SnakeGame() {
  const [gameState, setGameState] = useState<SnakeState>(() =>
    createInitialSnakeState()
  );
  const stateRef = useRef<SnakeState>(gameState);
  const directionQueueRef = useRef<Direction[]>([]);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const visualRef = useRef<SnakeVisualBridge>({
    prevSnake: gameState.snake,
    currSnake: gameState.snake,
    tickTimestamp: 0,
    tickDurationMs: getTickIntervalMs(0),
    shakeIntensity: 0,
    pendingBurst: null,
  });

  const { hydrated, getBestScore, recordBestScore } = useArcadeStorage();
  const bestScore = hydrated ? getBestScore("snake") ?? 0 : 0;
  const bestAtRunStartRef = useRef<number>(0);
  const gameOverTimerRef = useRef<number | null>(null);
  const audio = useGameAudio("snake");

  useEffect(() => {
    return () => {
      if (gameOverTimerRef.current !== null) {
        window.clearTimeout(gameOverTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    stateRef.current = gameState;
    if (gameState.score > 0) {
      recordBestScore("snake", gameState.score);
    }
  }, [gameState, recordBestScore]);

  const resetVisuals = useCallback((initial: SnakeState) => {
    visualRef.current = {
      prevSnake: initial.snake,
      currSnake: initial.snake,
      tickTimestamp: performance.now(),
      tickDurationMs: getTickIntervalMs(0),
      shakeIntensity: 0,
      pendingBurst: null,
    };
  }, []);

  const queueDirection = useCallback(
    (dir: Direction) => {
      const current = stateRef.current;
      if (current.status === "gameover") return;

      if (current.status === "ready") {
        if (!isOppositeDirection(current.direction, dir)) {
          directionQueueRef.current = [dir];
        }
        bestAtRunStartRef.current = bestScore;
        visualRef.current.tickTimestamp = performance.now();
        audio.play("start");
        setGameState((prev) => ({ ...prev, status: "playing" }));
        return;
      }

      if (current.status === "paused") return;

      const queue = directionQueueRef.current;
      const lastPlanned =
        queue.length > 0 ? queue[queue.length - 1] : current.direction;
      if (
        dir !== lastPlanned &&
        !isOppositeDirection(lastPlanned, dir) &&
        queue.length < 2
      ) {
        queue.push(dir);
        audio.play("move");
      }
    },
    [audio, bestScore]
  );

  const startOrResume = useCallback(() => {
    const current = stateRef.current;
    if (current.status === "ready") {
      bestAtRunStartRef.current = bestScore;
      visualRef.current.tickTimestamp = performance.now();
      audio.play("start");
      setGameState((prev) => ({ ...prev, status: "playing" }));
      return;
    }
    if (current.status === "paused") {
      visualRef.current.tickTimestamp = performance.now();
      setGameState((prev) => ({ ...prev, status: "playing" }));
      return;
    }
    if (current.status === "gameover") {
      directionQueueRef.current = [];
      bestAtRunStartRef.current = bestScore;
      const fresh = { ...createInitialSnakeState(), status: "playing" as const };
      resetVisuals(fresh);
      audio.play("start");
      setGameState(fresh);
    }
  }, [audio, bestScore, resetVisuals]);

  const togglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev.status === "playing") return { ...prev, status: "paused" };
      if (prev.status === "paused") {
        visualRef.current.tickTimestamp = performance.now();
        return { ...prev, status: "playing" };
      }
      return prev;
    });
  }, []);

  const restartGame = useCallback(() => {
    if (gameOverTimerRef.current !== null) {
      window.clearTimeout(gameOverTimerRef.current);
      gameOverTimerRef.current = null;
    }
    directionQueueRef.current = [];
    bestAtRunStartRef.current = bestScore;
    const fresh = { ...createInitialSnakeState(), status: "playing" as const };
    resetVisuals(fresh);
    audio.play("start");
    setGameState(fresh);
  }, [audio, bestScore, resetVisuals]);

  // Keyboard listener with scroll prevention
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      switch (e.key) {
        case "ArrowUp":
        case "w":
        case "W":
          e.preventDefault();
          queueDirection("UP");
          break;
        case "ArrowDown":
        case "s":
        case "S":
          e.preventDefault();
          queueDirection("DOWN");
          break;
        case "ArrowLeft":
        case "a":
        case "A":
          e.preventDefault();
          queueDirection("LEFT");
          break;
        case "ArrowRight":
        case "d":
        case "D":
          e.preventDefault();
          queueDirection("RIGHT");
          break;
        case " ":
        case "p":
        case "P":
          e.preventDefault();
          if (
            stateRef.current.status === "ready" ||
            stateRef.current.status === "gameover"
          ) {
            startOrResume();
          } else {
            togglePause();
          }
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [queueDirection, startOrResume, togglePause]);

  // Game tick loop preserving exact snake rules & event-driven audio
  useEffect(() => {
    if (gameState.status !== "playing") return;

    const intervalMs = getTickIntervalMs(gameState.applesEaten);
    const timer = window.setInterval(() => {
      const prev = stateRef.current;
      if (prev.status !== "playing") return;

      const nextDir = directionQueueRef.current.shift() ?? prev.direction;
      const next = stepSnakeState(prev, nextDir);

      visualRef.current.prevSnake = prev.snake;
      visualRef.current.currSnake = next.snake;
      visualRef.current.tickTimestamp = performance.now();
      visualRef.current.tickDurationMs = intervalMs;

      if (next.status === "gameover") {
        visualRef.current.shakeIntensity = 0.55;
        audio.play("collision");
        const beatRecord =
          next.score > 0 && next.score > bestAtRunStartRef.current;
        if (gameOverTimerRef.current !== null) {
          window.clearTimeout(gameOverTimerRef.current);
        }
        gameOverTimerRef.current = window.setTimeout(() => {
          gameOverTimerRef.current = null;
          if (beatRecord) {
            audio.play("newRecord");
          } else {
            audio.play("gameOver");
          }
        }, 230);
      } else {
        const ateBonus =
          prev.bonus !== null &&
          next.bonus === null &&
          next.score - prev.score >= 30;
        const ateApple = next.applesEaten > prev.applesEaten;

        if (ateBonus && prev.bonus) {
          visualRef.current.pendingBurst = {
            point: prev.bonus.point,
            isGolden: true,
          };
          audio.play("bonusEat");
        } else if (ateApple) {
          visualRef.current.pendingBurst = {
            point: prev.food,
            isGolden: false,
          };
          audio.play("eat");
        }
      }

      stateRef.current = next;
      setGameState(next);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [gameState.status, gameState.applesEaten, audio]);

  // Real-Time Three.js 3D Scene Setup
  const setupScene = useCallback((ctx: ThreeStageContext) => {
    const { scene, renderer, camera, profile, onFrame } = ctx;

    setupStudioScene(scene, renderer, profile, {
      backgroundColor: 0xeaf0ec,
      shadowBounds: 14,
      keyPosition: [10, 19, 12],
      keyIntensity: 1.5,
    });

    const baseCamPos = new THREE.Vector3(0, 22.5, 13.5);
    camera.position.copy(baseCamPos);
    camera.lookAt(0, 0, 0.4);

    // Sculpted 3D Arena Floor (subtle soft sage checkerboard)
    const floorTex = createCheckerTexture(GRID_SIZE, "#F4F8F4", "#E6EFE8");
    const floorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_SIZE, 0.5, GRID_SIZE),
      createMatteMaterial(0xffffff, { roughness: 0.72, map: floorTex })
    );
    floorMesh.position.y = -0.25;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Beveled outer arena walls (warm slate-wood rail)
    const wallMat = createSatinMaterial(0x4b6358, {
      roughness: 0.42,
      clearcoat: 0.2,
    });
    const trimMat = createSatinMaterial(0xd8e2dc, { roughness: 0.55 });
    const halfSpan = GRID_SIZE / 2 + 0.35;
    const wallLen = GRID_SIZE + 1.2;

    const walls: Array<[number, number, number, number]> = [
      [0, -halfSpan, wallLen, 0.7],
      [0, halfSpan, wallLen, 0.7],
      [-halfSpan, 0, 0.7, wallLen],
      [halfSpan, 0, 0.7, wallLen],
    ];
    for (const [wx, wz, w, d] of walls) {
      const wall = new THREE.Mesh(
        createRoundedBoxGeometry(w, 0.85, d, 0.16, 0.06, 4),
        wallMat
      );
      wall.position.set(wx, 0.3, wz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      scene.add(wall);
    }

    // Subtle tabletop pedestal beneath board
    const pedestal = new THREE.Mesh(
      createRoundedBoxGeometry(GRID_SIZE + 2.2, 0.55, GRID_SIZE + 2.2, 0.4, 0.08, 6),
      trimMat
    );
    pedestal.position.y = -0.58;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    // 3D Snake Character Head Rig
    const headRig = createSnakeHeadRig();
    scene.add(headRig.group);

    // Pooled InstancedMesh for smooth rounded snake body segments (1 draw call!)
    const maxSegments = GRID_SIZE * GRID_SIZE;
    const segGeo = new THREE.SphereGeometry(0.43, 18, 14);
    const segMat = createSatinMaterial(0xffffff, {
      roughness: 0.32,
      clearcoat: 0.3,
    });
    const bodyInstanced = new THREE.InstancedMesh(segGeo, segMat, maxSegments);
    bodyInstanced.castShadow = true;
    bodyInstanced.receiveShadow = true;
    bodyInstanced.frustumCulled = false;
    scene.add(bodyInstanced);

    // 3D Apple & Golden Bonus Fruit
    const appleMesh = createAppleMesh(false);
    scene.add(appleMesh);

    const bonusMesh = createAppleMesh(true);
    bonusMesh.visible = false;
    scene.add(bonusMesh);

    // Instanced 3D Particles
    const particles = new ParticleSystem3D(110, profile.particleScale, "sphere");
    scene.add(particles.mesh);

    const dummy = new THREE.Object3D();
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const tmpColor = new THREE.Color();
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    let currentYaw = directionToYaw("RIGHT");

    onFrame((dt, elapsed) => {
      const st = stateRef.current;
      const vis = visualRef.current;

      // Smooth sub-tick interpolation factor
      const rawT =
        st.status === "playing"
          ? Math.min(
              1,
              (performance.now() - vis.tickTimestamp) /
                Math.max(40, vis.tickDurationMs)
            )
          : 1;
      const t = rawT * rawT * (3 - 2 * rawT); // smoothstep

      // Position & animate 3D snake head
      const currHead = vis.currSnake[0] ?? st.snake[0];
      const prevHead = vis.prevSnake[0] ?? currHead;
      gridToWorld(prevHead, tmpA);
      gridToWorld(currHead, tmpB);
      headRig.group.position.lerpVectors(tmpA, tmpB, t);
      headRig.group.position.y = 0.48 + Math.sin(elapsed * 6) * 0.025;

      const targetYaw = directionToYaw(st.direction);
      currentYaw = lerpAngle(currentYaw, targetYaw, Math.min(1, dt * 18));
      headRig.group.rotation.y = currentYaw;

      // Expressive flickering tongue animation
      const tongueCycle = Math.sin(elapsed * 5.2);
      const tongueOut = tongueCycle > 0.65 ? (tongueCycle - 0.65) / 0.35 : 0;
      headRig.tongue.scale.set(1, 1, 0.25 + tongueOut * 0.95);
      headRig.tongue.visible = st.status !== "gameover";

      // Update instanced body segments (index 1..N-1)
      const len = st.snake.length;
      for (let i = 1; i < maxSegments; i++) {
        if (i < len) {
          const currPt = vis.currSnake[i] ?? st.snake[i];
          const prevPt = vis.prevSnake[i] ?? vis.prevSnake[vis.prevSnake.length - 1] ?? currPt;
          gridToWorld(prevPt, tmpA);
          gridToWorld(currPt, tmpB);
          dummy.position.lerpVectors(tmpA, tmpB, t);

          // Gentle taper toward tail tip
          const ratio = i / Math.max(len - 1, 1);
          const radiusScale = 0.96 - ratio * 0.34;
          dummy.position.y = 0.42 * radiusScale + 0.04;
          dummy.scale.set(radiusScale, radiusScale * 0.9, radiusScale);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          bodyInstanced.setMatrixAt(i, dummy.matrix);

          // Rich emerald-to-sage satin gradient along body
          tmpColor.setHSL(0.415 - ratio * 0.03, 0.52, 0.34 + ratio * 0.14);
          bodyInstanced.setColorAt(i, tmpColor);
        } else {
          bodyInstanced.setMatrixAt(i, zeroMat);
        }
      }
      // Hide slot 0 (occupied by sculpted head rig)
      bodyInstanced.setMatrixAt(0, zeroMat);
      bodyInstanced.instanceMatrix.needsUpdate = true;
      if (bodyInstanced.instanceColor) {
        bodyInstanced.instanceColor.needsUpdate = true;
      }

      // Animate 3D red apple
      gridToWorld(st.food, tmpA);
      appleMesh.position.set(
        tmpA.x,
        0.06 + Math.sin(elapsed * 3.4) * 0.08,
        tmpA.z
      );
      appleMesh.rotation.y = elapsed * 1.4;

      // Animate golden bonus fruit
      if (st.bonus) {
        bonusMesh.visible = true;
        gridToWorld(st.bonus.point, tmpA);
        bonusMesh.position.set(
          tmpA.x,
          0.1 + Math.sin(elapsed * 5.2) * 0.11,
          tmpA.z
        );
        bonusMesh.rotation.y = elapsed * 2.6;
      } else {
        bonusMesh.visible = false;
      }

      // Trigger 3D collection particles
      if (vis.pendingBurst) {
        gridToWorld(vis.pendingBurst.point, tmpA);
        particles.burst({
          position: [tmpA.x, 0.55, tmpA.z],
          count: vis.pendingBurst.isGolden ? 26 : 16,
          colors: vis.pendingBurst.isGolden
            ? [0xf5c85b, 0xe5a432, 0xfff3c4, 0x52b788]
            : [0xd94343, 0xf27d72, 0x3b8c5a, 0xffe0b2],
          speed: vis.pendingBurst.isGolden ? 5.6 : 4.2,
          upwardBias: 3.4,
          size: 0.9,
        });
        vis.pendingBurst = null;
      }
      particles.update(dt);

      // Collision camera recoil shake
      if (vis.shakeIntensity > 0.005) {
        camera.position.set(
          baseCamPos.x + (Math.random() - 0.5) * vis.shakeIntensity,
          baseCamPos.y + (Math.random() - 0.5) * vis.shakeIntensity * 0.5,
          baseCamPos.z + (Math.random() - 0.5) * vis.shakeIntensity
        );
        vis.shakeIntensity = Math.max(0, vis.shakeIntensity - dt * 2.2);
      } else {
        camera.position.lerp(baseCamPos, Math.min(1, dt * 8));
      }
    });
  }, []);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      queueDirection(dx > 0 ? "RIGHT" : "LEFT");
    } else {
      queueDirection(dy > 0 ? "DOWN" : "UP");
    }
  };

  const speedLevel = Math.min(10, 1 + Math.floor(gameState.applesEaten / 3));

  return (
    <div className="mx-auto max-w-xl">
      {/* Score & Status Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Score
            </p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              {gameState.score}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Best
            </p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              {Math.max(bestScore, gameState.score)}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Speed
            </p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              Lv.{speedLevel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(gameState.status === "playing" || gameState.status === "paused") && (
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            >
              {gameState.status === "paused" ? (
                <>
                  <Play className="h-4 w-4" />
                  Resume
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4" />
                  Pause
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={restartGame}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
          >
            <RotateCcw className="h-4 w-4" />
            Restart
          </button>
        </div>
      </div>

      {/* 3D WebGL Arena */}
      <ThreeStage
        setup={setupScene}
        fov={40}
        ariaLabel="3D Snake game arena"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="mx-auto aspect-square w-full max-w-[520px] rounded-[12px] border border-[var(--border-strong)] bg-[#EAF0EC] shadow-sm"
      >
        {gameState.status === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#18201C]/45 p-6 text-center backdrop-blur-[2px]">
            <div className="max-w-xs rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-md">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                3D Arcade Arena
              </p>
              <h2 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
                Ready to Play Snake
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Steer with Arrow keys, WASD, swipe on the arena, or tap the pad
                below.
              </p>
              <button
                type="button"
                onClick={startOrResume}
                className="tile-3d mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                <Play className="h-4 w-4" />
                Start Game
              </button>
            </div>
          </div>
        )}

        {gameState.status === "paused" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#18201C]/45 p-6 text-center backdrop-blur-[2px]">
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-6 py-5 shadow-md">
              <p className="text-base font-semibold text-[var(--text-primary)]">
                Game Paused
              </p>
              <button
                type="button"
                onClick={togglePause}
                className="tile-3d mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                <Play className="h-4 w-4" />
                Resume
              </button>
            </div>
          </div>
        )}

        {gameState.status === "gameover" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#18201C]/55 p-6 text-center backdrop-blur-[2px]">
            <div className="w-full max-w-xs rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-md">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Game Over
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {gameState.score} pts
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Apples collected: {gameState.applesEaten} · Length:{" "}
                {gameState.snake.length}
              </p>
              <button
                type="button"
                onClick={restartGame}
                className="tile-3d mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
            </div>
          </div>
        )}
      </ThreeStage>

      {/* Touch-Friendly 3D D-Pad */}
      <div className="mt-5 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => queueDirection("UP")}
          aria-label="Move up"
          className="tile-3d flex h-12 w-16 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => queueDirection("LEFT")}
            aria-label="Move left"
            className="tile-3d flex h-12 w-16 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => queueDirection("DOWN")}
            aria-label="Move down"
            className="tile-3d flex h-12 w-16 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
          >
            <ArrowDown className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => queueDirection("RIGHT")}
            aria-label="Move right"
            className="tile-3d flex h-12 w-16 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
