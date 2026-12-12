"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Calendar, Layers, Play, Users } from "lucide-react";
import { GameThumbnail } from "@/components/games/GameThumbnail";

const CreaseGame = dynamic(
  () => import("./CreaseGame").then((m) => m.CreaseGame),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[540px] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-amber-500/20 bg-[#2b1d12] p-8 text-center text-amber-100">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-amber-400/30 border-t-amber-400" />
        <p className="text-sm font-bold tracking-wide">
          Unfolding 3D Desk &amp; Paper Engine…
        </p>
      </div>
    ),
  }
);

interface CreaseLauncherProps {
  initialMode?: "campaign" | "daily" | "endless" | "practice";
  initialWorldSlug?: string;
  autoLaunch?: boolean;
}

export function CreaseLauncher({
  initialMode = "campaign",
  initialWorldSlug,
  autoLaunch = false,
}: CreaseLauncherProps) {
  const [launched, setLaunched] = useState(autoLaunch);

  if (launched) {
    return (
      <CreaseGame
        initialMode={initialMode}
        initialWorldSlug={initialWorldSlug}
      />
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[#2b1d12] shadow-lg">
      <div className="relative aspect-[16/9] min-h-[360px] w-full max-h-[560px]">
        <GameThumbnail slug="crease" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1a110a]/95 via-[#1a110a]/55 to-[#1a110a]/25" />

        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-3 py-1 text-xs font-extrabold tracking-wider text-amber-200 uppercase backdrop-blur-xs">
            <Layers className="h-3.5 w-3.5" />
            <span>8 Paper Worlds · 48 Solver-Verified Levels · 2P Fold War</span>
          </span>

          <h2 className="text-3xl font-black tracking-tight sm:text-5xl">
            CREASE
          </h2>
          <p className="mt-2 max-w-xl text-sm text-amber-100/90 sm:text-base">
            Fold a 3D sheet of paper on your desk to bridge impossible gaps, cover spikes,
            and guide your cardboard explorer to the exit flag.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setLaunched(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3.5 text-base font-black text-slate-950 shadow-lg shadow-amber-950/50 transition hover:scale-[1.02] hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-300"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>
                {initialMode === "daily" ? "Play Daily Crease" : "Play Crease 3D"}
              </span>
            </button>

            <Link
              href="/games/crease/fold-war"
              className="inline-flex items-center gap-2 rounded-xl border border-amber-300/40 bg-slate-950/60 px-5 py-3.5 text-sm font-bold text-amber-100 backdrop-blur-xs transition hover:bg-slate-900/80"
            >
              <Users className="h-4 w-4 text-amber-400" />
              <span>2-Player Fold War</span>
            </Link>

            {initialMode !== "daily" && (
              <Link
                href="/games/crease/daily-crease"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-slate-950/50 px-4 py-3.5 text-sm font-bold text-slate-100 backdrop-blur-xs transition hover:bg-slate-900/80"
              >
                <Calendar className="h-4 w-4 text-emerald-400" />
                <span>Daily Crease</span>
              </Link>
            )}
          </div>

          <p className="mt-4 text-xs font-medium text-amber-200/75">
            100% browser-based 3D · Instant play · No download · Saves automatically
          </p>
        </div>
      </div>
    </div>
  );
}
