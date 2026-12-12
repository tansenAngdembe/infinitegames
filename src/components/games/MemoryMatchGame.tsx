"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Anchor,
  Bell,
  Compass,
  Feather,
  Flame,
  Gem,
  Leaf,
  Moon,
  Mountain,
  Music,
  RotateCcw,
  Sun,
  Trophy,
  Umbrella,
} from "lucide-react";
import {
  createMemoryDeck,
  MEMORY_CONFIGS,
  type MemoryCard,
  type MemoryDifficulty,
} from "@/lib/games/memoryMatch";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useGameAudio } from "@/hooks/useGameAudio";
import { CelebrationConfetti } from "@/components/three/CelebrationConfetti";

function renderSymbolIcon(key: string, color: string) {
  const props = { className: "h-7 w-7 sm:h-8 sm:w-8", style: { color } };
  switch (key) {
    case "anchor":
      return <Anchor {...props} />;
    case "compass":
      return <Compass {...props} />;
    case "sun":
      return <Sun {...props} />;
    case "moon":
      return <Moon {...props} />;
    case "feather":
      return <Feather {...props} />;
    case "flame":
      return <Flame {...props} />;
    case "leaf":
      return <Leaf {...props} />;
    case "gem":
      return <Gem {...props} />;
    case "bell":
      return <Bell {...props} />;
    case "umbrella":
      return <Umbrella {...props} />;
    case "mountain":
      return <Mountain {...props} />;
    default:
      return <Music {...props} />;
  }
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function MemoryMatchGame() {
  const [difficulty, setDifficulty] = useState<MemoryDifficulty>("medium");
  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [won, setWon] = useState(false);
  const [mismatchPair, setMismatchPair] = useState<number[]>([]);
  const [justMatchedPair, setJustMatchedPair] = useState<number[]>([]);

  const { hydrated, getBestScore, recordBestScore } = useArcadeStorage();
  const bestMoves = hydrated ? getBestScore("memory-match") : undefined;
  const audio = useGameAudio("memory-match");
  const sfxTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = sfxTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const startNewGame = useCallback((diff: MemoryDifficulty) => {
    sfxTimersRef.current.forEach((id) => window.clearTimeout(id));
    sfxTimersRef.current = [];
    setDifficulty(diff);
    setCards(createMemoryDeck(diff));
    setFlippedIndices([]);
    setMoves(0);
    setSeconds(0);
    setIsRunning(false);
    setIsLocked(false);
    setWon(false);
    setMismatchPair([]);
    setJustMatchedPair([]);
  }, []);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => startNewGame("medium"));
    return () => window.cancelAnimationFrame(id);
  }, [startNewGame]);

  // Timer
  useEffect(() => {
    if (!isRunning || won) return;
    const timer = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, won]);

  const handleCardClick = (index: number) => {
    if (isLocked || won) return;
    const target = cards[index];
    if (!target || target.isFlipped || target.isMatched) return;

    if (!isRunning) setIsRunning(true);
    audio.play("flip");

    const updated = cards.map((card, i) =>
      i === index ? { ...card, isFlipped: true } : card
    );
    const nextFlipped = [...flippedIndices, index];
    setCards(updated);
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [firstIdx, secondIdx] = nextFlipped;
      const first = updated[firstIdx];
      const second = updated[secondIdx];

      if (first.symbolKey === second.symbolKey) {
        const matchedDeck = updated.map((card, i) =>
          i === firstIdx || i === secondIdx ? { ...card, isMatched: true } : card
        );
        setCards(matchedDeck);
        setFlippedIndices([]);
        setJustMatchedPair([firstIdx, secondIdx]);
        const clearPopId = window.setTimeout(() => setJustMatchedPair([]), 420);
        sfxTimersRef.current.push(clearPopId);

        if (matchedDeck.every((c) => c.isMatched)) {
          setWon(true);
          setIsRunning(false);
          recordBestScore("memory-match", nextMoves, { lowerIsBetter: true });
          const winId = window.setTimeout(() => audio.play("complete"), 150);
          sfxTimersRef.current.push(winId);
        } else {
          const matchId = window.setTimeout(() => audio.play("match"), 90);
          const pairId = window.setTimeout(() => audio.play("pairComplete"), 250);
          sfxTimersRef.current.push(matchId, pairId);
        }
      } else {
        setIsLocked(true);
        const mismatchId = window.setTimeout(() => {
          setMismatchPair([firstIdx, secondIdx]);
          audio.play("mismatch");
        }, 160);
        sfxTimersRef.current.push(mismatchId);
        const flipBackId = window.setTimeout(() => {
          setCards((prev) =>
            prev.map((card, i) =>
              i === firstIdx || i === secondIdx
                ? { ...card, isFlipped: false }
                : card
            )
          );
          setFlippedIndices([]);
          setMismatchPair([]);
          setIsLocked(false);
        }, 760);
        sfxTimersRef.current.push(flipBackId);
      }
    }
  };

  const matchedPairs = cards.filter((c) => c.isMatched).length / 2;
  const totalPairs = MEMORY_CONFIGS[difficulty].pairs;

  return (
    <div className="mx-auto max-w-2xl">
      {/* Controls & Difficulty */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1">
          {(["easy", "medium", "hard"] as MemoryDifficulty[]).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => startNewGame(level)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                difficulty === level
                  ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {MEMORY_CONFIGS[level].label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => startNewGame(difficulty)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
        >
          <RotateCcw className="h-4 w-4" />
          Restart
        </button>
      </div>

      {/* Live Metrics */}
      <div className="mb-5 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Moves
          </p>
          <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {moves}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Time
          </p>
          <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {formatSeconds(seconds)}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Pairs
          </p>
          <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {matchedPairs}/{totalPairs}
          </p>
        </div>
        <div className="hidden rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 sm:block">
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
        <div className="mb-5 flex flex-col items-center justify-between gap-3 rounded-[10px] border border-emerald-300 bg-emerald-50 p-4 sm:flex-row dark:border-emerald-700/50 dark:bg-emerald-950/40">
          <div className="flex items-center gap-3">
            <Trophy className="h-6 w-6 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div>
              <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                Board Cleared!
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                Completed {totalPairs} pairs in {moves} moves and{" "}
                {formatSeconds(seconds)}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => startNewGame(difficulty)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
          >
            Play Again
          </button>
        </div>
      )}

      {/* 3D Playing Card Tabletop Tray */}
      <div className="board-tray-3d relative rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)]/80 p-3 sm:p-4">
        <CelebrationConfetti active={won} />
        <div
          className={`grid gap-2.5 sm:gap-3.5 ${MEMORY_CONFIGS[difficulty].colsClass}`}
        >
          {cards.map((card, index) => {
            const revealed = card.isFlipped || card.isMatched;
            const isMismatched = mismatchPair.includes(index);
            const isJustMatched = justMatchedPair.includes(index);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => handleCardClick(index)}
                disabled={revealed || isLocked}
                aria-label={
                  revealed
                    ? `Card ${card.label}, ${card.isMatched ? "matched" : "flipped"}`
                    : `Hidden card ${index + 1}`
                }
                className={`perspective-1000 group aspect-[4/5] w-full focus:outline-none ${
                  isMismatched ? "animate-shake" : ""
                } ${isJustMatched ? "animate-tile-pop" : ""}`}
              >
                <div
                  className={`transform-style-3d relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:duration-150 ${
                    revealed
                      ? "rotate-y-180"
                      : "group-hover:-translate-y-1 group-active:translate-y-0"
                  }`}
                >
                  {/* Physical 3D Textured Card Back */}
                  <div
                    className="backface-hidden absolute inset-0 flex items-center justify-center overflow-hidden rounded-[12px] border border-[#3E5572] bg-gradient-to-br from-[#5B7596] to-[#435B78] text-white/85"
                    style={{
                      boxShadow:
                        "0 5px 0 0 rgba(32,44,61,0.32), 0 8px 14px -4px rgba(32,44,61,0.22), inset 0 1px 0 rgba(255,255,255,0.35)",
                    }}
                  >
                    <div
                      className="flex h-[82%] w-[80%] items-center justify-center rounded-[8px] border border-white/25"
                      style={{
                        backgroundImage:
                          "radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px)",
                        backgroundSize: "8px 8px",
                      }}
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/40 bg-white/10 shadow-inner">
                        <div className="h-3 w-3 rotate-45 rounded-[2px] border border-white/75" />
                      </div>
                    </div>
                  </div>

                  {/* Physical 3D Raised Medallion Card Front */}
                  <div
                    style={{
                      backgroundColor: card.bgTint,
                      borderColor: card.isMatched ? card.color : "#D8DEE6",
                      boxShadow: card.isMatched
                        ? `0 4px 0 0 ${card.color}40, 0 8px 14px -5px rgba(32,36,44,0.16), inset 0 1px 0 rgba(255,255,255,0.85)`
                        : "0 5px 0 0 rgba(32,36,44,0.14), 0 8px 14px -4px rgba(32,36,44,0.15), inset 0 1px 0 rgba(255,255,255,0.85)",
                    }}
                    className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-[12px] border-2"
                  >
                    <span
                      className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 sm:h-14 sm:w-14"
                      style={{
                        boxShadow:
                          "0 3px 6px rgba(32,36,44,0.1), inset 0 1px 0 rgba(255,255,255,1)",
                      }}
                    >
                      {renderSymbolIcon(card.symbolKey, card.color)}
                    </span>
                    <span
                      className="text-[11px] font-semibold tracking-tight"
                      style={{ color: card.color }}
                    >
                      {card.label}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
