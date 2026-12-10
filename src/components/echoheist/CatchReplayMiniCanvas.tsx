"use client";

import { useEffect, useRef } from "react";
import {
  CELL_FLOOR,
  ECHO_VISION_HALF_ANGLE,
  ECHO_VISION_RANGE,
  type CatchAnalysis,
  type VaultGrid,
} from "@/lib/echoheist/core";

interface CatchReplayMiniCanvasProps {
  vault: VaultGrid;
  analysis: CatchAnalysis;
  reducedMotion: boolean;
}

/**
 * Looping tactical replay canvas on Game Over showing the exact final 2.5 seconds
 * of how the catching Echo spotted or intercepted the player.
 */
export function CatchReplayMiniCanvas({
  vault,
  analysis,
  reducedMotion,
}: CatchReplayMiniCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const frames = analysis.replayFrames;
    if (frames.length === 0) return;

    let frameIdx = reducedMotion ? frames.length - 1 : 0;
    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = now - lastTime;
      if (!reducedMotion && dt >= 34) {
        lastTime = now;
        frameIdx = (frameIdx + 1) % (frames.length + 18); // brief hold on final catch frame
      }

      const clampedIdx = Math.min(frameIdx, frames.length - 1);
      const frame = frames[clampedIdx];
      const w = canvas.width;
      const h = canvas.height;
      const worldW = vault.width * vault.tileSize;
      const worldH = vault.height * vault.tileSize;
      const scale = Math.min((w - 16) / worldW, (h - 16) / worldH);
      const offX = (w - worldW * scale) * 0.5;
      const offY = (h - worldH * scale) * 0.5;

      // Clear background
      ctx.fillStyle = "#060B18";
      ctx.fillRect(0, 0, w, h);

      // Draw vault cells
      for (let gy = 0; gy < vault.height; gy++) {
        for (let gx = 0; gx < vault.width; gx++) {
          const cell = vault.cells[gy * vault.width + gx];
          ctx.fillStyle =
            cell === CELL_FLOOR ? "#0E172E" : cell === 1 ? "#1E293B" : "#273B66";
          ctx.fillRect(
            offX + gx * vault.tileSize * scale,
            offY + gy * vault.tileSize * scale,
            vault.tileSize * scale - 0.5,
            vault.tileSize * scale - 0.5
          );
        }
      }

      // Draw Echoes + vision cones
      for (const e of frame.echoes) {
        const ex = offX + e.x * scale;
        const ey = offY + e.y * scale;
        const isCatcher = e.id === analysis.echoId;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.arc(
          ex,
          ey,
          ECHO_VISION_RANGE * scale * 0.8,
          e.facing - ECHO_VISION_HALF_ANGLE,
          e.facing + ECHO_VISION_HALF_ANGLE
        );
        ctx.closePath();
        ctx.fillStyle =
          isCatcher && clampedIdx >= frames.length - 4
            ? "rgba(239, 68, 68, 0.45)"
            : `${e.colorHex}44`;
        ctx.fill();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(ex, ey, Math.max(4, 0.36 * scale), 0, Math.PI * 2);
        ctx.fillStyle = isCatcher ? "#EF4444" : e.colorHex;
        ctx.fill();
      }

      // Draw Player
      const px = offX + frame.playerX * scale;
      const py = offY + frame.playerY * scale;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(4.5, 0.38 * scale), 0, Math.PI * 2);
      ctx.fillStyle = "#22D3EE";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();

      // Catch ring marker on final frames
      if (clampedIdx >= frames.length - 3) {
        ctx.beginPath();
        ctx.arc(px, py, Math.max(9, 0.85 * scale), 0, Math.PI * 2);
        ctx.strokeStyle = "#EF4444";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [vault, analysis, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      width={300}
      height={168}
      aria-label="Replay animation showing how your Echo caught you"
      className="h-auto w-full rounded-lg border border-slate-700/80 bg-[#060B18]"
    />
  );
}
