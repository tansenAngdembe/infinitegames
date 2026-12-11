"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Delete, Infinity as InfinityIcon, RotateCcw } from "lucide-react";
import {
  buildKeyboardStates,
  evaluateGuess,
  getDailyWord,
  getRandomAnswerWord,
  getTodayDateKey,
  isValidGuessWord,
  MAX_ATTEMPTS,
  WORD_LENGTH,
  type LetterStatus,
} from "@/lib/games/wordGuess";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useGameAudio } from "@/hooks/useGameAudio";
import { CelebrationConfetti } from "@/components/three/CelebrationConfetti";

type WordMode = "daily" | "unlimited";

const DAILY_STORAGE_KEY = "playgrid_wordguess_daily_v1";
const STATS_STORAGE_KEY = "playgrid_wordguess_stats_v1";

interface WordStats {
  played: number;
  wins: number;
  streak: number;
  maxStreak: number;
}

const KEYBOARD_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "BACK"],
];

function tileClass(status: LetterStatus, hasLetter: boolean): string {
  switch (status) {
    case "correct":
      return "border-[#266848] bg-gradient-to-b from-[#348A60] to-[#2B7551] text-white shadow-[0_4px_0_0_#1F563B,inset_0_1px_0_rgba(255,255,255,0.28)]";
    case "present":
      return "border-[#A67422] bg-gradient-to-b from-[#CF9636] to-[#B88024] text-white shadow-[0_4px_0_0_#8C5F17,inset_0_1px_0_rgba(255,255,255,0.28)]";
    case "absent":
      return "border-[#546072] bg-gradient-to-b from-[#717E92] to-[#5F6B7E] text-white shadow-[0_4px_0_0_#454F5E,inset_0_1px_0_rgba(255,255,255,0.2)]";
    default:
      return hasLetter
        ? "border-[var(--accent)] bg-[var(--surface)] text-[var(--text-primary)] shadow-[0_4px_0_0_rgba(82,107,138,0.26),inset_0_1px_0_rgba(255,255,255,0.75)] animate-tile-pop"
        : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] shadow-[inset_0_2px_4px_rgba(32,36,44,0.06)]";
  }
}

function keyClass(status: LetterStatus | undefined): string {
  switch (status) {
    case "correct":
      return "border-[#266848] bg-[#2F7D57] text-white shadow-[0_3px_0_0_#1F563B]";
    case "present":
      return "border-[#A67422] bg-[#C28A2E] text-white shadow-[0_3px_0_0_#8C5F17]";
    case "absent":
      return "border-transparent bg-[#94A0B2]/40 text-[var(--text-secondary)] shadow-[0_2px_0_0_rgba(32,36,44,0.1)] dark:bg-[#1E293B] dark:text-[#64748B]";
    default:
      return "border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] shadow-[0_3px_0_0_rgba(32,36,44,0.14)] hover:bg-[var(--bg)]";
  }
}

export function WordGuessGame() {
  const [mode, setMode] = useState<WordMode>("daily");
  const [dateKey, setDateKey] = useState<string>("");
  const [targetWord, setTargetWord] = useState<string>("CRANE");
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentInput, setCurrentInput] = useState<string>("");
  const [notice, setNotice] = useState<string | null>(null);
  const [shakeRow, setShakeRow] = useState(false);
  const [revealRowIndex, setRevealRowIndex] = useState<number | null>(null);
  const [stats, setStats] = useState<WordStats>({
    played: 0,
    wins: 0,
    streak: 0,
    maxStreak: 0,
  });

  const { recordBestScore } = useArcadeStorage();
  const audio = useGameAudio("word-guess");
  const sfxTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = sfxTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const won = guesses.includes(targetWord);
  const lost = !won && guesses.length >= MAX_ATTEMPTS;
  const gameFinished = won || lost;

  // Load daily state & stats on client mount
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const today = getTodayDateKey();
      setDateKey(today);
      const dailyAnswer = getDailyWord(today);
      setTargetWord(dailyAnswer);

      try {
        const savedStats = window.localStorage.getItem(STATS_STORAGE_KEY);
        if (savedStats) {
          const parsed = JSON.parse(savedStats) as Partial<WordStats>;
          setStats({
            played: Number(parsed.played) || 0,
            wins: Number(parsed.wins) || 0,
            streak: Number(parsed.streak) || 0,
            maxStreak: Number(parsed.maxStreak) || 0,
          });
        }

        const savedDaily = window.localStorage.getItem(DAILY_STORAGE_KEY);
        if (savedDaily) {
          const parsed = JSON.parse(savedDaily) as {
            dateKey: string;
            guesses: string[];
          };
          if (parsed.dateKey === today && Array.isArray(parsed.guesses)) {
            setGuesses(parsed.guesses);
          }
        }
      } catch {
        // ignore
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const persistDaily = useCallback((day: string, nextGuesses: string[]) => {
    try {
      window.localStorage.setItem(
        DAILY_STORAGE_KEY,
        JSON.stringify({ dateKey: day, guesses: nextGuesses })
      );
    } catch {
      // ignore
    }
  }, []);

  const updateStats = useCallback(
    (didWin: boolean) => {
      setStats((prev) => {
        const nextStreak = didWin ? prev.streak + 1 : 0;
        const nextMax = Math.max(prev.maxStreak, nextStreak);
        const next: WordStats = {
          played: prev.played + 1,
          wins: prev.wins + (didWin ? 1 : 0),
          streak: nextStreak,
          maxStreak: nextMax,
        };
        if (nextMax > 0) {
          recordBestScore("word-guess", nextMax);
        }
        try {
          window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [recordBestScore]
  );

  const flashNotice = useCallback((msg: string, shake = false) => {
    setNotice(msg);
    if (shake) {
      setShakeRow(true);
      window.setTimeout(() => setShakeRow(false), 350);
    }
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 2200);
  }, []);

  const submitGuess = useCallback(() => {
    if (gameFinished) return;
    if (currentInput.length < WORD_LENGTH) {
      audio.play("incorrectLetter");
      flashNotice("Enter a 5-letter word.", true);
      return;
    }
    if (!isValidGuessWord(currentInput)) {
      audio.play("incorrectLetter");
      flashNotice("Word not in dictionary.", true);
      return;
    }

    audio.play("submit");
    const evals = evaluateGuess(currentInput, targetWord);
    const submittedRow = guesses.length;
    const nextGuesses = [...guesses, currentInput];
    setRevealRowIndex(submittedRow);
    const clearRevealId = window.setTimeout(() => setRevealRowIndex(null), 850);
    sfxTimersRef.current.push(clearRevealId);
    setGuesses(nextGuesses);
    setCurrentInput("");

    if (mode === "daily" && dateKey) {
      persistDaily(dateKey, nextGuesses);
    }

    if (currentInput === targetWord) {
      updateStats(true);
      const t1 = window.setTimeout(() => audio.play("correctWord"), 120);
      const t2 = window.setTimeout(() => audio.play("complete"), 360);
      sfxTimersRef.current.push(t1, t2);
    } else if (nextGuesses.length >= MAX_ATTEMPTS) {
      updateStats(false);
      const t1 = window.setTimeout(() => audio.play("failedAttempt"), 160);
      sfxTimersRef.current.push(t1);
    } else {
      const hasPositive = evals.some(
        (item) => item.status === "correct" || item.status === "present"
      );
      const t1 = window.setTimeout(() => {
        audio.play(hasPositive ? "correctLetter" : "incorrectLetter");
      }, 120);
      sfxTimersRef.current.push(t1);
    }
  }, [
    gameFinished,
    currentInput,
    guesses,
    mode,
    dateKey,
    targetWord,
    persistDaily,
    updateStats,
    flashNotice,
    audio,
  ]);

  const handleKeyInput = useCallback(
    (key: string) => {
      if (gameFinished) return;
      if (key === "ENTER") {
        submitGuess();
        return;
      }
      if (key === "BACK") {
        if (currentInput.length > 0) {
          audio.play("keyInput", { rate: 0.9 });
          setCurrentInput((prev) => prev.slice(0, -1));
        }
        return;
      }
      if (/^[A-Z]$/.test(key) && currentInput.length < WORD_LENGTH) {
        audio.play("keyInput");
        setCurrentInput((prev) => prev + key);
      }
    },
    [gameFinished, submitGuess, currentInput.length, audio]
  );

  // Physical keyboard support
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
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "Enter") {
        e.preventDefault();
        handleKeyInput("ENTER");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleKeyInput("BACK");
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleKeyInput(e.key.toUpperCase());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleKeyInput]);

  const switchMode = (nextMode: WordMode) => {
    sfxTimersRef.current.forEach((id) => window.clearTimeout(id));
    sfxTimersRef.current = [];
    setMode(nextMode);
    setCurrentInput("");
    setNotice(null);

    if (nextMode === "daily") {
      const today = dateKey || getTodayDateKey();
      setTargetWord(getDailyWord(today));
      try {
        const savedDaily = window.localStorage.getItem(DAILY_STORAGE_KEY);
        if (savedDaily) {
          const parsed = JSON.parse(savedDaily) as {
            dateKey: string;
            guesses: string[];
          };
          if (parsed.dateKey === today && Array.isArray(parsed.guesses)) {
            setGuesses(parsed.guesses);
            return;
          }
        }
      } catch {
        // ignore
      }
      setGuesses([]);
    } else {
      setTargetWord(getRandomAnswerWord(targetWord));
      setGuesses([]);
    }
  };

  const resetCurrentGame = () => {
    sfxTimersRef.current.forEach((id) => window.clearTimeout(id));
    sfxTimersRef.current = [];
    setCurrentInput("");
    setNotice(null);
    if (mode === "daily") {
      setGuesses([]);
      if (dateKey) persistDaily(dateKey, []);
    } else {
      setTargetWord(getRandomAnswerWord(targetWord));
      setGuesses([]);
    }
  };

  const keyStates = useMemo(
    () => buildKeyboardStates(guesses, targetWord),
    [guesses, targetWord]
  );

  const winRate =
    stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;

  return (
    <div className="mx-auto max-w-lg">
      {/* Top Mode & Stats Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1">
          <button
            type="button"
            onClick={() => switchMode("daily")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === "daily"
                ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Daily Word
          </button>
          <button
            type="button"
            onClick={() => switchMode("unlimited")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === "unlimited"
                ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <InfinityIcon className="h-3.5 w-3.5" />
            Unlimited
          </button>
        </div>

        <button
          type="button"
          onClick={resetCurrentGame}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
        >
          <RotateCcw className="h-4 w-4" />
          {mode === "daily" ? "Reset Daily" : "New Word"}
        </button>
      </div>

      {/* Stats Strip */}
      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Played
          </p>
          <p className="font-mono text-base font-semibold tabular-nums text-[var(--text-primary)]">
            {stats.played}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Win %
          </p>
          <p className="font-mono text-base font-semibold tabular-nums text-[var(--text-primary)]">
            {winRate}%
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Streak
          </p>
          <p className="font-mono text-base font-semibold tabular-nums text-[var(--text-primary)]">
            {stats.streak}
          </p>
        </div>
      </div>

      {/* Inline Toast Notice */}
      <div className="mb-3 flex h-7 items-center justify-center">
        {notice && (
          <span
            role="alert"
            className="rounded-md bg-[var(--text-primary)] px-3 py-1 text-xs font-medium text-[var(--surface)]"
          >
            {notice}
          </span>
        )}
      </div>

      {/* 6x5 Dimensional 3D Letter Blocks */}
      <div className="board-tray-3d relative mx-auto max-w-[348px] rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)]/75 p-3">
        <CelebrationConfetti active={won} />
        <div
          role="grid"
          aria-label="Word Guess 6 attempts grid"
          className="perspective-1000 grid grid-rows-6 gap-2.5"
        >
          {Array.from({ length: MAX_ATTEMPTS }).map((_, rowIdx) => {
            const isSubmitted = rowIdx < guesses.length;
            const isCurrent = rowIdx === guesses.length && !gameFinished;
            const isRevealing = revealRowIndex === rowIdx;
            const isWinningRow = won && rowIdx === guesses.length - 1;
            const evaluated = isSubmitted
              ? evaluateGuess(guesses[rowIdx], targetWord)
              : null;

            return (
              <div
                key={rowIdx}
                className={`grid grid-cols-5 gap-2 ${
                  isCurrent && shakeRow ? "animate-shake" : ""
                }`}
              >
                {Array.from({ length: WORD_LENGTH }).map((__, colIdx) => {
                  const letter = evaluated
                    ? evaluated[colIdx].letter
                    : isCurrent
                    ? currentInput[colIdx] ?? ""
                    : "";
                  const status: LetterStatus = evaluated
                    ? evaluated[colIdx].status
                    : "empty";

                  return (
                    <div
                      key={colIdx}
                      style={{
                        animationDelay: isRevealing
                          ? `${colIdx * 80}ms`
                          : isWinningRow
                          ? `${colIdx * 65}ms`
                          : undefined,
                      }}
                      className={`flex aspect-square items-center justify-center rounded-[10px] border-2 text-xl font-bold uppercase transition-colors sm:text-2xl ${tileClass(
                        status,
                        Boolean(letter)
                      )} ${isRevealing ? "animate-flip-reveal" : ""} ${
                        isWinningRow && !isRevealing
                          ? "animate-celebration-wave"
                          : ""
                      }`}
                    >
                      {letter}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Win / Lose Outcome Banner */}
      {gameFinished && (
        <div
          className={`mt-5 flex flex-col items-center justify-between gap-3 rounded-[10px] border p-4 sm:flex-row ${
            won
              ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-200"
              : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-700/50 dark:bg-rose-950/40 dark:text-rose-200"
          }`}
        >
          <div className="text-center sm:text-left">
            <p className="text-sm font-semibold">
              {won
                ? `Solved in ${guesses.length} ${
                    guesses.length === 1 ? "attempt" : "attempts"
                  }!`
                : `Out of attempts — the word was ${targetWord}.`}
            </p>
            <p className="text-xs opacity-85">
              {mode === "daily"
                ? "Try Unlimited mode for more rounds right away."
                : "Ready for another five-letter challenge?"}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              mode === "daily" ? switchMode("unlimited") : resetCurrentGame()
            }
            className="inline-flex h-9 shrink-0 items-center rounded-lg bg-[var(--accent)] px-4 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
          >
            {mode === "daily" ? "Play Unlimited" : "Next Word"}
          </button>
        </div>
      )}

      {/* On-Screen 3D Mechanical Keycap Keyboard */}
      <div className="mt-6 space-y-2 select-none">
        {KEYBOARD_ROWS.map((row, rowIdx) => (
          <div key={rowIdx} className="flex justify-center gap-1 sm:gap-1.5">
            {row.map((key) => {
              const isAction = key === "ENTER" || key === "BACK";
              return (
                <button
                  key={key}
                  type="button"
                  data-compact-cell="true"
                  onClick={() => handleKeyInput(key)}
                  aria-label={
                    key === "BACK"
                      ? "Backspace"
                      : key === "ENTER"
                      ? "Submit guess"
                      : key
                  }
                  className={`flex h-11 items-center justify-center rounded-[7px] border font-semibold transition-transform active:translate-y-[2px] ${
                    isAction
                      ? "px-2.5 text-xs sm:px-3.5"
                      : "min-w-[28px] flex-1 max-w-[42px] text-sm"
                  } ${keyClass(isAction ? undefined : keyStates[key])}`}
                >
                  {key === "BACK" ? (
                    <Delete className="h-4 w-4" />
                  ) : key === "ENTER" ? (
                    "Enter"
                  ) : (
                    key
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
