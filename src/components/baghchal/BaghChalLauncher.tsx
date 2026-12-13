"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Compass, Play, Users } from "lucide-react";
import { GameThumbnail } from "@/components/games/GameThumbnail";

const BaghChalGame = dynamic(
  () => import("./BaghChalGame").then((m) => m.BaghChalGame),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[560px] w-full items-center justify-center rounded-2xl border border-amber-500/25 bg-[#130E0B] text-sm font-semibold text-amber-200">
        Loading 3D Nepali Courtyard & Carved Bagh-Chal Board...
      </div>
    ),
  }
);

export function BaghChalLauncher() {
  const [launched, setLaunched] = useState(false);
  const [openWithTutorial, setOpenWithTutorial] = useState(false);

  if (launched) {
    return <BaghChalGame initialTutorial={openWithTutorial} />;
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-[#140F0C] shadow-2xl">
      <div className="grid grid-cols-1 items-center gap-6 p-6 lg:grid-cols-12 lg:p-8">
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-xl border border-amber-500/30 shadow-xl">
            <GameThumbnail slug="bagh-chal" />
          </div>
        </div>

        <div className="space-y-4 lg:col-span-6">
          <span className="inline-block rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-xs font-bold tracking-wider text-amber-300 uppercase">
            Nepali Heritage 3D Strategy • Solo & 2P Online
          </span>
          <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
            Bagh-Chal <span className="text-amber-400">(Tigers & Goats)</span>
          </h2>
          <p className="text-sm leading-relaxed text-amber-100/80">
            Experience Nepal&apos;s iconic asymmetric board game in full interactive 3D. Outwit four
            prowling Bengal Tigers with twenty Himalayan Goats across 5 progressive heritage
            courtyards, 4 genuine AI engines, or live 2-player online rooms.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setOpenWithTutorial(false);
                setLaunched(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-stone-950 shadow-lg transition hover:bg-amber-400"
            >
              <Play className="h-4 w-4 fill-current" /> Launch 3D Game
            </button>

            <Link
              href="/games/bagh-chal/multiplayer"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
            >
              <Users className="h-4 w-4" /> Online Multiplayer
            </Link>

            <button
              type="button"
              onClick={() => {
                setOpenWithTutorial(true);
                setLaunched(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm font-bold text-amber-200 transition hover:bg-amber-500/20"
            >
              <Compass className="h-4 w-4" /> How to Play Tutorial
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
