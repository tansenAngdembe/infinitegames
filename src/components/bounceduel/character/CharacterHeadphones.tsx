"use client";

import React from "react";
import { BALL_RADIUS } from "@/lib/bounceduel/core";

interface CharacterHeadphonesProps {
  primaryColor: string;
  glowColor: string;
}

/**
 * Futuristic 3D headphones tightly contoured around the spherical robotic ball:
 * - Over-top sculpted metallic headband arch
 * - Left & right padded ear-cup housings with glowing team LED rings
 */
export function CharacterHeadphones({
  primaryColor,
  glowColor,
}: CharacterHeadphonesProps) {
  const cupX = BALL_RADIUS + 0.03;

  return (
    <group>
      {/* Over-top Metallic Headband Arch */}
      <mesh position={[0, 0.04, 0]} rotation={[0, 0, 0]} castShadow>
        <torusGeometry args={[BALL_RADIUS + 0.07, 0.048, 12, 32, Math.PI]} />
        <meshPhysicalMaterial
          color="#1E293B"
          metalness={0.78}
          roughness={0.22}
          clearcoat={0.6}
        />
      </mesh>
      {/* Colored Inner Cushion Strip under Headband */}
      <mesh position={[0, 0.03, 0]}>
        <torusGeometry args={[BALL_RADIUS + 0.038, 0.024, 8, 28, Math.PI * 0.86]} />
        <meshStandardMaterial
          color={primaryColor}
          emissive={glowColor}
          emissiveIntensity={0.4}
          roughness={0.35}
        />
      </mesh>

      {/* Left & Right Futuristic Ear Cups */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          position={[side * cupX, 0.04, 0]}
          rotation={[0, 0, side * Math.PI * 0.5]}
        >
          {/* Soft Dark Cushion Ring against Sphere */}
          <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.17, 0.045, 10, 22]} />
            <meshStandardMaterial color="#0F172A" roughness={0.72} metalness={0.15} />
          </mesh>
          {/* Metallic Outer Ear-Cup Shell */}
          <mesh position={[0, 0.055, 0]} castShadow>
            <cylinderGeometry args={[0.155, 0.195, 0.11, 20]} />
            <meshPhysicalMaterial
              color={primaryColor}
              metalness={0.68}
              roughness={0.2}
              clearcoat={0.85}
            />
          </mesh>
          {/* Dark Center Acoustic Cap */}
          <mesh position={[0, 0.112, 0]}>
            <cylinderGeometry args={[0.095, 0.11, 0.025, 18]} />
            <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.25} />
          </mesh>
          {/* Glowing Futuristic LED Ring */}
          <mesh position={[0, 0.105, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.125, 0.018, 8, 24]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
