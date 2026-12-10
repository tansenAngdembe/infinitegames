"use client";

import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { CharacterState } from "@/lib/shadowpuzzle/core";

interface ShadowCharacter3DProps {
  charRef: MutableRefObject<CharacterState>;
  invulnRef: MutableRefObject<number>;
  victory: boolean;
}

/**
 * Cute glowing cyan/amber cube-head 3D character inspired by the reference art:
 * - Rounded glowing cube head with warm golden top crown & bright golden rectangular eyes
 * - Luminous cyan body with stubby animated swinging arms & legs
 * - Idle breathing, walking gait, jump stretch, falling wave, landing squash & victory hop!
 */
export function ShadowCharacter3D({
  charRef,
  invulnRef,
  victory,
}: ShadowCharacter3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const rigRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);

  const gaitRef = useRef(0);
  const squashRef = useRef(0);
  const wasGroundedRef = useRef(true);

  useFrame((state, delta) => {
    const c = charRef.current;
    if (!rootRef.current || !rigRef.current) return;
    const t = state.clock.elapsedTime;

    // Position flush against wall plane (z = 0.24) + blink during post-respawn invulnerability
    rootRef.current.position.set(c.x, c.y, 0.24);
    const inv = invulnRef.current;
    rootRef.current.visible = inv <= 0 || Math.sin(t * 28) > -0.35;
    const targetRotY = c.facing > 0 ? 0.35 : -0.35;
    rootRef.current.rotation.y +=
      (targetRotY - rootRef.current.rotation.y) * Math.min(1, delta * 14);

    if (!wasGroundedRef.current && c.grounded) {
      squashRef.current = 1;
    }
    wasGroundedRef.current = c.grounded;
    squashRef.current = Math.max(0, squashRef.current - delta * 6.5);

    const speed = Math.abs(c.vx);
    const walking = c.grounded && speed > 0.25;

    if (victory) {
      const hop = Math.abs(Math.sin(t * 7)) * 0.24;
      rigRef.current.position.set(0, hop, 0);
      rigRef.current.rotation.set(0, t * 4.5, 0);
      rigRef.current.scale.set(1, 1 + hop * 0.25, 1);
      if (leftArmRef.current) leftArmRef.current.rotation.z = 2.2;
      if (rightArmRef.current) rightArmRef.current.rotation.z = -2.2;
      return;
    }

    if (walking) {
      gaitRef.current += delta * 13.5;
    }
    const swing = walking ? Math.sin(gaitRef.current) : 0;

    // Squash & stretch for jumping, landing, and idle breathing
    let sy = 1 - squashRef.current * 0.18;
    let sx = 1 + squashRef.current * 0.14;
    if (!c.grounded) {
      const stretch = Math.min(0.18, Math.abs(c.vy) * 0.015);
      sy = 1 + stretch;
      sx = 1 - stretch * 0.6;
    }

    const bob = walking
      ? Math.abs(Math.sin(gaitRef.current)) * 0.05
      : c.grounded
        ? Math.sin(t * 3.5) * 0.025
        : 0;

    rigRef.current.position.set(0, bob, 0);
    rigRef.current.rotation.set(0, 0, -c.vx * 0.03);
    rigRef.current.scale.set(sx, sy, sx);

    if (!c.grounded) {
      // Arms raised while jumping/falling
      if (leftArmRef.current) leftArmRef.current.rotation.z = 1.2 + Math.sin(t * 14) * 0.2;
      if (rightArmRef.current) rightArmRef.current.rotation.z = -1.2 - Math.sin(t * 14) * 0.2;
      if (leftLegRef.current) leftLegRef.current.rotation.x = 0.35;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -0.35;
    } else {
      if (leftArmRef.current) {
        leftArmRef.current.rotation.z = 0.35;
        leftArmRef.current.rotation.x = swing * 0.7;
      }
      if (rightArmRef.current) {
        rightArmRef.current.rotation.z = -0.35;
        rightArmRef.current.rotation.x = -swing * 0.7;
      }
      if (leftLegRef.current) leftLegRef.current.rotation.x = -swing * 0.85;
      if (rightLegRef.current) rightLegRef.current.rotation.x = swing * 0.85;
    }
  });

  return (
    <group ref={rootRef}>
      <group ref={rigRef}>
        {/* Cute Stubby Cyan Legs */}
        <mesh ref={leftLegRef} position={[-0.08, 0.11, 0]}>
          <capsuleGeometry args={[0.048, 0.11, 6, 10]} />
          <meshStandardMaterial
            color="#1588CC"
            emissive="#0EA5E9"
            emissiveIntensity={0.65}
            roughness={0.3}
          />
        </mesh>
        <mesh ref={rightLegRef} position={[0.08, 0.11, 0]}>
          <capsuleGeometry args={[0.048, 0.11, 6, 10]} />
          <meshStandardMaterial
            color="#1588CC"
            emissive="#0EA5E9"
            emissiveIntensity={0.65}
            roughness={0.3}
          />
        </mesh>

        {/* Rounded Cyan Body */}
        <mesh position={[0, 0.27, 0]}>
          <boxGeometry args={[0.24, 0.22, 0.2]} />
          <meshStandardMaterial
            color="#1EA4E8"
            emissive="#22D3EE"
            emissiveIntensity={0.75}
            roughness={0.28}
          />
        </mesh>

        {/* Stubby Arms */}
        <mesh ref={leftArmRef} position={[-0.17, 0.28, 0]}>
          <capsuleGeometry args={[0.042, 0.12, 6, 10]} />
          <meshStandardMaterial
            color="#22B8F5"
            emissive="#38BDF8"
            emissiveIntensity={0.75}
            roughness={0.28}
          />
        </mesh>
        <mesh ref={rightArmRef} position={[0.17, 0.28, 0]}>
          <capsuleGeometry args={[0.042, 0.12, 6, 10]} />
          <meshStandardMaterial
            color="#22B8F5"
            emissive="#38BDF8"
            emissiveIntensity={0.75}
            roughness={0.28}
          />
        </mesh>

        {/* Glowing Cube Head (Cyan base + Warm Golden Top Crown) */}
        <mesh position={[0, 0.54, 0]}>
          <boxGeometry args={[0.36, 0.34, 0.34]} />
          <meshStandardMaterial
            color="#2AC0F8"
            emissive="#38BDF8"
            emissiveIntensity={0.85}
            roughness={0.22}
          />
        </mesh>
        {/* Warm amber-gold luminous top cap matching concept character */}
        <mesh position={[0, 0.69, 0]}>
          <boxGeometry args={[0.35, 0.08, 0.33]} />
          <meshStandardMaterial
            color="#FFC857"
            emissive="#FFB703"
            emissiveIntensity={1.55}
            roughness={0.2}
          />
        </mesh>

        {/* Two Cute Glowing Golden Rectangular Eyes */}
        <mesh position={[-0.075, 0.54, 0.175]}>
          <boxGeometry args={[0.055, 0.085, 0.02]} />
          <meshBasicMaterial color="#FFF4B0" />
        </mesh>
        <mesh position={[0.075, 0.54, 0.175]}>
          <boxGeometry args={[0.055, 0.085, 0.02]} />
          <meshBasicMaterial color="#FFF4B0" />
        </mesh>
      </group>

      {/* Soft cyan aura light around the character */}
      <pointLight position={[0, 0.45, 0.55]} color="#38BDF8" intensity={2.2} distance={3.2} />
    </group>
  );
}
