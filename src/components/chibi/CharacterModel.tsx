"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CharacterHead } from "./CharacterHead";
import { CharacterFace } from "./CharacterFace";
import { CharacterHair } from "./CharacterHair";
import { CharacterAccessories } from "./CharacterAccessories";
import { CharacterBody } from "./CharacterBody";
import { evaluateChibiPose } from "./CharacterAnimation";
import {
  type ChibiAnimMode,
  type ChibiCharacterConfig,
  DEFAULT_CHIBI_CONFIG,
} from "./types";
import type { CharacterDefinition } from "@/lib/lagstep/characters";

interface CharacterModelProps {
  config?: ChibiCharacterConfig;
  characterDef?: CharacterDefinition;
  animMode?: ChibiAnimMode;
  /** Optional ref for high-frequency game loops (Lagstep) without React re-renders */
  animModeRef?: React.MutableRefObject<ChibiAnimMode>;
  scale?: number;
}

function VariantHeadgear({ def }: { def: CharacterDefinition }) {
  if (def.headgear === "beanie") {
    return (
      <group position={[0, 0.32, -0.02]}>
        {/* White Knit Beanie Dome */}
        <mesh scale={[1.06, 0.72, 1.04]} castShadow>
          <sphereGeometry args={[0.53, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.78} />
        </mesh>
        {/* Ribbed Cuff Band */}
        <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.51, 0.065, 10, 28]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.82} />
        </mesh>
        {/* Cute White Pom-Pom */}
        <mesh position={[0, 0.42, -0.02]} castShadow>
          <sphereGeometry args={[0.11, 14, 14]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.85} />
        </mesh>
      </group>
    );
  }
  if (def.headgear === "cap") {
    return (
      <group position={[0, 0.34, 0.0]} rotation={[-0.08, 0, 0]}>
        <mesh scale={[1.04, 0.64, 1.04]} castShadow>
          <sphereGeometry args={[0.53, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color="#6B4C35" roughness={0.75} />
        </mesh>
        {/* Forward Cap Visor */}
        <mesh position={[0, 0.02, 0.48]} rotation={[0.14, 0, 0]} scale={[1.15, 0.16, 0.72]} castShadow>
          <cylinderGeometry args={[0.38, 0.42, 0.12, 20, 1, false, -Math.PI * 0.45, Math.PI * 0.9]} />
          <meshStandardMaterial color="#573D2A" roughness={0.75} />
        </mesh>
      </group>
    );
  }
  if (def.headgear === "goggles") {
    return (
      <group position={[0, 0.24, 0.44]} rotation={[-0.25, 0, 0]}>
        {/* Goggle Strap */}
        <mesh position={[0, -0.04, -0.44]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.53, 0.032, 8, 28]} />
          <meshStandardMaterial color="#18181B" roughness={0.6} />
        </mesh>
        {/* Twin Round Racing Goggles Pushed Up on Forehead */}
        {([-1, 1] as const).map((side) => (
          <group key={side} position={[side * 0.15, 0, 0.02]} rotation={[0, side * 0.18, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.11, 0.11, 0.06, 18]} />
              <meshStandardMaterial color="#18181B" roughness={0.4} metalness={0.5} />
            </mesh>
            <mesh position={[0, 0, 0.032]}>
              <circleGeometry args={[0.088, 18]} />
              <meshStandardMaterial
                color="#FDE047"
                emissive="#FACC15"
                emissiveIntensity={0.6}
                roughness={0.18}
                metalness={0.4}
              />
            </mesh>
          </group>
        ))}
      </group>
    );
  }
  if (def.headgear === "hood_visor") {
    return (
      <group>
        {/* Dark Purple Hood Shell */}
        <mesh position={[0, 0.08, -0.05]} scale={[1.12, 1.08, 1.12]} castShadow>
          <sphereGeometry args={[0.55, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.68]} />
          <meshStandardMaterial color="#2E1065" roughness={0.72} />
        </mesh>
        {/* Glowing Thin Violet Visor Line across eyes */}
        <mesh position={[0, -0.09, 0.485]}>
          <boxGeometry args={[0.48, 0.045, 0.04]} />
          <meshStandardMaterial
            color="#C084FC"
            emissive="#A855F7"
            emissiveIntensity={2.4}
            toneMapped={false}
          />
        </mesh>
      </group>
    );
  }
  return null;
}

function VariantOutfitExtra({ def }: { def: CharacterDefinition }) {
  if (def.outfitExtra === "clip_light") {
    return (
      <mesh position={[0.14, 0.44, 0.18]}>
        <sphereGeometry args={[0.028, 10, 10]} />
        <meshStandardMaterial
          color="#32D9F5"
          emissive="#32D9F5"
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>
    );
  }
  if (def.outfitExtra === "satchel_scarf") {
    return (
      <group>
        {/* Emerald Scarf */}
        <mesh position={[0, 0.54, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.14, 0.045, 10, 20]} />
          <meshStandardMaterial color="#22C55E" roughness={0.72} />
        </mesh>
        {/* Tan Expedition Satchel */}
        <mesh position={[-0.21, 0.24, 0.06]} rotation={[0, 0.2, 0.1]} castShadow>
          <boxGeometry args={[0.14, 0.16, 0.1]} />
          <meshStandardMaterial color="#C8A27A" roughness={0.7} />
        </mesh>
      </group>
    );
  }
  if (def.outfitExtra === "lightning_emblem") {
    return (
      <mesh position={[0, 0.41, 0.195]} rotation={[0, 0, 0.2]}>
        <octahedronGeometry args={[0.048, 0]} />
        <meshStandardMaterial
          color="#FDE047"
          emissive="#FACC15"
          emissiveIntensity={1.8}
          toneMapped={false}
        />
      </mesh>
    );
  }
  if (def.outfitExtra === "long_coat") {
    return (
      <mesh position={[0, 0.16, -0.02]} castShadow>
        <cylinderGeometry args={[0.22, 0.29, 0.26, 20, 1, true]} />
        <meshStandardMaterial color="#3B0764" roughness={0.76} side={THREE.DoubleSide} />
      </mesh>
    );
  }
  return null;
}

/**
 * Reusable collectible 3D chibi vinyl figure.
 * Total standing height at scale=1 is ~1.58 units (head ~58%, compact body ~42%).
 */
export function CharacterModel({
  config = DEFAULT_CHIBI_CONFIG,
  characterDef,
  animMode = "ShyIdle",
  animModeRef,
  scale = 1,
}: CharacterModelProps) {
  const effectiveConfig = characterDef ? characterDef.chibi : config;
  const rootRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Group>(null);
  const rightEyeRef = useRef<THREE.Group>(null);
  const bowRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = Math.min(1, dt * 12);
    const activeMode = animModeRef ? animModeRef.current : animMode;
    const pose = evaluateChibiPose(state.clock.elapsedTime, activeMode);

    if (rootRef.current) {
      rootRef.current.position.y = THREE.MathUtils.lerp(
        rootRef.current.position.y,
        pose.bodyY,
        lerp
      );
      rootRef.current.rotation.x = THREE.MathUtils.lerp(
        rootRef.current.rotation.x,
        pose.bodyRotX,
        lerp
      );
      rootRef.current.rotation.z = THREE.MathUtils.lerp(
        rootRef.current.rotation.z,
        pose.bodyRotZ,
        lerp
      );
    }

    if (headGroupRef.current) {
      headGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        headGroupRef.current.rotation.x,
        pose.headRotX,
        lerp
      );
      headGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        headGroupRef.current.rotation.y,
        pose.headRotY,
        lerp
      );
      headGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        headGroupRef.current.rotation.z,
        pose.headRotZ,
        lerp
      );
    }

    if (leftEyeRef.current) {
      leftEyeRef.current.scale.y = pose.blinkScaleY;
    }
    if (rightEyeRef.current) {
      rightEyeRef.current.scale.y = pose.blinkScaleY;
    }

    if (bowRef.current) {
      bowRef.current.rotation.z = -0.32 + pose.bowRotZ;
    }

    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(
        leftArmRef.current.rotation.x,
        pose.leftArmRotX,
        lerp
      );
      leftArmRef.current.rotation.z = THREE.MathUtils.lerp(
        leftArmRef.current.rotation.z,
        pose.leftArmRotZ,
        lerp
      );
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
        rightArmRef.current.rotation.x,
        pose.rightArmRotX,
        lerp
      );
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(
        rightArmRef.current.rotation.z,
        pose.rightArmRotZ,
        lerp
      );
    }

    if (leftLegRef.current) {
      leftLegRef.current.rotation.x = THREE.MathUtils.lerp(
        leftLegRef.current.rotation.x,
        pose.leftLegRotX,
        lerp
      );
    }
    if (rightLegRef.current) {
      rightLegRef.current.rotation.x = THREE.MathUtils.lerp(
        rightLegRef.current.rotation.x,
        pose.rightLegRotX,
        lerp
      );
    }
  });

  return (
    <group scale={scale}>
      <group ref={rootRef}>
        <CharacterBody
          config={effectiveConfig}
          leftArmRef={leftArmRef}
          rightArmRef={rightArmRef}
          leftLegRef={leftLegRef}
          rightLegRef={rightLegRef}
        />
        {characterDef && <VariantOutfitExtra def={characterDef} />}

        {/* Oversized Collectible Chibi Head Group (~58% of height) */}
        <group ref={headGroupRef} position={[0, 1.03, 0]}>
          <CharacterHead config={effectiveConfig} />
          <CharacterFace
            config={effectiveConfig}
            leftEyeRef={leftEyeRef}
            rightEyeRef={rightEyeRef}
          />
          <CharacterHair config={effectiveConfig} />
          {(!characterDef || characterDef.headgear === "cat_ears_bow") && (
            <CharacterAccessories config={effectiveConfig} bowRef={bowRef} />
          )}
          {characterDef && characterDef.headgear !== "cat_ears_bow" && (
            <VariantHeadgear def={characterDef} />
          )}
        </group>
      </group>
    </group>
  );
}
