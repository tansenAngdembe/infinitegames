"use client";

import React from "react";
import { Canvas } from "@react-three/fiber";
import { getCharacterDefinition } from "@/lib/lagstep/characters";
import type { LagstepMatchResultRow } from "@/lib/lagstep/protocol";
import { CharacterModel } from "@/components/chibi/CharacterModel";

export function LagstepPodium3D({ rankings }: { rankings: LagstepMatchResultRow[] }) {
  const top3 = rankings.slice(0, 3);
  // Layout: 2nd on left, 1st center tallest, 3rd on right
  const slots = [
    { row: top3[1], x: -1.6, h: 0.72, color: "#94A3B8", label: "2nd" },
    { row: top3[0], x: 0, h: 1.05, color: "#FACC15", label: "1st" },
    { row: top3[2], x: 1.6, h: 0.5, color: "#EA580C", label: "3rd" },
  ];

  return (
    <div className="h-56 w-full overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-[#172038] to-[#0B0F1A] sm:h-64">
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 2.3, 5.2], fov: 36 }}>
        <ambientLight intensity={0.75} />
        <directionalLight position={[-3, 5, 4]} intensity={1.9} color="#FFF7ED" />
        <directionalLight position={[3, 3, -3]} intensity={0.8} color="#32D9F5" />

        {slots.map((slot) => {
          if (!slot.row) return null;
          const charDef = getCharacterDefinition(slot.row.characterId);
          return (
            <group key={slot.row.playerId} position={[slot.x, -1.0, 0]}>
              <mesh position={[0, slot.h / 2, 0]}>
                <boxGeometry args={[1.15, slot.h, 1.15]} />
                <meshStandardMaterial color="#1E293B" roughness={0.6} />
              </mesh>
              <mesh position={[0, slot.h + 0.02, 0]}>
                <boxGeometry args={[1.18, 0.06, 1.18]} />
                <meshStandardMaterial color={slot.color} emissive={slot.color} emissiveIntensity={0.45} />
              </mesh>
              <group position={[0, slot.h + 0.05, 0]}>
                <CharacterModel characterDef={charDef} animMode="Victory" scale={0.82} />
              </group>
            </group>
          );
        })}
      </Canvas>
    </div>
  );
}
