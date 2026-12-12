"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { BallExpression } from "@/lib/bounceduel/characters";
import { BALL_RADIUS } from "@/lib/bounceduel/core";

interface CharacterFaceProps {
  expression: BallExpression;
  glowColor: string;
  reducedMotion: boolean;
}

/**
 * Real 3D sculpted robotic ball face:
 * - Recessed dark visor bezel hugging the front hemisphere
 * - Separate 3D glossy eye domes + dark 3D pupils + glowing catchlights
 * - Articulated 3D beveled eyebrows that animate smoothly per expression
 * - Subtle 3D curved LED mouth/visor bar
 */
export function CharacterFace({
  expression,
  glowColor,
  reducedMotion,
}: CharacterFaceProps) {
  const leftEyeRef = useRef<THREE.Group>(null);
  const rightEyeRef = useRef<THREE.Group>(null);
  const leftBrowRef = useRef<THREE.Mesh>(null);
  const rightBrowRef = useRef<THREE.Mesh>(null);
  const mouthRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    const lerp = reducedMotion ? 1 : 1 - Math.exp(-16 * dt);

    // Periodic blink every ~3.4s
    const bc = t % 3.4;
    const blinkY =
      expression === "dead" || expression === "dizzy"
        ? 0.16
        : expression === "sleepy"
          ? 0.32
          : expression === "hurt"
            ? 0.25
            : bc > 3.25
              ? Math.max(0.1, Math.abs(Math.cos(((bc - 3.25) / 0.15) * Math.PI)))
              : 1;

    const eyeScaleX = expression === "scared" ? 1.18 : 1;
    if (leftEyeRef.current) {
      leftEyeRef.current.scale.x = THREE.MathUtils.lerp(leftEyeRef.current.scale.x, eyeScaleX, lerp);
      leftEyeRef.current.scale.y = THREE.MathUtils.lerp(leftEyeRef.current.scale.y, blinkY, lerp);
    }
    if (rightEyeRef.current) {
      rightEyeRef.current.scale.x = THREE.MathUtils.lerp(rightEyeRef.current.scale.x, eyeScaleX, lerp);
      rightEyeRef.current.scale.y = THREE.MathUtils.lerp(rightEyeRef.current.scale.y, blinkY, lerp);
    }

    // Brow tilt & height per expression
    let lBrowZ = -0.26; // default focused/angry V-angle
    let rBrowZ = 0.26;
    let browY = 0.22;

    if (expression === "worried" || expression === "scared") {
      lBrowZ = 0.28;
      rBrowZ = -0.28;
      browY = 0.24;
    } else if (expression === "angry") {
      lBrowZ = -0.38;
      rBrowZ = 0.38;
      browY = 0.195;
    } else if (expression === "smug" || expression === "cool") {
      lBrowZ = -0.14;
      rBrowZ = 0.26;
      browY = 0.225;
    } else if (expression === "winning") {
      lBrowZ = 0.12;
      rBrowZ = -0.12;
      browY = 0.25;
    } else if (expression === "hurt" || expression === "dizzy" || expression === "dead") {
      lBrowZ = 0.35;
      rBrowZ = -0.35;
      browY = 0.21;
    }

    if (leftBrowRef.current) {
      leftBrowRef.current.rotation.z = THREE.MathUtils.lerp(leftBrowRef.current.rotation.z, lBrowZ, lerp);
      leftBrowRef.current.position.y = THREE.MathUtils.lerp(leftBrowRef.current.position.y, browY, lerp);
    }
    if (rightBrowRef.current) {
      rightBrowRef.current.rotation.z = THREE.MathUtils.lerp(rightBrowRef.current.rotation.z, rBrowZ, lerp);
      rightBrowRef.current.position.y = THREE.MathUtils.lerp(rightBrowRef.current.position.y, browY, lerp);
    }

    if (mouthRef.current) {
      const targetScaleX =
        expression === "winning" ? 1.25 : expression === "scared" ? 0.55 : 1;
      const targetScaleY =
        expression === "scared" || expression === "hurt" ? 1.7 : expression === "winning" ? 1.3 : 1;
      mouthRef.current.scale.x = THREE.MathUtils.lerp(mouthRef.current.scale.x, targetScaleX, lerp);
      mouthRef.current.scale.y = THREE.MathUtils.lerp(mouthRef.current.scale.y, targetScaleY, lerp);
    }
  });

  const zFace = BALL_RADIUS * 0.88;

  return (
    <group position={[0, 0.03, 0]}>
      {/* Dark Recessed Visor Socket Plate */}
      <mesh position={[0, 0.04, zFace - 0.05]} scale={[1.18, 0.72, 0.42]}>
        <sphereGeometry args={[0.32, 20, 14]} />
        <meshStandardMaterial color="#090D16" roughness={0.25} metalness={0.7} />
      </mesh>

      {/* Left & Right 3D Expressive Eyes */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={side === -1 ? leftEyeRef : rightEyeRef}
          position={[side * 0.165, 0.07, zFace]}
          rotation={[0, side * 0.24, 0]}
        >
          {/* Glossy White Sclera Dome */}
          <mesh scale={[1, 1.12, 0.65]}>
            <sphereGeometry args={[0.115, 20, 16]} />
            <meshPhysicalMaterial
              color="#F8FAFC"
              emissive="#E2E8F0"
              emissiveIntensity={0.22}
              roughness={0.1}
              clearcoat={1}
            />
          </mesh>
          {/* Glowing Colored Iris Ring */}
          <mesh position={[0, 0, 0.052]} scale={[1, 1, 0.45]}>
            <sphereGeometry args={[0.068, 16, 12]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={0.85}
              roughness={0.2}
            />
          </mesh>
          {/* Deep Dark Pupil */}
          <mesh position={[0, 0, 0.07]} scale={[1, 1, 0.4]}>
            <sphereGeometry args={[0.044, 14, 12]} />
            <meshStandardMaterial color="#050811" roughness={0.1} />
          </mesh>
          {/* Specular Eye Catchlight */}
          <mesh position={[-0.022, 0.028, 0.085]}>
            <sphereGeometry args={[0.017, 8, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </group>
      ))}

      {/* 3D Animated Beveled Eyebrows */}
      <mesh
        ref={leftBrowRef}
        position={[-0.17, 0.22, zFace + 0.04]}
        rotation={[0, -0.22, -0.26]}
        castShadow
      >
        <boxGeometry args={[0.21, 0.052, 0.065]} />
        <meshStandardMaterial color="#0F172A" metalness={0.65} roughness={0.25} />
      </mesh>
      <mesh
        ref={rightBrowRef}
        position={[0.17, 0.22, zFace + 0.04]}
        rotation={[0, 0.22, 0.26]}
        castShadow
      >
        <boxGeometry args={[0.21, 0.052, 0.065]} />
        <meshStandardMaterial color="#0F172A" metalness={0.65} roughness={0.25} />
      </mesh>

      {/* 3D Glowing Mouth / Vocoder Bar */}
      <mesh ref={mouthRef} position={[0, -0.11, zFace + 0.015]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.022, 0.13, 6, 12]} />
        <meshStandardMaterial
          color="#0F172A"
          emissive={glowColor}
          emissiveIntensity={expression === "hurt" || expression === "dead" ? 0.15 : 0.75}
          roughness={0.25}
        />
      </mesh>
    </group>
  );
}
