"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RotateCcw, Undo2 } from "lucide-react";
import {
  cloneBoard,
  createEmptyBoard,
  createInitial2048Board,
  hasAnyValidMoves,
  moveBoard2048,
  type Board2048,
  type MoveDirection,
} from "@/lib/games/game2048";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useGameAudio } from "@/hooks/useGameAudio";
import { ThreeStage, type ThreeStageContext } from "@/components/three/ThreeStage";
import { setupStudioScene } from "@/lib/three/studioLighting";
import {
  createMatteMaterial,
  createNumberCubeTexture,
  createRoundedBoxGeometry,
  createSatinMaterial,
} from "@/lib/three/materials";
import { ParticleSystem3D } from "@/lib/three/particles";

const PROGRESS_KEY = "playgrid_2048_progress_v1";

interface Saved2048 {
  board: Board2048;
  score: number;
  hasWon: boolean;
  keepPlaying: boolean;
}

interface CubePalette {
  bg: string;
  accent: string;
  fg: string;
  sideHex: number;
  roughness: number;
  metalness: number;
  clearcoat: number;
}

const CUBE_PALETTES: Record<number, CubePalette> = {
  2: { bg: "#F6EFE6", accent: "#EBE1D4", fg: "#3F3832", sideHex: 0xe6dccf, roughness: 0.42, metalness: 0.02, clearcoat: 0.25 },
  4: { bg: "#F0E0C8", accent: "#E4CFAF", fg: "#3F3832", sideHex: 0xdec7a4, roughness: 0.38, metalness: 0.04, clearcoat: 0.32 },
  8: { bg: "#EBAC78", accent: "#DE955B", fg: "#FFFFFF", sideHex: 0xd98c50, roughness: 0.3, metalness: 0.06, clearcoat: 0.45 },
  16: { bg: "#E59056", accent: "#D5783C", fg: "#FFFFFF", sideHex: 0xcf7238, roughness: 0.28, metalness: 0.08, clearcoat: 0.5 },
  32: { bg: "#DF7447", accent: "#CC5D30", fg: "#FFFFFF", sideHex: 0xc4562b, roughness: 0.26, metalness: 0.1, clearcoat: 0.55 },
  64: { bg: "#D15938", accent: "#BA4425", fg: "#FFFFFF", sideHex: 0xb33f22, roughness: 0.24, metalness: 0.14, clearcoat: 0.6 },
  128: { bg: "#DEC062", accent: "#CCA33B", fg: "#FFFFFF", sideHex: 0xc49c36, roughness: 0.24, metalness: 0.32, clearcoat: 0.62 },
  256: { bg: "#D9B24C", accent: "#C59528", fg: "#FFFFFF", sideHex: 0xbd8d24, roughness: 0.22, metalness: 0.42, clearcoat: 0.68 },
  512: { bg: "#D4A338", accent: "#BD881D", fg: "#FFFFFF", sideHex: 0xb58019, roughness: 0.2, metalness: 0.52, clearcoat: 0.72 },
  1024: { bg: "#C89122", accent: "#AB7510", fg: "#FFFFFF", sideHex: 0xa16c0e, roughness: 0.18, metalness: 0.6, clearcoat: 0.78 },
  2048: { bg: "#B87E14", accent: "#945F08", fg: "#FFFFFF", sideHex: 0x8f5b06, roughness: 0.16, metalness: 0.7, clearcoat: 0.85 },
};

function getCubePalette(val: number): CubePalette {
  return (
    CUBE_PALETTES[val] ?? {
      bg: "#3B4F6B",
      accent: "#28384E",
      fg: "#FFFFFF",
      sideHex: 0x26354a,
      roughness: 0.2,
      metalness: 0.65,
      clearcoat: 0.85,
    }
  );
}

const SLOT_STEP = 1.24;

function slotToWorld(r: number, c: number): [number, number] {
  return [(c - 1.5) * SLOT_STEP, (r - 1.5) * SLOT_STEP];
}

interface Visual2048Bridge {
  board: Board2048;
  moveStamp: number;
  lastDirection: MoveDirection | null;
  invalidShake: number;
  changedCells: Set<string>;
  mergedCells: Set<string>;
  celebrate2048: boolean;
}

export function Game2048() {
  const [board, setBoard] = useState<Board2048>(() => createEmptyBoard());
  const [score, setScore] = useState(0);
  const [previous, setPrevious] = useState<{
    board: Board2048;
    score: number;
  } | null>(null);
  const [hasWon, setHasWon] = useState(false);
  const [keepPlaying, setKeepPlaying] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const sfxTimersRef = useRef<number[]>([]);
  const { hydrated, getBestScore, recordBestScore } = useArcadeStorage();
  const bestScore = hydrated ? getBestScore("2048") ?? 0 : 0;
  const audio = useGameAudio("2048");

  const visualRef = useRef<Visual2048Bridge>({
    board: createEmptyBoard(),
    moveStamp: 0,
    lastDirection: null,
    invalidShake: 0,
    changedCells: new Set<string>(),
    mergedCells: new Set<string>(),
    celebrate2048: false,
  });

  useEffect(() => {
    const timers = sfxTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Load saved progress from LocalStorage or initialize fresh board on client
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      let restored = false;
      let nextBoard = createInitial2048Board();
      try {
        const raw = window.localStorage.getItem(PROGRESS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Saved2048;
          if (
            Array.isArray(parsed.board) &&
            parsed.board.length === 4 &&
            parsed.board.every((row) => Array.isArray(row) && row.length === 4) &&
            parsed.board.some((row) => row.some((v) => v > 0))
          ) {
            nextBoard = parsed.board;
            setBoard(parsed.board);
            setScore(Number(parsed.score) || 0);
            setHasWon(Boolean(parsed.hasWon));
            setKeepPlaying(Boolean(parsed.keepPlaying));
            setIsGameOver(!hasAnyValidMoves(parsed.board));
            restored = true;
          }
        }
      } catch {
        // Start fresh
      }
      if (!restored) {
        setBoard(nextBoard);
      }
      visualRef.current.board = nextBoard;
      visualRef.current.moveStamp = performance.now();
      setLoaded(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Persist progress & best score
  useEffect(() => {
    if (!loaded) return;
    if (score > 0) {
      recordBestScore("2048", score);
    }
    try {
      const payload: Saved2048 = { board, score, hasWon, keepPlaying };
      window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [board, score, hasWon, keepPlaying, loaded, recordBestScore]);

  const handleMove = useCallback(
    (direction: MoveDirection) => {
      if (isGameOver || (hasWon && !keepPlaying)) return;

      const result = moveBoard2048(board, direction);
      if (!result.moved) {
        visualRef.current.invalidShake = 0.24;
        visualRef.current.lastDirection = direction;
        audio.play("invalid");
        return;
      }

      const changed = new Set<string>();
      const merged = new Set<string>();
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const oldV = board[r][c];
          const newV = result.board[r][c];
          if (newV !== oldV && newV > 0) {
            changed.add(`${r}-${c}`);
            if (result.pointsEarned > 0 && newV > Math.max(2, oldV)) {
              merged.add(`${r}-${c}`);
            }
          }
        }
      }

      visualRef.current.board = result.board;
      visualRef.current.moveStamp = performance.now();
      visualRef.current.lastDirection = direction;
      visualRef.current.changedCells = changed;
      visualRef.current.mergedCells = merged;

      setPrevious({ board: cloneBoard(board), score });
      const nextScore = score + result.pointsEarned;
      setBoard(result.board);
      setScore(nextScore);

      if (result.pointsEarned > 0) {
        const pitchRate = Math.min(
          1.55,
          0.9 + Math.log2(Math.max(4, result.pointsEarned)) * 0.065
        );
        audio.play("merge", { rate: pitchRate });
      } else {
        audio.play("move");
      }

      const spawnTimer = window.setTimeout(() => {
        audio.play("spawn");
      }, 75);
      sfxTimersRef.current.push(spawnTimer);

      if (result.reached2048 && !hasWon) {
        setHasWon(true);
        visualRef.current.celebrate2048 = true;
        const winTimer = window.setTimeout(() => {
          audio.play("achievement");
        }, 160);
        sfxTimersRef.current.push(winTimer);
      }
      if (!hasAnyValidMoves(result.board)) {
        setIsGameOver(true);
        const overTimer = window.setTimeout(() => {
          audio.play("gameOver");
        }, 220);
        sfxTimersRef.current.push(overTimer);
      }
    },
    [board, score, isGameOver, hasWon, keepPlaying, audio]
  );

  const handleUndo = () => {
    if (!previous) return;
    visualRef.current.board = previous.board;
    visualRef.current.moveStamp = performance.now();
    visualRef.current.changedCells = new Set();
    visualRef.current.mergedCells = new Set();
    setBoard(previous.board);
    setScore(previous.score);
    setPrevious(null);
    setIsGameOver(false);
  };

  const handleRestart = () => {
    sfxTimersRef.current.forEach((id) => window.clearTimeout(id));
    sfxTimersRef.current = [];
    const fresh = createInitial2048Board();
    visualRef.current.board = fresh;
    visualRef.current.moveStamp = performance.now();
    visualRef.current.changedCells = new Set();
    visualRef.current.mergedCells = new Set();
    visualRef.current.celebrate2048 = false;
    setBoard(fresh);
    setScore(0);
    setPrevious(null);
    setHasWon(false);
    setKeepPlaying(false);
    setIsGameOver(false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const keyMap: Record<string, MoveDirection> = {
        ArrowUp: "UP",
        w: "UP",
        W: "UP",
        ArrowDown: "DOWN",
        s: "DOWN",
        S: "DOWN",
        ArrowLeft: "LEFT",
        a: "LEFT",
        A: "LEFT",
        ArrowRight: "RIGHT",
        d: "RIGHT",
        D: "RIGHT",
      };

      const dir = keyMap[e.key];
      if (dir) {
        e.preventDefault();
        handleMove(dir);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleMove]);

  // Three.js Glossy 3D Number Cubes Stage
  const setupScene = useCallback((ctx: ThreeStageContext) => {
    const { scene, renderer, camera, profile, onFrame } = ctx;

    setupStudioScene(scene, renderer, profile, {
      backgroundColor: 0xf4efe8,
      shadowBounds: 6.5,
      keyPosition: [5, 13, 6],
      keyIntensity: 1.5,
    });

    // High-clarity subtle 3D angle so every cube shows depth & bevels while digits stay crisp
    camera.position.set(0, 8.2, 2.55);
    camera.lookAt(0, 0, 0.15);

    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    // Sculpted recessed tray
    const trayMesh = new THREE.Mesh(
      createRoundedBoxGeometry(5.55, 0.45, 5.55, 0.34, 0.08, 6),
      createSatinMaterial(0xd4c7b8, { roughness: 0.48, clearcoat: 0.18 })
    );
    trayMesh.position.y = -0.22;
    trayMesh.castShadow = true;
    trayMesh.receiveShadow = true;
    boardGroup.add(trayMesh);

    // 16 subtle sunken slot coasters
    const slotGeo = createRoundedBoxGeometry(1.06, 0.08, 1.06, 0.14, 0.02, 5);
    const slotMat = createMatteMaterial(0xe3d9cc, { roughness: 0.72 });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const [x, z] = slotToWorld(r, c);
        const slot = new THREE.Mesh(slotGeo, slotMat);
        slot.position.set(x, 0.01, z);
        slot.receiveShadow = true;
        boardGroup.add(slot);
      }
    }

    // Material & Texture cache per cube value
    const topMatCache = new Map<number, THREE.MeshPhysicalMaterial>();
    const sideMatCache = new Map<number, THREE.MeshPhysicalMaterial>();

    const getMaterialsForValue = (val: number) => {
      let topMat = topMatCache.get(val);
      let sideMat = sideMatCache.get(val);
      if (!topMat || !sideMat) {
        const pal = getCubePalette(val);
        const tex = createNumberCubeTexture(val, pal.bg, pal.fg, pal.accent);
        topMat = createSatinMaterial(0xffffff, {
          roughness: pal.roughness,
          metalness: pal.metalness,
          clearcoat: pal.clearcoat,
          map: tex,
        });
        sideMat = createSatinMaterial(pal.sideHex, {
          roughness: pal.roughness + 0.06,
          metalness: pal.metalness,
          clearcoat: pal.clearcoat * 0.8,
        });
        topMatCache.set(val, topMat);
        sideMatCache.set(val, sideMat);
      }
      return { topMat, sideMat };
    };

    // 16 reusable glossy rounded 3D cube assemblies (body + crisp face cap)
    const cubeBodyGeo = createRoundedBoxGeometry(1.06, 0.56, 1.06, 0.16, 0.055, 6);
    const faceCapGeo = new THREE.PlaneGeometry(0.92, 0.92);

    interface CubeSlot {
      group: THREE.Group;
      body: THREE.Mesh;
      cap: THREE.Mesh;
      currentVal: number;
    }

    const cubes: CubeSlot[][] = [];
    for (let r = 0; r < 4; r++) {
      const rowSlots: CubeSlot[] = [];
      for (let c = 0; c < 4; c++) {
        const [x, z] = slotToWorld(r, c);
        const group = new THREE.Group();
        group.position.set(x, 0.31, z);
        group.visible = false;

        const { topMat, sideMat } = getMaterialsForValue(2);
        const body = new THREE.Mesh(cubeBodyGeo, sideMat);
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        const cap = new THREE.Mesh(faceCapGeo, topMat);
        cap.rotation.x = -Math.PI / 2;
        cap.position.y = 0.285;
        group.add(cap);

        boardGroup.add(group);
        rowSlots.push({ group, body, cap, currentVal: 0 });
      }
      cubes.push(rowSlots);
    }

    // Impact & 2048 Achievement Particles
    const particles = new ParticleSystem3D(110, profile.particleScale, "cube");
    scene.add(particles.mesh);

    let lastBurstStamp = 0;

    onFrame((dt, elapsed) => {
      const vis = visualRef.current;
      const now = performance.now();
      const age = Math.min(1, (now - vis.moveStamp) / 185);
      const slideEase = 1 - Math.pow(1 - age, 3);

      // Subtle directional slide impulse offset
      let slideDx = 0;
      let slideDz = 0;
      if (age < 1 && vis.lastDirection) {
        const dist = (1 - slideEase) * 0.34;
        if (vis.lastDirection === "LEFT") slideDx = dist;
        if (vis.lastDirection === "RIGHT") slideDx = -dist;
        if (vis.lastDirection === "UP") slideDz = dist;
        if (vis.lastDirection === "DOWN") slideDz = -dist;
      }

      // Trigger subtle merge particles once per move
      const shouldBurstMerges =
        vis.moveStamp > lastBurstStamp && vis.mergedCells.size > 0;
      if (shouldBurstMerges) {
        lastBurstStamp = vis.moveStamp;
      }

      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const val = vis.board[r][c];
          const slot = cubes[r][c];
          if (val === 0) {
            slot.group.visible = false;
            slot.currentVal = 0;
            continue;
          }

          slot.group.visible = true;
          if (slot.currentVal !== val) {
            slot.currentVal = val;
            const { topMat, sideMat } = getMaterialsForValue(val);
            slot.body.material = sideMat;
            slot.cap.material = topMat;
          }

          const [bx, bz] = slotToWorld(r, c);
          const key = `${r}-${c}`;
          const isChanged = vis.changedCells.has(key);
          const isMerged = vis.mergedCells.has(key);

          // Higher value tiles rise slightly taller for physical presence
          const heightBoost = Math.min(0.16, Math.log2(val) * 0.014);
          let popScale = 1;
          let hopY = 0;

          if (isMerged && age < 1) {
            popScale = 1 + Math.sin(age * Math.PI) * 0.16;
            hopY = Math.sin(age * Math.PI) * 0.18;
          } else if (isChanged && age < 1) {
            popScale = 0.72 + slideEase * 0.28;
          }

          const idleGlowBob = val >= 2048 ? Math.sin(elapsed * 4) * 0.04 : 0;

          slot.group.position.set(
            bx + (isChanged ? slideDx : 0),
            0.31 + heightBoost * 0.5 + hopY + idleGlowBob,
            bz + (isChanged ? slideDz : 0)
          );
          slot.group.scale.set(
            popScale,
            popScale * (1 + heightBoost),
            popScale
          );

          if (shouldBurstMerges && isMerged) {
            const pal = getCubePalette(val);
            particles.burst({
              position: [bx, 0.72, bz],
              count: val >= 128 ? 16 : 9,
              colors: [pal.sideHex, 0xfff5d6, 0xe5a432],
              speed: 3.4,
              upwardBias: 2.6,
              size: 0.72,
              life: 0.55,
            });
          }
        }
      }

      // 2048 Achievement firework celebration
      if (vis.celebrate2048) {
        vis.celebrate2048 = false;
        particles.burst({
          position: [0, 1.2, 0],
          count: 42,
          colors: [0xe5a432, 0xf7d060, 0xdf7447, 0xffffff],
          speed: 5.5,
          upwardBias: 4.2,
          size: 1.0,
          life: 1.2,
        });
      }

      // Invalid-move horizontal bump feedback
      if (vis.invalidShake > 0.005) {
        const sign = Math.sin(elapsed * 55);
        const ax =
          vis.lastDirection === "LEFT" || vis.lastDirection === "RIGHT" ? 1 : 0;
        const az = ax === 0 ? 1 : 0;
        boardGroup.position.set(
          ax * sign * vis.invalidShake * 0.35,
          0,
          az * sign * vis.invalidShake * 0.35
        );
        vis.invalidShake = Math.max(0, vis.invalidShake - dt * 1.4);
      } else {
        boardGroup.position.set(0, 0, 0);
      }

      particles.update(dt);
    });
  }, []);

  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      handleMove(dx > 0 ? "RIGHT" : "LEFT");
    } else {
      handleMove(dy > 0 ? "DOWN" : "UP");
    }
  };

  return (
    <div className="mx-auto max-w-md">
      {/* Header Stats & Controls */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Score
            </p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              {score}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Best
            </p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              {Math.max(bestScore, score)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!previous}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Undo2 className="h-4 w-4" />
            Undo
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="tile-3d inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
          >
            <RotateCcw className="h-4 w-4" />
            New Game
          </button>
        </div>
      </div>

      {/* 3D Glossy Cube Board */}
      <ThreeStage
        setup={setupScene}
        fov={39}
        ariaLabel="3D 2048 number cubes game board"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="aspect-square w-full rounded-[12px] border border-[var(--border-strong)] bg-[#F4EFE8] shadow-sm"
      >
        {/* Win Overlay */}
        {hasWon && !keepPlaying && (
          <div className="absolute inset-0 flex items-center justify-center rounded-[12px] bg-[#20242C]/55 p-6 text-center backdrop-blur-[2px]">
            <div className="w-full max-w-xs rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-md">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Milestone Reached
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                You made 2048!
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Score: {score}. Continue in Endless mode or start a new board.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setKeepPlaying(true)}
                  className="tile-3d h-9 w-full rounded-lg bg-[var(--accent)] text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                >
                  Keep Playing
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  New Game
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {isGameOver && (
          <div className="absolute inset-0 flex items-center justify-center rounded-[12px] bg-[#20242C]/60 p-6 text-center backdrop-blur-[2px]">
            <div className="w-full max-w-xs rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-md">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                No Moves Left
              </p>
              <h2 className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {score} pts
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Best Score: {Math.max(bestScore, score)}
              </p>
              <button
                type="button"
                onClick={handleRestart}
                className="tile-3d mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                <RotateCcw className="h-4 w-4" />
                Try Again
              </button>
            </div>
          </div>
        )}
      </ThreeStage>

      <p className="mt-3 text-center text-xs text-[var(--text-muted)]">
        Use Arrow keys, WASD, or swipe across the 3D board to slide and merge
        cubes.
      </p>
    </div>
  );
}
