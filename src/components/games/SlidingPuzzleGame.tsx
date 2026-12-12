"use client";

import { useCallback, useEffect, useState } from "react";
import { RotateCcw, Shuffle, Trophy } from "lucide-react";
import {
  createShuffledTiles,
  createSolvedTiles,
  isSolvedTiles,
  slideTileAt,
  type SlidingSize,
} from "@/lib/games/slidingPuzzle";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useGameAudio } from "@/hooks/useGameAudio";
import { CelebrationConfetti } from "@/components/three/CelebrationConfetti";

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function SlidingPuzzleGame() {
  const [size, setSize] = useState<SlidingSize>(3);
  const [tiles, setTiles] = useState<number[]>(() => createSolvedTiles(3));
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [won, setWon] = useState(false);
  const [lastPlacedTile, setLastPlacedTile] = useState<number | null>(null);
  const [invalidTile, setInvalidTile] = useState<number | null>(null);

  const { hydrated, getBestScore, recordBestScore } = useArcadeStorage();
  const bestMoves = hydrated ? getBestScore("sliding-puzzle") : undefined;
  const audio = useGameAudio("sliding-puzzle");

  const dealBoard = useCallback((nextSize: SlidingSize) => {
    setSize(nextSize);
    setTiles(createShuffledTiles(nextSize));
    setMoves(0);
    setSeconds(0);
    setStarted(false);
    setWon(false);
  }, []);

  // Shuffle on initial client mount to avoid SSR hydration mismatch
  useEffect(() => {
    const id = window.requestAnimationFrame(() => dealBoard(3));
    return () => window.cancelAnimationFrame(id);
  }, [dealBoard]);

  // Timer
  useEffect(() => {
    if (!started || won) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [started, won]);

  const handleTileSlide = useCallback(
    (tileIndex: number) => {
      if (won) return;
      const next = slideTileAt(tiles, tileIndex, size);
      if (!next) {
        setInvalidTile(tiles[tileIndex]);
        window.setTimeout(() => setInvalidTile(null), 260);
        audio.play("invalid");
        return;
      }

      const movedTile = tiles[tileIndex];
      const newSlotIndex = tiles.indexOf(0);

      if (!started) setStarted(true);
      const nextMoves = moves + 1;
      setTiles(next);
      setMoves(nextMoves);

      if (isSolvedTiles(next)) {
        setWon(true);
        audio.play("solved");
        recordBestScore("sliding-puzzle", nextMoves, { lowerIsBetter: true });
      } else if (movedTile === newSlotIndex + 1) {
        setLastPlacedTile(movedTile);
        window.setTimeout(() => setLastPlacedTile(null), 280);
        audio.play("tilePlaced");
      } else {
        audio.play("slide");
      }
    },
    [tiles, size, won, started, moves, recordBestScore, audio]
  );

  // Keyboard arrow controls (move a tile into the empty slot in the pressed direction)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (won) return;

      const blankIndex = tiles.indexOf(0);
      const row = Math.floor(blankIndex / size);
      const col = blankIndex % size;

      let sourceIndex: number | null = null;
      let isDirKey = false;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        isDirKey = true;
        if (row < size - 1) sourceIndex = (row + 1) * size + col;
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        isDirKey = true;
        if (row > 0) sourceIndex = (row - 1) * size + col;
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        isDirKey = true;
        if (col < size - 1) sourceIndex = row * size + (col + 1);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        isDirKey = true;
        if (col > 0) sourceIndex = row * size + (col - 1);
      }

      if (isDirKey) {
        e.preventDefault();
        if (sourceIndex !== null) {
          handleTileSlide(sourceIndex);
        } else {
          audio.play("invalid");
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tiles, size, won, handleTileSlide, audio]);

  return (
    <div className="mx-auto max-w-md">
      {/* Mode & Shuffle Controls */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1">
          {([3, 4] as SlidingSize[]).map((gridSize) => (
            <button
              key={gridSize}
              type="button"
              onClick={() => dealBoard(gridSize)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                size === gridSize
                  ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {gridSize}×{gridSize} Grid
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => dealBoard(size)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
        >
          <Shuffle className="h-4 w-4" />
          Shuffle
        </button>
      </div>

      {/* Metrics */}
      <div className="mb-4 grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Moves
          </p>
          <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {moves}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Time
          </p>
          <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {formatClock(seconds)}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Best Moves
          </p>
          <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {bestMoves !== undefined ? bestMoves : "—"}
          </p>
        </div>
      </div>

      {/* Victory Banner */}
      {won && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-[10px] border border-emerald-300 bg-emerald-50 p-3.5 text-sm dark:border-emerald-700/50 dark:bg-emerald-950/40">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            <div>
              <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                Puzzle Complete!
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                Solved {size}×{size} in {moves} moves ({formatClock(seconds)}).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dealBoard(size)}
            className="inline-flex h-8 items-center gap-1 rounded-md bg-[var(--accent)] px-3 text-xs font-medium text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Again
          </button>
        </div>
      )}

      {/* Physical 3D Beveled Puzzle Tray */}
      <div className="board-tray-3d relative mx-auto max-w-[396px] rounded-[16px] border-2 border-[#C7D4CE] bg-[#D6E1DC] p-3 dark:border-[var(--border-strong)] dark:bg-[#172133]">
        <CelebrationConfetti active={won} />
        <div
          role="grid"
          aria-label={`${size} by ${size} sliding puzzle`}
          className={`grid aspect-square gap-2.5 ${
            size === 3 ? "grid-cols-3" : "grid-cols-4"
          }`}
        >
          {tiles.map((tile, index) => {
            if (tile === 0) {
              return (
                <div
                  key="blank"
                  aria-hidden="true"
                  className="rounded-[10px] border border-dashed border-[#A5B8AF] bg-[#C4D3CC]/60 shadow-inner dark:border-[var(--border)] dark:bg-[#0D1424]/70"
                />
              );
            }

            const inCorrectSpot = tile === index + 1;
            const isLockedPop = lastPlacedTile === tile;
            const isInvalid = invalidTile === tile;
            return (
              <button
                key={tile}
                type="button"
                onClick={() => handleTileSlide(index)}
                aria-label={`Tile ${tile}`}
                style={{
                  animationDelay: won ? `${index * 35}ms` : undefined,
                  boxShadow: inCorrectSpot
                    ? "0 5px 0 0 #375A4A, 0 8px 12px -4px rgba(32,48,40,0.28), inset 0 1px 0 rgba(255,255,255,0.35)"
                    : undefined,
                }}
                className={`tile-3d relative flex items-center justify-center rounded-[10px] border font-mono font-bold tabular-nums ${
                  size === 3 ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl"
                } ${
                  inCorrectSpot
                    ? "border-[#3B6250] bg-gradient-to-b from-[#55856F] to-[#46725E] text-white"
                    : "border-[#D6DCE3] bg-gradient-to-b from-[#FFFFFF] to-[#F3F5F8] text-[var(--text-primary)] hover:border-[var(--accent)] dark:border-[var(--border-strong)] dark:from-[#222D45] dark:to-[#192236]"
                } ${isLockedPop ? "animate-tile-pop" : ""} ${
                  isInvalid ? "animate-shake" : ""
                } ${won ? "animate-celebration-wave" : ""}`}
              >
                <span>{tile}</span>
                {inCorrectSpot && (
                  <span
                    aria-hidden="true"
                    className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-white/75"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-center text-xs text-[var(--text-muted)]">
        Tap any tile adjacent to the empty space, or use Arrow keys to slide
        tiles into order.
      </p>
    </div>
  );
}
