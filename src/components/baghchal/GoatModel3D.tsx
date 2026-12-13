"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export interface GoatModel3DProps {
  targetX: number;
  targetZ: number;
  isSelected?: boolean;
  isVictory?: boolean;
  seedOffset?: number;
}

function shortestAngleDiff(from: number, to: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Detailed procedural 3D Himalayan / Nepali Goat piece:
 * - Natural warm cream/ivory textured fleece body, slender neck & head
 * - Curved 3D horns, expressive drooping ears, small chin beard, dark glossy eyes
 * - Four slender legs with dark cloven hooves resting flush at y = 0
 * - Idle breathing, ear & head twitch, nimble hop when placed or moved
 */
export function GoatModel3D({
  targetX,
  targetZ,
  isSelected = false,
  isVictory = false,
  seedOffset = 0,
}: GoatModel3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftEarRef = useRef<THREE.Mesh>(null);
  const rightEarRef = useRef<THREE.Mesh>(null);
  const legRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);

  const initializedRef = useRef(false);
  const spawnPopRef = useRef(0.05);
  const posRef = useRef({ x: targetX, z: targetZ });
  const prevTargetRef = useRef({ x: targetX, z: targetZ });
  const moveStartDistRef = useRef(0);
  const yawRef = useRef(0);
  const targetYawRef = useRef(0);

  useFrame((state, delta) => {
    const grp = rootRef.current;
    if (!grp) return;
    const t = state.clock.elapsedTime + seedOffset;
    const dt = Math.min(delta, 0.05);

    if (!initializedRef.current) {
      posRef.current = { x: targetX, z: targetZ };
      prevTargetRef.current = { x: targetX, z: targetZ };
      grp.position.set(targetX, 0, targetZ);
      initializedRef.current = true;
    }

    // Smooth placement pop-in scale
    if (spawnPopRef.current < 1) {
      spawnPopRef.current = Math.min(1, spawnPopRef.current + dt * 5.5);
    }

    const tdx = targetX - prevTargetRef.current.x;
    const tdz = targetZ - prevTargetRef.current.z;
    if (Math.hypot(tdx, tdz) > 0.01) {
      prevTargetRef.current = { x: targetX, z: targetZ };
      moveStartDistRef.current = Math.hypot(targetX - posRef.current.x, targetZ - posRef.current.z);
      targetYawRef.current = Math.atan2(tdx, tdz);
    }

    const remDist = Math.hypot(targetX - posRef.current.x, targetZ - posRef.current.z);
    const lerp = 1 - Math.exp(-12 * dt);
    posRef.current.x = THREE.MathUtils.lerp(posRef.current.x, targetX, lerp);
    posRef.current.z = THREE.MathUtils.lerp(posRef.current.z, targetZ, lerp);
    yawRef.current += shortestAngleDiff(yawRef.current, targetYawRef.current) * (1 - Math.exp(-12 * dt));

    let hopY = 0;
    if (remDist > 0.03 && moveStartDistRef.current > 0.05) {
      const u = 1 - Math.min(1, remDist / moveStartDistRef.current);
      hopY = Math.sin(u * Math.PI) * 0.16;
    } else if (isVictory) {
      hopY = Math.abs(Math.sin(t * 6.5)) * 0.16;
    }

    const selectLift = isSelected ? 0.045 + Math.sin(t * 5) * 0.018 : 0;
    grp.position.set(posRef.current.x, hopY + selectLift, posRef.current.z);
    grp.rotation.y = yawRef.current;
    grp.scale.setScalar(spawnPopRef.current);

    if (bodyRef.current) {
      bodyRef.current.scale.y = 1 + Math.sin(t * 3.1) * 0.02;
    }
    if (headRef.current) {
      headRef.current.rotation.y = remDist < 0.03 ? Math.sin(t * 1.5) * 0.12 : 0;
      headRef.current.rotation.x = Math.sin(t * 2.2) * 0.06;
    }
    const earTwitch = Math.sin(t * 4.5) > 0.85 ? 0.25 : 0;
    if (leftEarRef.current) leftEarRef.current.rotation.z = 0.55 + earTwitch;
    if (rightEarRef.current) rightEarRef.current.rotation.z = -0.55 - earTwitch;

    const stride = remDist > 0.03 ? Math.sin(t * 20) * 0.5 : 0;
    const swings = [stride, -stride, -stride, stride];
    legRefs.current.forEach((leg, i) => {
      if (leg) leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, swings[i], 0.3);
    });
  });

  return (
    <group ref={rootRef} position={[targetX, 0, targetZ]}>
      <group ref={bodyRef} scale={0.72}>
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
        <group ref={headRef} position={[0, 0.42, 0.19]}>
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
            ref={leftEarRef}
            position={[-0.105, 0.03, 0.01]}
            rotation={[0, 0, 0.55]}
            castShadow
          >
            <capsuleGeometry args={[0.022, 0.07, 6, 8]} />
            <meshStandardMaterial color="#E6D7C3" roughness={0.85} />
          </mesh>
          <mesh
            ref={rightEarRef}
            position={[0.105, 0.03, 0.01]}
            rotation={[0, 0, -0.55]}
            castShadow
          >
            <capsuleGeometry args={[0.022, 0.07, 6, 8]} />
            <meshStandardMaterial color="#E6D7C3" roughness={0.85} />
          </mesh>
        </group>

        {/* Four Slender Legs + Cloven Dark Hooves (flush at y = 0!) */}
        {(
          [
            [-0.08, 0.2, 0.11],
            [0.08, 0.2, 0.11],
            [-0.08, 0.2, -0.11],
            [0.08, 0.2, -0.11],
          ] as const
        ).map(([lx, ly, lz], idx) => (
          <group
            key={idx}
            ref={(el) => {
              legRefs.current[idx] = el;
            }}
            position={[lx, ly, lz]}
          >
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

        {/* Cute Short Upturned Goat Tail */}
        <mesh position={[0, 0.34, -0.19]} rotation={[0.6, 0, 0]} castShadow>
          <capsuleGeometry args={[0.022, 0.06, 6, 8]} />
          <meshStandardMaterial color="#FAF6F0" roughness={0.85} />
        </mesh>
      </group>
    </group>
  );
}
