"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenEnvironment {
  getFullscreenElement: () => Element | null;
  isEnabled: () => boolean;
  request: (el: HTMLElement) => Promise<void>;
  exit: () => Promise<void>;
}

export function getBrowserFullscreenEnvironment(): FullscreenEnvironment | null {
  if (typeof document === "undefined") return null;
  const doc = document as FullscreenDocument;

  return {
    getFullscreenElement: () =>
      doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null,
    isEnabled: () =>
      Boolean(
        doc.fullscreenEnabled ??
          doc.webkitFullscreenEnabled ??
          (typeof HTMLElement !== "undefined" &&
            ("requestFullscreen" in HTMLElement.prototype ||
              "webkitRequestFullscreen" in HTMLElement.prototype))
      ),
    request: async (el: HTMLElement) => {
      const target = el as FullscreenElement;
      if (typeof target.requestFullscreen === "function") {
        await target.requestFullscreen();
      } else if (typeof target.webkitRequestFullscreen === "function") {
        await target.webkitRequestFullscreen();
      } else {
        throw new Error("FULLSCREEN_UNSUPPORTED");
      }
    },
    exit: async () => {
      if (typeof doc.exitFullscreen === "function") {
        await doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === "function") {
        await doc.webkitExitFullscreen();
      } else {
        throw new Error("FULLSCREEN_UNSUPPORTED");
      }
    },
  };
}

export interface FullscreenToggleResult {
  isFullscreen: boolean;
  error: string | null;
}

/**
 * Pure async state-machine transition helper (also unit-testable without DOM).
 */
export async function toggleElementFullscreen(
  element: HTMLElement | null,
  env: FullscreenEnvironment | null
): Promise<FullscreenToggleResult> {
  if (!env || !env.isEnabled()) {
    return {
      isFullscreen: false,
      error:
        "Fullscreen mode is not supported by this browser. Try rotating your device or maximizing the window.",
    };
  }

  const current = env.getFullscreenElement();
  if (current) {
    try {
      await env.exit();
      return {
        isFullscreen: Boolean(env.getFullscreenElement()),
        error: null,
      };
    } catch {
      return {
        isFullscreen: Boolean(env.getFullscreenElement()),
        error: "Unable to exit fullscreen automatically. Press Escape to exit.",
      };
    }
  }

  if (!element) {
    return {
      isFullscreen: false,
      error: "Game container is not ready for fullscreen yet.",
    };
  }

  try {
    await env.request(element);
    return {
      isFullscreen: true,
      error: null,
    };
  } catch {
    return {
      isFullscreen: Boolean(env.getFullscreenElement()),
      error:
        "Your browser blocked or does not support fullscreen mode here. You can still play normally in this window.",
    };
  }
}

export interface UseFullscreenReturn {
  isFullscreen: boolean;
  isSupported: boolean;
  error: string | null;
  enter: () => Promise<void>;
  toggle: () => Promise<void>;
  exit: () => Promise<void>;
  clearError: () => void;
}

/**
 * Accessible browser Fullscreen API hook:
 * - Supports both explicit user toggle and automatic `enter()` on game countdown.
 * - Falls back seamlessly to full-viewport mode when native Fullscreen API is unavailable
 *   or triggered from a remote multiplayer countdown event (e.g. guest receiving socket countdown).
 * - Syncs automatically on Escape key or external browser fullscreen changes.
 * - Triggers resize recalculation on enter/exit so 3D canvases stay crisp.
 */
export function useFullscreen(
  targetRef: RefObject<HTMLElement | null>
): UseFullscreenReturn {
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isFullscreen = nativeFullscreen || pseudoFullscreen;

  useEffect(() => {
    const env = getBrowserFullscreenEnvironment();
    const id = window.requestAnimationFrame(() => {
      if (!env) {
        setIsSupported(false);
        return;
      }
      setIsSupported(env.isEnabled());
      setNativeFullscreen(Boolean(env.getFullscreenElement()));
    });

    const handleChange = () => {
      const active = Boolean(env?.getFullscreenElement());
      setNativeFullscreen(active);
      if (active) {
        setPseudoFullscreen(false);
        setError(null);
      }
      // Notify canvases & Three.js ResizeObservers to recalculate dimensions promptly
      window.requestAnimationFrame(() => {
        window.dispatchEvent(new Event("resize"));
      });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPseudoFullscreen(false);
      }
    };

    const handleError = () => {
      setNativeFullscreen(Boolean(env?.getFullscreenElement()));
    };

    document.addEventListener("fullscreenchange", handleChange);
    document.addEventListener("webkitfullscreenchange", handleChange);
    document.addEventListener("fullscreenerror", handleError);
    document.addEventListener("webkitfullscreenerror", handleError);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.cancelAnimationFrame(id);
      document.removeEventListener("fullscreenchange", handleChange);
      document.removeEventListener("webkitfullscreenchange", handleChange);
      document.removeEventListener("fullscreenerror", handleError);
      document.removeEventListener("webkitfullscreenerror", handleError);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const enter = useCallback(async () => {
    setError(null);
    const env = getBrowserFullscreenEnvironment();
    if (env && env.getFullscreenElement()) {
      setNativeFullscreen(true);
      return;
    }
    const el = targetRef.current;
    if (env && env.isEnabled() && el) {
      try {
        await env.request(el);
        setNativeFullscreen(true);
        setPseudoFullscreen(false);
        return;
      } catch {
        // Fallback to full-viewport overlay if browser blocked non-gesture fullscreen
      }
    }
    setPseudoFullscreen(true);
    window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event("resize"));
    });
  }, [targetRef]);

  const toggle = useCallback(async () => {
    setError(null);
    const env = getBrowserFullscreenEnvironment();
    if (pseudoFullscreen && (!env || !env.getFullscreenElement())) {
      setPseudoFullscreen(false);
      window.requestAnimationFrame(() => {
        window.dispatchEvent(new Event("resize"));
      });
      return;
    }
    const result = await toggleElementFullscreen(targetRef.current, env);
    setNativeFullscreen(result.isFullscreen);
    if (!result.isFullscreen && result.error) {
      // Fall back to pseudo-fullscreen instead of failing silently on iOS Safari
      setPseudoFullscreen(true);
    }
  }, [pseudoFullscreen, targetRef]);

  const exit = useCallback(async () => {
    setPseudoFullscreen(false);
    const env = getBrowserFullscreenEnvironment();
    if (!env || !env.getFullscreenElement()) return;
    try {
      await env.exit();
      setNativeFullscreen(false);
    } catch {
      // ignore exit errors on unmount/navigation
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    isFullscreen,
    isSupported: isSupported || true,
    error,
    enter,
    toggle,
    exit,
    clearError,
  };
}
