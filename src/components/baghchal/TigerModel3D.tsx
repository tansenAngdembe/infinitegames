"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinnedObject } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  TigerAnimationMachine,
  type PieceMoveCommand,
  type TigerAnimState,
} from "@/lib/baghchal/animation";

export const TIGER_GLB_URL = "/models/bagh-chal/bengal_tiger.glb";

export interface TigerModel3DProps {
  targetX: number;
  targetZ: number;
  moveCommand?: PieceMoveCommand | null;
  isSelected?: boolean;
  isVictory?: boolean;
  seedOffset?: number;
  castShadow?: boolean;
  onCaptureImpact?: (moveId: number, overX: number, overZ: number) => void;
}

type TigerClipName = TigerAnimState | "RUNNING";

const ONE_SHOT_STATES: ReadonlySet<TigerClipName> = new Set([
  "ANTICIPATION",
  "JUMP_CAPTURE",
  "LANDING",
  "FEEDING",
]);

/**
 * Production 3D Bengal Tiger character loaded from `/models/bagh-chal/bengal_tiger.glb`:
 * - Sculpted Pixar-inspired Bengal Tiger with bright orange fur, natural black stripes,
 *   creamy white chest bib/cheeks/muzzle/4-toed paws, crown hair tuft, whiskers, and expressive blue eyes.
 * - Full 15-bone skeletal rig driven by Three.js AnimationMixer + TigerAnimationMachine:
 *   IDLE (breathing, blinking, ear twitch, head scan, 3-bone tail sway), WALKING, RUNNING,
 *   ANTICIPATION, JUMP_CAPTURE, LANDING, FEEDING, and VICTORY.
 * - Shares GPU geometries, PBR materials, and WebP fur textures across all 4 Tigers via SkeletonUtils.clone.
 */
export function TigerModel3D({
  targetX,
  targetZ,
  moveCommand = null,
  isSelected = false,
  isVictory = false,
  seedOffset = 0,
  castShadow = true,
  onCaptureImpact,
}: TigerModel3DProps) {
  const gltf = useGLTF(TIGER_GLB_URL);

  const rootRef = useRef<THREE.Group>(null);
  const leapPitchRef = useRef<THREE.Group>(null);

  const machineRef = useRef<TigerAnimationMachine | null>(null);
  const getMachine = React.useCallback(() => {
    if (machineRef.current === null) {
      machineRef.current = new TigerAnimationMachine(targetX, targetZ);
    }
    return machineRef.current;
  }, [targetX, targetZ]);

  const clonedTiger = useMemo(() => {
    const clone = cloneSkinnedObject(gltf.scene);
    clone.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = castShadow;
        mesh.frustumCulled = false;
      }
    });
    return clone;
  }, [gltf.scene, castShadow]);

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Partial<Record<TigerClipName, THREE.AnimationAction>>>({});
  const currentClipStateRef = useRef<TigerClipName>("IDLE");
  const activeCaptureMetaRef = useRef<{ moveId: number; overX: number; overZ: number } | null>(
    null
  );

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(clonedTiger);
    mixerRef.current = mixer;

    const actionMap: Partial<Record<TigerClipName, THREE.AnimationAction>> = {};
    for (const clip of gltf.animations) {
      const name = clip.name as TigerClipName;
      const action = mixer.clipAction(clip);
      if (ONE_SHOT_STATES.has(name)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      actionMap[name] = action;
    }
    actionsRef.current = actionMap;

    const idleAct = actionMap.IDLE;
    if (idleAct) {
      const dur = Math.max(0.1, idleAct.getClip().duration);
      idleAct.reset().play();
      idleAct.time = ((seedOffset % dur) + dur) % dur;
    }
    currentClipStateRef.current = "IDLE";

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedTiger);
      mixerRef.current = null;
    };
  }, [clonedTiger, gltf.animations, seedOffset]);

  useEffect(() => {
    if (!moveCommand) return;
    if (
      moveCommand.type === "capture" &&
      moveCommand.overX !== undefined &&
      moveCommand.overZ !== undefined
    ) {
      activeCaptureMetaRef.current = {
        moveId: moveCommand.moveId,
        overX: moveCommand.overX,
        overZ: moveCommand.overZ,
      };
    }
    getMachine().enqueueCommand(moveCommand);
  }, [getMachine, moveCommand]);

  // Snap stationary Tiger if Undo or Reconnect updated board coordinates without a moveCommand
  useEffect(() => {
    const m = getMachine();
    if (
      m.state === "IDLE" &&
      Math.hypot(targetX - m.x, targetZ - m.z) > 0.02 &&
      !moveCommand
    ) {
      m.snapTo(targetX, targetZ);
    }
  }, [getMachine, moveCommand, targetX, targetZ]);

  useFrame((state, delta) => {
    const grp = rootRef.current;
    if (!grp) return;
    const machine = getMachine();

    const dt = Math.min(delta, 0.05);
    const pose = machine.step(dt, isVictory);

    if (pose.justImpacted && activeCaptureMetaRef.current) {
      const meta = activeCaptureMetaRef.current;
      onCaptureImpact?.(meta.moveId, meta.overX, meta.overZ);
    }

    if (pose.state !== currentClipStateRef.current && mixerRef.current) {
      const prevAct = actionsRef.current[currentClipStateRef.current];
      const nextAct = actionsRef.current[pose.state];
      const fadeDur =
        pose.state === "ANTICIPATION" || pose.state === "JUMP_CAPTURE" ? 0.08 : 0.14;
      if (nextAct) {
        nextAct.reset().fadeIn(fadeDur).play();
        if (prevAct && prevAct !== nextAct) {
          prevAct.fadeOut(fadeDur);
        }
      }
      currentClipStateRef.current = pose.state;
    }

    mixerRef.current?.update(dt);

    const t = state.clock.elapsedTime + seedOffset;
    const selectLift =
      isSelected && pose.state === "IDLE" ? 0.045 + Math.sin(t * 5) * 0.018 : 0;

    grp.position.set(pose.x, pose.y + selectLift, pose.z);
    grp.rotation.y = pose.yaw;

    if (leapPitchRef.current) {
      leapPitchRef.current.rotation.x = pose.leapPitch;
    }
  });

  return (
    <group ref={rootRef} position={[targetX, 0, targetZ]}>
      <group ref={leapPitchRef}>
        <primitive object={clonedTiger} scale={0.9} />
      </group>
    </group>
  );
}

useGLTF.preload(TIGER_GLB_URL);
