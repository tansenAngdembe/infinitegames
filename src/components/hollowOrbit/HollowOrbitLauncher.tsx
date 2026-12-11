"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState } from "react";
import { Globe2, Play } from "lucide-react";

const HollowOrbitGameLazy = dynamic(() => import("./HollowOrbitGame"), {
  ssr: false,
  loading: () => (
    <div className="flex aspect-[16/9] min-h-[480px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-cyan-500/35 bg-[#070D1D] text-cyan-200">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
      <p className="text-sm font-semibold">Loading Hollow Orbit 3D Planet...</p>
    </div>
  ),
});

export function HollowOrbitLauncher({
  initialMode,
}: {
  initialMode?: "campaign" | "daily";
}) {
  const [launched, setLaunched] = useState(false);

  if (launched) {
    return <HollowOrbitGameLazy initialMode={initialMode} />;
  }

  return (
    <div className="relative flex aspect-[16/10] min-h-[460px] max-h-[78vh] w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-cyan-500/35 bg-[#070D1D] p-6 text-center shadow-2xl sm:aspect-[16/9]">
      <Image
        src="/images/hollow-orbit/poster.jpg"
        alt="Hollow Orbit 3D hollow planet explorer looking upward toward the central golden sun and Exit Gate"
        fill
        priority
        sizes="(max-width: 1200px) 100vw, 1152px"
        className="object-cover opacity-55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060B18]/92 via-[#060B18]/45 to-[#060B18]/65"
      />

      <div className="relative z-10 max-w-xl">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/45 bg-slate-950/75 px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest text-cyan-200 backdrop-blur-xs">
          <Globe2 className="h-3.5 w-3.5" />
          <span>8 Hollow Worlds · 40 Levels · 100% Browser 3D</span>
        </span>
        <h2 className="mt-3 text-4xl font-black tracking-tight text-white drop-shadow sm:text-5xl">
          HOLLOW ORBIT
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-100 drop-shadow">
          Run along the inside of a hollow planet where the horizon curves overhead. Flip gravity across the glowing central sun and master 40 handcrafted levels.
        </p>

        <button
          type="button"
          data-testid="hollow-orbit-launch-btn"
          onClick={() => setLaunched(true)}
          className="mt-6 inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-400 px-8 py-3.5 text-base font-black text-slate-950 shadow-xl transition hover:scale-[1.02] hover:brightness-110"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>{initialMode === "daily" ? "Play Daily Orbit" : "Play Hollow Orbit 3D"}</span>
        </button>
      </div>
    </div>
  );
}
