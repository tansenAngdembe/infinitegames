"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Crown,
  HelpCircle,
  RotateCcw,
  Shield,
  Swords,
  X,
} from "lucide-react";
import {
  ADJACENCY,
  BOARD_EDGES,
  formatNodeCoord,
  hasDiagonalLines,
  nodeToRowCol,
} from "@/lib/baghchal/board";
import type { PieceKind } from "@/lib/baghchal/engine";

interface LessonConfig {
  id: number;
  title: string;
  badge: string;
  summary: string;
  bullets: string[];
  taskPrompt: string;
}

const LESSONS: LessonConfig[] = [
  {
    id: 1,
    title: "Introduction to Bagh-Chal",
    badge: "Lesson 1 of 7",
    summary:
      "Bagh-Chal (बाघचाल — 'Moving Tigers') is Nepal's classic asymmetric strategy board game of 4 Bengal Tigers against 20 Himalayan Goats.",
    bullets: [
      "Tigers start on the 4 corner intersections (A1, E1, A5, E5).",
      "All 20 Goats start off the board in reserve and enter one per turn.",
      "Tigers win by capturing 5 Goats. Goats win by trapping all 4 Tigers so none can move.",
    ],
    taskPrompt: "Click any of the 4 corner Tigers on the demo board to inspect its starting reach.",
  },
  {
    id: 2,
    title: "Understanding the 25-Point Board",
    badge: "Lesson 2 of 7",
    summary:
      "Pieces sit on the 25 line intersections — never inside squares. Pieces can ONLY travel along carved board lines.",
    bullets: [
      "Every point connects horizontally and vertically to its neighbors.",
      "Gold intersections (corners, center C3, and even-parity points) ALSO connect diagonally!",
      "Silver edge/odd points only connect up, down, left, and right — never diagonally.",
    ],
    taskPrompt: "Click different intersections on the board to see their exact legal connected lines.",
  },
  {
    id: 3,
    title: "Playing as Tigers (Jump Captures)",
    badge: "Lesson 3 of 7",
    summary:
      "On a Tiger's turn, move 1 step to an adjacent empty point OR leap over an adjacent Goat in a straight connected line into the empty point immediately beyond.",
    bullets: [
      "Tigers can capture during BOTH the Placement and Movement phases.",
      "Only one Goat can be jumped per turn (no chain multi-jumps in traditional Bagh-Chal).",
      "Tigers cannot jump over another Tiger, nor jump around a corner or missing diagonal.",
    ],
    taskPrompt: "Try it: Click the Tiger at A1, then click the red target at C3 to leap over the Goat at B2!",
  },
  {
    id: 4,
    title: "Playing as Goats (Safe Blocking)",
    badge: "Lesson 4 of 7",
    summary:
      "Goats cannot capture Tigers. Instead, Goats work together in pairs and walls so the landing point behind a Goat is already occupied or off-board.",
    bullets: [
      "Edge placements force Tigers to jump along the border — block the landing spot first!",
      "Two Goats side-by-side along a line protect each other from being jumped.",
      "Never leave a single Goat between a Tiger and an empty connected point unless setting a trap.",
    ],
    taskPrompt: "Try it: Click C1 to place a Goat where the A1 Tiger cannot jump over B1!",
  },
  {
    id: 5,
    title: "Phase 1 — The Placement Phase",
    badge: "Lesson 5 of 7",
    summary:
      "For the first 20 Goat turns, Goats MUST place one new Goat from reserve onto any empty intersection. Goats on the board cannot slide yet!",
    bullets: [
      "Goats always make the very first move of the match.",
      "While Goats are still being placed, Tigers are already prowling and capturing!",
      "Keep track of 'Goats Placed (0/20)' in the HUD to plan the phase transition.",
    ],
    taskPrompt: "Try it: Place a Goat onto any highlighted green intersection on the board.",
  },
  {
    id: 6,
    title: "Phase 2 — The Movement Phase",
    badge: "Lesson 6 of 7",
    summary:
      "Once all 20 Goats have been placed, Phase 2 begins. Goats now slide 1 step along any connected line to an adjacent empty point.",
    bullets: [
      "Tighten the net carefully — sliding a Goat can accidentally open a landing space behind another Goat!",
      "If the exact same board position repeats 3 times in Phase 2, the match ends in a Draw.",
    ],
    taskPrompt: "Try it: Click the Goat at C2, then slide it to C3 to complete the cage around the Tiger!",
  },
  {
    id: 7,
    title: "Winning Strategies",
    badge: "Lesson 7 of 7",
    summary:
      "Master players balance space control with tempo. Here are proven Nepali Bagh-Chal principles:",
    bullets: [
      "Goat Strategy: Secure the outer edges first, keep pairs backed against borders, and starve Tigers of diagonal hubs (B2, D2, C3, B4, D4).",
      "Tiger Strategy: Move off the corners early toward C3 and the inner diamond so Goats cannot easily wall off corners.",
      "Forks: Position a Tiger where it threatens two separate single Goats simultaneously!",
    ],
    taskPrompt: "You're ready! Click 'Finish Tutorial' below to enter the 3D courtyard.",
  },
];

function nodeXY(node: number): { x: number; y: number } {
  const { row, col } = nodeToRowCol(node);
  return { x: 40 + col * 55, y: 40 + row * 55 };
}

export function BaghChalTutorialModal({
  onClose,
  onComplete,
}: {
  onClose: () => void;
  onComplete?: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [inspectNode, setInspectNode] = useState<number | null>(12);
  const [tigerCaptured, setTigerCaptured] = useState(false);
  const [tigerSelected, setTigerSelected] = useState(false);
  const [goatBlocked, setGoatBlocked] = useState(false);
  const [placedDemoNode, setPlacedDemoNode] = useState<number | null>(null);
  const [slideSelected, setSlideSelected] = useState(false);
  const [slideCompleted, setSlideCompleted] = useState(false);

  const lesson = LESSONS[stepIdx];

  const resetLessonDemo = () => {
    setTigerCaptured(false);
    setTigerSelected(false);
    setGoatBlocked(false);
    setPlacedDemoNode(null);
    setSlideSelected(false);
    setSlideCompleted(false);
  };

  const demoBoard: PieceKind[] = useMemo(() => {
    const b: PieceKind[] = Array(25).fill(null);
    if (lesson.id === 1) {
      b[0] = "T";
      b[4] = "T";
      b[20] = "T";
      b[24] = "T";
    } else if (lesson.id === 2) {
      b[0] = "T";
      b[24] = "T";
      b[12] = "G";
    } else if (lesson.id === 3) {
      if (!tigerCaptured) {
        b[0] = "T";
        b[6] = "G"; // B2
      } else {
        b[12] = "T"; // C3 after capture!
      }
      b[4] = "T";
      b[20] = "T";
      b[24] = "T";
    } else if (lesson.id === 4) {
      b[0] = "T";
      b[1] = "G"; // B1 threatened from A1->C1!
      if (goatBlocked) b[2] = "G"; // C1 blocks landing!
      b[4] = "T";
      b[20] = "T";
      b[24] = "T";
    } else if (lesson.id === 5) {
      b[0] = "T";
      b[4] = "T";
      b[20] = "T";
      b[24] = "T";
      b[2] = "G";
      b[10] = "G";
      if (placedDemoNode !== null) b[placedDemoNode] = "G";
    } else if (lesson.id === 6) {
      // Tiger at A1 (0); B1 (1) has G, A2 (5) has G, B2 (6) has G, C1 (2) has G, A3 (10) has G; need B2->? Or C2(7)->B2(6)!
      b[0] = "T";
      b[1] = "G";
      b[2] = "G";
      b[5] = "G";
      b[10] = "G";
      b[12] = "G";
      if (!slideCompleted) {
        b[7] = "G"; // C2
      } else {
        b[6] = "G"; // B2 traps A1 Tiger completely!
      }
    } else {
      b[6] = "T";
      b[18] = "T";
      b[2] = "G";
      b[3] = "G";
      b[10] = "G";
      b[14] = "G";
      b[21] = "G";
      b[22] = "G";
    }
    return b;
  }, [lesson.id, tigerCaptured, goatBlocked, placedDemoNode, slideCompleted]);

  const demoDone =
    (lesson.id === 3 && tigerCaptured) ||
    (lesson.id === 4 && goatBlocked) ||
    (lesson.id === 5 && placedDemoNode !== null) ||
    (lesson.id === 6 && slideCompleted);

  const handleNodeClick = (node: number) => {
    if (lesson.id === 1 || lesson.id === 2 || lesson.id === 7) {
      setInspectNode(node);
      return;
    }
    if (lesson.id === 3) {
      if (!tigerCaptured && node === 0) setTigerSelected(true);
      else if (!tigerCaptured && tigerSelected && node === 12) {
        setTigerCaptured(true);
        setTigerSelected(false);
      }
      return;
    }
    if (lesson.id === 4) {
      if (node === 2) setGoatBlocked(true);
      return;
    }
    if (lesson.id === 5) {
      if (demoBoard[node] === null) setPlacedDemoNode(node);
      return;
    }
    if (lesson.id === 6) {
      if (!slideCompleted && node === 7) setSlideSelected(true);
      else if (!slideCompleted && slideSelected && node === 6) {
        setSlideCompleted(true);
        setSlideSelected(false);
      }
    }
  };

  const inspectedNeighbors =
    inspectNode !== null && (lesson.id === 1 || lesson.id === 2 || lesson.id === 7)
      ? ADJACENCY[inspectNode]
      : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-5">
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-500/30 bg-[#15110E] text-amber-50 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-500/20 bg-[#1E1712] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-amber-400" />
            <div>
              <span className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
                {lesson.badge}
              </span>
              <h2 className="text-base font-bold text-white sm:text-lg">{lesson.title}</h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20"
            >
              Skip Tutorial
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tutorial"
              className="rounded-lg p-1.5 text-amber-200/70 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Stepper Dots */}
        <div className="flex items-center gap-1.5 border-b border-white/10 bg-black/25 px-5 py-2.5">
          {LESSONS.map((l, idx) => (
            <button
              key={l.id}
              type="button"
              onClick={() => {
                setStepIdx(idx);
                resetLessonDemo();
              }}
              className={`h-2 flex-1 rounded-full transition ${
                idx === stepIdx
                  ? "bg-amber-400"
                  : idx < stepIdx
                    ? "bg-amber-500/45"
                    : "bg-white/15 hover:bg-white/25"
              }`}
              title={l.title}
            />
          ))}
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 md:grid-cols-12">
          {/* Interactive 25-Point Nepali Board */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-amber-500/25 bg-[#231912] p-4 md:col-span-6">
            <div className="mb-2 flex w-full items-center justify-between text-xs text-amber-200/80">
              <span className="font-semibold">Interactive Practice Board</span>
              {(lesson.id === 3 || lesson.id === 4 || lesson.id === 5 || lesson.id === 6) && (
                <button
                  type="button"
                  onClick={resetLessonDemo}
                  className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[11px] hover:bg-white/15"
                >
                  <RotateCcw className="h-3 w-3" /> Reset Demo
                </button>
              )}
            </div>

            <svg
              viewBox="0 0 300 300"
              className="h-64 w-64 select-none rounded-xl border-2 border-amber-700/60 bg-[#5C3A21] shadow-inner sm:h-72 sm:w-72"
            >
              {/* Carved Board Lines */}
              {BOARD_EDGES.map(([a, b]) => {
                const p1 = nodeXY(a);
                const p2 = nodeXY(b);
                const highlighted =
                  inspectNode !== null &&
                  (lesson.id === 1 || lesson.id === 2 || lesson.id === 7) &&
                  ((a === inspectNode && inspectedNeighbors.includes(b)) ||
                    (b === inspectNode && inspectedNeighbors.includes(a)));
                return (
                  <line
                    key={`${a}_${b}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={highlighted ? "#FACC15" : "#241409"}
                    strokeWidth={highlighted ? 4 : 2.6}
                  />
                );
              })}

              {/* 25 Intersections & Pieces */}
              {Array.from({ length: 25 }).map((_, node) => {
                const { x, y } = nodeXY(node);
                const piece = demoBoard[node];
                const isMajor = hasDiagonalLines(node);

                const isTargetRed = lesson.id === 3 && !tigerCaptured && tigerSelected && node === 12;
                const isTargetGreen =
                  (lesson.id === 4 && !goatBlocked && node === 2) ||
                  (lesson.id === 5 && placedDemoNode === null && piece === null) ||
                  (lesson.id === 6 && !slideCompleted && slideSelected && node === 6) ||
                  inspectedNeighbors.includes(node);
                const isActiveSelect =
                  (lesson.id === 3 && !tigerCaptured && node === 0) ||
                  (lesson.id === 6 && !slideCompleted && node === 7) ||
                  ((lesson.id === 1 || lesson.id === 2 || lesson.id === 7) && inspectNode === node);

                return (
                  <g
                    key={node}
                    onClick={() => handleNodeClick(node)}
                    className="cursor-pointer"
                  >
                    {/* Hit circle */}
                    <circle cx={x} cy={y} r={20} fill="transparent" />

                    {/* Highlight rings */}
                    {isTargetRed && (
                      <circle
                        cx={x}
                        cy={y}
                        r={16}
                        fill="rgba(244,63,94,0.28)"
                        stroke="#F43F5E"
                        strokeWidth={2.5}
                      />
                    )}
                    {isTargetGreen && (
                      <circle
                        cx={x}
                        cy={y}
                        r={14}
                        fill="rgba(34,197,94,0.24)"
                        stroke="#22C55E"
                        strokeWidth={2}
                      />
                    )}
                    {isActiveSelect && (
                      <circle
                        cx={x}
                        cy={y}
                        r={17}
                        fill="none"
                        stroke="#FACC15"
                        strokeWidth={2.5}
                      />
                    )}

                    {/* Intersection Medallion */}
                    <circle
                      cx={x}
                      cy={y}
                      r={isMajor ? 5.5 : 4}
                      fill={isMajor ? "#EAB308" : "#C89D54"}
                      stroke="#241409"
                      strokeWidth={1}
                    />

                    {/* Piece Badge */}
                    {piece === "T" && (
                      <g>
                        <circle
                          cx={x}
                          cy={y}
                          r={13}
                          fill="#EA580C"
                          stroke="#FEF3C7"
                          strokeWidth={2}
                        />
                        <path
                          d={`M ${x - 6} ${y - 4} L ${x - 2} ${y + 5} M ${x + 2} ${y - 5} L ${x + 6} ${y + 4}`}
                          stroke="#1C1917"
                          strokeWidth={2}
                        />
                        <text
                          x={x}
                          y={y + 4}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="bold"
                          fill="#FFFBEB"
                        >
                          T
                        </text>
                      </g>
                    )}
                    {piece === "G" && (
                      <g>
                        <circle
                          cx={x}
                          cy={y}
                          r={12}
                          fill="#F8FAFC"
                          stroke="#475569"
                          strokeWidth={2}
                        />
                        <text
                          x={x}
                          y={y + 4}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="bold"
                          fill="#0F172A"
                        >
                          G
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            <div className="mt-2.5 flex items-center gap-4 text-[11px] text-amber-200/80">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded-full bg-orange-600 ring-1 ring-amber-100" />
                Tiger (4)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded-full bg-slate-100 ring-1 ring-slate-500" />
                Goat (20)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-yellow-400" />
                Diagonal Hub
              </span>
            </div>
          </div>

          {/* Lesson Explanation */}
          <div className="flex flex-col justify-between md:col-span-6">
            <div className="space-y-3.5">
              <p className="text-sm leading-relaxed text-amber-100/90">{lesson.summary}</p>

              <ul className="space-y-2 rounded-xl border border-white/10 bg-white/[0.04] p-3.5 text-xs text-amber-100/85 sm:text-sm">
                {lesson.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>

              <div
                className={`rounded-xl border p-3.5 text-xs sm:text-sm ${
                  demoDone
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                    : "border-amber-500/35 bg-amber-500/10 text-amber-200"
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {demoDone ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <span>Great Move! Lesson Objective Completed.</span>
                    </>
                  ) : (
                    <>
                      <HelpCircle className="h-4 w-4 text-amber-400" />
                      <span>Interactive Practice</span>
                    </>
                  )}
                </div>
                <p className="mt-1 opacity-90">
                  {demoDone
                    ? lesson.id === 3
                      ? "Tiger leaped A1 × C3 and captured the Goat at B2!"
                      : lesson.id === 4
                        ? "C1 is now occupied — the A1 Tiger can no longer jump over B1!"
                        : lesson.id === 5
                          ? `Goat placed at ${formatNodeCoord(placedDemoNode ?? 0)}! Now it becomes the Tiger's turn.`
                          : "Goat slid C2 → B2, sealing the A1 Tiger with zero legal moves!"
                    : lesson.taskPrompt}
                </p>
                {(lesson.id === 1 || lesson.id === 2) && inspectNode !== null && (
                  <p className="mt-1.5 text-xs text-amber-300">
                    Selected <strong>{formatNodeCoord(inspectNode)}</strong> —{" "}
                    {hasDiagonalLines(inspectNode)
                      ? "Major Hub (Horizontal + Vertical + Diagonal moves)"
                      : "Orthogonal Point (Horizontal + Vertical moves only)"}{" "}
                    ({inspectedNeighbors.length} connected lines).
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between border-t border-amber-500/20 bg-[#1E1712] px-5 py-3.5">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => {
              setStepIdx((s) => Math.max(0, s - 1));
              resetLessonDemo();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10 disabled:opacity-40 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Previous
          </button>

          {stepIdx < LESSONS.length - 1 ? (
            <button
              type="button"
              onClick={() => {
                setStepIdx((s) => Math.min(LESSONS.length - 1, s + 1));
                resetLessonDemo();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-400 sm:text-sm"
            >
              Next Lesson <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onComplete?.();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-xs font-bold text-stone-950 transition hover:bg-emerald-400 sm:text-sm"
            >
              <CheckCircle2 className="h-4 w-4" /> Finish Tutorial
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function BaghChalRulesModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-amber-500/30 bg-[#18120E] p-5 text-amber-50 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-400" />
            <h3 className="text-lg font-bold">Traditional Bagh-Chal Rules</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-amber-200/70 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs leading-relaxed text-amber-100/90 sm:text-sm">
          <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-3">
            <div className="flex items-center gap-1.5 font-bold text-orange-300">
              <Swords className="h-4 w-4" /> Tigers (4 Pieces)
            </div>
            <p className="mt-1">
              Start at the 4 corners. Move 1 step along a carved line to an empty point, or jump
              over an adjacent Goat in a straight connected line into an empty point directly beyond.
              <strong> Capture 5 Goats to win!</strong>
            </p>
          </div>

          <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-3">
            <div className="flex items-center gap-1.5 font-bold text-sky-200">
              <Shield className="h-4 w-4" /> Goats (20 Pieces)
            </div>
            <p className="mt-1">
              Goats move first. Phase 1 (Placement): Place 1 Goat per turn onto any empty point
              until all 20 are placed. Phase 2 (Movement): Slide 1 Goat along a carved line to an
              adjacent empty point. <strong>Trap all 4 Tigers so none can move to win!</strong>
            </p>
          </div>

          <div className="rounded-xl border border-amber-500/25 bg-white/[0.04] p-3">
            <div className="flex items-center gap-1.5 font-bold text-amber-300">
              <Crown className="h-4 w-4" /> Board Lines & Fair Play
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>Pieces only travel along visible carved lines on the 5×5 intersection grid.</li>
              <li>Tigers cannot jump over another Tiger or make multiple jumps in one turn.</li>
              <li>Goats cannot move on the board until all 20 Goats have been placed.</li>
              <li>Repeating the same board position 3 times in Phase 2 results in a Draw.</li>
            </ul>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-stone-950 transition hover:bg-amber-400"
        >
          Got It — Back to Game
        </button>
      </div>
    </div>
  );
}
