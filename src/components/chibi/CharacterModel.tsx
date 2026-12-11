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

interface CharacterModelProps {
  config?: ChibiCharacterConfig;
  animMode?: ChibiAnimMode;
  /** Optional ref for high-frequency game loops (Lagstep) without React re-renders */
  animModeRef?: React.MutableRefObject<ChibiAnimMode>;
  scale?: number;
}

/**
 * Reusable collectible 3D chibi vinyl figure.
 * Total standing height at scale=1 is ~1.58 units (head ~58%, compact body ~42%).
 */
export function CharacterModel({
  config = DEFAULT_CHIBI_CONFIG,
  animMode = "ShyIdle",
  animModeRef,
  scale = 1,
}: CharacterModelProps) {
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
          config={config}
          leftArmRef={leftArmRef}
          rightArmRef={rightArmRef}
          leftLegRef={leftLegRef}
          rightLegRef={rightLegRef}
        />

        {/* Oversized Collectible Chibi Head Group (~58% of height) */}
        <group ref={headGroupRef} position={[0, 1.03, 0]}>
          <CharacterHead config={config} />
          <CharacterFace
            config={config}
            leftEyeRef={leftEyeRef}
            rightEyeRef={rightEyeRef}
          />
          <CharacterHair config={config} />
          <CharacterAccessories config={config} bowRef={bowRef} />
        </group>
      </group>
    </group>
  );
}
