"use client";

import React from "react";
import { BALL_RADIUS } from "@/lib/bounceduel/core";

interface CharacterArmorProps {
  primaryColor: string;
  glowColor: string;
}

/**
 * Futuristic spherical armor plating, glowing LED seams, and rear thruster
 * core that hug the metallic ball body without breaking its round silhouette.
 */
export function CharacterArmor({ primaryColor, glowColor }: CharacterArmorProps) {
  return (
    <group>
      {/* Subtle Equatorial Metallic Panel Seam Ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BALL_RADIUS + 0.006, 0.012, 8, 36]} />
        <meshStandardMaterial color="#0F172A" metalness={0.85} roughness={0.3} />
      </mesh>

      {/* Top Crown Armor Plate + Glowing LED Crest */}
      <mesh position={[0, BALL_RADIUS * 0.84, 0.14]} rotation={[-0.25, 0, 0]} castShadow>
        <boxGeometry args={[0.26, 0.06, 0.22]} />
        <meshPhysicalMaterial
          color={primaryColor}
          metalness={0.72}
          roughness={0.2}
          clearcoat={0.75}
        />
      </mesh>
      <mesh position={[0, BALL_RADIUS * 0.89, 0.18]} rotation={[-0.25, 0, 0]}>
        <boxGeometry args={[0.14, 0.02, 0.04]} />
        <meshStandardMaterial color={glowColor} emissive={glowColor} emissiveIntensity={1.8} />
      </mesh>

      {/* Lower Chin Guard Bumper Plate */}
      <mesh position={[0, -BALL_RADIUS * 0.62, BALL_RADIUS * 0.68]} rotation={[0.65, 0, 0]}>
        <boxGeometry args={[0.32, 0.075, 0.08]} />
        <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.28} />
      </mesh>

      {/* Rear Energy Core / Thruster Ring (Polished Back View!) */}
      <group position={[0, 0, -BALL_RADIUS * 0.96]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.2, 0.23, 0.08, 18]} />
          <meshStandardMaterial color="#1E293B" metalness={0.82} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0, -0.045]}>
          <torusGeometry args={[0.14, 0.022, 8, 22]} />
          <meshStandardMaterial color={glowColor} emissive={glowColor} emissiveIntensity={1.65} />
        </mesh>
        <mesh position={[0, 0, -0.04]}>
          <circleGeometry args={[0.1, 16]} />
          <meshStandardMaterial color={glowColor} emissive={glowColor} emissiveIntensity={0.9} />
        </mesh>
      </group>
    </group>
  );
}
