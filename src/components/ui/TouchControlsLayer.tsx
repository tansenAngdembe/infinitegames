"use client";

import { useEffect, useRef, useState } from "react";

export interface TouchActionButton {
  id: string;
  label: string;
  ariaLabel?: string;
  tone?: "primary" | "accent" | "danger" | "neutral";
  onPress: () => void;
  onRelease?: () => void;
}

interface TouchControlsLayerProps {
  /** Called continuously as the virtual joystick moves (x: -1..1 right/left, y: -1..1 forward/back). */
  onJoystickMove?: (vec: { x: number; y: number }) => void;
  /** Configurable right-hand action buttons (at least 48x48 CSS px). */
  actions: TouchActionButton[];
  /** Mirror joystick to right side & buttons to left side for left-handed players. */
  leftHanded?: boolean;
  /** Force visibility for testing; defaults to auto-detecting touch/(pointer: coarse). */
  forceShow?: boolean;
}

const TONE_CLASSES: Record<NonNullable<TouchActionButton["tone"]>, string> = {
  primary:
    "border-sky-300/70 bg-sky-500/35 text-white shadow-[0_0_18px_rgba(56,189,248,0.35)]",
  accent:
    "border-amber-300/70 bg-amber-500/35 text-amber-50 shadow-[0_0_18px_rgba(251,191,36,0.35)]",
  danger:
    "border-rose-300/70 bg-rose-500/35 text-rose-50 shadow-[0_0_18px_rgba(244,63,94,0.35)]",
  neutral: "border-white/35 bg-slate-900/75 text-slate-100",
};

function hapticTap(ms = 12) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore unsupported browsers
    }
  }
}

/**
 * Shared Touch Controls Layer (Virtual Joystick + >=48px Multi-Touch Action Buttons):
 * - Auto-shows ONLY on touch devices (`(pointer: coarse)` or first touch event)
 * - Auto-hides cleanly when a desktop keyboard/mouse is used
 * - Uses Pointer Events with pointer capture so simultaneous steer + jump/action works smoothly
 */
export function TouchControlsLayer({
  onJoystickMove,
  actions,
  leftHanded = false,
  forceShow = false,
}: TouchControlsLayerProps) {
  const [visible, setVisible] = useState(forceShow);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const padRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (forceShow) {
      const id = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(id);
    }
    const coarse = window.matchMedia("(pointer: coarse)");
    const sync = () => setVisible(coarse.matches);
    const id = window.requestAnimationFrame(sync);

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") setVisible(true);
      else if (e.pointerType === "mouse") setVisible(false);
    };
    const onKeyDown = () => {
      if (!coarse.matches) setVisible(false);
    };

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("keydown", onKeyDown, { passive: true });
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [forceShow]);

  if (!visible) return null;

  const maxRadius = 38;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    onJoystickMove?.({
      x: Number((dx / maxRadius).toFixed(3)),
      y: Number((-dy / maxRadius).toFixed(3)),
    });
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onJoystickMove?.({ x: 0, y: 0 });
  };

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between px-4 pb-[max(1rem,env(safe-area-inset-bottom))] ${
        leftHanded ? "flex-row-reverse" : "flex-row"
      }`}
    >
      {/* Virtual Thumb Joystick (112x112 touch zone) */}
      {onJoystickMove && (
        <div
          ref={padRef}
          role="application"
          aria-label="Virtual movement joystick"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            pointerIdRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            e.preventDefault();
            e.stopPropagation();
            updateStick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            e.stopPropagation();
            resetStick();
          }}
          onPointerCancel={resetStick}
          style={{ touchAction: "none" }}
          className="pointer-events-auto relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/25 bg-slate-950/55 backdrop-blur-xs"
        >
          <div
            className="h-12 w-12 rounded-full border-2 border-sky-300 bg-sky-400/75 shadow-lg"
            style={{
              transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            }}
          />
        </div>
      )}

      {/* Configurable Action Buttons (minimum 52x52 CSS px, spaced to avoid mis-taps) */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2.5">
        {actions.map((act) => (
          <button
            key={act.id}
            type="button"
            aria-label={act.ariaLabel ?? act.label}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              hapticTap();
              act.onPress();
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              act.onRelease?.();
            }}
            onPointerCancel={() => act.onRelease?.()}
            style={{ touchAction: "none" }}
            className={`flex min-h-[52px] min-w-[52px] items-center justify-center rounded-full border-2 px-3.5 text-xs font-black uppercase tracking-wider backdrop-blur-xs active:scale-95 ${
              TONE_CLASSES[act.tone ?? "neutral"]
            }`}
          >
            {act.label}
          </button>
        ))}
      </div>
    </div>
  );
}
