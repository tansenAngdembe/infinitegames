"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BALL_RADIUS } from "@/lib/bounceduel/core";

interface CharacterEffectsProps {
  shieldHp: number;
  magnetTimer: number;
  bootsTimer: number;
  teamGlowColor: string;
  alive: boolean;
}

/**
 * Animated transparent energy shield, magnet flux ring, and turbo boots aura.
 */
export function CharacterEffects({
  shieldHp,
  magnetTimer,
  bootsTimer,
  teamGlowColor,
  alive,
}: CharacterEffectsProps) {
  const shieldWireRef = useRef<THREE.Mesh>(null);
  const shieldShellRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    if (shieldWireRef.current) {
      shieldWireRef.current.rotation.y += dt * 1.4;
      shieldWireRef.current.rotation.x += dt * 0.6;
    }
    if (shieldShellRef.current) {
      const pulse = 1 + Math.sin(t * 6) * 0.025;
      shieldShellRef.current.scale.setScalar(pulse);
    }
  });

  if (!alive) return null;

  return (
    <group>
      {/* Animated Transparent Energy Shield (matches Blue/Red/Team color) */}
      {shieldHp > 0 && (
        <group>
          <mesh ref={shieldShellRef}>
            <sphereGeometry args={[BALL_RADIUS + 0.26, 24, 18]} />
            <meshPhysicalMaterial
              color={teamGlowColor}
              emissive={teamGlowColor}
              emissiveIntensity={0.65}
              transparent
              opacity={0.18}
              roughness={0.08}
              depthWrite={false}
            />
          </mesh>
          <mesh ref={shieldWireRef}>
            <icosahedronGeometry args={[BALL_RADIUS + 0.28, 1]} />
            <meshBasicMaterial
              color={teamGlowColor}
              transparent
              opacity={0.48}
              wireframe
              depthWrite={false}
            />
          </mesh>
        </group>
      )}

      {/* Magnet Energy Ring */}
      {magnetTimer > 0 && (
        <mesh position={[0, -BALL_RADIUS + 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[BALL_RADIUS + 0.24, BALL_RADIUS + 0.38, 28]} />
          <meshBasicMaterial color="#C084FC" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Turbo Boots Speed Halo */}
      {bootsTimer > 0 && (
        <mesh position={[0, -BALL_RADIUS + 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[BALL_RADIUS + 0.12, BALL_RADIUS + 0.24, 28]} />
          <meshBasicMaterial color="#FDE047" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}
