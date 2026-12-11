"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * Friendly fallback wrapper for 3D WebGL games when WebGL is disabled or
 * unavailable on a device/browser.
 */
export function WebGLGuard({
  gameTitle,
  children,
}: {
  gameTitle: string;
  children: ReactNode;
}) {
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    const ok = detectWebGLSupport();
    if (!ok) {
      const id = window.requestAnimationFrame(() => setSupported(false));
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, []);

  if (!supported) {
    return (
      <div className="flex min-h-[320px] w-full flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
        <AlertTriangle className="h-10 w-10 text-amber-500" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-extrabold text-[var(--text-primary)]">
          3D Graphics (WebGL) Unavailable
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
          {gameTitle} requires WebGL hardware or software rendering, which appears
          disabled in this browser. Enable hardware acceleration or try one of
          our classic 2D &amp; board games!
        </p>
        <Link
          href="/games"
          className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-foreground)]"
        >
          Browse 2D &amp; Puzzle Games
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
