"use client";

import React, { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

export type CameraPreset = "front" | "side" | "back" | "reset";

const PRESET_POSITIONS: Record<CameraPreset, [number, number, number]> = {
  front: [-0.35, 1.05, 3.15],
  side: [3.15, 1.0, 0.35],
  back: [0.35, 1.05, -3.15],
  reset: [-0.35, 1.05, 3.15],
};

const TARGET = new THREE.Vector3(0, 0.84, 0);

interface CameraControlsProps {
  preset: CameraPreset;
  presetNonce: number;
}

export function CameraControls({ preset, presetNonce }: CameraControlsProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const animatingRef = useRef(false);
  const goalPosRef = useRef(new THREE.Vector3(...PRESET_POSITIONS.front));

  useEffect(() => {
    goalPosRef.current.set(...PRESET_POSITIONS[preset]);
    animatingRef.current = true;
  }, [preset, presetNonce]);

  useFrame((_, delta) => {
    if (!animatingRef.current) return;
    const t = Math.min(1, delta * 7.5);
    camera.position.lerp(goalPosRef.current, t);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(TARGET, t);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(goalPosRef.current) < 0.015) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      target={[0, 0.84, 0]}
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      minDistance={1.9}
      maxDistance={5.2}
      minPolarAngle={Math.PI * 0.18}
      maxPolarAngle={Math.PI * 0.54}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}
