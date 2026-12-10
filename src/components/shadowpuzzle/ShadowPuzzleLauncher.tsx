"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Flame, Play, Sparkles } from "lucide-react";

const ShadowPuzzleGame = dynamic(() => import("./ShadowPuzzleGame"), {
  ssr: false,
  loading: () => (
    <div className="flex aspect-[16/10] min-h-[460px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-purple-900/60 bg-[#1A0E29] text-amber-100 sm:aspect-[16/9]">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
      <p className="text-sm font-semibold tracking-wide text-amber-200">
        Lighting the Magical Lantern...
      </p>
      <p className="text-xs text-purple-300/80">
        Loading 3D shadow engine · 20 handcrafted levels
      </p>
    </div>
  ),
});

/**
 * LCP-friendly launcher for /games/shadow-puzzle.
 * Reserves the exact 3D canvas frame and loads the Three.js / R3F bundle
 * dynamically only after the player clicks Play.
 */
export function ShadowPuzzleLauncher() {
  const [launched, setLaunched] = useState(false);

  if (launched) {
    return <ShadowPuzzleGame />;
  }

  return (
    <div className="relative aspect-[16/10] min-h-[460px] max-h-[78vh] w-full overflow-hidden rounded-xl border border-purple-900/60 bg-gradient-to-br from-[#2B1442] via-[#4A2569] to-[#1D0D30] shadow-lg sm:aspect-[16/9]">
      {/* Stylized vector preview backdrop matching the Magical Attic art direction */}
      <svg
        viewBox="0 0 960 540"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
      >
        <defs>
          <radialGradient id="spLanternGlow" cx="18%" cy="22%" r="60%">
            <stop offset="0%" stopColor="#FFB84D" stopOpacity="0.6" />
            <stop offset="55%" stopColor="#7C3AED" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#1B0C2E" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="spDoorGlow" cx="84%" cy="54%" r="22%">
            <stop offset="0%" stopColor="#FFD25A" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#FFD25A" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="960" height="540" fill="url(#spLanternGlow)" />
        <rect width="960" height="540" fill="url(#spDoorGlow)" />
        {/* Wooden floor & crimson rug */}
        <rect x="0" y="458" width="960" height="82" fill="#53301D" />
        <rect x="110" y="476" width="740" height="64" rx="8" fill="#781A35" opacity="0.88" />
        {/* Cast shadow ramp & silhouette platforms */}
        <polygon points="120,415 310,415 470,335 470,375 310,435 120,435" fill="#1A0A28" opacity="0.78" />
        <ellipse cx="560" cy="340" rx="74" ry="42" fill="#1A0A28" opacity="0.76" />
        <rect x="660" y="305" width="96" height="54" rx="6" fill="#1A0A28" opacity="0.76" />
        {/* Golden Exit Door */}
        <path d="M770,295 L770,210 A42,42 0 0,1 854,210 L854,295 Z" fill="#FFCB45" stroke="#F4DEC0" strokeWidth="8" />
        {/* Cute Glowing Cyan/Gold Character walking up the shadow */}
        <g transform="translate(360, 322)">
          <rect x="-14" y="6" width="28" height="26" rx="6" fill="#22B8F5" />
          <rect x="-18" y="-22" width="36" height="32" rx="8" fill="#38BDF8" />
          <rect x="-17" y="-22" width="34" height="10" rx="4" fill="#FFC857" />
          <rect x="-8" y="-10" width="5" height="8" rx="1.5" fill="#FFF4B0" />
          <rect x="4" y="-10" width="5" height="8" rx="1.5" fill="#FFF4B0" />
        </g>
      </svg>

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#160A26]/92 via-[#160A26]/45 to-[#160A26]/30"
      />

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-5 py-6 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-[#1B0E2E]/85 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
          3D Shadow Platformer · 30 Levels · Movable Lantern &amp; Hazards
        </span>

        <h2 className="mt-3 text-3xl font-black tracking-tight text-white drop-shadow-sm sm:text-4xl">
          SHADOW PUZZLE 3D
        </h2>

        <p className="mt-2 max-w-lg text-sm leading-relaxed text-purple-100">
          Rotate floating 3D objects in the lantern&apos;s glow to cast walkable
          shadows on the wall—and guide your glowing companion to the exit door
          before the flame fades.
        </p>

        <button
          type="button"
          data-testid="shadow-puzzle-launch-btn"
          onClick={() => setLaunched(true)}
          className="mt-5 inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-7 text-sm font-extrabold text-slate-950 shadow-[0_0_28px_rgba(251,191,36,0.45)] transition-transform hover:scale-[1.02] hover:from-amber-300 hover:to-yellow-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
        >
          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          <span>Play Shadow Puzzle 3D</span>
        </button>

        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-purple-200/85">
          <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
          Real-time 3D shadows · Mouse &amp; Touch Drag · LocalStorage Progress
        </p>
      </div>
    </div>
  );
}
