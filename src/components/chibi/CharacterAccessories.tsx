"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ChibiCharacterConfig } from "./types";

interface CharacterAccessoriesProps {
  config: ChibiCharacterConfig;
  bowRef?: React.RefObject<THREE.Group | null>;
}

function createCatEarGeometry(scale: number, depth: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.14 * scale, 0);
  shape.quadraticCurveTo(-0.11 * scale, 0.16 * scale, 0, 0.27 * scale);
  shape.quadraticCurveTo(0.11 * scale, 0.16 * scale, 0.14 * scale, 0);
  shape.quadraticCurveTo(0, -0.04 * scale, -0.14 * scale, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025 * scale,
    bevelSize: 0.02 * scale,
    bevelSegments: 5,
    curveSegments: 20,
  });
  geo.center();
  return geo;
}

function createBowLobeGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.05, 0.085, 0.14, 0.09, 0.145, 0.01);
  shape.bezierCurveTo(0.15, -0.075, 0.055, -0.08, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.016,
    bevelSegments: 5,
    curveSegments: 20,
  });
  geo.translate(0, 0, -0.0225);
  return geo;
}

/**
 * Collectible chibi accessories:
 * - Two cute sculpted white cat ears with dark chocolate outer rims
 * - Red decorative bow hair ornament on the viewer's right temple with subtle embroidered accents
 */
export function CharacterAccessories({ config, bowRef }: CharacterAccessoriesProps) {
  const { outerEarGeo, innerEarGeo, bowLobeGeo } = useMemo(() => {
    return {
      outerEarGeo: createCatEarGeometry(1.0, 0.055),
      innerEarGeo: createCatEarGeometry(0.76, 0.042),
      bowLobeGeo: createBowLobeGeometry(),
    };
  }, []);

  useEffect(() => {
    return () => {
      outerEarGeo.dispose();
      innerEarGeo.dispose();
      bowLobeGeo.dispose();
    };
  }, [outerEarGeo, innerEarGeo, bowLobeGeo]);

  return (
    <group name="CharacterAccessories">
      {/* Left & Right Sculpted Cat Ears */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          position={[side * 0.31, 0.54, 0.02]}
          rotation={[0.08, side * -0.18, side * -0.34]}
        >
          {/* Dark Chocolate Outer Ear Shell */}
          <mesh geometry={outerEarGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color={config.earOuterColor}
              roughness={0.44}
              clearcoat={0.22}
              clearcoatRoughness={0.45}
            />
          </mesh>
          {/* Matte White Inner Cat Ear */}
          <mesh geometry={innerEarGeo} position={[0, -0.012, 0.022]} castShadow>
            <meshPhysicalMaterial
              color={config.earInnerColor}
              roughness={0.5}
              clearcoat={0.14}
              clearcoatRoughness={0.5}
            />
          </mesh>
        </group>
      ))}

      {/* Red Decorative Hair Bow on Viewer's Right (Character's Left Temple) */}
      <group
        ref={bowRef}
        position={[0.41, 0.14, 0.33]}
        rotation={[0.12, 0.52, -0.32]}
        scale={1.12}
      >
        {/* Right Bow Lobe */}
        <mesh geometry={bowLobeGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={config.bowColor}
            roughness={0.36}
            clearcoat={0.32}
            clearcoatRoughness={0.35}
          />
        </mesh>
        {/* Left Bow Lobe (mirrored) */}
        <mesh geometry={bowLobeGeo} scale={[-1, 1, 1]} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={config.bowColor}
            roughness={0.36}
            clearcoat={0.32}
            clearcoatRoughness={0.35}
          />
        </mesh>
        {/* Center Bow Knot */}
        <mesh scale={[0.9, 1.1, 0.95]} castShadow>
          <sphereGeometry args={[0.042, 16, 16]} />
          <meshPhysicalMaterial
            color={config.bowColor}
            roughness={0.34}
            clearcoat={0.35}
            clearcoatRoughness={0.3}
          />
        </mesh>
        {/* Subtle Dark Embroidered Loop Accents (matching reference bow detail) */}
        <mesh position={[-0.055, 0.004, 0.036]} rotation={[0, 0, 0.4]}>
          <torusGeometry args={[0.022, 0.0055, 8, 16, Math.PI * 1.45]} />
          <meshStandardMaterial color={config.bowAccentColor} roughness={0.5} />
        </mesh>
        <mesh position={[0.055, 0.004, 0.036]} rotation={[0, 0, -2.6]}>
          <torusGeometry args={[0.022, 0.0055, 8, 16, Math.PI * 1.45]} />
          <meshStandardMaterial color={config.bowAccentColor} roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}
