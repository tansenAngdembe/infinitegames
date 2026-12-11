"use client";

import { useEffect, useState, type RefObject } from "react";

export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface GameViewportMetrics {
  width: number;
  height: number;
  viewportWidth: number;
  viewportHeight: number;
  dpr: number;
  orientation: "portrait" | "landscape";
  isTouchDevice: boolean;
  keyboardInsetBottom: number;
  safeArea: SafeAreaInsets;
}

function readSafeAreaInsets(): SafeAreaInsets {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  const style = getComputedStyle(document.documentElement);
  const parse = (prop: string) => parseFloat(style.getPropertyValue(prop)) || 0;
  return {
    top: parse("--safe-top"),
    right: parse("--safe-right"),
    bottom: parse("--safe-bottom"),
    left: parse("--safe-left"),
  };
}

/**
 * Shared ResizeObserver + visualViewport + DPR + orientation + touch-detection hook.
 * Reused across 2D Canvas, 3D WebGL, and DOM games so every game resizes sharply
 * without restarting or losing state.
 */
export function useGameViewport(
  containerRef: RefObject<HTMLElement | null>
): GameViewportMetrics {
  const [metrics, setMetrics] = useState<GameViewportMetrics>({
    width: 800,
    height: 450,
    viewportWidth: 1280,
    viewportHeight: 720,
    dpr: 1,
    orientation: "landscape",
    isTouchDevice: false,
    keyboardInsetBottom: 0,
    safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const coarseMedia = window.matchMedia("(pointer: coarse)");

    const measure = (forceTouch?: boolean) => {
      const el = containerRef.current;
      const rect = el?.getBoundingClientRect();
      const vw = window.visualViewport?.width ?? window.innerWidth;
      const vh = window.visualViewport?.height ?? window.innerHeight;
      const rawDpr = window.devicePixelRatio || 1;
      const isTouch =
        forceTouch !== undefined
          ? forceTouch
          : coarseMedia.matches || navigator.maxTouchPoints > 0;
      // Clamp DPR: max 2 on mobile/touch for smooth 60 FPS, max 3 on crisp desktop displays
      const dpr = Math.min(isTouch ? 2 : 3, Math.max(1, rawDpr));
      const keyboardInsetBottom = Math.max(
        0,
        Math.round(window.innerHeight - vh)
      );

      setMetrics((prev) => {
        const nextW = Math.round(rect?.width || vw);
        const nextH = Math.round(rect?.height || vh);
        const orientation: "portrait" | "landscape" =
          vw >= vh ? "landscape" : "portrait";
        if (
          prev.width === nextW &&
          prev.height === nextH &&
          prev.viewportWidth === Math.round(vw) &&
          prev.viewportHeight === Math.round(vh) &&
          prev.dpr === dpr &&
          prev.orientation === orientation &&
          prev.isTouchDevice === isTouch &&
          prev.keyboardInsetBottom === keyboardInsetBottom
        ) {
          return prev;
        }
        return {
          width: nextW,
          height: nextH,
          viewportWidth: Math.round(vw),
          viewportHeight: Math.round(vh),
          dpr,
          orientation,
          isTouchDevice: isTouch,
          keyboardInsetBottom,
          safeArea: readSafeAreaInsets(),
        };
      });
    };

    const rafId = window.requestAnimationFrame(() => measure());

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => measure())
        : null;
    if (ro && containerRef.current) {
      ro.observe(containerRef.current);
    }

    const onResize = () => measure();
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") measure(true);
      else if (e.pointerType === "mouse") measure(false);
    };
    const onKeyDown = () => {
      if (!coarseMedia.matches) measure(false);
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("keydown", onKeyDown, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [containerRef]);

  return metrics;
}
