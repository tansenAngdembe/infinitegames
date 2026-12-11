"use client";

import React, { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Check, Lock } from "lucide-react";
import {
  type CharacterDefinition,
  LAGSTEP_CHARACTERS,
  type LagstepCharacterId,
} from "@/lib/lagstep/characters";
import { CharacterModel } from "@/components/chibi/CharacterModel";

function RotatingTurntable({
  character,
  selected,
}: {
  character: CharacterDefinition;
  selected: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * (selected ? 0.95 : 0.45);
    }
  });
  return (
    <group ref={groupRef} position={[0, -0.78, 0]}>
      <CharacterModel
        characterDef={character}
        animMode={selected ? "Victory" : "ShyIdle"}
        scale={0.95}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <ringGeometry args={[0.5, 0.56, 28]} />
        <meshBasicMaterial color={character.accentColor} transparent opacity={selected ? 0.9 : 0.35} />
      </mesh>
    </group>
  );
}

export function CharacterShapeBadge({
  shape,
  color,
}: {
  shape: CharacterDefinition["shapeIcon"];
  color: string;
}) {
  const symbol =
    shape === "diamond"
      ? "◆"
      : shape === "snowflake"
        ? "❄"
        : shape === "triangle"
          ? "▲"
          : shape === "bolt"
            ? "⚡"
            : "☾";
  return (
    <span
      className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-slate-950"
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      {symbol}
    </span>
  );
}

interface CharacterTurntableGridProps {
  myPlayerId: string;
  myCharacterId: LagstepCharacterId | null;
  characterLocks: Partial<Record<LagstepCharacterId, string>>;
  ownerNames: Record<string, string>;
  disabled?: boolean;
  colorblindMode?: boolean;
  onSelect: (id: LagstepCharacterId) => void;
}

export function CharacterTurntableGrid({
  myPlayerId,
  myCharacterId,
  characterLocks,
  ownerNames,
  disabled = false,
  colorblindMode = false,
  onSelect,
}: CharacterTurntableGridProps) {
  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
      role="radiogroup"
      aria-label="Choose your unique Lagstep character"
    >
      {LAGSTEP_CHARACTERS.map((char) => {
        const ownerId = characterLocks[char.id];
        const isMine = myCharacterId === char.id || ownerId === myPlayerId;
        const isTakenByOther = Boolean(ownerId && ownerId !== myPlayerId);
        const ownerName = ownerId ? ownerNames[ownerId] ?? "Player" : null;
        const accent = colorblindMode ? char.colorblindAccent : char.accentColor;

        return (
          <button
            key={char.id}
            type="button"
            role="radio"
            aria-checked={isMine}
            disabled={disabled || isTakenByOther}
            onClick={() => onSelect(char.id)}
            className={`group relative flex flex-col overflow-hidden rounded-2xl border p-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              isMine
                ? "border-cyan-400 bg-cyan-500/15 shadow-[0_0_20px_rgba(50,217,245,0.25)]"
                : isTakenByOther
                  ? "cursor-not-allowed border-white/10 bg-slate-900/60 opacity-55"
                  : "border-white/15 bg-[#121A30] hover:border-cyan-400/50 hover:bg-[#16203A]"
            }`}
          >
            {/* Status Badge */}
            <div className="mb-1 flex items-center justify-between gap-1">
              <CharacterShapeBadge shape={char.shapeIcon} color={accent} />
              {isMine ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-cyan-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                  <Check className="h-3 w-3" /> Selected
                </span>
              ) : isTakenByOther ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                  <Lock className="h-2.5 w-2.5" /> {ownerName}
                </span>
              ) : (
                <span className="text-[10px] font-medium text-slate-400">Available</span>
              )}
            </div>

            {/* Rotating 3D Turntable */}
            <div className="relative h-32 w-full overflow-hidden rounded-xl bg-gradient-to-b from-[#171F35] to-[#0B0F1A]">
              <Canvas
                dpr={[1, 1.5]}
                camera={{ position: [0, 0.35, 3.0], fov: 36 }}
                gl={{ antialias: true, alpha: true }}
              >
                <ambientLight intensity={0.75} />
                <directionalLight position={[-2, 3, 3]} intensity={1.8} color="#FFF7ED" />
                <directionalLight position={[2, 2, -2]} intensity={0.7} color={accent} />
                <RotatingTurntable character={char} selected={isMine} />
              </Canvas>
            </div>

            <div className="mt-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">{char.name}</span>
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: accent }}
                />
              </div>
              <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                {char.personality}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
