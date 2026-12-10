"use client";

import { useRef, useState, type MutableRefObject } from "react";
import { EyeOff, Sparkles } from "lucide-react";
import type { PowerUpType } from "@/lib/echoheist/core";
import { echoHeistAudio } from "@/lib/echoheist/audio";
import type { EchoRuntimeRef } from "./runtime";

interface MobileTouchControlsProps {
  runtimeRef: MutableRefObject<EchoRuntimeRef>;
  heldPowerUp: PowerUpType | null;
  sneaking: boolean;
}

const STICK_RADIUS = 44;

/**
 * Responsive touch controls for phones & tablets (portrait & landscape):
 * - Left virtual thumbstick with pointer capture (no scrolling/pinch-zoom)
 * - Right Sneak toggle & Gadget activation buttons with >= 56px touch targets
 */
export function MobileTouchControls({
  runtimeRef,
  heldPowerUp,
  sneaking,
}: MobileTouchControlsProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const activePointerRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sneakHeld, setSneakHeld] = useState(false);

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > STICK_RADIUS) {
      dx = (dx / dist) * STICK_RADIUS;
      dy = (dy / dist) * STICK_RADIUS;
    }
    setKnob({ x: dx, y: dy });
    runtimeRef.current.mobileMoveX = dx / STICK_RADIUS;
    runtimeRef.current.mobileMoveY = dy / STICK_RADIUS;
  };

  const resetStick = () => {
    activePointerRef.current = null;
    setKnob({ x: 0, y: 0 });
    runtimeRef.current.mobileMoveX = 0;
    runtimeRef.current.mobileMoveY = 0;
  };

  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-4 sm:px-6 lg:hidden"
      style={{ touchAction: "none" }}
    >
      {/* Left Virtual Joystick */}
      <div
        ref={padRef}
        role="group"
        aria-label="Movement joystick"
        onPointerDown={(e) => {
          e.preventDefault();
          echoHeistAudio.unlock();
          activePointerRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerRef.current !== e.pointerId) return;
          e.preventDefault();
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerRef.current !== e.pointerId) return;
          resetStick();
        }}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-cyan-400/40 bg-slate-950/55 backdrop-blur-xs"
      >
        <div
          className="h-12 w-12 rounded-full border-2 border-cyan-300 bg-cyan-400/45 shadow-[0_0_18px_rgba(34,211,238,0.45)]"
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
      </div>

      {/* Right Action Buttons (Sneak + Gadget) */}
      <div className="pointer-events-auto flex items-center gap-3">
        <button
          type="button"
          aria-label="Toggle Sneak mode"
          aria-pressed={sneaking || sneakHeld}
          onPointerDown={(e) => {
            e.preventDefault();
            echoHeistAudio.unlock();
            const next = !sneakHeld;
            setSneakHeld(next);
            runtimeRef.current.mobileSneak = next;
          }}
          className={`flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold uppercase tracking-wider transition-colors ${
            sneakHeld || sneaking
              ? "border-cyan-300 bg-cyan-500/35 text-cyan-100"
              : "border-slate-500/60 bg-slate-950/65 text-slate-200"
          }`}
        >
          <EyeOff className="h-5 w-5" aria-hidden="true" />
          <span>Sneak</span>
        </button>

        <button
          type="button"
          aria-label={
            heldPowerUp ? `Use ${heldPowerUp} gadget` : "No gadget held"
          }
          disabled={!heldPowerUp}
          onPointerDown={(e) => {
            e.preventDefault();
            echoHeistAudio.unlock();
            runtimeRef.current.triggerPowerUp();
          }}
          className={`flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold uppercase tracking-wider transition-all ${
            heldPowerUp
              ? "border-amber-300 bg-amber-500/35 text-amber-100 shadow-[0_0_20px_rgba(251,191,36,0.4)] active:scale-95"
              : "border-slate-700/70 bg-slate-950/55 text-slate-500"
          }`}
        >
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          <span>{heldPowerUp ? heldPowerUp : "Gadget"}</span>
        </button>
      </div>
    </div>
  );
}
