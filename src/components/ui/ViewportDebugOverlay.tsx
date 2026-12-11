"use client";

import { useEffect, useState } from "react";

interface DebugStats {
  vw: number;
  vh: number;
  dpr: number;
  orientation: string;
  overflowX: number;
  canvasSize: string;
  coarse: boolean;
}

/**
 * Lightweight QA debug overlay activated ONLY when `?debug=viewport` is in the URL.
 * Displays live viewport dimensions, DPR, orientation, horizontal overflow, and canvas size.
 */
export function ViewportDebugOverlay() {
  const [enabled, setEnabled] = useState(false);
  const [stats, setStats] = useState<DebugStats | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("debug") !== "viewport") return;

    const update = () => {
      const vw = Math.round(window.visualViewport?.width ?? window.innerWidth);
      const vh = Math.round(window.visualViewport?.height ?? window.innerHeight);
      const canvas = document.querySelector("canvas");
      const cRect = canvas?.getBoundingClientRect();
      setEnabled(true);
      setStats({
        vw,
        vh,
        dpr: Number((window.devicePixelRatio || 1).toFixed(2)),
        orientation: vw >= vh ? "landscape" : "portrait",
        overflowX: Math.max(
          0,
          document.documentElement.scrollWidth - document.documentElement.clientWidth
        ),
        canvasSize: cRect
          ? `${Math.round(cRect.width)}x${Math.round(cRect.height)} (buf ${canvas!.width}x${canvas!.height})`
          : "none",
        coarse: window.matchMedia("(pointer: coarse)").matches,
      });
    };

    const rafId = window.requestAnimationFrame(update);
    const interval = window.setInterval(update, 500);
    window.addEventListener("resize", update);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(interval);
      window.removeEventListener("resize", update);
    };
  }, []);

  if (!enabled || !stats) return null;

  return (
    <aside
      data-testid="viewport-debug-overlay"
      aria-label="Viewport debug info"
      className="pointer-events-none fixed bottom-2 left-2 z-[9999] rounded-lg border border-cyan-400/60 bg-slate-950/90 px-3 py-2 font-mono text-[11px] leading-snug text-cyan-200 shadow-xl"
    >
      <div>
        VP: {stats.vw}×{stats.vh} ({stats.orientation}) · DPR {stats.dpr}
      </div>
      <div>
        Touch: {stats.coarse ? "coarse" : "fine"} · OverflowX:{" "}
        <span className={stats.overflowX > 0 ? "text-red-400 font-bold" : "text-emerald-400"}>
          {stats.overflowX}px
        </span>
      </div>
      <div>Canvas: {stats.canvasSize}</div>
    </aside>
  );
}
