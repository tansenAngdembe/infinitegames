"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Eye, Play, Shield, Users } from "lucide-react";

const HalfsightGameLazy = dynamic(() => import("./HalfsightGame"), {
  ssr: false,
  loading: () => (
    <div className="flex aspect-[16/9] min-h-[480px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-sky-500/30 bg-[#080D1C] text-sky-200">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
      <p className="text-sm font-semibold">Initializing Halfsight 3D Engine...</p>
    </div>
  ),
});

export function HalfsightLauncher() {
  const [launched, setLaunched] = useState(false);
  const [roomCode, setRoomCode] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = (params.get("room") ?? "").trim().toUpperCase().slice(0, 8);
    if (code) {
      const id = window.requestAnimationFrame(() => {
        setRoomCode(code);
        setLaunched(true);
      });
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, []);

  if (launched) {
    return <HalfsightGameLazy initialRoomCode={roomCode} />;
  }

  return (
    <div className="relative flex aspect-[16/10] min-h-[460px] max-h-[78vh] w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-sky-500/35 bg-gradient-to-br from-[#081226] via-[#101830] to-[#240B1A] p-6 text-center shadow-2xl sm:aspect-[16/9]">
      {/* Split-reality visual backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-sky-500/15 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-red-500/15 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-gradient-to-b from-transparent via-amber-400/80 to-transparent"
      />

      <div className="relative z-10 max-w-xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/40 bg-slate-950/75 px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest text-sky-300">
          <Eye className="h-3.5 w-3.5" />
          <span>3D Dual-Perspective Puzzle-Survival</span>
        </div>

        <h2 className="mt-3 text-4xl font-black tracking-tight text-white sm:text-5xl">
          <span className="text-sky-400">HALF</span>
          <span className="text-amber-400">SIGHT</span>
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-slate-200">
          Architect sees walls. Oracle sees traps. Both are always real. Play Solo Flicker (12 Campaign sectors + Endless), Daily UTC Maze, 2–4p Rope Co-op, or 2–6p Versus Misdirection.
        </p>

        <div className="mt-4 flex flex-wrap justify-center gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-950/80 px-3 py-1 text-sky-200">
            <Shield className="h-3 w-3" /> Architect: Walls
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-red-400/40 bg-red-950/80 px-3 py-1 text-red-200">
            <Eye className="h-3 w-3" /> Oracle: Traps
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-400/40 bg-fuchsia-950/80 px-3 py-1 text-fuchsia-200">
            <Users className="h-3 w-3" /> Co-op Rope &amp; Versus Guide
          </span>
        </div>

        <button
          type="button"
          data-testid="halfsight-launch-btn"
          onClick={() => setLaunched(true)}
          className="mt-6 inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-sky-500 via-indigo-500 to-amber-500 px-8 py-3.5 text-base font-black text-white shadow-xl transition hover:scale-[1.02] hover:brightness-110"
        >
          <Play className="h-5 w-5 fill-white" />
          <span>Play Halfsight 3D</span>
        </button>
      </div>
    </div>
  );
}
