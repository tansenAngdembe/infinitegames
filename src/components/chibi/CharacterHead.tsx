"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ChibiCharacterConfig } from "./types";

interface CharacterHeadProps {
  config: ChibiCharacterConfig;
}

/**
 * Sculpted chibi anime vinyl head:
 * Uses a custom LatheGeometry profile for soft chubby lower cheeks and a smooth rounded cranium,
 * plus sculpted rounded side ears with inner ear hollows.
 */
export function CharacterHead({ config }: CharacterHeadProps) {
  const headGeo = useMemo(() => {
    // Profile from chin (bottom) to crown (top) — wider, fuller cheeks, soft chibi chin
    const pts: THREE.Vector2[] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; // 0 = bottom, 1 = top
      const angle = (t - 0.5) * Math.PI; // -pi/2 .. +pi/2
      const y = Math.sin(angle) * 0.46;
      // Add subtle cheek fullness around lower-middle (t ~ 0.30..0.46)
      const cheekBoost = Math.exp(-Math.pow((t - 0.36) / 0.16, 2)) * 0.055;
      const chinTaper = t < 0.14 ? (1 - t / 0.14) * -0.02 : 0;
      const r = Math.max(0.001, Math.cos(angle) * 0.49 + cheekBoost + chinTaper);
      pts.push(new THREE.Vector2(r, y));
    }
    const geo = new THREE.LatheGeometry(pts, 44);
    geo.scale(1.03, 0.96, 0.96);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      headGeo.dispose();
    };
  }, [headGeo]);

  return (
    <group name="CharacterHead">
      {/* Main Sculpted Vinyl Head */}
      <mesh geometry={headGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={config.skinColor}
          roughness={0.52}
          metalness={0.0}
          clearcoat={0.14}
          clearcoatRoughness={0.55}
          sheen={0.35}
          sheenRoughness={0.65}
          sheenColor="#FFE4D6"
        />
      </mesh>

      {/* Left & Right Sculpted Ears */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          position={[side * 0.48, -0.08, -0.02]}
          rotation={[0, side * 0.22, side * -0.18]}
        >
          <mesh scale={[0.58, 0.85, 0.55]} castShadow receiveShadow>
            <sphereGeometry args={[0.14, 20, 20]} />
            <meshPhysicalMaterial
              color={config.skinColor}
              roughness={0.54}
              clearcoat={0.12}
              clearcoatRoughness={0.55}
            />
          </mesh>
          {/* Soft Peach Inner Ear Dimple */}
          <mesh position={[side * 0.015, -0.01, 0.045]} scale={[0.42, 0.58, 0.32]}>
            <sphereGeometry args={[0.1, 16, 16]} />
            <meshStandardMaterial color={config.blushColor} roughness={0.65} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
