"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  GoatAnimationMachine,
  type GoatAnimState,
  type PieceMoveCommand,
} from "@/lib/baghchal/animation";

export interface GoatModel3DProps {
  targetX: number;
  targetZ: number;
  moveCommand?: PieceMoveCommand | null;
  isCaptured?: boolean;
  skipSpawnPop?: boolean;
  isSelected?: boolean;
  isVictory?: boolean;
  seedOffset?: number;
  onCapturedDisposed?: () => void;
}

function buildGoatAnimationClips(): Record<GoatAnimState, THREE.AnimationClip> {
  // 1. IDLE: Calm breathing, gentle head look, subtle ear twitch, hooves planted
  const idle = new THREE.AnimationClip("IDLE", 2.4, [
    new THREE.NumberKeyframeTrack("torso.position[y]", [0, 1.2, 2.4], [0, 0.008, 0]),
    new THREE.NumberKeyframeTrack("torso.rotation[z]", [0, 1.2, 2.4], [0, 0.015, 0]),
    new THREE.NumberKeyframeTrack("head.rotation[y]", [0, 0.8, 1.6, 2.4], [0, 0.11, -0.09, 0]),
    new THREE.NumberKeyframeTrack("head.rotation[x]", [0, 1.2, 2.4], [0, 0.05, 0]),
    new THREE.NumberKeyframeTrack("earL.rotation[z]", [0, 1.8, 1.95, 2.1, 2.4], [0.55, 0.55, 0.78, 0.55, 0.55]),
    new THREE.NumberKeyframeTrack("earR.rotation[z]", [0, 1.8, 1.95, 2.1, 2.4], [-0.55, -0.55, -0.78, -0.55, -0.55]),
    new THREE.NumberKeyframeTrack("legFL.rotation[x]", [0, 2.4], [0, 0]),
    new THREE.NumberKeyframeTrack("legFR.rotation[x]", [0, 2.4], [0, 0]),
    new THREE.NumberKeyframeTrack("legBL.rotation[x]", [0, 2.4], [0, 0]),
    new THREE.NumberKeyframeTrack("legBR.rotation[x]", [0, 2.4], [0, 0]),
  ]);

  // 2. WALKING: Natural 4-legged diagonal quadruped walk cycle, balanced body sway & head nod
  const walk = new THREE.AnimationClip("WALKING", 0.44, [
    new THREE.NumberKeyframeTrack(
      "torso.position[y]",
      [0, 0.11, 0.22, 0.33, 0.44],
      [0, 0.016, 0, 0.016, 0]
    ),
    new THREE.NumberKeyframeTrack(
      "torso.rotation[z]",
      [0, 0.11, 0.22, 0.33, 0.44],
      [0, 0.038, 0, -0.038, 0]
    ),
    new THREE.NumberKeyframeTrack(
      "head.rotation[x]",
      [0, 0.11, 0.22, 0.33, 0.44],
      [0.04, 0.11, 0.04, 0.11, 0.04]
    ),
    new THREE.NumberKeyframeTrack("head.rotation[y]", [0, 0.44], [0, 0]),
    new THREE.NumberKeyframeTrack(
      "legFL.rotation[x]",
      [0, 0.11, 0.22, 0.33, 0.44],
      [0, 0.52, 0, -0.46, 0]
    ),
    new THREE.NumberKeyframeTrack(
      "legBR.rotation[x]",
      [0, 0.11, 0.22, 0.33, 0.44],
      [0, 0.48, 0, -0.44, 0]
    ),
    new THREE.NumberKeyframeTrack(
      "legFR.rotation[x]",
      [0, 0.11, 0.22, 0.33, 0.44],
      [0, -0.46, 0, 0.52, 0]
    ),
    new THREE.NumberKeyframeTrack(
      "legBL.rotation[x]",
      [0, 0.11, 0.22, 0.33, 0.44],
      [0, -0.44, 0, 0.48, 0]
    ),
  ]);

  // 3. CAPTURED: Alert startle then tumble pose during capture impact
  const captured = new THREE.AnimationClip("CAPTURED", 0.5, [
    new THREE.NumberKeyframeTrack("head.rotation[x]", [0, 0.25, 0.5], [-0.18, -0.26, 0.2]),
    new THREE.NumberKeyframeTrack("earL.rotation[z]", [0, 0.25, 0.5], [0.85, 0.95, 0.4]),
    new THREE.NumberKeyframeTrack("earR.rotation[z]", [0, 0.25, 0.5], [-0.85, -0.95, -0.4]),
    new THREE.NumberKeyframeTrack("legFL.rotation[x]", [0, 0.5], [-0.25, 0.45]),
    new THREE.NumberKeyframeTrack("legFR.rotation[x]", [0, 0.5], [0.22, -0.35]),
  ]);

  // 4. VICTORY: Joyful celebratory bounce & ear wave
  const victory = new THREE.AnimationClip("VICTORY", 0.6, [
    new THREE.NumberKeyframeTrack("torso.position[y]", [0, 0.3, 0.6], [0, 0.14, 0]),
    new THREE.NumberKeyframeTrack("head.rotation[x]", [0, 0.3, 0.6], [0, -0.22, 0]),
    new THREE.NumberKeyframeTrack("earL.rotation[z]", [0, 0.3, 0.6], [0.45, 0.9, 0.45]),
    new THREE.NumberKeyframeTrack("earR.rotation[z]", [0, 0.3, 0.6], [-0.45, -0.9, -0.45]),
  ]);

  return {
    IDLE: idle,
    WALKING: walk,
    CAPTURED: captured,
    VICTORY: victory,
  };
}

/**
 * Detailed procedural 3D Himalayan / Nepali Goat piece with Three.js AnimationMixer
 * and GoatAnimationMachine (IDLE, WALKING, CAPTURED, VICTORY).
 * - Preserves exact 3D model proportions, materials, horns, ears, beard, and hooves.
 * - Normal movement walks smoothly along the board path (NEVER jumps or teleports).
 * - Captured goats recoil and disappear cleanly on Tiger leap impact and never reappear.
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
  onCapturedDisposed,
}: GoatModel3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const rigRef = useRef<THREE.Group>(null);

  const machineRef = useRef<GoatAnimationMachine | null>(null);
  if (!machineRef.current) {
    machineRef.current = new GoatAnimationMachine(targetX, targetZ, skipSpawnPop);
  }

  const clips = useMemo(() => buildGoatAnimationClips(), []);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Partial<Record<GoatAnimState, THREE.AnimationAction>>>({});
  const currentClipStateRef = useRef<GoatAnimState>("IDLE");
  const disposedNotifiedRef = useRef(false);

  // Initialize Three.js AnimationMixer on rig mount and clean up on unmount
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    const mixer = new THREE.AnimationMixer(rig);
    mixerRef.current = mixer;

    const idleAct = mixer.clipAction(clips.IDLE);
    const walkAct = mixer.clipAction(clips.WALKING);
    const capAct = mixer.clipAction(clips.CAPTURED);
    capAct.setLoop(THREE.LoopOnce, 1);
    capAct.clampWhenFinished = true;
    const vicAct = mixer.clipAction(clips.VICTORY);

    actionsRef.current = {
      IDLE: idleAct,
      WALKING: walkAct,
      CAPTURED: capAct,
      VICTORY: vicAct,
    };

    idleAct.reset().play();
    idleAct.time = (seedOffset % 2.4 + 2.4) % 2.4;
    currentClipStateRef.current = "IDLE";

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(rig);
      mixerRef.current = null;
    };
  }, [clips, seedOffset]);

  // Forward validated walk commands to the Goat state machine
  useEffect(() => {
    if (moveCommand && moveCommand.type === "walk") {
      machineRef.current?.enqueueWalk(moveCommand);
    }
  }, [moveCommand]);

  // Trigger CAPTURED state when a Tiger captures this Goat
  useEffect(() => {
    if (isCaptured) {
      machineRef.current?.triggerCaptured();
    }
  }, [isCaptured]);

  // Keep stationary pieces synced if Undo or Reconnect snapped coordinates without a moveCommand
  useEffect(() => {
    const m = machineRef.current;
    if (!m || isCaptured) return;
    if (m.state === "IDLE" && Math.hypot(targetX - m.x, targetZ - m.z) > 0.02 && !moveCommand) {
      m.snapTo(targetX, targetZ);
    }
  }, [isCaptured, moveCommand, targetX, targetZ]);

  useFrame((state, delta) => {
    const grp = rootRef.current;
    const rig = rigRef.current;
    const machine = machineRef.current;
    if (!grp || !rig || !machine) return;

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

    // Cross-fade AnimationMixer clips smoothly when state changes
    if (pose.state !== currentClipStateRef.current && mixerRef.current) {
      const prevAct = actionsRef.current[currentClipStateRef.current];
      const nextAct = actionsRef.current[pose.state];
      if (nextAct) {
        nextAct.reset().fadeIn(0.12).play();
        if (prevAct && prevAct !== nextAct) {
          prevAct.fadeOut(0.12);
        }
      }
      currentClipStateRef.current = pose.state;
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
      <group ref={rigRef} scale={0.72}>
        <group name="torso">
          {/* Fluffy Himalayan Cream Fleece Body */}
          <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <capsuleGeometry args={[0.13, 0.24, 10, 16]} />
            <meshStandardMaterial color="#F5EFE6" roughness={0.85} metalness={0.02} />
          </mesh>
          {/* Subtle Warm Tan Saddle Patch */}
          <mesh position={[0, 0.32, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.133, 0.1, 8, 12]} />
            <meshStandardMaterial color="#D6C3A5" roughness={0.88} />
          </mesh>

          {/* Neck, Head, Curved Horns, Drooping Ears & Chin Beard */}
          <group name="head" position={[0, 0.42, 0.19]}>
            {/* Neck */}
            <mesh position={[0, -0.06, -0.03]} rotation={[0.45, 0, 0]} castShadow>
              <capsuleGeometry args={[0.065, 0.1, 6, 10]} />
              <meshStandardMaterial color="#F5EFE6" roughness={0.85} />
            </mesh>
            {/* Sculpted Goat Head & Snout */}
            <mesh position={[0, 0.03, 0.03]} castShadow>
              <sphereGeometry args={[0.1, 14, 12]} />
              <meshStandardMaterial color="#FAF6F0" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.0, 0.11]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <capsuleGeometry args={[0.052, 0.06, 6, 10]} />
              <meshStandardMaterial color="#EFE7DA" roughness={0.8} />
            </mesh>
            {/* Dark Nose */}
            <mesh position={[0, 0.008, 0.155]}>
              <sphereGeometry args={[0.02, 8, 8]} />
              <meshStandardMaterial color="#3E2F26" roughness={0.5} />
            </mesh>
            {/* Small Chin Beard */}
            <mesh position={[0, -0.065, 0.11]} rotation={[0.25, 0, 0]}>
              <coneGeometry args={[0.026, 0.08, 8]} />
              <meshStandardMaterial color="#D6C3A5" roughness={0.9} />
            </mesh>
            {/* Glossy Dark Eyes */}
            {([-1, 1] as const).map((s) => (
              <mesh key={s} position={[s * 0.068, 0.042, 0.075]}>
                <sphereGeometry args={[0.018, 10, 10]} />
                <meshStandardMaterial color="#1C1917" roughness={0.2} />
              </mesh>
            ))}
            {/* Curved Himalayan 3D Horns */}
            {([-1, 1] as const).map((s) => (
              <mesh
                key={`horn_${s}`}
                position={[s * 0.052, 0.11, -0.02]}
                rotation={[-0.6, s * 0.35, -s * 0.2]}
                castShadow
              >
                <torusGeometry args={[0.075, 0.02, 8, 16, Math.PI * 0.82]} />
                <meshStandardMaterial color="#6B5344" roughness={0.55} metalness={0.1} />
              </mesh>
            ))}
            {/* Drooping Nepali Goat Ears */}
            <mesh
              name="earL"
              position={[-0.105, 0.03, 0.01]}
              rotation={[0, 0, 0.55]}
              castShadow
            >
              <capsuleGeometry args={[0.022, 0.07, 6, 8]} />
              <meshStandardMaterial color="#E6D7C3" roughness={0.85} />
            </mesh>
            <mesh
              name="earR"
              position={[0.105, 0.03, 0.01]}
              rotation={[0, 0, -0.55]}
              castShadow
            >
              <capsuleGeometry args={[0.022, 0.07, 6, 8]} />
              <meshStandardMaterial color="#E6D7C3" roughness={0.85} />
            </mesh>
          </group>

          {/* Cute Short Upturned Goat Tail */}
          <mesh position={[0, 0.34, -0.19]} rotation={[0.6, 0, 0]} castShadow>
            <capsuleGeometry args={[0.022, 0.06, 6, 8]} />
            <meshStandardMaterial color="#FAF6F0" roughness={0.85} />
          </mesh>
        </group>

        {/* Four Slender Articulated Legs + Cloven Dark Hooves (flush at y = 0!) */}
        {(
          [
            ["legFL", -0.08, 0.2, 0.11],
            ["legFR", 0.08, 0.2, 0.11],
            ["legBL", -0.08, 0.2, -0.11],
            ["legBR", 0.08, 0.2, -0.11],
          ] as const
        ).map(([legName, lx, ly, lz]) => (
          <group key={legName} name={legName} position={[lx, ly, lz]}>
            <mesh position={[0, -0.09, 0]} castShadow>
              <cylinderGeometry args={[0.028, 0.024, 0.16, 8]} />
              <meshStandardMaterial color="#EFE7DA" roughness={0.85} />
            </mesh>
            <mesh position={[0, -0.182, 0.008]} castShadow>
              <cylinderGeometry args={[0.028, 0.032, 0.036, 8]} />
              <meshStandardMaterial color="#3B2F2F" roughness={0.6} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
