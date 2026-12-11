"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Eraser,
  Lightbulb,
  Pencil,
  RotateCcw,
} from "lucide-react";
import {
  cloneSudokuGrid,
  findConflicts,
  generateSudoku,
  isSudokuComplete,
  isValidPlacement,
  type SudokuDifficulty,
  type SudokuGrid,
} from "@/lib/games/sudoku";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useGameAudio } from "@/hooks/useGameAudio";
import { CelebrationConfetti } from "@/components/three/CelebrationConfetti";

const STORAGE_KEY = "playgrid_sudoku_progress_v1";

interface SavedSudoku {
  difficulty: SudokuDifficulty;
  puzzle: SudokuGrid;
  solution: SudokuGrid;
  grid: SudokuGrid;
  notes: Record<string, number[]>;
  seconds: number;
  won: boolean;
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export function SudokuGame() {
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>("easy");
  const [puzzle, setPuzzle] = useState<SudokuGrid | null>(null);
  const [solution, setSolution] = useState<SudokuGrid | null>(null);
  const [grid, setGrid] = useState<SudokuGrid | null>(null);
  const [notes, setNotes] = useState<Record<string, number[]>>({});
  const [selected, setSelected] = useState<[number, number] | null>([0, 0]);
  const [notesMode, setNotesMode] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [won, setWon] = useState(false);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const [cellPulse, setCellPulse] = useState<{
    key: string;
    kind: "correct" | "error" | "hint";
  } | null>(null);

  const { recordBestScore } = useArcadeStorage();
  const audio = useGameAudio("sudoku");

  const startFreshPuzzle = useCallback((diff: SudokuDifficulty) => {
    const generated = generateSudoku(diff);
    setDifficulty(diff);
    setPuzzle(generated.puzzle);
    setSolution(generated.solution);
    setGrid(cloneSudokuGrid(generated.puzzle));
    setNotes({});
    setSeconds(0);
    setWon(false);
    setValidationMsg(null);
    // Select first empty cell
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (generated.puzzle[r][c] === 0) {
          setSelected([r, c]);
          return;
        }
      }
    }
    setSelected([0, 0]);
  }, []);

  // Load saved puzzle or generate on mount (client-only so zero SSR mismatch)
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as SavedSudoku;
          if (
            parsed.puzzle?.length === 9 &&
            parsed.solution?.length === 9 &&
            parsed.grid?.length === 9
          ) {
            setDifficulty(parsed.difficulty ?? "easy");
            setPuzzle(parsed.puzzle);
            setSolution(parsed.solution);
            setGrid(parsed.grid);
            setNotes(parsed.notes ?? {});
            setSeconds(Number(parsed.seconds) || 0);
            setWon(Boolean(parsed.won));
            return;
          }
        }
      } catch {
        // fall through to fresh generation
      }
      startFreshPuzzle("easy");
    });
    return () => window.cancelAnimationFrame(id);
  }, [startFreshPuzzle]);

  // Persist progress
  useEffect(() => {
    if (!puzzle || !solution || !grid) return;
    try {
      const payload: SavedSudoku = {
        difficulty,
        puzzle,
        solution,
        grid,
        notes,
        seconds,
        won,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [difficulty, puzzle, solution, grid, notes, seconds, won]);

  // Timer
  useEffect(() => {
    if (!grid || won) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [grid, won]);

  const conflicts = useMemo(
    () => (grid ? findConflicts(grid) : new Set<string>()),
    [grid]
  );

  const handleDigitInput = useCallback(
    (num: number) => {
      if (!grid || !puzzle || !selected || won) return;
      const [r, c] = selected;
      if (puzzle[r][c] !== 0) return; // fixed clue

      setValidationMsg(null);
      const cellKey = `${r}-${c}`;

      if (notesMode) {
        if (grid[r][c] !== 0) return;
        audio.play("select");
        setNotes((prev) => {
          const existing = prev[cellKey] ?? [];
          const next = existing.includes(num)
            ? existing.filter((n) => n !== num)
            : [...existing, num].sort((a, b) => a - b);
          return { ...prev, [cellKey]: next };
        });
        return;
      }

      const nextGrid = cloneSudokuGrid(grid);
      nextGrid[r][c] = num;
      setGrid(nextGrid);

      // Clear notes on this cell
      setNotes((prev) => {
        if (!prev[cellKey]) return prev;
        const copy = { ...prev };
        delete copy[cellKey];
        return copy;
      });

      if (isSudokuComplete(nextGrid)) {
        setWon(true);
        audio.play("complete");
        recordBestScore("sudoku", Math.max(1, seconds), {
          lowerIsBetter: true,
        });
      } else if (!isValidPlacement(nextGrid, r, c, num)) {
        setCellPulse({ key: cellKey, kind: "error" });
        window.setTimeout(() => setCellPulse(null), 340);
        audio.play("incorrect");
      } else {
        setCellPulse({ key: cellKey, kind: "correct" });
        window.setTimeout(() => setCellPulse(null), 260);
        audio.play("correct");
      }
    },
    [grid, puzzle, selected, won, notesMode, recordBestScore, seconds, audio]
  );

  const handleErase = useCallback(() => {
    if (!grid || !puzzle || !selected || won) return;
    const [r, c] = selected;
    if (puzzle[r][c] !== 0) return;

    setValidationMsg(null);
    if (grid[r][c] !== 0 || notes[`${r}-${c}`]?.length) {
      audio.play("select");
    }
    const nextGrid = cloneSudokuGrid(grid);
    nextGrid[r][c] = 0;
    setGrid(nextGrid);
    setNotes((prev) => {
      const copy = { ...prev };
      delete copy[`${r}-${c}`];
      return copy;
    });
  }, [grid, puzzle, selected, won, notes, audio]);

  const handleHint = () => {
    if (!grid || !puzzle || !solution || won) return;
    let target = selected;
    if (!target || puzzle[target[0]][target[1]] !== 0 || grid[target[0]][target[1]] === solution[target[0]][target[1]]) {
      // Pick first empty or incorrect cell
      target = null;
      for (let r = 0; r < 9 && !target; r++) {
        for (let c = 0; c < 9; c++) {
          if (grid[r][c] !== solution[r][c]) {
            target = [r, c];
            break;
          }
        }
      }
    }
    if (!target) return;
    const [r, c] = target;
    const nextGrid = cloneSudokuGrid(grid);
    nextGrid[r][c] = solution[r][c];
    setSelected([r, c]);
    setGrid(nextGrid);
    setCellPulse({ key: `${r}-${c}`, kind: "hint" });
    window.setTimeout(() => setCellPulse(null), 500);
    setValidationMsg(`Placed ${solution[r][c]} at Row ${r + 1}, Column ${c + 1}.`);
    if (isSudokuComplete(nextGrid)) {
      setWon(true);
      audio.play("complete");
    } else {
      audio.play("hint");
    }
  };

  const handleValidate = () => {
    if (!grid || !solution) return;
    let wrongCount = 0;
    let emptyCount = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] === 0) emptyCount++;
        else if (grid[r][c] !== solution[r][c]) wrongCount++;
      }
    }
    if (wrongCount > 0) {
      audio.play("incorrect");
      setValidationMsg(
        `Found ${wrongCount} ${wrongCount === 1 ? "entry" : "entries"} that do not match the valid solution.`
      );
    } else if (emptyCount === 0) {
      setWon(true);
      audio.play("complete");
      setValidationMsg("Every cell is valid — puzzle solved!");
    } else {
      audio.play("correct");
      setValidationMsg(
        `Looking good! No mistakes so far (${emptyCount} empty cells remaining).`
      );
    }
  };

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (!selected) return;

      if (e.key >= "1" && e.key <= "9") {
        e.preventDefault();
        handleDigitInput(Number(e.key));
      } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        e.preventDefault();
        handleErase();
      } else if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setNotesMode((v) => !v);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelected((prev) =>
          prev ? [Math.max(0, prev[0] - 1), prev[1]] : [0, 0]
        );
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelected((prev) =>
          prev ? [Math.min(8, prev[0] + 1), prev[1]] : [0, 0]
        );
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSelected((prev) =>
          prev ? [prev[0], Math.max(0, prev[1] - 1)] : [0, 0]
        );
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setSelected((prev) =>
          prev ? [prev[0], Math.min(8, prev[1] + 1)] : [0, 0]
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, handleDigitInput, handleErase]);

  if (!grid || !puzzle) {
    return (
      <div className="flex h-80 items-center justify-center text-sm text-[var(--text-secondary)]">
        Generating fresh Sudoku puzzle...
      </div>
    );
  }

  const selectedValue =
    selected && grid[selected[0]][selected[1]] !== 0
      ? grid[selected[0]][selected[1]]
      : null;

  return (
    <div className="mx-auto max-w-2xl">
      {/* Top Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1">
          {(["easy", "medium", "hard"] as SudokuDifficulty[]).map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => startFreshPuzzle(diff)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                difficulty === diff
                  ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {diff}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
            {formatTime(seconds)}
          </div>
          <button
            type="button"
            onClick={() => startFreshPuzzle(difficulty)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
          >
            <RotateCcw className="h-4 w-4" />
            New Puzzle
          </button>
        </div>
      </div>

      {/* Status / Victory Banner */}
      {won && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-200">
          <span>
            <strong>Puzzle Solved!</strong> Completed ({difficulty}) in{" "}
            {formatTime(seconds)}.
          </span>
          <button
            type="button"
            onClick={() => startFreshPuzzle(difficulty)}
            className="rounded-md bg-[var(--accent)] px-3 py-1 text-xs font-medium text-white"
          >
            Next Puzzle
          </button>
        </div>
      )}

      {validationMsg && !won && (
        <div className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]">
          {validationMsg}
        </div>
      )}

      {/* Board + Controls Layout */}
      <div className="grid gap-6 md:grid-cols-12 md:items-start">
        {/* 9x9 Elevated 3D Tactile Board */}
        <div className="md:col-span-8">
          <div className="board-tray-3d relative mx-auto max-w-[456px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-2 sm:p-2.5">
            <CelebrationConfetti active={won} />
            <div
              role="grid"
              aria-label="9 by 9 Sudoku board"
              className="grid aspect-square grid-cols-9 overflow-hidden rounded-[8px] border-2 border-[var(--text-primary)]/85 bg-[var(--surface)] shadow-inner"
            >
              {grid.map((row, r) =>
                row.map((val, c) => {
                  const key = `${r}-${c}`;
                  const isClue = puzzle[r][c] !== 0;
                  const isSelected =
                    selected !== null && selected[0] === r && selected[1] === c;
                  const isSamePeer =
                    selected !== null &&
                    !isSelected &&
                    (selected[0] === r ||
                      selected[1] === c ||
                      (Math.floor(selected[0] / 3) === Math.floor(r / 3) &&
                        Math.floor(selected[1] / 3) === Math.floor(c / 3)));
                  const isSameNumber =
                    selectedValue !== null && val === selectedValue && !isSelected;
                  const isConflict = conflicts.has(key);
                  const cellNotes = notes[key] ?? [];
                  const pulse = cellPulse?.key === key ? cellPulse.kind : null;

                  const rightBorder =
                    c === 2 || c === 5
                      ? "border-r-2 border-r-[var(--text-primary)]/70"
                      : c < 8
                      ? "border-r border-r-[var(--border)]"
                      : "";
                  const bottomBorder =
                    r === 2 || r === 5
                      ? "border-b-2 border-b-[var(--text-primary)]/70"
                      : r < 8
                      ? "border-b border-b-[var(--border)]"
                      : "";

                  let bgClass = "bg-[var(--surface)]";
                  if (pulse === "hint")
                    bgClass = "bg-amber-100 dark:bg-amber-900/50";
                  else if (isSelected)
                    bgClass = "bg-[var(--accent)]/20 ring-2 ring-inset ring-[var(--accent)]";
                  else if (isConflict)
                    bgClass = "bg-rose-100 dark:bg-rose-950/60";
                  else if (isSameNumber) bgClass = "bg-[var(--accent)]/12";
                  else if (isSamePeer) bgClass = "bg-[var(--surface-subtle)]/80";

                  return (
                    <button
                      key={key}
                      type="button"
                      data-compact-cell="true"
                      onClick={() => {
                        setSelected([r, c]);
                        audio.play("select");
                      }}
                      aria-label={`Row ${r + 1} Column ${c + 1}, ${
                        val !== 0 ? `value ${val}` : "empty"
                      }${isClue ? ", fixed clue" : ""}`}
                      className={`relative flex items-center justify-center transition-colors focus:outline-none ${rightBorder} ${bottomBorder} ${bgClass} ${
                        pulse === "error"
                          ? "animate-shake"
                          : pulse === "correct" || pulse === "hint"
                          ? "animate-tile-pop"
                          : ""
                      }`}
                    >
                      {val !== 0 ? (
                        <span
                          className={`flex h-[82%] w-[82%] items-center justify-center rounded-[5px] text-base font-semibold tabular-nums sm:text-xl ${
                            isClue
                              ? "bg-[var(--bg)]/60 text-[var(--text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]"
                              : isConflict
                              ? "text-rose-600 dark:text-rose-400"
                              : "bg-[var(--surface)] text-[var(--accent)] shadow-[0_2px_0_rgba(82,107,138,0.16)]"
                          }`}
                        >
                          {val}
                        </span>
                      ) : cellNotes.length > 0 ? (
                        <div className="grid h-full w-full grid-cols-3 grid-rows-3 p-0.5 text-[8px] leading-none text-[var(--text-muted)] sm:text-[9px]">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                            <span
                              key={n}
                              className="flex items-center justify-center"
                            >
                              {cellNotes.includes(n) ? n : ""}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Tactile 3D Number Pad & Tool Actions */}
        <div className="md:col-span-4">
          <div className="grid grid-cols-9 gap-1.5 md:grid-cols-3 md:gap-2.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleDigitInput(num)}
                className="tile-3d flex h-11 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] font-mono text-base font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg)] md:h-12 md:text-lg"
              >
                {num}
              </button>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setNotesMode((v) => !v)}
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors ${
                notesMode
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              Notes {notesMode ? "On" : "Off"}
            </button>
            <button
              type="button"
              onClick={handleErase}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <Eraser className="h-3.5 w-3.5" />
              Erase
            </button>
            <button
              type="button"
              onClick={handleValidate}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Validate
            </button>
            <button
              type="button"
              onClick={handleHint}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              Hint
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
