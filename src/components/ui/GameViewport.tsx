"use client";

import { useRef, type ReactNode } from "react";
import { useGameViewport, type GameViewportMetrics } from "@/hooks/useGameViewport";

export interface GameViewportProps {
  /** "fixed" preserves aspect ratio via letterboxing; "flexible" fills available area. */
  scaling?: "fixed" | "flexible";
  /** Aspect ratio class when not fullscreen (e.g. "aspect-[16/9]" or "aspect-square"). */
  aspectClassName?: string;
  /** True when active gameplay should lock touch-action, selection & context menu. */
  activeGameplay?: boolean;
  /** True when in fullscreen / full-viewport mode (uses 100dvh + safe-area insets). */
  isFullscreen?: boolean;
  className?: string;
  children: ReactNode | ((metrics: GameViewportMetrics) => ReactNode);
}

/**
 * Shared responsive container for PlayGrid games:
 * - Prevents CLS by reserving responsive aspect space before 3D/Canvas loads
 * - Uses 100dvh + safe-area-inset padding in fullscreen mode
 * - Hardens touch input during active play without blocking scroll on menus/docs
 */
export function GameViewport({
  scaling = "flexible",
  aspectClassName = "aspect-[16/10] sm:aspect-[16/9]",
  activeGameplay = false,
  isFullscreen = false,
  className = "",
  children,
}: GameViewportProps) {
  const ref = useRef<HTMLDivElement>(null);
  const metrics = useGameViewport(ref);

  return (
    <div
      ref={ref}
      onContextMenu={activeGameplay ? (e) => e.preventDefault() : undefined}
      className={`relative w-full overflow-hidden ${
        activeGameplay ? "game-surface-lock" : ""
      } ${
        isFullscreen
          ? "fixed inset-0 z-50 h-[100dvh] w-screen rounded-none border-none safe-p"
          : `${aspectClassName} min-h-[min(420px,72dvh)] max-h-[82dvh] rounded-xl`
      } ${scaling === "fixed" ? "flex items-center justify-center" : ""} ${className}`}
    >
      {typeof children === "function" ? children(metrics) : children}
    </div>
  );
}
