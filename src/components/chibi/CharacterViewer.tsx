"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { CharacterModel } from "./CharacterModel";
import { StudioLighting } from "./StudioLighting";
import { CameraControls, type CameraPreset } from "./CameraControls";
import {
  type ChibiAnimMode,
  type ChibiCharacterConfig,
  DEFAULT_CHIBI_CONFIG,
} from "./types";

interface CharacterViewerProps {
  config?: ChibiCharacterConfig;
  className?: string;
}

export function CharacterViewer({
  config = DEFAULT_CHIBI_CONFIG,
  className = "",
}: CharacterViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [preset, setPreset] = useState<CameraPreset>("front");
  const [presetNonce, setPresetNonce] = useState(0);
  const [animMode, setAnimMode] = useState<ChibiAnimMode>("ShyIdle");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const selectPreset = useCallback((next: CameraPreset) => {
    setPreset(next);
    setPresetNonce((n) => n + 1);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  return (
    <div
      ref={containerRef}
      className={`relative flex w-full flex-col overflow-hidden rounded-2xl border border-white/10 text-slate-100 shadow-2xl ${
        isFullscreen ? "h-[100dvh] rounded-none border-0" : "h-[460px] sm:h-[520px]"
      } ${className}`}
      style={{
        background:
          "radial-gradient(circle at 50% 42%, #282B33 0%, #191B21 58%, #101217 100%)",
      }}
    >
      {/* Top Studio Header */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between p-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
            3D Collectible Runner Studio
          </div>
          <div className="text-sm font-bold text-white sm:text-base">{config.name}</div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => selectPreset("reset")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/35 text-slate-200 backdrop-blur-md transition hover:bg-white/15"
            title="Reset Camera"
            aria-label="Reset Camera"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/35 text-slate-200 backdrop-blur-md transition hover:bg-white/15"
            title="Toggle Fullscreen"
            aria-label="Toggle Fullscreen"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Interactive WebGL Studio Canvas */}
      <div className="h-full w-full">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [-0.35, 1.05, 3.15], fov: 36, near: 0.1, far: 40 }}
          gl={{
            antialias: true,
            alpha: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
        >
          <StudioLighting />
          <CharacterModel config={config} animMode={animMode} scale={1} />
          <CameraControls preset={preset} presetNonce={presetNonce} />
        </Canvas>
      </div>

      {/* Bottom Interactive Angle & Pose Controls */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/45 p-1 backdrop-blur-md">
          {(["front", "side", "back"] as const).map((angle) => (
            <button
              key={angle}
              type="button"
              onClick={() => selectPreset(angle)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition ${
                preset === angle
                  ? "bg-white text-slate-950"
                  : "text-slate-300 hover:bg-white/10"
              }`}
            >
              {angle}
            </button>
          ))}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/45 p-1 backdrop-blur-md">
          {(
            [
              { id: "ShyIdle", label: "Shy Pose" },
              { id: "Run", label: "Run" },
              { id: "Victory", label: "Victory" },
            ] as const
          ).map((pose) => (
            <button
              key={pose.id}
              type="button"
              onClick={() => setAnimMode(pose.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                animMode === pose.id
                  ? "bg-rose-500 text-white"
                  : "text-slate-300 hover:bg-white/10"
              }`}
            >
              {pose.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
