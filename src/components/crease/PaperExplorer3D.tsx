"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { CreaseCharacterDef } from "@/lib/crease/characters";

export type PaperExplorerAnim = "idle" | "walk" | "jump" | "carried" | "victory";

interface PaperExplorer3DProps {
  character: CreaseCharacterDef;
  anim?: PaperExplorerAnim;
  scale?: number;
}

/**
 * Stylized flat-shaded cardboard-cutout human paper-craft explorer:
 * Clear human silhouette (head, torso, arms, hands, legs, boots, scarf/hat)
 * with slightly thick paperboard depth, blinking eyes, and smooth animations.
 */
export function PaperExplorer3D({
  character,
  anim = "idle",
  scale = 1,
}: PaperExplorer3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);
  const idleTimerRef = useRef(0);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    const lerp = Math.min(1, dt * 12);

    if (anim === "idle") idleTimerRef.current += dt;
    else idleTimerRef.current = 0;

    // Blink every 3.5s
    const bc = t % 3.5;
    const blinkY = bc > 3.35 ? Math.max(0.1, Math.abs(Math.cos(((bc - 3.35) / 0.15) * Math.PI))) : 1;
    if (eyesRef.current) eyesRef.current.scale.y = blinkY;

    let bodyY = Math.sin(t * 2.8) * 0.02;
    let bodyRotZ = 0;
    let lArmX = 0;
    let rArmX = 0;
    let lLegX = 0;
    let rLegX = 0;
    let headRotY = Math.sin(t * 1.1) * 0.12;

    if (anim === "walk") {
      const s = Math.sin(t * 12);
      bodyY = Math.abs(Math.cos(t * 12)) * 0.05;
      lLegX = s * 0.65;
      rLegX = -s * 0.65;
      lArmX = -s * 0.55;
      rArmX = s * 0.55;
      headRotY = 0;
    } else if (anim === "jump") {
      bodyY = 0.24;
      lArmX = -1.2;
      rArmX = -1.2;
      lLegX = 0.3;
      rLegX = -0.25;
    } else if (anim === "carried") {
      bodyY = 0.08;
      bodyRotZ = Math.sin(t * 18) * 0.12;
      lArmX = -2.3 + Math.sin(t * 16) * 0.25;
      rArmX = -2.3 - Math.sin(t * 16) * 0.25;
    } else if (anim === "victory") {
      bodyY = Math.abs(Math.sin(t * 7.5)) * 0.22;
      lArmX = -2.5;
      rArmX = -2.5;
      headRotY = Math.sin(t * 4) * 0.2;
    } else if (idleTimerRef.current > 15) {
      // Impatient watch-check after 15s idle!
      lArmX = -0.95;
      headRotY = -0.35;
    }

    if (rootRef.current) {
      rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, bodyY, lerp);
      rootRef.current.rotation.z = THREE.MathUtils.lerp(rootRef.current.rotation.z, bodyRotZ, lerp);
    }
    if (headRef.current) {
      headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, headRotY, lerp);
    }
    if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, lArmX, lerp);
    if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, rArmX, lerp);
    if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, lLegX, lerp);
    if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, rLegX, lerp);
  });

  // Slightly thick cardboard-cutout depth (0.12 - 0.18) with flatShading for authentic papercraft look
  return (
    <group scale={scale}>
      <group ref={rootRef}>
        {/* Legs & Boots */}
        {([-1, 1] as const).map((side) => (
          <group
            key={side}
            ref={side === -1 ? leftLegRef : rightLegRef}
            position={[side * 0.1, 0.28, 0]}
          >
            <mesh position={[0, -0.1, 0]} castShadow>
              <boxGeometry args={[0.11, 0.22, 0.11]} />
              <meshStandardMaterial color={character.trouserColor} roughness={0.85} flatShading />
            </mesh>
            <mesh position={[0, -0.22, 0.03]} castShadow>
              <boxGeometry args={[0.12, 0.09, 0.17]} />
              <meshStandardMaterial color={character.bootColor} roughness={0.78} flatShading />
            </mesh>
          </group>
        ))}

        {/* Torso / Jacket */}
        <mesh position={[0, 0.48, 0]} castShadow>
          <boxGeometry args={[0.34, 0.34, 0.16]} />
          <meshStandardMaterial color={character.jacketColor} roughness={0.82} flatShading />
        </mesh>

        {/* Paper Scarf / Collar Accent */}
        <mesh position={[0, 0.64, 0.01]} castShadow>
          <boxGeometry args={[0.36, 0.08, 0.18]} />
          <meshStandardMaterial color={character.scarfOrAccent} roughness={0.8} flatShading />
        </mesh>

        {/* Articulated Paper Arms & Hands */}
        {([-1, 1] as const).map((side) => (
          <group
            key={side}
            ref={side === -1 ? leftArmRef : rightArmRef}
            position={[side * 0.22, 0.58, 0]}
          >
            <mesh position={[0, -0.11, 0]} castShadow>
              <boxGeometry args={[0.09, 0.22, 0.1]} />
              <meshStandardMaterial color={character.jacketColor} roughness={0.82} flatShading />
            </mesh>
            <mesh position={[0, -0.23, 0]}>
              <boxGeometry args={[0.08, 0.08, 0.08]} />
              <meshStandardMaterial color={character.skinColor} roughness={0.8} flatShading />
            </mesh>
          </group>
        ))}

        {/* Head, Hair/Hat & Blinking Eyes */}
        <group ref={headRef} position={[0, 0.84, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.3, 0.28, 0.22]} />
            <meshStandardMaterial color={character.skinColor} roughness={0.82} flatShading />
          </mesh>
          {/* Hair / Hat */}
          <mesh position={[0, 0.13, -0.01]} castShadow>
            <boxGeometry args={[0.33, 0.11, 0.25]} />
            <meshStandardMaterial
              color={
                character.hatStyle === "beanie"
                  ? character.scarfOrAccent
                  : character.hatStyle === "rain_hood" || character.hatStyle === "hoodie"
                    ? character.jacketColor
                    : character.hairColor
              }
              roughness={0.85}
              flatShading
            />
          </mesh>
          {/* Expressive Blinking Eyes */}
          <group ref={eyesRef} position={[0, 0.0, 0.115]}>
            <mesh position={[-0.065, 0, 0]}>
              <boxGeometry args={[0.045, 0.065, 0.015]} />
              <meshBasicMaterial color="#0F172A" />
            </mesh>
            <mesh position={[0.065, 0, 0]}>
              <boxGeometry args={[0.045, 0.065, 0.015]} />
              <meshBasicMaterial color="#0F172A" />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
