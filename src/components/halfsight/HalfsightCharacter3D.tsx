"use client";

/**
 * Articulated stylized-realistic PBR humanoid Explorer rig for Halfsight.
 * Replaces the placeholder capsule while leaving physics colliders completely untouched.
 *
 * Driven by a clean velocity-based animation state machine:
 * - Idle breathing, velocity-blended Walk/Run/Sprint, Jump/Airborne, Soft/Hard Land crouch
 * - Body lean into acceleration, head look-at, secondary spring scarf/tether tail
 * - Lens-swap hand-to-visor gesture, Ping pointing gesture, Respawn materialize
 * - Works identically for local AND remote multiplayer players (derived from synced velocity,
 *   zero extra per-bone network traffic!).
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { LensType } from "@/lib/halfsight/core";

export interface CharacterAnimInput {
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  alive: boolean;
  swapGestureTimer: number;
  pingGestureTimer: number;
  headLookYaw: number;
  ropeStrain: number; // 0..1
}

interface HalfsightCharacter3DProps {
  lens: LensType;
  isLocal?: boolean;
  animRef: React.MutableRefObject<CharacterAnimInput>;
  castShadow?: boolean;
}

function getArmorPalette(lens: LensType, isLocal: boolean) {
  if (lens === "omniscient") {
    return {
      suit: "#2E1A47",
      plate: "#E2E8F0",
      visor: "#D946EF",
      glow: "#C084FC",
      scarf: "#A855F7",
    };
  }
  if (lens === "oracle") {
    return {
      suit: "#3B181E",
      plate: "#F1F5F9",
      visor: "#F97316",
      glow: "#FB923C",
      scarf: "#EF4444",
    };
  }
  return {
    suit: isLocal ? "#162A45" : "#1E3A5F",
    plate: "#E2E8F0",
    visor: "#0EA5E9",
    glow: "#38BDF8",
    scarf: "#0284C7",
  };
}

export function HalfsightCharacter3D({
  lens,
  isLocal = false,
  animRef,
  castShadow = true,
}: HalfsightCharacter3DProps) {
  const palette = getArmorPalette(lens, isLocal);

  const rootRef = useRef<THREE.Group>(null);
  const pelvisRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const scarfRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);

  const cycleRef = useRef(0);
  const landSquashRef = useRef(0);
  const wasGroundedRef = useRef(true);
  const scarfAngleRef = useRef(0);
  const materializeRef = useRef(1);
  const wasAliveRef = useRef(true);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, Math.max(0.001, rawDelta));
    const t = state.clock.elapsedTime;
    const anim = animRef.current;

    const speed = Math.hypot(anim.vx, anim.vz);
    const speedNorm = Math.min(1, speed / 7.4);

    // Detect respawn materialize effect
    if (anim.alive && !wasAliveRef.current) {
      materializeRef.current = 0.05;
    }
    wasAliveRef.current = anim.alive;
    if (materializeRef.current < 1) {
      materializeRef.current = Math.min(1, materializeRef.current + dt * 2.8);
    }

    // Detect landing squash (soft vs hard)
    if (anim.grounded && !wasGroundedRef.current) {
      landSquashRef.current = Math.min(0.28, Math.abs(anim.vy) * 0.025 + 0.08);
    }
    wasGroundedRef.current = anim.grounded;
    landSquashRef.current = Math.max(0, landSquashRef.current - dt * 1.4);

    // Advance locomotion phase proportionally to speed
    if (anim.grounded && speed > 0.25) {
      cycleRef.current += dt * (4.5 + speedNorm * 6.5);
    }
    const stride = Math.sin(cycleRef.current);
    const strideCos = Math.cos(cycleRef.current);

    if (rootRef.current) {
      const s = materializeRef.current;
      rootRef.current.scale.set(s, s * (1 - landSquashRef.current * 0.45), s);
    }

    // Pelvis height & subtle breathing / stride bob
    if (pelvisRef.current) {
      const bob =
        anim.grounded && speed > 0.25
          ? Math.abs(stride) * (0.04 + speedNorm * 0.06)
          : Math.sin(t * 2.4) * 0.014;
      pelvisRef.current.position.y = 0.72 + bob - landSquashRef.current * 0.16;
      // Death collapse tilt
      pelvisRef.current.rotation.x = anim.alive ? 0 : Math.PI * 0.48;
    }

    // Torso lean into sprint/acceleration & breathing
    if (torsoRef.current) {
      const targetLeanX =
        (anim.grounded ? speedNorm * 0.18 : 0.1) + anim.ropeStrain * 0.16;
      torsoRef.current.rotation.x +=
        (targetLeanX - torsoRef.current.rotation.x) * Math.min(1, dt * 10);
      torsoRef.current.rotation.y = anim.grounded ? stride * 0.08 * speedNorm : 0;
    }

    // Head look-at & breathing nod
    if (headRef.current) {
      const clampedYaw = Math.max(-0.55, Math.min(0.55, anim.headLookYaw));
      headRef.current.rotation.y +=
        (clampedYaw - headRef.current.rotation.y) * Math.min(1, dt * 8);
      headRef.current.rotation.x = Math.sin(t * 2.1) * 0.03;
    }

    // Legs: velocity-blended walk/run swing vs airborne knee-tuck
    const legSwing = anim.grounded ? stride * (0.35 + speedNorm * 0.52) * Math.min(1, speed / 1.2) : 0;
    if (leftLegRef.current && rightLegRef.current) {
      if (!anim.grounded) {
        leftLegRef.current.rotation.x = -0.42;
        rightLegRef.current.rotation.x = 0.28;
      } else {
        leftLegRef.current.rotation.x = legSwing;
        rightLegRef.current.rotation.x = -legSwing;
      }
    }

    // Arms: opposite leg swing + lens-swap hand-to-visor gesture + ping point gesture!
    if (leftArmRef.current && rightArmRef.current) {
      const armSwing = -legSwing * 0.85;
      leftArmRef.current.rotation.x = anim.grounded ? armSwing : -0.55;
      leftArmRef.current.rotation.z = 0.08 + speedNorm * 0.08;

      if (anim.swapGestureTimer > 0) {
        // Right hand raises to visor!
        rightArmRef.current.rotation.x = -2.15;
        rightArmRef.current.rotation.z = 0.35;
      } else if (anim.pingGestureTimer > 0) {
        // Right arm extends forward pointing!
        rightArmRef.current.rotation.x = -1.45;
        rightArmRef.current.rotation.z = -0.05;
      } else {
        rightArmRef.current.rotation.x = anim.grounded ? -armSwing : -0.55;
        rightArmRef.current.rotation.z = -(0.08 + speedNorm * 0.08);
      }
    }

    // Secondary spring scarf/cable motion behind backpack
    if (scarfRef.current) {
      const targetScarf = 0.12 + speedNorm * 0.65 + (anim.grounded ? 0 : 0.45);
      scarfAngleRef.current +=
        (targetScarf - scarfAngleRef.current) * Math.min(1, dt * 7);
      scarfRef.current.rotation.x =
        scarfAngleRef.current + Math.sin(t * 6 + strideCos) * (0.04 + speedNorm * 0.08);
    }

    // Contact shadow shrinks softly when jumping
    if (shadowRef.current) {
      const scale = anim.grounded ? 1 : 0.68;
      shadowRef.current.scale.set(scale, scale, 1);
    }
  });

  return (
    <group>
      {/* Grounded contact shadow + subtle role halo */}
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.48} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <ringGeometry args={[0.42, 0.54, 24]} />
        <meshBasicMaterial color={palette.glow} transparent opacity={0.78} side={THREE.DoubleSide} />
      </mesh>

      <group ref={rootRef}>
        <group ref={pelvisRef} position={[0, 0.72, 0]}>
          {/* Pelvis / Tactical Belt */}
          <mesh castShadow={castShadow}>
            <boxGeometry args={[0.36, 0.16, 0.22]} />
            <meshStandardMaterial color="#1E293B" roughness={0.48} metalness={0.55} />
          </mesh>

          {/* Left Leg */}
          <group ref={leftLegRef} position={[-0.11, -0.06, 0]}>
            <mesh position={[0, -0.22, 0]} castShadow={castShadow}>
              <capsuleGeometry args={[0.075, 0.26, 6, 10]} />
              <meshStandardMaterial color={palette.suit} roughness={0.62} metalness={0.18} />
            </mesh>
            <mesh position={[0, -0.5, 0.02]} castShadow={castShadow}>
              <boxGeometry args={[0.14, 0.18, 0.22]} />
              <meshStandardMaterial color="#0F172A" roughness={0.4} metalness={0.65} />
            </mesh>
          </group>

          {/* Right Leg */}
          <group ref={rightLegRef} position={[0.11, -0.06, 0]}>
            <mesh position={[0, -0.22, 0]} castShadow={castShadow}>
              <capsuleGeometry args={[0.075, 0.26, 6, 10]} />
              <meshStandardMaterial color={palette.suit} roughness={0.62} metalness={0.18} />
            </mesh>
            <mesh position={[0, -0.5, 0.02]} castShadow={castShadow}>
              <boxGeometry args={[0.14, 0.18, 0.22]} />
              <meshStandardMaterial color="#0F172A" roughness={0.4} metalness={0.65} />
            </mesh>
          </group>

          {/* Upper Torso */}
          <group ref={torsoRef} position={[0, 0.1, 0]}>
            {/* Armored Chestplate */}
            <mesh position={[0, 0.2, 0]} castShadow={castShadow}>
              <boxGeometry args={[0.42, 0.42, 0.26]} />
              <meshStandardMaterial
                color={palette.plate}
                roughness={0.32}
                metalness={0.45}
              />
            </mesh>
            {/* Glowing Chest Core */}
            <mesh position={[0, 0.24, 0.135]}>
              <boxGeometry args={[0.14, 0.08, 0.02]} />
              <meshStandardMaterial
                color={palette.visor}
                emissive={palette.glow}
                emissiveIntensity={1.5}
                toneMapped={false}
              />
            </mesh>

            {/* Tactical Backpack */}
            <mesh position={[0, 0.22, -0.19]} castShadow={castShadow}>
              <boxGeometry args={[0.3, 0.36, 0.16]} />
              <meshStandardMaterial color="#1E293B" roughness={0.42} metalness={0.65} />
            </mesh>
            {/* Secondary Motion Scarf / Energy Ribbon */}
            <group ref={scarfRef} position={[0, 0.36, -0.25]}>
              <mesh position={[0, -0.18, -0.04]}>
                <boxGeometry args={[0.16, 0.36, 0.035]} />
                <meshStandardMaterial
                  color={palette.scarf}
                  emissive={palette.glow}
                  emissiveIntensity={0.45}
                  roughness={0.65}
                />
              </mesh>
            </group>

            {/* Left Arm */}
            <group ref={leftArmRef} position={[-0.27, 0.34, 0]}>
              <mesh position={[0, -0.02, 0]} castShadow={castShadow}>
                <sphereGeometry args={[0.095, 10, 10]} />
                <meshStandardMaterial color={palette.plate} roughness={0.3} metalness={0.5} />
              </mesh>
              <mesh position={[0, -0.22, 0]} castShadow={castShadow}>
                <capsuleGeometry args={[0.062, 0.28, 6, 10]} />
                <meshStandardMaterial color={palette.suit} roughness={0.58} metalness={0.22} />
              </mesh>
            </group>

            {/* Right Arm */}
            <group ref={rightArmRef} position={[0.27, 0.34, 0]}>
              <mesh position={[0, -0.02, 0]} castShadow={castShadow}>
                <sphereGeometry args={[0.095, 10, 10]} />
                <meshStandardMaterial color={palette.plate} roughness={0.3} metalness={0.5} />
              </mesh>
              <mesh position={[0, -0.22, 0]} castShadow={castShadow}>
                <capsuleGeometry args={[0.062, 0.28, 6, 10]} />
                <meshStandardMaterial color={palette.suit} roughness={0.58} metalness={0.22} />
              </mesh>
            </group>

            {/* Head & Glowing Role Visor */}
            <group ref={headRef} position={[0, 0.56, 0]}>
              <mesh castShadow={castShadow}>
                <sphereGeometry args={[0.24, 16, 16]} />
                <meshStandardMaterial
                  color={palette.plate}
                  roughness={0.22}
                  metalness={0.35}
                />
              </mesh>
              {/* Curved Tactical Visor */}
              <mesh position={[0, 0.01, 0.185]}>
                <boxGeometry args={[0.31, 0.13, 0.12]} />
                <meshStandardMaterial
                  color={palette.visor}
                  emissive={palette.glow}
                  emissiveIntensity={1.65}
                  roughness={0.12}
                  metalness={0.8}
                  toneMapped={false}
                />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
