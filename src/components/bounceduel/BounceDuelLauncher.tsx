"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Calendar, Play, Swords, Users } from "lucide-react";
import { GameThumbnail } from "@/components/games/GameThumbnail";

const BounceDuelGame = dynamic(
  () => import("./BounceDuelGame").then((m) => m.BounceDuelGame),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[540px] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-cyan-500/20 bg-[#070B16] p-8 text-center text-cyan-100">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-cyan-400/30 border-t-cyan-400" />
        <p className="text-sm font-bold tracking-wide">
          Booting Neon 3D Arena &amp; Physics Engine…
        </p>
      </div>
    ),
  }
);

interface BounceDuelLauncherProps {
  initialMode?: "watch" | "daily" | "solo" | "local2p";
  autoLaunch?: boolean;
}

export function BounceDuelLauncher({
  initialMode,
  autoLaunch = false,
}: BounceDuelLauncherProps) {
  const [launched, setLaunched] = useState(autoLaunch);

  if (launched) {
    return <BounceDuelGame initialMode={initialMode} />;
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[#070B16] shadow-xl">
      <div className="relative aspect-[16/9] min-h-[380px] w-full max-h-[580px]">
        <GameThumbnail slug="bounce-duel" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050814]/95 via-[#070B16]/55 to-[#070B16]/25" />

        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/20 px-3 py-1 text-xs font-extrabold tracking-wider text-cyan-200 uppercase backdrop-blur-xs">
            <Swords className="h-3.5 w-3.5" />
            <span>Watch &amp; Guess · Solo Survival · Local 2P · 2–4P Online</span>
          </span>

          <h2 className="text-3xl font-black tracking-tight sm:text-5xl">
            BOUNCE DUEL
          </h2>
          <p className="mt-2 max-w-xl text-sm text-cyan-100/90 sm:text-base">
            Glossy 3D balls clash inside a glowing neon ring with 11 weapons, shields,
            and expressive cartoon faces. Pick the winner or jump into the fight!
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setLaunched(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-3.5 text-base font-black text-slate-950 shadow-lg shadow-cyan-950/60 transition hover:scale-[1.02] hover:bg-cyan-300"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>
                {initialMode === "daily" ? "Play Duel of the Day" : "Play Bounce Duel 3D"}
              </span>
            </button>

            <Link
              href="/games/bounce-duel/multiplayer"
              className="inline-flex items-center gap-2 rounded-xl border border-purple-400/40 bg-slate-950/65 px-5 py-3.5 text-sm font-bold text-purple-200 backdrop-blur-xs transition hover:bg-slate-900/80"
            >
              <Users className="h-4 w-4 text-purple-400" />
              <span>2–4 Player Online</span>
            </Link>

            {initialMode !== "daily" && (
              <Link
                href="/games/bounce-duel/duel-of-the-day"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-slate-950/55 px-4 py-3.5 text-sm font-bold text-slate-100 backdrop-blur-xs transition hover:bg-slate-900/80"
              >
                <Calendar className="h-4 w-4 text-amber-400" />
                <span>Duel of the Day</span>
              </Link>
            )}
          </div>

          <p className="mt-4 text-xs font-medium text-cyan-200/75">
            Free 3D browser arena · Instant play · No download · Deterministic replays
          </p>
        </div>
      </div>
    </div>
  );
}
