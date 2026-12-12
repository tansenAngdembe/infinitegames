"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Bot, RotateCcw, User, Users } from "lucide-react";
import {
  chooseAiMove,
  evaluateBoard,
  getWinLength,
  type BoardSize,
  type CellValue,
  type Difficulty,
  type GameMode,
  type Mark,
} from "@/lib/games/ticTacToe";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useGameAudio } from "@/hooks/useGameAudio";
import { ThreeStage, type ThreeStageContext } from "@/components/three/ThreeStage";
import { setupStudioScene } from "@/lib/three/studioLighting";
import {
  createMatteMaterial,
  createMetallicMaterial,
  createRoundedBoxGeometry,
  createSatinMaterial,
} from "@/lib/three/materials";
import {
  createTicTacToeO,
  createTicTacToeX,
} from "@/lib/three/characters";
import { ParticleSystem3D } from "@/lib/three/particles";

interface Scoreboard {
  X: number;
  O: number;
  draws: number;
}

const SCORE_STORAGE_KEY = "playgrid_ttt_scores_v1";

function getCellStep(size: BoardSize): number {
  return size === 3 ? 1.68 : size === 4 ? 1.32 : 1.08;
}

function cellToWorld(index: number, size: BoardSize): [number, number] {
  const step = getCellStep(size);
  const half = (size - 1) / 2;
  const row = Math.floor(index / size);
  const col = index % size;
  return [(col - half) * step, (row - half) * step];
}

export function TicTacToeGame() {
  const [boardSize, setBoardSize] = useState<BoardSize>(5);
  const [mode, setMode] = useState<GameMode>("ai");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [board, setBoard] = useState<CellValue[]>(() => Array(25).fill(null));
  const [currentTurn, setCurrentTurn] = useState<Mark>("X");
  const [scores, setScores] = useState<Scoreboard>({ X: 0, O: 0, draws: 0 });
  const { recordBestScore } = useArcadeStorage();
  const audio = useGameAudio("tic-tac-toe");
  const outcomeTimerRef = useRef<number | null>(null);

  const { winner, line } = evaluateBoard(board, boardSize);
  const isAiThinking = mode === "ai" && winner === null && currentTurn === "O";

  const boardRef = useRef<CellValue[]>(board);
  const winLineRef = useRef<number[] | null>(line);
  const canInteractRef = useRef<boolean>(true);
  const clickHandlerRef = useRef<(index: number) => void>(() => {});
  const hoveredCellRef = useRef<number | null>(null);
  const placedTimestampsRef = useRef<Record<number, number>>({});
  const winTriggerRef = useRef<number | null>(null);

  useEffect(() => {
    boardRef.current = board;
    winLineRef.current = line;
    canInteractRef.current = winner === null && !isAiThinking;
  }, [board, line, winner, isAiThinking]);

  useEffect(() => {
    return () => {
      if (outcomeTimerRef.current !== null) {
        window.clearTimeout(outcomeTimerRef.current);
      }
    };
  }, []);

  // Restore local scoreboard asynchronously after mount
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        const raw = window.localStorage.getItem(SCORE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<Scoreboard>;
          setScores({
            X: Number(parsed.X) || 0,
            O: Number(parsed.O) || 0,
            draws: Number(parsed.draws) || 0,
          });
        }
      } catch {
        // ignore
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const persistScores = useCallback(
    (next: Scoreboard) => {
      setScores(next);
      if (next.X > 0) {
        recordBestScore("tic-tac-toe", next.X);
      }
      try {
        window.localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    },
    [recordBestScore]
  );

  const applyMove = useCallback(
    (index: number, mark: Mark, currentBoard: CellValue[], isOpponent = false) => {
      if (currentBoard[index] !== null) return;
      const nextBoard = [...currentBoard];
      nextBoard[index] = mark;
      placedTimestampsRef.current[index] = performance.now();
      setBoard(nextBoard);

      if (isOpponent) {
        audio.play("opponentMove");
      } else if (mark === "X") {
        audio.play("placeX");
      } else {
        audio.play("placeO");
      }

      const res = evaluateBoard(nextBoard, boardSize);
      if (res.winner === "X") {
        winTriggerRef.current = performance.now();
        persistScores({ ...scores, X: scores.X + 1 });
        outcomeTimerRef.current = window.setTimeout(() => audio.play("win"), 110);
      } else if (res.winner === "O") {
        winTriggerRef.current = performance.now();
        persistScores({ ...scores, O: scores.O + 1 });
        outcomeTimerRef.current = window.setTimeout(() => audio.play("win"), 110);
      } else if (res.winner === "draw") {
        persistScores({ ...scores, draws: scores.draws + 1 });
        outcomeTimerRef.current = window.setTimeout(() => audio.play("draw"), 110);
      } else {
        setCurrentTurn(mark === "X" ? "O" : "X");
        if (isOpponent) {
          outcomeTimerRef.current = window.setTimeout(
            () => audio.play("turn"),
            150
          );
        }
      }
    },
    [persistScores, scores, audio]
  );

  useEffect(() => {
    if (!isAiThinking) return;

    const timeout = window.setTimeout(() => {
      const aiIndex = chooseAiMove(board, difficulty, "O", boardSize);
      if (aiIndex !== null) {
        applyMove(aiIndex, "O", board, true);
      }
    }, 320);

    return () => window.clearTimeout(timeout);
  }, [isAiThinking, board, difficulty, boardSize, applyMove]);

  const handleCellClick = useCallback(
    (index: number) => {
      if (winner !== null || board[index] !== null || isAiThinking) return;
      if (mode === "ai" && currentTurn !== "X") return;
      applyMove(index, currentTurn, board, false);
    },
    [winner, board, isAiThinking, mode, currentTurn, applyMove]
  );

  useEffect(() => {
    clickHandlerRef.current = handleCellClick;
  }, [handleCellClick]);

  const resetBoard = (nextSize: BoardSize = boardSize) => {
    if (outcomeTimerRef.current !== null) {
      window.clearTimeout(outcomeTimerRef.current);
      outcomeTimerRef.current = null;
    }
    placedTimestampsRef.current = {};
    winTriggerRef.current = null;
    setBoard(Array(nextSize * nextSize).fill(null));
    setCurrentTurn("X");
  };

  const handleBoardSizeChange = (nextSize: BoardSize) => {
    setBoardSize(nextSize);
    resetBoard(nextSize);
  };

  const handleModeChange = (nextMode: GameMode) => {
    setMode(nextMode);
    resetBoard(boardSize);
  };

  const handleDifficultyChange = (nextDiff: Difficulty) => {
    setDifficulty(nextDiff);
    resetBoard(boardSize);
  };

  const resetScoreboard = () => {
    persistScores({ X: 0, O: 0, draws: 0 });
    resetBoard(boardSize);
  };

  // Three.js 3D Tabletop Setup (scales cleanly for 3x3, 4x4, and 5x5)
  const setupScene = useCallback((ctx: ThreeStageContext) => {
    const { scene, renderer, camera, container, profile, onFrame } = ctx;
    const totalCells = boardSize * boardSize;
    const step = getCellStep(boardSize);
    const boardSpan = step * boardSize;
    const frameSpan = boardSpan + 0.76;
    const pieceScale = boardSize === 3 ? 1 : boardSize === 4 ? 0.78 : 0.64;

    setupStudioScene(scene, renderer, profile, {
      backgroundColor: 0xeef2f7,
      shadowBounds: 7.5,
      keyPosition: [5.5, 11, 6.5],
      keyIntensity: 1.45,
    });

    camera.position.set(0, boardSize === 5 ? 8.3 : 7.6, boardSize === 5 ? 5.6 : 5.1);
    camera.lookAt(0, -0.1, 0.15);

    // Sculpted 3D tabletop board base
    const frameBase = new THREE.Mesh(
      createRoundedBoxGeometry(frameSpan, 0.56, frameSpan, 0.36, 0.08, 6),
      createSatinMaterial(0xdbe3ee, { roughness: 0.44, clearcoat: 0.22 })
    );
    frameBase.position.y = -0.28;
    frameBase.castShadow = true;
    frameBase.receiveShadow = true;
    scene.add(frameBase);

    // Subtle tabletop plane to catch soft contact shadow
    const tablePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      createMatteMaterial(0xeef2f7, { roughness: 0.9 })
    );
    tablePlane.rotation.x = -Math.PI / 2;
    tablePlane.position.y = -0.57;
    tablePlane.receiveShadow = true;
    scene.add(tablePlane);

    // Grid divider rails (boardSize - 1 rails in each axis)
    const railMat = createSatinMaterial(0x9fb0c6, {
      roughness: 0.36,
      clearcoat: 0.25,
    });
    const railLen = boardSpan + 0.08;
    const railThick = boardSize === 5 ? 0.09 : 0.12;
    const railGeoH = createRoundedBoxGeometry(railLen, 0.12, railThick, 0.03, 0.02, 4);
    const railGeoV = createRoundedBoxGeometry(railThick, 0.12, railLen, 0.03, 0.02, 4);
    const half = (boardSize - 1) / 2;

    for (let k = 0; k < boardSize - 1; k++) {
      const offset = (k - half + 0.5) * step;
      const rh = new THREE.Mesh(railGeoH, railMat);
      rh.position.set(0, 0.05, offset);
      rh.castShadow = true;
      rh.receiveShadow = true;
      scene.add(rh);

      const rv = new THREE.Mesh(railGeoV, railMat);
      rv.position.set(offset, 0.05, 0);
      rv.castShadow = true;
      rv.receiveShadow = true;
      scene.add(rv);
    }

    // Interactive 3D Tile Pads (totalCells)
    const padMeshes: THREE.Mesh[] = [];
    const padMaterials: THREE.MeshPhysicalMaterial[] = [];
    const padSize = step * 0.84;
    const padGeo = createRoundedBoxGeometry(padSize, 0.14, padSize, 0.12, 0.03, 5);

    for (let i = 0; i < totalCells; i++) {
      const [x, z] = cellToWorld(i, boardSize);
      const mat = createSatinMaterial(0xffffff, {
        roughness: 0.35,
        clearcoat: 0.3,
      });
      const pad = new THREE.Mesh(padGeo, mat);
      pad.position.set(x, 0.02, z);
      pad.receiveShadow = true;
      pad.userData.cellIndex = i;
      scene.add(pad);
      padMeshes.push(pad);
      padMaterials.push(mat);
    }

    // Pre-build reusable 3D X and O piece pools
    const xMeshes: THREE.Group[] = [];
    const oMeshes: THREE.Group[] = [];
    for (let i = 0; i < totalCells; i++) {
      const [x, z] = cellToWorld(i, boardSize);
      const xm = createTicTacToeX();
      xm.position.set(x, 0.1, z);
      xm.visible = false;
      scene.add(xm);
      xMeshes.push(xm);

      const om = createTicTacToeO();
      om.position.set(x, 0.1, z);
      om.visible = false;
      scene.add(om);
      oMeshes.push(om);
    }

    // 3D Winning Line Sweep Bar
    const winBar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.085, 1.0, 8, 16),
      createMetallicMaterial(0xe5a432, { roughness: 0.22, metalness: 0.72 })
    );
    winBar.visible = false;
    winBar.castShadow = true;
    scene.add(winBar);

    // Celebration 3D Confetti Particles
    const particles = new ParticleSystem3D(100, profile.particleScale, "cube");
    scene.add(particles.mesh);

    // Raycasting for desktop hover & click/tap on 3D cells
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const pickCell = (clientX: number, clientY: number): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(padMeshes, false);
      if (hits.length > 0) {
        return hits[0].object.userData.cellIndex as number;
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!canInteractRef.current) {
        hoveredCellRef.current = null;
        container.style.cursor = "default";
        return;
      }
      const idx = pickCell(e.clientX, e.clientY);
      hoveredCellRef.current =
        idx !== null && boardRef.current[idx] === null ? idx : null;
      container.style.cursor =
        hoveredCellRef.current !== null ? "pointer" : "default";
    };

    const onPointerDown = (e: PointerEvent) => {
      const idx = pickCell(e.clientX, e.clientY);
      if (idx !== null) {
        clickHandlerRef.current(idx);
      }
    };

    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);

    let lastCelebratedWin: number | null = null;

    onFrame((dt, elapsed) => {
      const currBoard = boardRef.current;
      const winLine = winLineRef.current;
      const now = performance.now();

      for (let i = 0; i < totalCells; i++) {
        const val = currBoard[i];
        const isHovered = hoveredCellRef.current === i && val === null;
        const isWinCell = winLine?.includes(i) ?? false;

        const targetPadY = isHovered ? 0.08 : 0.02;
        padMeshes[i].position.y += (targetPadY - padMeshes[i].position.y) * Math.min(1, dt * 14);
        padMaterials[i].color.setHex(
          isWinCell ? 0xfef5e4 : isHovered ? 0xf2f7fd : 0xffffff
        );

        const xm = xMeshes[i];
        const om = oMeshes[i];
        xm.visible = val === "X";
        om.visible = val === "O";

        const activePiece = val === "X" ? xm : val === "O" ? om : null;
        if (activePiece) {
          const placedAt = placedTimestampsRef.current[i] ?? 0;
          const age = Math.min(1, (now - placedAt) / 360);

          const bounce =
            age < 1
              ? 1 - Math.pow(2, -9 * age) * Math.cos(age * Math.PI * 2.5)
              : 1;
          const dropY = age < 1 ? (1 - age) * (1 - age) * 1.15 : 0;
          const winBob = isWinCell ? Math.sin(elapsed * 5 + i) * 0.07 + 0.08 : 0;

          activePiece.position.y = 0.09 + dropY + winBob;
          const s = Math.max(0.01, bounce) * pieceScale;
          activePiece.scale.set(s, s, s);
          activePiece.rotation.y = isWinCell ? Math.sin(elapsed * 2.5) * 0.14 : 0;
        }
      }

      // 3D Winning Bar Sweep & Confetti Celebration (works for 3-in-a-row or 4-in-a-row!)
      if (winLine && winLine.length >= 3) {
        const [x0, z0] = cellToWorld(winLine[0], boardSize);
        const [xEnd, zEnd] = cellToWorld(winLine[winLine.length - 1], boardSize);
        const cx = (x0 + xEnd) / 2;
        const cz = (z0 + zEnd) / 2;
        const dist = Math.hypot(xEnd - x0, zEnd - z0) + step * 0.55;
        const angle = Math.atan2(xEnd - x0, zEnd - z0);

        const winAge = winTriggerRef.current
          ? Math.min(1, (now - winTriggerRef.current) / 340)
          : 1;
        const ease = 1 - Math.pow(1 - winAge, 3);

        winBar.visible = true;
        winBar.position.set(cx, 0.68, cz);
        winBar.rotation.set(Math.PI / 2, 0, -angle);
        winBar.scale.set(1, Math.max(0.05, dist * ease), 1);

        if (winTriggerRef.current && lastCelebratedWin !== winTriggerRef.current) {
          lastCelebratedWin = winTriggerRef.current;
          particles.burst({
            position: [cx, 0.9, cz],
            count: 34,
            colors: [0x466387, 0xd17f34, 0xe5a432, 0x3b8c5a],
            speed: 4.8,
            upwardBias: 3.5,
            size: 1.0,
            life: 1.0,
          });
        }
      } else {
        winBar.visible = false;
      }

      particles.update(dt);
    });

    return () => {
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
    };
  }, [boardSize]);

  const statusText = (() => {
    if (winner === "draw") return "Round ended in a draw.";
    if (winner === "X") {
      return mode === "ai" ? "You win this round!" : "Player X wins!";
    }
    if (winner === "O") {
      return mode === "ai" ? "Computer wins this round." : "Player O wins!";
    }
    if (mode === "ai") {
      return currentTurn === "X" ? "Your turn (X)" : "Computer is thinking...";
    }
    return `Player ${currentTurn}'s turn`;
  })();

  return (
    <div className="mx-auto max-w-lg">
      {/* Mode & Difficulty Controls */}
      <div className="mb-4 flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleModeChange("ai")}
            className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors ${
              mode === "ai"
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Bot className="h-4 w-4" />
            vs Computer
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("local")}
            className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors ${
              mode === "local"
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Users className="h-4 w-4" />
            2 Players Local
          </button>
        </div>

        {/* Board Size Selector (Default 5×5, selectable 3×3 / 4×4 / 5×5 for Solo & Local 2P) */}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1.5">
          <span className="pl-2 text-xs font-medium text-[var(--text-secondary)]">
            Board ({getWinLength(boardSize)} in a row)
          </span>
          <div className="flex gap-1">
            {([3, 4, 5] as BoardSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => handleBoardSizeChange(sz)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  boardSize === sz
                    ? "bg-[var(--accent)] text-[var(--accent-foreground)] shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {sz}×{sz}
              </button>
            ))}
          </div>
        </div>

        {mode === "ai" && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1.5">
            <span className="pl-2 text-xs font-medium text-[var(--text-secondary)]">
              Difficulty
            </span>
            <div className="flex gap-1">
              {(["easy", "medium", "hard"] as Difficulty[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => handleDifficultyChange(level)}
                  className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    difficulty === level
                      ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Player Avatar Scoreboard */}
      <div className="mb-4 grid grid-cols-3 gap-2.5 text-center">
        <div
          className={`flex flex-col items-center rounded-lg border px-3 py-2.5 transition-colors ${
            currentTurn === "X" && !winner
              ? "border-[#466387] bg-[#466387]/8"
              : "border-[var(--border)] bg-[var(--bg)]"
          }`}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#466387] text-white shadow-xs">
            <User className="h-3.5 w-3.5" />
          </span>
          <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            {mode === "ai" ? "You (X)" : "Player X"}
          </p>
          <p className="font-mono text-xl font-semibold tabular-nums text-[#466387] dark:text-[#8FB0D8]">
            {scores.X}
          </p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Draws
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[var(--text-secondary)]">
            {scores.draws}
          </p>
        </div>

        <div
          className={`flex flex-col items-center rounded-lg border px-3 py-2.5 transition-colors ${
            currentTurn === "O" && !winner
              ? "border-[#D17F34] bg-[#D17F34]/10"
              : "border-[var(--border)] bg-[var(--bg)]"
          }`}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D17F34] text-white shadow-xs">
            {mode === "ai" ? (
              <Bot className="h-3.5 w-3.5" />
            ) : (
              <User className="h-3.5 w-3.5" />
            )}
          </span>
          <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            {mode === "ai" ? "CPU (O)" : "Player O"}
          </p>
          <p className="font-mono text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
            {scores.O}
          </p>
        </div>
      </div>

      {/* Turn / Outcome Banner */}
      <div
        role="status"
        aria-live="polite"
        className={`mb-4 rounded-lg border px-4 py-2.5 text-center text-sm font-medium ${
          winner === "X"
            ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-300"
            : winner === "O"
            ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-300"
            : "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-primary)]"
        }`}
      >
        {statusText}
      </div>

      {/* Interactive 3D Board Stage */}
      <ThreeStage
        key={boardSize}
        setup={setupScene}
        fov={38}
        ariaLabel={`3D ${boardSize}x${boardSize} Tic Tac Toe tabletop board`}
        className="mx-auto aspect-[4/3.6] w-full max-w-[440px] rounded-[12px] border border-[var(--border-strong)] bg-[#EEF2F7] shadow-sm"
      />

      {/* Screen-reader & keyboard accessible quick grid buttons */}
      <div className="sr-only" role="grid" aria-label="Tic Tac Toe keyboard controls">
        {board.map((cell, index) => (
          <button
            key={index}
            type="button"
            onClick={() => handleCellClick(index)}
            disabled={cell !== null || winner !== null || isAiThinking}
          >
            Square {index + 1} {cell ? `occupied by ${cell}` : "empty"}
          </button>
        ))}
      </div>

      {/* Actions */}
      <div className="mt-5 flex items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => resetBoard()}
          className="tile-3d inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
        >
          <RotateCcw className="h-4 w-4" />
          New Round
        </button>
        <button
          type="button"
          onClick={resetScoreboard}
          className="inline-flex h-10 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
        >
          Reset Scores
        </button>
      </div>

      {/* Play Live Online Multiplayer CTA */}
      <div className="mt-5 flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
        <div>
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Play Online with Friends (3×3, 4×4 &amp; 5×5)
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Private rooms, live matchmaking, Best of 3/5 &amp; Fullscreen mode.
          </p>
        </div>
        <Link
          href="/games/tic-tac-toe-multiplayer"
          className="tile-3d inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
        >
          <Users className="h-3.5 w-3.5" />
          Online MP
        </Link>
      </div>
    </div>
  );
}
