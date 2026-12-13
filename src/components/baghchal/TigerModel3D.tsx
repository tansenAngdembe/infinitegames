"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  TigerAnimationMachine,
  type PieceMoveCommand,
  type TigerAnimState,
} from "@/lib/baghchal/animation";

export interface TigerModel3DProps {
  targetX: number;
  targetZ: number;
  moveCommand?: PieceMoveCommand | null;
  isSelected?: boolean;
  isVictory?: boolean;
  seedOffset?: number;
  onCaptureImpact?: (moveId: number, overX: number, overZ: number) => void;
}

function createTigerStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;

  // Rich Bengal orange fur gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "#EA6A15");
  grad.addColorStop(0.72, "#F58220");
  grad.addColorStop(1, "#FDEBD0");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Dark charcoal-black Bengal tiger stripes
  ctx.strokeStyle = "#1A120B";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  for (let x = 14; x < 120; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.quadraticCurveTo(x + (x % 40 === 0 ? 9 : -9), 56, x + 2, 98);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function buildTigerAnimationClips(): Record<TigerAnimState, THREE.AnimationClip> {
  // 1. IDLE: Calm breathing, S-curve tail sway, subtle head scan
  const idle = new THREE.AnimationClip("IDLE", 2.6, [
    new THREE.NumberKeyframeTrack("torso.position[y]", [0, 1.3, 2.6], [0, 0.01, 0]),
    new THREE.NumberKeyframeTrack("torso.rotation[x]", [0, 2.6], [0, 0]),
    new THREE.NumberKeyframeTrack("torso.rotation[z]", [0, 1.3, 2.6], [0, 0.014, 0]),
    new THREE.NumberKeyframeTrack("head.rotation[y]", [0, 0.85, 1.75, 2.6], [0, 0.13, -0.11, 0]),
    new THREE.NumberKeyframeTrack("head.rotation[x]", [0, 1.3, 2.6], [0, 0.045, 0]),
    new THREE.NumberKeyframeTrack("jaw.rotation[x]", [0, 2.6], [0, 0]),
    new THREE.NumberKeyframeTrack("tail.rotation[y]", [0, 0.65, 1.3, 1.95, 2.6], [0, 0.34, 0, -0.34, 0]),
    new THREE.NumberKeyframeTrack("tail.rotation[x]", [0, 1.3, 2.6], [0.42, 0.54, 0.42]),
    new THREE.NumberKeyframeTrack("legFL.rotation[x]", [0, 2.6], [0, 0]),
    new THREE.NumberKeyframeTrack("legFR.rotation[x]", [0, 2.6], [0, 0]),
    new THREE.NumberKeyframeTrack("legBL.rotation[x]", [0, 2.6], [0, 0]),
    new THREE.NumberKeyframeTrack("legBR.rotation[x]", [0, 2.6], [0, 0]),
  ]);

  // 2. WALKING: Grounded 4-legged feline prowl (FL+BR paired opposite FR+BL, shoulder sway, tail balance)
  const walk = new THREE.AnimationClip("WALKING", 0.48, [
    new THREE.NumberKeyframeTrack(
      "torso.position[y]",
      [0, 0.12, 0.24, 0.36, 0.48],
      [0, 0.018, 0, 0.018, 0]
    ),
    new THREE.NumberKeyframeTrack(
      "torso.rotation[z]",
      [0, 0.12, 0.24, 0.36, 0.48],
      [0, 0.045, 0, -0.045, 0]
    ),
    new THREE.NumberKeyframeTrack(
      "head.rotation[x]",
      [0, 0.12, 0.24, 0.36, 0.48],
      [0.05, 0.1, 0.05, 0.1, 0.05]
    ),
    new THREE.NumberKeyframeTrack("head.rotation[y]", [0, 0.48], [0, 0]),
    new THREE.NumberKeyframeTrack("jaw.rotation[x]", [0, 0.48], [0, 0]),
    new THREE.NumberKeyframeTrack(
      "tail.rotation[y]",
      [0, 0.12, 0.24, 0.36, 0.48],
      [0, 0.24, 0, -0.24, 0]
    ),
    new THREE.NumberKeyframeTrack("tail.rotation[x]", [0, 0.48], [0.3, 0.3]),
    new THREE.NumberKeyframeTrack(
      "legFL.rotation[x]",
      [0, 0.12, 0.24, 0.36, 0.48],
      [0, 0.56, 0, -0.5, 0]
    ),
    new THREE.NumberKeyframeTrack(
      "legBR.rotation[x]",
      [0, 0.12, 0.24, 0.36, 0.48],
      [0, 0.52, 0, -0.46, 0]
    ),
    new THREE.NumberKeyframeTrack(
      "legFR.rotation[x]",
      [0, 0.12, 0.24, 0.36, 0.48],
      [0, -0.5, 0, 0.56, 0]
    ),
    new THREE.NumberKeyframeTrack(
      "legBL.rotation[x]",
      [0, 0.12, 0.24, 0.36, 0.48],
      [0, -0.46, 0, 0.52, 0]
    ),
  ]);

  // 3. ANTICIPATION: Tiger crouches low, coils all 4 legs, locks head & amber eyes onto Goat
  const anticipation = new THREE.AnimationClip("ANTICIPATION", 0.24, [
    new THREE.NumberKeyframeTrack("torso.position[y]", [0, 0.24], [0, -0.068]),
    new THREE.NumberKeyframeTrack("torso.rotation[x]", [0, 0.24], [0, 0.12]),
    new THREE.NumberKeyframeTrack("head.rotation[x]", [0, 0.24], [0, -0.18]),
    new THREE.NumberKeyframeTrack("jaw.rotation[x]", [0, 0.24], [0, 0.16]),
    new THREE.NumberKeyframeTrack("tail.rotation[x]", [0, 0.24], [0.42, 0.12]),
    new THREE.NumberKeyframeTrack("tail.rotation[y]", [0, 0.12, 0.24], [0, 0.28, -0.28]),
    new THREE.NumberKeyframeTrack("legFL.rotation[x]", [0, 0.24], [0, -0.42]),
    new THREE.NumberKeyframeTrack("legFR.rotation[x]", [0, 0.24], [0, -0.42]),
    new THREE.NumberKeyframeTrack("legBL.rotation[x]", [0, 0.24], [0, 0.48]),
    new THREE.NumberKeyframeTrack("legBR.rotation[x]", [0, 0.24], [0, 0.48]),
  ]);

  // 4. JUMP_CAPTURE: Powerful airborne pounce — forelegs reach out, hind legs kick back, tail streams
  const jumpCapture = new THREE.AnimationClip("JUMP_CAPTURE", 0.44, [
    new THREE.NumberKeyframeTrack("torso.position[y]", [0, 0.44], [0, 0]),
    new THREE.NumberKeyframeTrack("head.rotation[x]", [0, 0.22, 0.44], [-0.15, 0.06, 0.18]),
    new THREE.NumberKeyframeTrack("jaw.rotation[x]", [0, 0.22, 0.44], [0.22, 0.3, 0.08]),
    new THREE.NumberKeyframeTrack("tail.rotation[x]", [0, 0.22, 0.44], [0.05, -0.15, 0.2]),
    new THREE.NumberKeyframeTrack("legFL.rotation[x]", [0, 0.22, 0.44], [0.68, 0.78, 0.35]),
    new THREE.NumberKeyframeTrack("legFR.rotation[x]", [0, 0.22, 0.44], [0.68, 0.78, 0.35]),
    new THREE.NumberKeyframeTrack("legBL.rotation[x]", [0, 0.22, 0.44], [-0.72, -0.62, 0.22]),
    new THREE.NumberKeyframeTrack("legBR.rotation[x]", [0, 0.22, 0.44], [-0.72, -0.62, 0.22]),
  ]);

  // 5. LANDING: Shock-absorbing touchdown on destination intersection
  const landing = new THREE.AnimationClip("LANDING", 0.16, [
    new THREE.NumberKeyframeTrack("torso.position[y]", [0, 0.07, 0.16], [0, -0.055, -0.015]),
    new THREE.NumberKeyframeTrack("legFL.rotation[x]", [0, 0.08, 0.16], [0.28, -0.22, -0.1]),
    new THREE.NumberKeyframeTrack("legFR.rotation[x]", [0, 0.08, 0.16], [0.28, -0.22, -0.1]),
    new THREE.NumberKeyframeTrack("legBL.rotation[x]", [0, 0.08, 0.16], [0.2, 0.25, 0.1]),
    new THREE.NumberKeyframeTrack("legBR.rotation[x]", [0, 0.08, 0.16], [0.2, 0.25, 0.1]),
  ]);

  // 6. FEEDING: Brief, non-graphic lowered-head feeding motion with subtle jaw movement
  const feeding = new THREE.AnimationClip("FEEDING", 0.52, [
    new THREE.NumberKeyframeTrack("torso.position[y]", [0, 0.1, 0.42, 0.52], [-0.015, -0.038, -0.035, 0]),
    new THREE.NumberKeyframeTrack("torso.rotation[x]", [0, 0.1, 0.42, 0.52], [0, 0.18, 0.16, 0]),
    new THREE.NumberKeyframeTrack(
      "head.rotation[x]",
      [0, 0.1, 0.2, 0.3, 0.4, 0.52],
      [0.12, 0.48, 0.36, 0.5, 0.38, 0]
    ),
    new THREE.NumberKeyframeTrack(
      "jaw.rotation[x]",
      [0, 0.1, 0.18, 0.26, 0.34, 0.42, 0.52],
      [0, 0.24, 0.04, 0.26, 0.05, 0.2, 0]
    ),
    new THREE.NumberKeyframeTrack("tail.rotation[y]", [0, 0.26, 0.52], [0, 0.3, 0]),
  ]);

  // 7. VICTORY: Proud celebratory stance
  const victory = new THREE.AnimationClip("VICTORY", 0.65, [
    new THREE.NumberKeyframeTrack("torso.position[y]", [0, 0.32, 0.65], [0, 0.15, 0]),
    new THREE.NumberKeyframeTrack("head.rotation[x]", [0, 0.32, 0.65], [0, -0.22, 0]),
    new THREE.NumberKeyframeTrack("tail.rotation[y]", [0, 0.32, 0.65], [-0.35, 0.35, -0.35]),
  ]);

  return {
    IDLE: idle,
    WALKING: walk,
    ANTICIPATION: anticipation,
    JUMP_CAPTURE: jumpCapture,
    LANDING: landing,
    FEEDING: feeding,
    VICTORY: victory,
  };
}

/**
 * Detailed procedural 3D Bengal Tiger piece with Three.js AnimationMixer
 * and TigerAnimationMachine (IDLE, WALKING, ANTICIPATION, JUMP_CAPTURE, LANDING, FEEDING, VICTORY).
 * - Normal Tiger movement ALWAYS uses WALKING (never jumping).
 * - Legal captures perform Anticipation -> Pounce Leap -> Red Impact -> Brief Feeding -> Idle.
 */
export function TigerModel3D({
  targetX,
  targetZ,
  moveCommand = null,
  isSelected = false,
  isVictory = false,
  seedOffset = 0,
  onCaptureImpact,
}: TigerModel3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const rigRef = useRef<THREE.Group>(null);
  const leapPitchRef = useRef<THREE.Group>(null);

  const machineRef = useRef<TigerAnimationMachine | null>(null);
  if (!machineRef.current) {
    machineRef.current = new TigerAnimationMachine(targetX, targetZ);
  }

  const stripeTex = useMemo(() => createTigerStripeTexture(), []);
  useEffect(() => () => stripeTex.dispose(), [stripeTex]);

  const clips = useMemo(() => buildTigerAnimationClips(), []);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Partial<Record<TigerAnimState, THREE.AnimationAction>>>({});
  const currentClipStateRef = useRef<TigerAnimState>("IDLE");
  const activeCaptureMetaRef = useRef<{ moveId: number; overX: number; overZ: number } | null>(null);

  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    const mixer = new THREE.AnimationMixer(rig);
    mixerRef.current = mixer;

    const map: Partial<Record<TigerAnimState, THREE.AnimationAction>> = {};
    (Object.keys(clips) as TigerAnimState[]).forEach((st) => {
      const act = mixer.clipAction(clips[st]);
      if (
        st === "ANTICIPATION" ||
        st === "JUMP_CAPTURE" ||
        st === "LANDING" ||
        st === "FEEDING"
      ) {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = true;
      }
      map[st] = act;
    });
    actionsRef.current = map;

    map.IDLE?.reset().play();
    if (map.IDLE) map.IDLE.time = (seedOffset % 2.6 + 2.6) % 2.6;
    currentClipStateRef.current = "IDLE";

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(rig);
      mixerRef.current = null;
    };
  }, [clips, seedOffset]);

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
    machineRef.current?.enqueueCommand(moveCommand);
  }, [moveCommand]);

  // Snap stationary piece if Undo or Reconnect changed board state without a moveCommand
  useEffect(() => {
    const m = machineRef.current;
    if (!m) return;
    if (
      m.state === "IDLE" &&
      Math.hypot(targetX - m.x, targetZ - m.z) > 0.02 &&
      !moveCommand
    ) {
      m.snapTo(targetX, targetZ);
    }
  }, [moveCommand, targetX, targetZ]);

  useFrame((state, delta) => {
    const grp = rootRef.current;
    const machine = machineRef.current;
    if (!grp || !machine) return;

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
        pose.state === "ANTICIPATION" || pose.state === "JUMP_CAPTURE" ? 0.08 : 0.12;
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
        <group ref={rigRef} scale={0.76}>
          <group name="torso">
            {/* Muscular Striped Bengal Torso */}
            <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <capsuleGeometry args={[0.145, 0.32, 10, 18]} />
              <meshStandardMaterial map={stripeTex} roughness={0.62} metalness={0.04} />
            </mesh>

            {/* White Underbelly Chest Accent */}
            <mesh position={[0, 0.24, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
              <capsuleGeometry args={[0.11, 0.2, 8, 12]} />
              <meshStandardMaterial color="#FDF6EC" roughness={0.75} />
            </mesh>

            {/* Articulated Head, White Muzzle, Subtle Jaw, Ears & Amber Eyes */}
            <group name="head" position={[0, 0.43, 0.25]}>
              <mesh castShadow>
                <sphereGeometry args={[0.145, 18, 16]} />
                <meshStandardMaterial map={stripeTex} roughness={0.6} />
              </mesh>
              {/* White Cheek Ruffs */}
              <mesh position={[-0.1, -0.02, 0.04]}>
                <sphereGeometry args={[0.068, 10, 10]} />
                <meshStandardMaterial color="#FAF3E8" roughness={0.78} />
              </mesh>
              <mesh position={[0.1, -0.02, 0.04]}>
                <sphereGeometry args={[0.068, 10, 10]} />
                <meshStandardMaterial color="#FAF3E8" roughness={0.78} />
              </mesh>
              {/* Upper White Muzzle + Dark Nose */}
              <mesh position={[0, -0.028, 0.12]}>
                <sphereGeometry args={[0.072, 12, 10]} />
                <meshStandardMaterial color="#FFFDF9" roughness={0.7} />
              </mesh>
              <mesh position={[0, -0.008, 0.185]}>
                <sphereGeometry args={[0.026, 10, 8]} />
                <meshStandardMaterial color="#2A1810" roughness={0.4} />
              </mesh>
              {/* Articulated Lower Jaw for Subtle Feeding Motion */}
              <group name="jaw" position={[0, -0.065, 0.08]}>
                <mesh position={[0, -0.01, 0.035]}>
                  <capsuleGeometry args={[0.036, 0.035, 6, 8]} />
                  <meshStandardMaterial color="#FAF3E8" roughness={0.78} />
                </mesh>
              </group>
              {/* Glowing Expressive Amber Eyes */}
              {([-1, 1] as const).map((s) => (
                <group key={s} position={[s * 0.062, 0.032, 0.125]}>
                  <mesh>
                    <sphereGeometry args={[0.024, 10, 10]} />
                    <meshStandardMaterial
                      color="#FBBF24"
                      emissive="#F59E0B"
                      emissiveIntensity={0.7}
                    />
                  </mesh>
                  <mesh position={[0, 0, 0.015]}>
                    <sphereGeometry args={[0.012, 8, 8]} />
                    <meshBasicMaterial color="#0F172A" />
                  </mesh>
                </group>
              ))}
              {/* Rounded Tiger Ears with Dark Backs */}
              {([-1, 1] as const).map((s) => (
                <group
                  key={`ear_${s}`}
                  position={[s * 0.095, 0.12, -0.02]}
                  rotation={[0, 0, -s * 0.3]}
                >
                  <mesh castShadow>
                    <sphereGeometry args={[0.042, 10, 10]} />
                    <meshStandardMaterial color="#1E140C" roughness={0.7} />
                  </mesh>
                  <mesh position={[0, 0, 0.018]}>
                    <sphereGeometry args={[0.024, 8, 8]} />
                    <meshStandardMaterial color="#FDEBD0" roughness={0.7} />
                  </mesh>
                </group>
              ))}
            </group>

            {/* Animated Curved Striped Tail */}
            <group name="tail" position={[0, 0.34, -0.24]}>
              <mesh position={[0, 0.08, -0.1]} rotation={[-0.7, 0, 0]} castShadow>
                <capsuleGeometry args={[0.028, 0.22, 6, 10]} />
                <meshStandardMaterial map={stripeTex} roughness={0.65} />
              </mesh>
              <mesh position={[0, 0.16, -0.2]}>
                <sphereGeometry args={[0.032, 8, 8]} />
                <meshStandardMaterial color="#1A120B" roughness={0.7} />
              </mesh>
            </group>
          </group>

          {/* Four Articulated Legs + White Paws (soles flush at y = 0!) */}
          {(
            [
              ["legFL", -0.1, 0.22, 0.15],
              ["legFR", 0.1, 0.22, 0.15],
              ["legBL", -0.1, 0.22, -0.15],
              ["legBR", 0.1, 0.22, -0.15],
            ] as const
          ).map(([legName, lx, ly, lz]) => (
            <group key={legName} name={legName} position={[lx, ly, lz]}>
              <mesh position={[0, -0.1, 0]} castShadow>
                <capsuleGeometry args={[0.044, 0.12, 6, 12]} />
                <meshStandardMaterial map={stripeTex} roughness={0.65} />
              </mesh>
              <mesh position={[0, -0.195, 0.018]} castShadow>
                <sphereGeometry args={[0.05, 10, 10]} />
                <meshStandardMaterial color="#FAF3E8" roughness={0.75} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
