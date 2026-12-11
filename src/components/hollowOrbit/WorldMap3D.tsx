"use client";

/**
 * Interactive 3D World Map for Hollow Orbit:
 * Renders rotatable glowing mini hollow-planet orbs for all 8 worlds, showing
 * earned stars, lock/unlock state, world mechanic, and 5 selectable levels per world.
 */
import { useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { ArrowLeft, Lock, Play, Star, Timer } from "lucide-react";
import { WORLDS, type WorldTheme } from "@/lib/hollowOrbit/core";
import { getLevelsForWorld } from "@/lib/hollowOrbit/levels";
import { getTotalEarnedStars } from "@/lib/hollowOrbit/storage";
import { useHollowOrbitStore } from "@/lib/hollowOrbit/store";

function MiniHollowPlanet({ theme }: { theme: WorldTheme }) {
  const grp = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (grp.current) grp.current.rotation.y += dt * 0.45;
  });

  return (
    <group ref={grp}>
      {/* Cutaway hollow outer shell */}
      <mesh>
        <sphereGeometry args={[1.55, 28, 28, 0, Math.PI * 1.45]} />
        <meshStandardMaterial
          color={theme.shellColor}
          roughness={0.65}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Glowing central miniature sun */}
      <mesh>
        <sphereGeometry args={[0.42, 20, 20]} />
        <meshBasicMaterial color={theme.sunColor} />
      </mesh>
      <pointLight color={theme.sunColor} intensity={8} distance={8} />
    </group>
  );
}

export function WorldMap3D() {
  const save = useHollowOrbitStore((s) => s.save);
  const setScreen = useHollowOrbitStore((s) => s.setScreen);
  const startCampaignLevel = useHollowOrbitStore((s) => s.startCampaignLevel);

  const [selectedWorldIdx, setSelectedWorldIdx] = useState(1);
  const totalStars = getTotalEarnedStars(save.records);
  const world = WORLDS[selectedWorldIdx - 1] ?? WORLDS[0]!;
  const unlocked = totalStars >= world.unlockStars;
  const worldLevels = getLevelsForWorld(world.index);

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex flex-col overflow-y-auto bg-[#070D1D]/95 p-4 text-slate-100 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Menu</span>
            </button>
            <h2 className="text-lg font-black text-white">
              3D World Map · 8 Hollow Worlds (40 Levels)
            </h2>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-300">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>{totalStars} / 120 Stars</span>
          </div>
        </div>

        {/* 8 World Selector Strip */}
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {WORLDS.map((w) => {
            const isOpen = totalStars >= w.unlockStars;
            const wStars = getLevelsForWorld(w.index).reduce(
              (acc, l) => acc + (save.records[l.id]?.stars ?? 0),
              0
            );
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedWorldIdx(w.index)}
                className={`rounded-xl border p-2 text-center transition ${
                  selectedWorldIdx === w.index
                    ? "border-cyan-400 bg-cyan-500/20"
                    : "border-slate-800 bg-slate-900/75 hover:border-slate-600"
                }`}
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-black">
                  <span style={{ color: w.accentColor }}>W{w.index}</span>
                  {!isOpen && <Lock className="h-3 w-3 text-slate-500" />}
                </div>
                <div className="mt-0.5 truncate text-[10px] font-semibold text-slate-200">
                  {w.name.split(" ")[0]}
                </div>
                <div className="mt-0.5 text-[10px] font-bold text-amber-300">
                  {wStars}/15★
                </div>
              </button>
            );
          })}
        </div>

        {/* Rotatable 3D Mini Hollow-Planet Preview + 5 Levels */}
        <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-12">
          <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1226] md:col-span-5">
            <div className="h-52 w-full">
              <Canvas camera={{ position: [0, 0.5, 4.2], fov: 45 }}>
                <ambientLight intensity={0.6} />
                <MiniHollowPlanet theme={world} />
                <OrbitControls enableZoom={false} enablePan={false} />
              </Canvas>
            </div>
            <div className="border-t border-slate-800 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                World {world.index} · Drag to rotate
              </div>
              <h3 className="mt-0.5 text-lg font-black text-white">
                {world.name}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {world.mechanic}
              </p>
              {!unlocked && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-950/60 px-2.5 py-1 text-xs font-bold text-amber-200">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Requires {world.unlockStars} total stars to unlock</span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2 md:col-span-7">
            {worldLevels.map((lvl) => {
              const rec = save.records[lvl.id];
              const hasGhost = Boolean(save.ghosts[lvl.id]);
              return (
                <div
                  key={lvl.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black text-cyan-300">
                        {lvl.id}
                      </span>
                      <span className="text-sm font-bold text-white">
                        {lvl.name}
                      </span>
                      {lvl.isFinale && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                          FINALE
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-400">
                      <span className="flex items-center gap-0.5">
                        {[1, 2, 3].map((st) => (
                          <Star
                            key={st}
                            className={`h-3 w-3 ${
                              rec && rec.stars >= st
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-700"
                            }`}
                          />
                        ))}
                      </span>
                      <span>
                        Par: {lvl.parFlips} flips · {lvl.parTimeSec}s
                      </span>
                      {rec && (
                        <span className="font-mono text-emerald-300">
                          Best: {rec.bestTimeSec.toFixed(1)}s
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {hasGhost && unlocked && (
                      <button
                        type="button"
                        onClick={() => startCampaignLevel(lvl.id, true)}
                        title="Time Trial vs your saved ghost"
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <Timer className="h-3 w-3" />
                        <span>Ghost</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => startCampaignLevel(lvl.id, false)}
                      className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 text-xs font-black text-slate-950 hover:brightness-110 disabled:opacity-35"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Play</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
