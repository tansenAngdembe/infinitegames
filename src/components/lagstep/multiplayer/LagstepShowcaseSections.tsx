"use client";

import React, { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  type CharacterDefinition,
  LAGSTEP_CHARACTERS,
} from "@/lib/lagstep/characters";
import { ARENA_METADATA, getMultiplayerArena } from "@/lib/lagstep/maps";
import { CharacterModel } from "@/components/chibi/CharacterModel";
import { CharacterShapeBadge } from "./CharacterTurntableGrid";
import type { LagstepMapId } from "@/lib/lagstep/protocol";

function ShowcaseTurntable({ character }: { character: CharacterDefinition }) {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.55;
    }
  });
  return (
    <group ref={groupRef} position={[0, -0.78, 0]}>
      <CharacterModel characterDef={character} animMode="ShyIdle" scale={0.96} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <ringGeometry args={[0.48, 0.55, 28]} />
        <meshBasicMaterial color={character.accentColor} transparent opacity={0.75} />
      </mesh>
    </group>
  );
}

/**
 * Displays all 5 playable unique characters with live rotating 3D models.
 */
export function Characters3DShowcase() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {LAGSTEP_CHARACTERS.map((char) => (
        <div
          key={char.id}
          className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
        >
          <div className="relative h-40 w-full overflow-hidden rounded-xl bg-gradient-to-b from-[#171F35] to-[#0B0F1A]">
            <Canvas
              dpr={[1, 1.5]}
              camera={{ position: [0, 0.36, 3.0], fov: 36 }}
              gl={{ antialias: true, alpha: true }}
            >
              <ambientLight intensity={0.78} />
              <directionalLight position={[-2, 3, 3]} intensity={1.85} color="#FFF7ED" />
              <directionalLight position={[2, 2, -2]} intensity={0.8} color={char.accentColor} />
              <ShowcaseTurntable character={char} />
            </Canvas>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CharacterShapeBadge shape={char.shapeIcon} color={char.accentColor} />
              <h3 className="text-sm font-bold text-[var(--text-primary)]">{char.name}</h3>
            </div>
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: char.accentColor }}
            />
          </div>
          <p className="mt-1 text-xs font-semibold text-cyan-400">{char.personality}</p>
          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
            {char.bio}
          </p>
        </div>
      ))}
    </div>
  );
}

/**
 * Generates an accurate top-down isometric SVG thumbnail for any Lagstep arena.
 */
function ArenaThumbnailSvg({ mapId }: { mapId: LagstepMapId }) {
  const arena = getMultiplayerArena(mapId, mapId === "random" ? 54321 : 104729);
  const halfW = arena.width / 2;
  const halfH = arena.height / 2;

  // Isometric projection helper into 320x180 SVG
  const iso = (x: number, z: number): [number, number] => {
    const nx = x / halfW; // -1..1
    const nz = z / halfH; // -1..1
    const sx = 160 + (nx - nz) * 66;
    const sy = 96 + (nx + nz) * 34;
    return [sx, sy];
  };

  const cNW = iso(-halfW, -halfH);
  const cNE = iso(halfW, -halfH);
  const cSE = iso(halfW, halfH);
  const cSW = iso(-halfW, halfH);

  const floorPts = `${cNW[0]},${cNW[1]} ${cNE[0]},${cNE[1]} ${cSE[0]},${cSE[1]} ${cSW[0]},${cSW[1]}`;
  const northWallPts = `${cNW[0]},${cNW[1]} ${cNE[0]},${cNE[1]} ${cNE[0]},${cNE[1] - 22} ${cNW[0]},${cNW[1] - 22}`;
  const westWallPts = `${cSW[0]},${cSW[1]} ${cNW[0]},${cNW[1]} ${cNW[0]},${cNW[1] - 22} ${cSW[0]},${cSW[1] - 22}`;
  const [ex, ey] = iso(arena.exit.x, -halfH);
  const [kx, ky] = iso(arena.keyPos.x, arena.keyPos.z);

  return (
    <svg
      viewBox="0 0 320 180"
      role="img"
      aria-label={`${arena.name} isometric arena thumbnail`}
      className="h-full w-full"
    >
      <rect width="320" height="180" fill="#0B0F1A" />

      {/* Back Walls */}
      <polygon points={westWallPts} fill="#182038" stroke="#29365A" strokeWidth="1" />
      <polygon points={northWallPts} fill="#1C243D" stroke="#2E3B61" strokeWidth="1" />

      {/* Floor Diamond */}
      <polygon points={floorPts} fill="#141A2E" stroke="#253152" strokeWidth="1.5" />

      {/* Subtle Isometric Grid Lines */}
      {[-0.5, 0, 0.5].map((f) => {
        const a1 = iso(f * halfW, -halfH);
        const a2 = iso(f * halfW, halfH);
        const b1 = iso(-halfW, f * halfH);
        const b2 = iso(halfW, f * halfH);
        return (
          <g key={f} stroke="#253152" strokeWidth="0.8" opacity="0.7">
            <line x1={a1[0]} y1={a1[1]} x2={a2[0]} y2={a2[1]} />
            <line x1={b1[0]} y1={b1[1]} x2={b2[0]} y2={b2[1]} />
          </g>
        );
      })}

      {/* Exit Door on Back Wall */}
      <rect x={ex - 7} y={ey - 16} width="14" height="14" rx="2" fill="#22D39A" stroke="#6EE7B7" strokeWidth="1.2" />

      {/* Pillars & Crates */}
      {arena.walls.map((w) => {
        const [wx, wy] = iso(w.x, w.z);
        return (
          <g key={w.id}>
            <rect x={wx - 5} y={wy - 12} width="10" height="14" rx="1.5" fill="#232E4D" stroke="#3B4D7A" strokeWidth="1" />
          </g>
        );
      })}

      {/* Trap Pads */}
      {arena.trapPads.map((tp) => {
        const [tx, ty] = iso(tp.x, tp.z);
        return (
          <ellipse
            key={tp.id}
            cx={tx}
            cy={ty}
            rx="7"
            ry="3.8"
            fill={tp.boostKind === "laser" ? "#FB7185" : "#F59E0B"}
            opacity="0.8"
          />
        );
      })}

      {/* Lasers */}
      {arena.lasers.map((l, idx) => {
        const [x1, y1] = iso(l.x1, l.z1);
        const [x2, y2] = iso(l.x2, l.z2);
        return (
          <line
            key={l.id}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#FF3B4E"
            strokeWidth={idx === 0 ? "2.6" : "1.8"}
            strokeDasharray={idx === 1 ? "4 3" : undefined}
            strokeLinecap="round"
          />
        );
      })}

      {/* Spinning Blades */}
      {arena.blades.map((b) => {
        const [bx, by] = iso(b.x, b.z);
        return (
          <ellipse key={b.id} cx={bx} cy={by} rx="8" ry="4.5" fill="#CBD5E1" stroke="#475569" strokeWidth="1.2" />
        );
      })}

      {/* Gold Key */}
      <g transform={`translate(${kx}, ${ky - 4})`}>
        <circle cx="0" cy="0" r="4.5" fill="none" stroke="#FACC15" strokeWidth="2.2" />
        <line x1="4" y1="0" x2="11" y2="0" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" />
      </g>

      {/* 4 Symmetric Spawn Pads */}
      {arena.spawns.map((sp, i) => {
        const [sx, sy] = iso(sp.x, sp.z);
        return (
          <ellipse key={i} cx={sx} cy={sy} rx="4.5" ry="2.5" fill="none" stroke="#32D9F5" strokeWidth="1.2" opacity="0.85" />
        );
      })}

      {mapId === "random" && (
        <text
          x="160"
          y="22"
          textAnchor="middle"
          fill="#32D9F5"
          fontSize="11"
          fontWeight="700"
          letterSpacing="1.5"
        >
          SEEDED RANDOM ARENA
        </text>
      )}
    </svg>
  );
}

/**
 * Displays all 4 Last Runner Standing arenas with custom isometric thumbnails.
 */
export function ArenasThumbnailGrid() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {ARENA_METADATA.map((arena) => (
        <article
          key={arena.id}
          className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]"
        >
          <div className="aspect-[16/9] w-full overflow-hidden border-b border-[var(--border)] bg-[#0B0F1A]">
            <ArenaThumbnailSvg mapId={arena.id} />
          </div>
          <div className="flex flex-1 flex-col p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">{arena.name}</h3>
              <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                {arena.sizeLabel}
              </span>
            </div>
            <p className="mt-1 text-[11px] font-semibold text-amber-400">{arena.difficulty}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {arena.description}
            </p>
          </div>
        </article>
      ))}
    </div>
  );
}
