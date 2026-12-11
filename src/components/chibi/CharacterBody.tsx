"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ChibiCharacterConfig } from "./types";

interface CharacterBodyProps {
  config: ChibiCharacterConfig;
  leftArmRef?: React.RefObject<THREE.Group | null>;
  rightArmRef?: React.RefObject<THREE.Group | null>;
  leftLegRef?: React.RefObject<THREE.Group | null>;
  rightLegRef?: React.RefObject<THREE.Group | null>;
}

/**
 * Compact chibi formal suit body (~42% of total height):
 * - Neck, crisp white shirt V-front & sleek black necktie
 * - Matte black tailored jacket with sculpted lapels & collar
 * - Short rounded arms with white cuffs & peach vinyl hands
 * - Short black formal trousers, tiny ankles & smooth black shoes
 */
export function CharacterBody({
  config,
  leftArmRef,
  rightArmRef,
  leftLegRef,
  rightLegRef,
}: CharacterBodyProps) {
  const jacketGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.01, -0.22),
      new THREE.Vector2(0.22, -0.21),
      new THREE.Vector2(0.235, -0.06),
      new THREE.Vector2(0.215, 0.14),
      new THREE.Vector2(0.17, 0.24),
      new THREE.Vector2(0.08, 0.26),
      new THREE.Vector2(0.01, 0.26),
    ];
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.scale(1.06, 1.0, 0.78);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      jacketGeo.dispose();
    };
  }, [jacketGeo]);

  return (
    <group name="CharacterBody">
      {/* Neck */}
      <mesh position={[0, 0.56, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.088, 0.1, 18]} />
        <meshPhysicalMaterial color={config.skinColor} roughness={0.52} clearcoat={0.1} />
      </mesh>

      {/* Main Tailored Matte Black Formal Jacket */}
      <group position={[0, 0.34, 0]}>
        <mesh geometry={jacketGeo} castShadow receiveShadow>
          <meshStandardMaterial color={config.jacketColor} roughness={0.82} metalness={0.05} />
        </mesh>

        {/* White Dress Shirt V-Front */}
        <mesh position={[0, 0.1, 0.15]} rotation={[0.16, 0, 0]}>
          <coneGeometry args={[0.085, 0.24, 3]} />
          <meshStandardMaterial color={config.shirtColor} roughness={0.65} />
        </mesh>

        {/* Sleek Black Necktie */}
        <mesh position={[0, 0.15, 0.175]}>
          <sphereGeometry args={[0.026, 12, 12]} />
          <meshStandardMaterial color={config.tieColor} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.065, 0.18]} rotation={[0.08, 0, 0]}>
          <boxGeometry args={[0.032, 0.16, 0.018]} />
          <meshStandardMaterial color={config.tieColor} roughness={0.55} />
        </mesh>

        {/* Sculpted Jacket Lapels (Left & Right) */}
        {([-1, 1] as const).map((side) => (
          <mesh
            key={side}
            position={[side * 0.075, 0.1, 0.155]}
            rotation={[0.1, side * -0.18, side * 0.32]}
            castShadow
          >
            <boxGeometry args={[0.065, 0.23, 0.032]} />
            <meshStandardMaterial color={config.jacketColor} roughness={0.78} metalness={0.06} />
          </mesh>
        ))}

        {/* Jacket Collar Rim */}
        <mesh position={[0, 0.21, -0.01]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.115, 0.028, 10, 20, Math.PI * 1.4]} />
          <meshStandardMaterial color={config.jacketColor} roughness={0.8} />
        </mesh>
      </group>

      {/* Left Arm (Character's Right / Viewer's Left) */}
      <group ref={leftArmRef} position={[-0.22, 0.48, 0.01]}>
        <mesh position={[-0.03, -0.11, 0]} castShadow receiveShadow>
          <capsuleGeometry args={[0.062, 0.14, 10, 16]} />
          <meshStandardMaterial color={config.jacketColor} roughness={0.82} />
        </mesh>
        {/* Crisp White Shirt Cuff */}
        <mesh position={[-0.03, -0.2, 0]}>
          <cylinderGeometry args={[0.056, 0.054, 0.028, 16]} />
          <meshStandardMaterial color={config.shirtColor} roughness={0.65} />
        </mesh>
        {/* Cute Rounded Peach Vinyl Hand */}
        <mesh position={[-0.03, -0.245, 0.01]} castShadow>
          <sphereGeometry args={[0.056, 16, 16]} />
          <meshPhysicalMaterial color={config.skinColor} roughness={0.5} clearcoat={0.14} />
        </mesh>
      </group>

      {/* Right Arm (Character's Left / Viewer's Right) */}
      <group ref={rightArmRef} position={[0.22, 0.48, 0.01]}>
        <mesh position={[0.03, -0.11, 0]} castShadow receiveShadow>
          <capsuleGeometry args={[0.062, 0.14, 10, 16]} />
          <meshStandardMaterial color={config.jacketColor} roughness={0.82} />
        </mesh>
        {/* Crisp White Shirt Cuff */}
        <mesh position={[0.03, -0.2, 0]}>
          <cylinderGeometry args={[0.056, 0.054, 0.028, 16]} />
          <meshStandardMaterial color={config.shirtColor} roughness={0.65} />
        </mesh>
        {/* Cute Rounded Peach Vinyl Hand */}
        <mesh position={[0.03, -0.245, 0.01]} castShadow>
          <sphereGeometry args={[0.056, 16, 16]} />
          <meshPhysicalMaterial color={config.skinColor} roughness={0.5} clearcoat={0.14} />
        </mesh>
      </group>

      {/* Left & Right Formal Trousers + Tiny Ankles + Black Shoes */}
      {([-1, 1] as const).map((side) => {
        const ref = side === -1 ? leftLegRef : rightLegRef;
        return (
          <group key={side} ref={ref} position={[side * 0.095, 0.16, 0]}>
            {/* Short Tailored Trouser Leg */}
            <mesh position={[0, -0.05, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.072, 0.064, 0.18, 18]} />
              <meshStandardMaterial color={config.trouserColor} roughness={0.84} />
            </mesh>
            {/* Cute Tiny Skin Ankle */}
            <mesh position={[0, -0.145, 0]}>
              <cylinderGeometry args={[0.046, 0.044, 0.045, 14]} />
              <meshPhysicalMaterial color={config.skinColor} roughness={0.52} clearcoat={0.1} />
            </mesh>
            {/* Smooth Rounded Black Shoe */}
            <mesh position={[0, -0.18, 0.022]} scale={[1.0, 0.68, 1.38]} castShadow receiveShadow>
              <sphereGeometry args={[0.058, 18, 14]} />
              <meshPhysicalMaterial
                color={config.shoeColor}
                roughness={0.34}
                metalness={0.1}
                clearcoat={0.35}
                clearcoatRoughness={0.3}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
