"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinnedObject } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  GoatAnimationMachine,
  type GoatAnimState,
  type PieceMoveCommand,
} from "@/lib/baghchal/animation";

export const GOAT_GLB_URL = "/models/bagh-chal/himalayan_goat.glb";

export interface GoatModel3DProps {
  targetX: number;
  targetZ: number;
  moveCommand?: PieceMoveCommand | null;
  isCaptured?: boolean;
  skipSpawnPop?: boolean;
  isSelected?: boolean;
  isVictory?: boolean;
  seedOffset?: number;
  castShadow?: boolean;
  onCapturedDisposed?: () => void;
}

type GoatClipName = GoatAnimState | "RUNNING" | "SMALL_JUMP";

/**
 * Production 3D Himalayan Mountain Goat character loaded from `/models/bagh-chal/himalayan_goat.glb`:
 * - Sculpted matching animated-movie Himalayan Goat with creamy white & warm caramel fur patches,
 *   ribbed curved keratin horns, horizontal expressive ears, pointed chin beard, cloven hooves,
 *   short upright fluffy tail, and large expressive blue eyes.
 * - Full 12-bone skeletal rig driven by Three.js AnimationMixer + GoatAnimationMachine:
 *   IDLE (breathing, blinking, ear movement, head movement, tail wag), WALKING, RUNNING,
 *   SMALL_JUMP (fresh placement hop), CAPTURED, and VICTORY.
 * - Shares GPU geometries, PBR materials, and WebP fur textures across all 20 Goats via SkeletonUtils.clone.
 */
export function GoatModel3D({
  targetX,
  targetZ,
  moveCommand = null,
  isCaptured = false,
  skipSpawnPop = false,
  isSelected = false,
  isVictory = false,
  seedOffset = 0,
  castShadow = true,
  onCapturedDisposed,
}: GoatModel3DProps) {
  const gltf = useGLTF(GOAT_GLB_URL);

  const rootRef = useRef<THREE.Group>(null);

  const machineRef = useRef<GoatAnimationMachine | null>(null);
  const getMachine = React.useCallback(() => {
    if (machineRef.current === null) {
      machineRef.current = new GoatAnimationMachine(targetX, targetZ, skipSpawnPop);
    }
    return machineRef.current;
  }, [skipSpawnPop, targetX, targetZ]);

  const clonedGoat = useMemo(() => {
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
  const actionsRef = useRef<Partial<Record<GoatClipName, THREE.AnimationAction>>>({});
  const currentClipStateRef = useRef<GoatClipName>("IDLE");
  const disposedNotifiedRef = useRef(false);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(clonedGoat);
    mixerRef.current = mixer;

    const actionMap: Partial<Record<GoatClipName, THREE.AnimationAction>> = {};
    for (const clip of gltf.animations) {
      const name = clip.name as GoatClipName;
      const action = mixer.clipAction(clip);
      if (name === "CAPTURED" || name === "SMALL_JUMP") {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = name === "CAPTURED";
      }
      actionMap[name] = action;
    }
    actionsRef.current = actionMap;

    const onFinished = (e: { action: THREE.AnimationAction }) => {
      if (e.action === actionMap.SMALL_JUMP && currentClipStateRef.current === "SMALL_JUMP") {
        const idleAct = actionMap.IDLE;
        if (idleAct) {
          idleAct.reset().fadeIn(0.14).play();
          e.action.fadeOut(0.14);
          currentClipStateRef.current = "IDLE";
        }
      }
    };
    mixer.addEventListener("finished", onFinished);

    if (!skipSpawnPop && actionMap.SMALL_JUMP) {
      actionMap.SMALL_JUMP.reset().play();
      currentClipStateRef.current = "SMALL_JUMP";
    } else if (actionMap.IDLE) {
      const dur = Math.max(0.1, actionMap.IDLE.getClip().duration);
      actionMap.IDLE.reset().play();
      actionMap.IDLE.time = ((seedOffset % dur) + dur) % dur;
      currentClipStateRef.current = "IDLE";
    }

    return () => {
      mixer.removeEventListener("finished", onFinished);
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedGoat);
      mixerRef.current = null;
    };
  }, [clonedGoat, gltf.animations, seedOffset, skipSpawnPop]);

  // Forward validated walk commands to the Goat state machine (strictly grounded WALKING)
  useEffect(() => {
    if (moveCommand && moveCommand.type === "walk") {
      getMachine().enqueueWalk(moveCommand);
    }
  }, [getMachine, moveCommand]);

  // Trigger CAPTURED state when a Tiger captures this Goat
  useEffect(() => {
    if (isCaptured) {
      getMachine().triggerCaptured();
    }
  }, [getMachine, isCaptured]);

  // Keep stationary pieces synced if Undo or Reconnect snapped coordinates without a moveCommand
  useEffect(() => {
    if (isCaptured) return;
    const m = getMachine();
    if (
      m.state === "IDLE" &&
      Math.hypot(targetX - m.x, targetZ - m.z) > 0.02 &&
      !moveCommand
    ) {
      m.snapTo(targetX, targetZ);
    }
  }, [getMachine, isCaptured, moveCommand, targetX, targetZ]);

  useFrame((state, delta) => {
    const grp = rootRef.current;
    if (!grp) return;
    const machine = getMachine();

    const dt = Math.min(delta, 0.05);
    const pose = machine.step(dt, isVictory);

    if (pose.disposed) {
      grp.visible = false;
      if (!disposedNotifiedRef.current) {
        disposedNotifiedRef.current = true;
        onCapturedDisposed?.();
      }
      return;
    }

    // Cross-fade AnimationMixer clips smoothly when state changes (let initial SMALL_JUMP finish into IDLE)
    const desiredClip: GoatClipName =
      pose.state === "IDLE" && currentClipStateRef.current === "SMALL_JUMP"
        ? "SMALL_JUMP"
        : pose.state;

    if (desiredClip !== currentClipStateRef.current && mixerRef.current) {
      const prevAct = actionsRef.current[currentClipStateRef.current];
      const nextAct = actionsRef.current[desiredClip];
      if (nextAct) {
        nextAct.reset().fadeIn(0.12).play();
        if (prevAct && prevAct !== nextAct) {
          prevAct.fadeOut(0.12);
        }
      }
      currentClipStateRef.current = desiredClip;
    }

    mixerRef.current?.update(dt);

    const t = state.clock.elapsedTime + seedOffset;
    const selectLift =
      isSelected && pose.state === "IDLE" ? 0.04 + Math.sin(t * 5) * 0.015 : 0;

    grp.visible = pose.scale > 0.005;
    grp.position.set(pose.x, pose.y + selectLift, pose.z);
    grp.rotation.set(0, pose.yaw, pose.tumbleRoll);
    grp.scale.setScalar(pose.scale);
  });

  return (
    <group ref={rootRef} position={[targetX, 0, targetZ]}>
      <primitive object={clonedGoat} scale={0.88} />
    </group>
  );
}

useGLTF.preload(GOAT_GLB_URL);
