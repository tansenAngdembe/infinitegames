"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Calendar, Gauge, Play, Shield } from "lucide-react";
import type { GameMode } from "@/lib/echoheist/core";

const EchoHeistGame = dynamic(() => import("./EchoHeistGame"), {
  ssr: false,
  loading: () => (
    <div className="flex aspect-[16/10] min-h-[440px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-slate-800 bg-[#060B18] text-slate-200 sm:aspect-[16/9]">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
      <p className="text-sm font-semibold tracking-wide text-cyan-200">
        Initializing 3D Stealth Vault...
      </p>
      <p className="text-xs text-slate-400">
        100% browser-based · Zero downloads · Local save only
      </p>
    </div>
  ),
});

/**
 * Lightweight LCP-optimized launcher for /games/echo-heist.
 * Displays a static next/image poster in a reserved aspect-ratio frame (zero CLS)
 * and dynamically hydrates the Three.js / React Three Fiber bundle ONLY after Play.
 */
export function EchoHeistLauncher() {
  const [launched, setLaunched] = useState(false);
  const [selectedMode, setSelectedMode] = useState<GameMode | undefined>(
    undefined
  );

  if (launched) {
    return <EchoHeistGame initialMode={selectedMode} />;
  }

  return (
    <div className="relative aspect-[16/10] min-h-[440px] max-h-[76vh] w-full overflow-hidden rounded-xl border border-slate-800 bg-[#060B18] shadow-lg sm:aspect-[16/9]">
      <Image
        src="/images/echo-heist-poster.jpg"
        alt="Echo Heist 3D top-down neo-noir stealth vault showing a glowing cyan thief behind a pillar while purple, orange, and pink holographic ghost Echo guards patrol with sweeping vision cones near amber gems and a glowing green exit portal"
        fill
        priority
        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 92vw, 1100px"
        className="object-cover object-center opacity-85"
      />

      {/* Clean contrast scrim for crisp WCAG AA legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#060B18] via-[#060B18]/65 to-[#060B18]/35"
      />

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-5 py-6 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/50 bg-slate-950/80 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">
          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
          3D Solo Stealth-Heist · Instant Browser Play
        </span>

        <h2 className="mt-3 text-3xl font-black tracking-tight text-white drop-shadow-sm sm:text-4xl">
          ECHO HEIST
        </h2>

        <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-200">
          Steal every amber gem and escape through the portal. Next round, your
          own recorded run becomes a patrolling ghost guard—outsmart up to six
          past versions of yourself.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            data-testid="echo-heist-play-btn"
            onClick={() => {
              setSelectedMode(undefined);
              setLaunched(true);
            }}
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-cyan-400 px-6 text-sm font-extrabold text-slate-950 shadow-[0_0_28px_rgba(34,211,238,0.45)] transition-colors hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Play Echo Heist</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedMode("daily");
              setLaunched(true);
            }}
            className="inline-flex h-12 items-center gap-1.5 rounded-xl border border-amber-400/55 bg-slate-950/85 px-4 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-950/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <Calendar className="h-4 w-4" aria-hidden="true" />
            <span>Daily Vault</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedMode("practice");
              setLaunched(true);
            }}
            className="inline-flex h-12 items-center gap-1.5 rounded-xl border border-purple-400/55 bg-slate-950/85 px-4 text-xs font-bold text-purple-200 transition-colors hover:bg-purple-950/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
          >
            <Gauge className="h-4 w-4" aria-hidden="true" />
            <span>Practice</span>
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-300">
          Desktop (WASD / Arrows / Gamepad) &amp; Mobile Touch Controls · No
          account required
        </p>
      </div>
    </div>
  );
}
