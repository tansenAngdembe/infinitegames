"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Maximize2, Minimize2, Play } from "lucide-react";
import { useFullscreen } from "@/hooks/useFullscreen";

/**
 * Reusable animated 3 -> 2 -> 1 countdown overlay displayed while entering fullscreen.
 */
export function CountdownOverlay({
  count,
  title,
}: {
  count: number;
  title?: string;
}) {
  if (count <= 0) return null;

  return (
    <div
      role="status"
      aria-live="assertive"
      className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-xs"
    >
      {title && (
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">
          {title}
        </p>
      )}
      <div
        key={count}
        className="flex h-28 w-28 animate-bounce items-center justify-center rounded-full border-4 border-cyan-400/80 bg-slate-900/90 text-6xl font-black text-white shadow-[0_0_45px_rgba(34,211,238,0.45)]"
      >
        {count}
      </div>
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-slate-300">
        Get Ready...
      </p>
    </div>
  );
}

interface GameFullscreenStageProps {
  title: string;
  /** When true, shows a Play button overlay that enters Fullscreen + runs 3-2-1 countdown before playing */
  enableCountdownGate?: boolean;
  children: ReactNode;
}

/**
 * Universal fullscreen + 3-2-1 countdown stage for PlayGrid solo games.
 * Entering Play synchronously invokes `enterFullscreen()` (with full-viewport fallback
 * on iOS/restricted browsers) and runs a crisp 3 -> 2 -> 1 countdown before gameplay begins.
 */
export function GameFullscreenStage({
  title,
  enableCountdownGate = true,
  children,
}: GameFullscreenStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, enter, toggle } = useFullscreen(stageRef);

  const [started, setStarted] = useState(!enableCountdownGate);
  const [countdown, setCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      const id = window.requestAnimationFrame(() => {
        setCountdown(null);
        setStarted(true);
      });
      return () => window.cancelAnimationFrame(id);
    }
    const timer = window.setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 750);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const handlePlayWithCountdown = () => {
    void enter();
    setCountdown(3);
  };

  return (
    <div
      ref={stageRef}
      className={`relative transition-all ${
        isFullscreen
          ? "fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col items-center justify-center overflow-y-auto bg-[var(--bg)] safe-p sm:p-6"
          : "w-full"
      }`}
    >
      {/* Top-right Fullscreen Toggle Button (always accessible) */}
      <div
        className={`z-30 flex items-center justify-end ${
          isFullscreen ? "fixed right-4 top-4" : "mb-3"
        }`}
      >
        <button
          type="button"
          onClick={() => void toggle()}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)]/95 px-3 text-xs font-medium text-[var(--text-primary)] shadow-xs backdrop-blur-xs hover:bg-[var(--surface-subtle)]"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Exit Fullscreen</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fullscreen</span>
            </>
          )}
        </button>
      </div>

      {/* Playable Game Content */}
      <div className={isFullscreen ? "mx-auto w-full max-w-5xl" : "w-full"}>
        {children}
      </div>

      {/* Initial Play Gate (enters Fullscreen + triggers 3-2-1 countdown!) */}
      {!started && countdown === null && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center rounded-[12px] bg-slate-950/72 p-6 text-center backdrop-blur-[3px]">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
            Fullscreen Mode · 3-2-1 Countdown
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
            {title}
          </h2>
          <button
            type="button"
            onClick={handlePlayWithCountdown}
            className="mt-5 inline-flex h-12 items-center gap-2 rounded-xl bg-[var(--accent)] px-7 text-sm font-bold text-[var(--accent-foreground)] shadow-lg transition-transform hover:scale-[1.03] hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Play Game</span>
          </button>
        </div>
      )}

      {/* Active 3 -> 2 -> 1 Countdown Overlay */}
      {countdown !== null && countdown > 0 && (
        <CountdownOverlay count={countdown} title={title} />
      )}
    </div>
  );
}
