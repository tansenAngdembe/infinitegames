"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { CreaseCharacterDef } from "@/lib/crease/characters";
import { ConsoleCharacterModel } from "./ConsoleCharacterModel";
import type { ConsoleCharacterAnimState } from "./CharacterAnimationController";

interface CharacterControllerAdapterProps {
  character: CreaseCharacterDef;
  targetX: number;
  targetY: number;
  targetZ: number;
  anim: ConsoleCharacterAnimState;
  isCarried?: boolean;
  scale?: number;
  colorblind?: boolean;
  reducedMotion?: boolean;
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Bridges CREASE's deterministic grid & paper-folding engine to the 3D
 * handheld-console character:
 * - Smoothly glides between adjacent tiles without foot sliding
 * - Always rotates smoothly to face the actual movement direction
 * - Gently returns to a friendly front-facing pose after 2.6s idle
 * - Snaps cleanly on level switches / post-fold placement
 * - Keeps shoes flush on the exact top layer of stacked paper (targetY)
 * - Stays stably anchored to the sheet during 3D hinged paper folds
 */
export function CharacterControllerAdapter({
  character,
  targetX,
  targetY,
  targetZ,
  anim,
  isCarried = false,
  scale = 0.84,
  colorblind = false,
  reducedMotion = false,
}: CharacterControllerAdapterProps) {
  const groupRef = useRef<THREE.Group>(null);
  const initializedRef = useRef(false);
  const curPosRef = useRef(new THREE.Vector3(targetX, targetY, targetZ));
  const curYawRef = useRef(0);
  const targetYawRef = useRef(0);
  const idleSinceMoveRef = useRef(0);
  const lastTargetRef = useRef({ x: targetX, z: targetZ });

  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp) return;
    const dt = Math.min(delta, 0.05);

    // Carried mode: anchored directly to the hinged folding paper group
    if (isCarried) {
      curPosRef.current.set(targetX, targetY, targetZ);
      grp.position.set(targetX, targetY, targetZ);
      grp.rotation.y = THREE.MathUtils.lerp(grp.rotation.y, 0, Math.min(1, dt * 10));
      initializedRef.current = false;
      return;
    }

    if (!initializedRef.current) {
      curPosRef.current.set(targetX, targetY, targetZ);
      grp.position.set(targetX, targetY, targetZ);
      lastTargetRef.current = { x: targetX, z: targetZ };
      initializedRef.current = true;
      return;
    }

    // Detect when target cell changed -> update facing yaw toward movement direction
    const stepDx = targetX - lastTargetRef.current.x;
    const stepDz = targetZ - lastTargetRef.current.z;
    const stepDist = Math.hypot(stepDx, stepDz);

    if (stepDist > 0.01) {
      lastTargetRef.current = { x: targetX, z: targetZ };
      // Large jump (level reset / post-fold mirror): snap cleanly without flying across desk
      if (stepDist > 1.85 || reducedMotion) {
        curPosRef.current.set(targetX, targetY, targetZ);
        targetYawRef.current = 0;
        idleSinceMoveRef.current = 0;
      } else {
        targetYawRef.current = Math.atan2(stepDx, stepDz);
        idleSinceMoveRef.current = 0;
      }
    }

    // Smoothly glide XZ and Y toward target cell surface
    const posLerp = reducedMotion ? 1 : 1 - Math.exp(-16 * dt);
    curPosRef.current.x = THREE.MathUtils.lerp(curPosRef.current.x, targetX, posLerp);
    curPosRef.current.z = THREE.MathUtils.lerp(curPosRef.current.z, targetZ, posLerp);
    curPosRef.current.y = THREE.MathUtils.lerp(curPosRef.current.y, targetY, posLerp);

    const remDist = Math.hypot(targetX - curPosRef.current.x, targetZ - curPosRef.current.z);
    if (remDist < 0.015) {
      idleSinceMoveRef.current += dt;
      // Gently turn back toward friendly front-facing showcase angle after 2.6s idle
      if (idleSinceMoveRef.current > 2.6 && anim === "idle") {
        targetYawRef.current = 0;
      }
    } else {
      idleSinceMoveRef.current = 0;
    }

    // Smooth shortest-arc yaw rotation
    const yawLerp = reducedMotion ? 1 : 1 - Math.exp(-14 * dt);
    curYawRef.current += shortestAngleDiff(curYawRef.current, targetYawRef.current) * yawLerp;

    // Subtle natural step hop arc while transitioning between adjacent tiles
    const hopArc = !reducedMotion && remDist > 0.04 && remDist < 1.1 ? Math.sin(remDist * Math.PI) * 0.065 : 0;

    grp.position.set(
      curPosRef.current.x,
      curPosRef.current.y + hopArc,
      curPosRef.current.z
    );
    grp.rotation.y = curYawRef.current;
  });

  return (
    <group ref={groupRef} position={[targetX, targetY, targetZ]}>
      <ConsoleCharacterModel
        character={character}
        anim={isCarried ? "carried" : anim}
        scale={scale}
        colorblind={colorblind}
        reducedMotion={reducedMotion}
        showContactShadow={!isCarried}
      />
    </group>
  );
}
