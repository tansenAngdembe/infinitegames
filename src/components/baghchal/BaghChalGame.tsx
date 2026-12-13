"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  Eye,
  History,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Shuffle,
  Swords,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  applyBaghChalMove,
  CAPTURES_TO_WIN,
  countTrappedTigers,
  createInitialBaghChalState,
  getLegalMoves,
  getLegalMovesFromNode,
  TOTAL_GOATS,
  type BaghChalMove,
  type BaghChalSide,
  type BaghChalState,
} from "@/lib/baghchal/engine";
import { chooseBaghChalAiMove, type BaghChalAiDifficulty } from "@/lib/baghchal/ai";
import { BAGH_CHAL_LEVELS, getBaghChalLevel } from "@/lib/baghchal/levels";
import { CAPTURE_TOTAL_SEC } from "@/lib/baghchal/animation";
import { nodeToRowCol } from "@/lib/baghchal/board";
import { baghChalAudio } from "@/lib/baghchal/audio";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import {
  DEFAULT_BAGH_CHAL_SAVE,
  loadBaghChalSave,
  writeBaghChalSave,
  type BaghChalSaveData,
} from "@/lib/baghchal/storage";
import { BaghChalRulesModal, BaghChalTutorialModal } from "./BaghChalTutorial";

const BaghChalScene = dynamic(
  () => import("./BaghChalScene").then((m) => m.BaghChalScene),
  { ssr: false }
);

type SideChoice = "goat" | "tiger" | "random";

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function BaghChalGame({ initialTutorial = false }: { initialTutorial?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { recordPlayed, recordBestScore } = useArcadeStorage();

  const [save, setSave] = useState<BaghChalSaveData>(DEFAULT_BAGH_CHAL_SAVE);
  const [screen, setScreen] = useState<"menu" | "playing">("menu");
  const [showTutorial, setShowTutorial] = useState(initialTutorial);
  const [showRules, setShowRules] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [paused, setPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Match Configuration
  const [selectedLevelId, setSelectedLevelId] = useState<number>(1);
  const [isCustomMatch, setIsCustomMatch] = useState(false);
  const [sideChoice, setSideChoice] = useState<SideChoice>("goat");
  const [customDifficulty, setCustomDifficulty] = useState<BaghChalAiDifficulty>("medium");

  // Active Match State
  const [playerSide, setPlayerSide] = useState<BaghChalSide>("goat");
  const [aiDifficulty, setAiDifficulty] = useState<BaghChalAiDifficulty>("easy");
  const [gameState, setGameState] = useState<BaghChalState>(() => createInitialBaghChalState());
  const [undoStack, setUndoStack] = useState<BaghChalState[]>([]);
  const [selectedNode, setSelectedNode] = useState<number | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);
  const [aiThinking, setAiThinking] = useState(false);
  const [animBusy, setAnimBusy] = useState(false);
  const matchEpochRef = useRef(1);
  const animTimerRef = useRef<number | null>(null);

  // Load persisted progress/settings
  useEffect(() => {
    const loaded = loadBaghChalSave();
    setSave(loaded);
    baghChalAudio.configure({
      muted: loaded.settings.muted,
      masterVolume: loaded.settings.masterVolume,
      movementVolume: loaded.settings.movementVolume,
      captureVolume: loaded.settings.captureVolume,
    });
  }, []);

  useEffect(() => {
    return () => {
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  // Track fullscreen changes
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const updateSave = useCallback((updater: (prev: BaghChalSaveData) => BaghChalSaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      writeBaghChalSave(next);
      baghChalAudio.configure({
        muted: next.settings.muted,
        masterVolume: next.settings.masterVolume,
        movementVolume: next.settings.movementVolume,
        captureVolume: next.settings.captureVolume,
      });
      return next;
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
  }, []);

  useEffect(() => {
    if (!statusToast) return;
    const t = window.setTimeout(() => setStatusToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [statusToast]);

  // Match timer
  useEffect(() => {
    if (screen !== "playing" || paused || gameState.winner !== null) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [screen, paused, gameState.winner]);

  const activeTheme = useMemo(() => getBaghChalLevel(selectedLevelId), [selectedLevelId]);

  const startMatch = useCallback(
    (opts?: { levelId?: number; custom?: boolean; forceSide?: BaghChalSide }) => {
      const useCustom = opts?.custom ?? isCustomMatch;
      const lvlId = opts?.levelId ?? selectedLevelId;
      const lvl = getBaghChalLevel(lvlId);

      const resolvedSide: BaghChalSide =
        opts?.forceSide ??
        (sideChoice === "random"
          ? Math.random() < 0.5
            ? "goat"
            : "tiger"
          : sideChoice);

      const resolvedDiff = useCustom ? customDifficulty : lvl.difficulty;

      matchEpochRef.current += 1;
      baghChalAudio.preload();
      baghChalAudio.resetMatchEventCache();
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      setAnimBusy(false);
      setSelectedLevelId(lvlId);
      setIsCustomMatch(useCustom);
      setPlayerSide(resolvedSide);
      setAiDifficulty(resolvedDiff);
      setGameState(createInitialBaghChalState());
      setUndoStack([]);
      setSelectedNode(null);
      setElapsedSec(0);
      setPaused(false);
      setAiThinking(false);
      setScreen("playing");
      recordPlayed("bagh-chal");
      baghChalAudio.playTurn();

      // Enter fullscreen automatically on gameplay start per platform UX rule
      if (rootRef.current && !document.fullscreenElement) {
        rootRef.current.requestFullscreen?.().catch(() => {});
      }
    },
    [customDifficulty, isCustomMatch, selectedLevelId, sideChoice]
  );

  const triggerMoveFeedback = useCallback(
    (move: BaghChalMove, movingSide: BaghChalSide, moveNumber: number) => {
      const eventKey = `solo_${matchEpochRef.current}_m${moveNumber}`;
      let lockMs = 0;

      if (move.type === "place") {
        baghChalAudio.playPlaceWood(eventKey);
        lockMs = 180;
      } else if (move.type === "capture") {
        baghChalAudio.playTigerCaptureSequence(eventKey);
        lockMs = Math.round(CAPTURE_TOTAL_SEC * 1000) + 40;
      } else {
        const a = nodeToRowCol(move.from);
        const b = nodeToRowCol(move.to);
        const isDiag = Math.abs(b.row - a.row) === 1 && Math.abs(b.col - a.col) === 1;
        if (movingSide === "tiger") {
          baghChalAudio.playTigerWalk(eventKey, isDiag);
          lockMs = isDiag ? 660 : 540;
        } else {
          baghChalAudio.playGoatWalk(eventKey, isDiag);
          lockMs = isDiag ? 600 : 500;
        }
      }

      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      if (lockMs > 0) {
        setAnimBusy(true);
        animTimerRef.current = window.setTimeout(() => {
          setAnimBusy(false);
          animTimerRef.current = null;
        }, lockMs);
      }
    },
    []
  );

  const handleVictoryPersistence = useCallback(
    (finished: BaghChalState, humanSide: BaghChalSide, customMode: boolean, lvlId: number) => {
      if (finished.winner === humanSide) {
        baghChalAudio.playVictory();
        updateSave((prev) => {
          const prevEntry = prev.completedLevels[lvlId];
          const bestMoves = prevEntry
            ? Math.min(prevEntry.bestMoves, finished.moveCount)
            : finished.moveCount;
          const nextTigerWins = prev.soloWinsTiger + (humanSide === "tiger" ? 1 : 0);
          const nextGoatWins = prev.soloWinsGoat + (humanSide === "goat" ? 1 : 0);
          recordBestScore("bagh-chal", nextTigerWins + nextGoatWins);
          return {
            ...prev,
            soloWinsTiger: nextTigerWins,
            soloWinsGoat: nextGoatWins,
            completedLevels: customMode
              ? prev.completedLevels
              : {
                  ...prev.completedLevels,
                  [lvlId]: { completed: true, bestMoves },
                },
          };
        });
      } else if (finished.winner) {
        baghChalAudio.playDefeat();
      }
    },
    [updateSave]
  );

  // AI Turn Execution
  useEffect(() => {
    if (screen !== "playing" || paused || gameState.winner !== null) return;
    if (gameState.turn === playerSide) {
      setAiThinking(false);
      return;
    }

    setAiThinking(true);
    const prevMoveType = gameState.lastMove?.type;
    const aiWaitMs =
      prevMoveType === "capture"
        ? Math.round(CAPTURE_TOTAL_SEC * 1000) + 120
        : prevMoveType === "move"
          ? 700
          : 440;

    const timer = window.setTimeout(() => {
      const aiMove = chooseBaghChalAiMove(gameState, aiDifficulty);
      if (!aiMove) {
        setAiThinking(false);
        return;
      }
      const res = applyBaghChalMove(gameState, aiMove);
      setAiThinking(false);
      if (res.ok) {
        triggerMoveFeedback(aiMove, gameState.turn, res.next.moveCount);
        setGameState(res.next);
        if (res.next.winner !== null) {
          const delayWinSfx = aiMove.type === "capture" ? Math.round(CAPTURE_TOTAL_SEC * 1000) : 250;
          window.setTimeout(() => {
            handleVictoryPersistence(res.next, playerSide, isCustomMatch, selectedLevelId);
          }, delayWinSfx);
        }
      }
    }, aiWaitMs);

    return () => window.clearTimeout(timer);
  }, [
    aiDifficulty,
    gameState,
    handleVictoryPersistence,
    isCustomMatch,
    paused,
    playerSide,
    screen,
    selectedLevelId,
    triggerMoveFeedback,
  ]);

  // Compute legal highlighted target moves for the human player
  const legalTargetMoves = useMemo<BaghChalMove[]>(() => {
    if (screen !== "playing" || paused || gameState.winner !== null) return [];
    if (gameState.turn !== playerSide) return [];

    // Placement Phase for Goat: every empty intersection is a direct placement target
    if (playerSide === "goat" && gameState.phase === "placement") {
      return getLegalMoves(gameState);
    }

    // Movement Phase (or Tiger at any time): highlight moves from selected piece
    if (selectedNode !== null) {
      return getLegalMovesFromNode(gameState, selectedNode);
    }
    return [];
  }, [gameState, paused, playerSide, screen, selectedNode]);

  const handleSelectIntersection = useCallback(
    (node: number) => {
      if (screen !== "playing" || paused || gameState.winner !== null) return;
      if (animBusy) return;
      baghChalAudio.preload();
      if (gameState.turn !== playerSide) {
        showToast("Wait for your opponent's move.");
        return;
      }

      const cell = gameState.board[node];

      // Case 1: Goat Placement Phase -> single click places a goat on an empty intersection
      if (playerSide === "goat" && gameState.phase === "placement") {
        if (cell !== null) {
          baghChalAudio.playInvalid();
          showToast(
            cell === "G"
              ? "All 20 goats must be placed before moving goats on the board."
              : "That point is occupied by a Tiger."
          );
          return;
        }
        const res = applyBaghChalMove(gameState, { type: "place", to: node });
        if (!res.ok) {
          baghChalAudio.playInvalid();
          showToast(res.reason);
          return;
        }
        setUndoStack((s) => [...s, gameState]);
        triggerMoveFeedback({ type: "place", to: node }, "goat", res.next.moveCount);
        setGameState(res.next);
        if (res.next.winner !== null) {
          handleVictoryPersistence(res.next, playerSide, isCustomMatch, selectedLevelId);
        }
        return;
      }

      // Case 2: Selecting or switching one's own piece (Tiger or Movement-phase Goat)
      const myPieceCode = playerSide === "tiger" ? "T" : "G";
      if (cell === myPieceCode) {
        if (selectedNode === node) {
          setSelectedNode(null);
          return;
        }
        const fromMoves = getLegalMovesFromNode(gameState, node);
        if (fromMoves.length === 0) {
          baghChalAudio.playInvalid();
          showToast("This piece is blocked and has no legal moves.");
          return;
        }
        setSelectedNode(node);
        baghChalAudio.playTurn();
        return;
      }

      // Case 3: Clicking a destination while a piece is selected
      if (selectedNode !== null) {
        const chosenMove = legalTargetMoves.find((m) => m.to === node);
        if (!chosenMove) {
          baghChalAudio.playInvalid();
          showToast("Illegal destination — pieces can only follow connected board lines.");
          return;
        }
        const res = applyBaghChalMove(gameState, chosenMove);
        if (!res.ok) {
          baghChalAudio.playInvalid();
          showToast(res.reason);
          return;
        }
        setUndoStack((s) => [...s, gameState]);
        setSelectedNode(null);
        triggerMoveFeedback(chosenMove, playerSide, res.next.moveCount);
        setGameState(res.next);
        if (res.next.winner !== null) {
          const delayWinSfx =
            chosenMove.type === "capture" ? Math.round(CAPTURE_TOTAL_SEC * 1000) : 250;
          window.setTimeout(() => {
            handleVictoryPersistence(res.next, playerSide, isCustomMatch, selectedLevelId);
          }, delayWinSfx);
        }
        return;
      }

      baghChalAudio.playInvalid();
      showToast(
        playerSide === "tiger"
          ? "Select one of your 4 Tigers first."
          : "Select one of your Goats to move."
      );
    },
    [
      animBusy,
      gameState,
      handleVictoryPersistence,
      isCustomMatch,
      legalTargetMoves,
      paused,
      playerSide,
      screen,
      selectedLevelId,
      selectedNode,
      showToast,
      triggerMoveFeedback,
    ]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0 || aiThinking) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setGameState(prev);
    setSelectedNode(null);
    baghChalAudio.playTurn();
  }, [aiThinking, undoStack]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      rootRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const trappedTigers = useMemo(() => countTrappedTigers(gameState.board), [gameState.board]);
  const activeTigers = 4 - trappedTigers;
  const goatsOnBoard = gameState.goatsPlaced - gameState.goatsCaptured;
  const goatsInReserve = TOTAL_GOATS - gameState.goatsPlaced;

  return (
    <div
      ref={rootRef}
      className="relative w-full overflow-hidden rounded-2xl border border-amber-500/25 bg-[#130E0B] text-amber-50 shadow-2xl"
    >
      {/* ======================= MAIN MENU ======================= */}
      {screen === "menu" && (
        <div className="p-5 sm:p-7">
          {/* Hero Header */}
          <div className="flex flex-col justify-between gap-4 border-b border-amber-500/20 pb-6 lg:flex-row lg:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold tracking-wider text-amber-300 uppercase">
                <Crown className="h-3.5 w-3.5" /> Traditional Nepali Strategy Game
              </div>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                BAGH-CHAL <span className="text-amber-400">3D</span>{" "}
                <span className="text-base font-medium text-amber-200/75">(Tigers & Goats)</span>
              </h2>
              <p className="mt-1 max-w-2xl text-xs text-amber-100/75 sm:text-sm">
                Command 4 prowling Bengal Tigers to capture 5 Goats, or unite 20 Himalayan Goats to
                surround and immobilize every Tiger on a hand-carved 25-point wooden courtyard board.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowTutorial(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 sm:text-sm"
              >
                <Compass className="h-4 w-4 text-amber-400" /> Interactive Tutorial
              </button>
              <button
                type="button"
                onClick={() => setShowRules(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10 sm:text-sm"
              >
                <BookOpen className="h-4 w-4" /> Rules
              </button>
              <Link
                href="/games/bagh-chal/multiplayer"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg transition hover:brightness-110 sm:text-sm"
              >
                <Users className="h-4 w-4" /> Online 2P Multiplayer
              </Link>
            </div>
          </div>

          {/* Side Picker Bar */}
          <div className="mt-6 rounded-xl border border-amber-500/20 bg-[#1C140F] p-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <div className="text-xs font-bold tracking-wider text-amber-400 uppercase">
                  Choose Your Side
                </div>
                <p className="text-xs text-amber-100/70">
                  Goats place first and build walls; Tigers hunt from the 4 corners.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSideChoice("goat")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                    sideChoice === "goat"
                      ? "border-sky-400 bg-sky-500/20 text-sky-200 shadow"
                      : "border-white/10 bg-white/5 text-amber-100/70 hover:bg-white/10"
                  }`}
                >
                  <Shield className="h-4 w-4" /> Goats (20)
                </button>
                <button
                  type="button"
                  onClick={() => setSideChoice("tiger")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                    sideChoice === "tiger"
                      ? "border-orange-400 bg-orange-500/25 text-orange-200 shadow"
                      : "border-white/10 bg-white/5 text-amber-100/70 hover:bg-white/10"
                  }`}
                >
                  <Swords className="h-4 w-4" /> Tigers (4)
                </button>
                <button
                  type="button"
                  onClick={() => setSideChoice("random")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                    sideChoice === "random"
                      ? "border-amber-400 bg-amber-500/20 text-amber-200 shadow"
                      : "border-white/10 bg-white/5 text-amber-100/70 hover:bg-white/10"
                  }`}
                >
                  <Shuffle className="h-4 w-4" /> Random
                </button>
              </div>
            </div>
          </div>

          {/* 5 Progressive Solo Nepali Levels */}
          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold tracking-wider text-amber-300 uppercase">
                Solo Heritage Campaign — 5 Progressive Levels
              </h3>
              <span className="text-xs text-amber-200/70">
                Tiger Wins: <strong>{save.soloWinsTiger}</strong> • Goat Wins:{" "}
                <strong>{save.soloWinsGoat}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
              {BAGH_CHAL_LEVELS.map((lvl) => {
                const record = save.completedLevels[lvl.id];
                const isActive = !isCustomMatch && selectedLevelId === lvl.id;
                return (
                  <div
                    key={lvl.id}
                    onClick={() => {
                      setSelectedLevelId(lvl.id);
                      setIsCustomMatch(false);
                    }}
                    className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition ${
                      isActive
                        ? "border-amber-400 bg-amber-500/15 shadow-lg"
                        : "border-white/10 bg-[#1B1410] hover:border-amber-500/40"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded bg-black/40 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                          Level {lvl.id} • {lvl.difficulty}
                        </span>
                        {record?.completed && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        )}
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <span
                          className="inline-block h-4 w-4 shrink-0 rounded-full ring-2 ring-white/20"
                          style={{ backgroundColor: lvl.woodColor }}
                        />
                        <h4 className="text-sm font-bold text-white">{lvl.name}</h4>
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-amber-300/80">
                        {lvl.subtitle}
                      </p>
                      <p className="mt-2 text-xs leading-snug text-amber-100/70">
                        {lvl.objective}
                      </p>
                    </div>

                    <div className="mt-3 pt-2">
                      {record?.completed && (
                        <div className="mb-1.5 text-[11px] text-emerald-300">
                          Best Win: {record.bestMoves} moves
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startMatch({ levelId: lvl.id, custom: false });
                        }}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-400"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" /> Play Level {lvl.id}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Custom Solo AI Match + Online Multiplayer Card Row */}
          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="rounded-xl border border-white/10 bg-[#1B1410] p-4 lg:col-span-7">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h4 className="text-sm font-bold text-white">Custom Solo Match vs AI</h4>
                  <p className="text-xs text-amber-100/70">
                    Pick any AI difficulty engine (Easy, Medium, Hard Alpha-Beta, or Expert
                    Iterative Deepening) on your selected board theme.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startMatch({ custom: true })}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/20 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/30 sm:text-sm"
                >
                  <Play className="h-4 w-4 fill-current" /> Start Custom AI Match
                </button>
              </div>

              <div className="mt-3 grid grid-cols-4 gap-2">
                {(["easy", "medium", "hard", "expert"] as const).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => {
                      setCustomDifficulty(diff);
                      setIsCustomMatch(true);
                    }}
                    className={`rounded-lg border py-1.5 text-xs font-bold capitalize transition ${
                      customDifficulty === diff
                        ? "border-amber-400 bg-amber-500 text-stone-950"
                        : "border-white/10 bg-white/5 text-amber-100/75 hover:bg-white/10"
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-cyan-500/30 bg-gradient-to-br from-cyan-950/50 to-slate-900/70 p-4 lg:col-span-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-cyan-300 uppercase">
                  <Users className="h-4 w-4" /> Real-Time Online Multiplayer
                </div>
                <h4 className="mt-1 text-base font-bold text-white">
                  Challenge a Friend or Quick Match Online
                </h4>
                <p className="mt-1 text-xs text-cyan-100/75">
                  Create a private 6-character room code, share an instant invite link, or queue
                  for live 2-player Bagh-Chal with server-validated moves.
                </p>
              </div>
              <Link
                href="/games/bagh-chal/multiplayer"
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 sm:text-sm"
              >
                <Users className="h-4 w-4" /> Open Online Lobby
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ======================= 3D GAMEPLAY VIEW ======================= */}
      {screen === "playing" && (
        <div className="relative flex h-[84vh] min-h-[590px] w-full flex-col lg:flex-row">
          {/* 3D Canvas Area */}
          <div className="relative flex-1 overflow-hidden bg-[#16100C]">
            <BaghChalScene
              state={gameState}
              theme={activeTheme}
              selectedNode={selectedNode}
              legalTargetMoves={legalTargetMoves}
              quality={save.settings.quality}
              topDown={save.settings.topDownView}
              cameraResetSignal={cameraResetSignal}
              canInteract={!paused && !animBusy && gameState.winner === null && gameState.turn === playerSide}
              onSelectIntersection={handleSelectIntersection}
            />

            {/* Top Floating Bar */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-black/80 via-black/40 to-transparent p-3">
              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScreen("menu")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/60 px-3 py-1.5 text-xs font-semibold text-amber-100 backdrop-blur transition hover:bg-black/80"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Menu
                </button>
                <div className="rounded-xl border border-amber-500/30 bg-black/60 px-3 py-1.5 text-xs backdrop-blur">
                  <span className="font-bold text-amber-300">
                    {isCustomMatch ? `Custom (${aiDifficulty.toUpperCase()})` : activeTheme.name}
                  </span>
                  <span className="mx-1.5 text-white/30">•</span>
                  <span className="text-amber-100/80">
                    You: <strong className="capitalize">{playerSide}s</strong>
                  </span>
                </div>
              </div>

              {/* Center Turn & Phase Pill */}
              <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-amber-400/40 bg-black/75 px-4 py-1.5 text-xs font-bold shadow-lg backdrop-blur">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    gameState.turn === "tiger" ? "bg-orange-500" : "bg-sky-300"
                  }`}
                />
                <span>
                  {gameState.winner
                    ? "Match Complete"
                    : aiThinking
                      ? `AI (${aiDifficulty}) Thinking...`
                      : gameState.turn === playerSide
                        ? `Your Turn (${playerSide === "goat" ? "Goats" : "Tigers"})`
                        : "Opponent's Turn"}
                </span>
                <span className="text-white/30">|</span>
                <span className="text-amber-300 capitalize">{gameState.phase} Phase</span>
              </div>

              {/* Right Utility Controls */}
              <div className="pointer-events-auto flex items-center gap-1.5">
                <div className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-black/60 px-2.5 py-1.5 font-mono text-xs text-amber-200 backdrop-blur">
                  <Clock className="h-3.5 w-3.5 text-amber-400" />
                  {formatClock(elapsedSec)}
                </div>

                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0 || aiThinking || gameState.winner !== null}
                  title="Undo last move"
                  className="rounded-xl border border-white/15 bg-black/60 p-2 text-amber-100 backdrop-blur transition hover:bg-black/80 disabled:opacity-35"
                >
                  <Undo2 className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateSave((p) => ({
                      ...p,
                      settings: { ...p.settings, topDownView: !p.settings.topDownView },
                    }))
                  }
                  title="Toggle 3D / Top-Down Camera"
                  className={`rounded-xl border p-2 backdrop-blur transition ${
                    save.settings.topDownView
                      ? "border-amber-400 bg-amber-500/30 text-amber-200"
                      : "border-white/15 bg-black/60 text-amber-100 hover:bg-black/80"
                  }`}
                >
                  <Eye className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setCameraResetSignal((n) => n + 1)}
                  title="Reset Camera"
                  className="rounded-xl border border-white/15 bg-black/60 p-2 text-amber-100 backdrop-blur transition hover:bg-black/80"
                >
                  <Camera className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateSave((p) => ({
                      ...p,
                      settings: { ...p.settings, muted: !p.settings.muted },
                    }))
                  }
                  title={save.settings.muted ? "Unmute Audio" : "Mute Audio"}
                  className="rounded-xl border border-white/15 bg-black/60 p-2 text-amber-100 backdrop-blur transition hover:bg-black/80"
                >
                  {save.settings.muted ? (
                    <VolumeX className="h-4 w-4 text-rose-400" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowSettings((s) => !s)}
                  title="Graphics Quality"
                  className="rounded-xl border border-white/15 bg-black/60 p-2 text-amber-100 backdrop-blur transition hover:bg-black/80"
                >
                  <Settings className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  title="Toggle Fullscreen"
                  className="rounded-xl border border-white/15 bg-black/60 p-2 text-amber-100 backdrop-blur transition hover:bg-black/80"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  title="Pause Match"
                  className="rounded-xl border border-white/15 bg-black/60 p-2 text-amber-100 backdrop-blur transition hover:bg-black/80"
                >
                  <Pause className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Settings & Audio Controls Popover */}
            {showSettings && (
              <div className="absolute top-14 right-3 z-20 w-64 rounded-xl border border-amber-500/30 bg-[#1B140F]/95 p-3.5 text-xs shadow-2xl backdrop-blur">
                <div className="mb-2 font-bold text-amber-300">3D Graphics Quality</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["low", "medium", "high"] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() =>
                        updateSave((p) => ({
                          ...p,
                          settings: { ...p.settings, quality: q },
                        }))
                      }
                      className={`rounded-lg py-1.5 font-bold capitalize ${
                        save.settings.quality === q
                          ? "bg-amber-500 text-stone-950"
                          : "bg-white/10 text-amber-100 hover:bg-white/15"
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>

                <div className="mt-3.5 border-t border-white/10 pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-bold text-amber-300">Audio & Foley SFX</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateSave((p) => ({
                          ...p,
                          settings: { ...p.settings, muted: !p.settings.muted },
                        }))
                      }
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        save.settings.muted
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-emerald-500/20 text-emerald-300"
                      }`}
                    >
                      {save.settings.muted ? "Sound OFF" : "Sound ON"}
                    </button>
                  </div>

                  <label className="mt-2 block">
                    <div className="flex justify-between text-[11px] text-amber-100/80">
                      <span>Master Volume</span>
                      <span>{Math.round(save.settings.masterVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(save.settings.masterVolume * 100)}
                      onChange={(e) => {
                        const val = Number(e.target.value) / 100;
                        updateSave((p) => ({
                          ...p,
                          settings: { ...p.settings, masterVolume: val, sfxVolume: val },
                        }));
                      }}
                      className="mt-1 w-full accent-amber-500"
                    />
                  </label>

                  <label className="mt-2 block">
                    <div className="flex justify-between text-[11px] text-amber-100/80">
                      <span>Movement (Hooves & Paws)</span>
                      <span>{Math.round(save.settings.movementVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(save.settings.movementVolume * 100)}
                      onChange={(e) => {
                        const val = Number(e.target.value) / 100;
                        updateSave((p) => ({
                          ...p,
                          settings: { ...p.settings, movementVolume: val },
                        }));
                      }}
                      className="mt-1 w-full accent-amber-500"
                    />
                  </label>

                  <label className="mt-2 block">
                    <div className="flex justify-between text-[11px] text-amber-100/80">
                      <span>Capture (Pounce & Impact)</span>
                      <span>{Math.round(save.settings.captureVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(save.settings.captureVolume * 100)}
                      onChange={(e) => {
                        const val = Number(e.target.value) / 100;
                        updateSave((p) => ({
                          ...p,
                          settings: { ...p.settings, captureVolume: val },
                        }));
                      }}
                      className="mt-1 w-full accent-amber-500"
                    />
                  </label>
                </div>

                <p className="mt-2.5 text-[11px] text-amber-200/70">
                  Drag to orbit camera • Pinch/Scroll to zoom.
                </p>
              </div>
            )}

            {/* Helpful Action Prompt & Toast */}
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center gap-1.5 px-3">
              {statusToast && (
                <div className="rounded-full border border-rose-400/50 bg-rose-950/90 px-4 py-1.5 text-xs font-semibold text-rose-100 shadow-lg backdrop-blur">
                  {statusToast}
                </div>
              )}
              <div className="rounded-full border border-white/10 bg-black/65 px-3.5 py-1 text-[11px] text-amber-100/85 backdrop-blur">
                {playerSide === "goat" && gameState.phase === "placement" && gameState.turn === "goat"
                  ? "Click any glowing green intersection to place a Goat."
                  : gameState.turn === playerSide
                    ? selectedNode !== null
                      ? "Click a green ring to move (or red ring for Tiger jump capture)."
                      : `Click one of your ${playerSide === "tiger" ? "3D Tigers" : "3D Goats"} to view legal lines.`
                    : "Drag to rotate 3D board • Scroll to zoom"}
              </div>
            </div>
          </div>

          {/* Right / Bottom Tactical HUD Sidebar */}
          <aside className="flex w-full shrink-0 flex-col justify-between border-t border-amber-500/20 bg-[#18120E] p-3.5 lg:w-72 lg:border-t-0 lg:border-l">
            <div className="space-y-3">
              {/* Tigers Status Card */}
              <div
                className={`rounded-xl border p-3 ${
                  gameState.turn === "tiger"
                    ? "border-orange-400/60 bg-orange-500/15"
                    : "border-white/10 bg-white/[0.03]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-300">
                    <Swords className="h-4 w-4" /> TIGERS{" "}
                    {playerSide === "tiger" ? "(YOU)" : "(AI)"}
                  </span>
                  <span className="rounded bg-black/40 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                    Active: {activeTigers}/4
                  </span>
                </div>

                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-amber-100/75">Goats Captured</span>
                    <span className="font-bold text-orange-300">
                      {gameState.goatsCaptured} / {CAPTURES_TO_WIN}
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                    {Array.from({ length: CAPTURES_TO_WIN }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-2.5 rounded-full transition ${
                          idx < gameState.goatsCaptured
                            ? "bg-gradient-to-r from-orange-500 to-rose-500 shadow"
                            : "bg-white/10"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Goats Status Card */}
              <div
                className={`rounded-xl border p-3 ${
                  gameState.turn === "goat"
                    ? "border-sky-400/60 bg-sky-500/15"
                    : "border-white/10 bg-white/[0.03]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-200">
                    <Shield className="h-4 w-4" /> GOATS{" "}
                    {playerSide === "goat" ? "(YOU)" : "(AI)"}
                  </span>
                  <span className="rounded bg-black/40 px-2 py-0.5 text-[11px] font-semibold text-sky-200">
                    Trapped Tigers: {trappedTigers}/4
                  </span>
                </div>

                <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
                  <div className="rounded-lg bg-black/35 p-1.5">
                    <div className="text-amber-100/60">Placed</div>
                    <div className="font-bold text-white">
                      {gameState.goatsPlaced}/{TOTAL_GOATS}
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/35 p-1.5">
                    <div className="text-amber-100/60">Reserve</div>
                    <div className="font-bold text-amber-300">{goatsInReserve}</div>
                  </div>
                  <div className="rounded-lg bg-black/35 p-1.5">
                    <div className="text-amber-100/60">On Board</div>
                    <div className="font-bold text-emerald-300">{goatsOnBoard}</div>
                  </div>
                </div>
              </div>

              {/* Move History Panel */}
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <button
                  type="button"
                  onClick={() => setShowHistory((h) => !h)}
                  className="flex w-full items-center justify-between text-xs font-bold text-amber-200"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <History className="h-3.5 w-3.5 text-amber-400" /> Move Log ({gameState.moveCount})
                  </span>
                  <span className="text-[11px] text-amber-400">{showHistory ? "Hide" : "Show"}</span>
                </button>
                <div
                  className={`mt-2 space-y-1 overflow-y-auto font-mono text-[11px] text-amber-100/80 ${
                    showHistory ? "max-h-44" : "max-h-24 hidden lg:block"
                  }`}
                >
                  {gameState.history.length === 0 ? (
                    <div className="text-amber-100/40">No moves yet — Goats place first.</div>
                  ) : (
                    [...gameState.history]
                      .slice(-16)
                      .reverse()
                      .map((rec) => (
                        <div
                          key={rec.moveNumber}
                          className="flex items-center justify-between rounded bg-white/[0.03] px-2 py-0.5"
                        >
                          <span className="text-amber-400/80">#{rec.moveNumber}</span>
                          <span className="truncate pl-2">{rec.notation}</span>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Quick Actions */}
            <div className="mt-3 grid grid-cols-3 gap-1.5 pt-2">
              <button
                type="button"
                onClick={() => setShowRules(true)}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 py-2 text-xs font-semibold text-amber-100 hover:bg-white/10"
              >
                <BookOpen className="h-3.5 w-3.5" /> Rules
              </button>
              <button
                type="button"
                onClick={() => setShowTutorial(true)}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 py-2 text-xs font-semibold text-amber-100 hover:bg-white/10"
              >
                <Compass className="h-3.5 w-3.5" /> Guide
              </button>
              <button
                type="button"
                onClick={() => startMatch({ forceSide: playerSide })}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/15 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restart
              </button>
            </div>
          </aside>

          {/* Pause Overlay */}
          {paused && gameState.winner === null && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
              <div className="w-full max-w-sm rounded-2xl border border-amber-500/35 bg-[#1B140F] p-6 text-center shadow-2xl">
                <h3 className="text-xl font-extrabold text-white">Match Paused</h3>
                <p className="mt-1 text-xs text-amber-200/75">
                  {activeTheme.name} • Move #{gameState.moveCount}
                </p>
                <div className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setPaused(false)}
                    className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
                  >
                    Resume Match
                  </button>
                  <button
                    type="button"
                    onClick={() => startMatch({ forceSide: playerSide })}
                    className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
                  >
                    Restart Match
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen("menu")}
                    className="w-full rounded-xl border border-white/10 py-2 text-xs font-semibold text-amber-200/80 hover:bg-white/5"
                  >
                    Exit to Bagh-Chal Menu
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Match Result Overlay (waits for final capture animation to finish!) */}
          {gameState.winner !== null && !animBusy && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
              <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#1B130E] p-6 text-center shadow-2xl">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
                  <Trophy className="h-8 w-8" />
                </div>

                <h3 className="mt-3 text-2xl font-extrabold text-white">
                  {gameState.winner === "draw"
                    ? "Match Drawn"
                    : gameState.winner === playerSide
                      ? "Victory!"
                      : "Defeat"}
                </h3>
                <p className="mt-1 text-sm font-semibold text-amber-300">
                  {gameState.winner === "tiger"
                    ? "Tigers Win the Courtyard!"
                    : gameState.winner === "goat"
                      ? "Goats Immobilized Every Tiger!"
                      : "Balanced Stalemate"}
                </p>
                <p className="mt-1 text-xs text-amber-100/75">{gameState.winReason}</p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-black/35 p-3 text-xs">
                  <div>
                    <div className="text-amber-100/60">Total Moves</div>
                    <div className="text-base font-bold text-white">{gameState.moveCount}</div>
                  </div>
                  <div>
                    <div className="text-amber-100/60">Captured</div>
                    <div className="text-base font-bold text-orange-300">
                      {gameState.goatsCaptured}/5
                    </div>
                  </div>
                  <div>
                    <div className="text-amber-100/60">Duration</div>
                    <div className="text-base font-bold text-amber-200">
                      {formatClock(elapsedSec)}
                    </div>
                  </div>
                </div>

                <div className="mt-5 space-y-2">
                  {!isCustomMatch &&
                    gameState.winner === playerSide &&
                    selectedLevelId < BAGH_CHAL_LEVELS.length && (
                      <button
                        type="button"
                        onClick={() =>
                          startMatch({
                            levelId: selectedLevelId + 1,
                            custom: false,
                            forceSide: playerSide,
                          })
                        }
                        className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-stone-950 transition hover:bg-emerald-400"
                      >
                        Next Level: {getBaghChalLevel(selectedLevelId + 1).name}
                      </button>
                    )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => startMatch({ forceSide: playerSide })}
                      className="rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-stone-950 transition hover:bg-amber-400 sm:text-sm"
                    >
                      Play Again
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        startMatch({
                          forceSide: playerSide === "goat" ? "tiger" : "goat",
                        })
                      }
                      className="rounded-xl border border-amber-400/40 bg-amber-500/15 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 sm:text-sm"
                    >
                      Switch Side
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setScreen("menu")}
                      className="rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-amber-100 hover:bg-white/10"
                    >
                      Bagh-Chal Menu
                    </button>
                    <Link
                      href="/games"
                      className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-amber-100 hover:bg-white/10"
                    >
                      All Games
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {showTutorial && (
        <BaghChalTutorialModal
          onClose={() => setShowTutorial(false)}
          onComplete={() => updateSave((p) => ({ ...p, tutorialSeen: true }))}
        />
      )}
      {showRules && <BaghChalRulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
