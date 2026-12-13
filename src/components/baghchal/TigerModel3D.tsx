"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export interface TigerModel3DProps {
  targetX: number;
  targetZ: number;
  isSelected?: boolean;
  isJumpCapture?: boolean;
  isVictory?: boolean;
  seedOffset?: number;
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

function shortestAngleDiff(from: number, to: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Detailed procedural 3D Bengal Tiger piece:
 * - Muscular striped orange torso, chest, neck, head, white muzzle & cheeks, dark nose
 * - Expressive glowing amber eyes, rounded ears
 * - Four articulated legs with white paws
 * - Curved animated striped tail
 * - Smooth sliding walk, high leaping capture arc, facing travel direction, idle breathing & tail sway
 */
export function TigerModel3D({
  targetX,
  targetZ,
  isSelected = false,
  isJumpCapture = false,
  isVictory = false,
  seedOffset = 0,
}: TigerModel3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const legRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);

  const initializedRef = useRef(false);
  const posRef = useRef({ x: targetX, z: targetZ });
  const prevTargetRef = useRef({ x: targetX, z: targetZ });
  const moveStartDistRef = useRef(0);
  const yawRef = useRef(targetZ < 0 ? 0 : Math.PI);
  const targetYawRef = useRef(targetZ < 0 ? 0 : Math.PI);

  const stripeTex = useMemo(() => createTigerStripeTexture(), []);
  useEffect(() => () => stripeTex.dispose(), [stripeTex]);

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

    const tdx = targetX - prevTargetRef.current.x;
    const tdz = targetZ - prevTargetRef.current.z;
    const newStepDist = Math.hypot(tdx, tdz);
    if (newStepDist > 0.01) {
      prevTargetRef.current = { x: targetX, z: targetZ };
      moveStartDistRef.current = Math.hypot(targetX - posRef.current.x, targetZ - posRef.current.z);
      targetYawRef.current = Math.atan2(tdx, tdz);
    }

    const remDx = targetX - posRef.current.x;
    const remDz = targetZ - posRef.current.z;
    const remDist = Math.hypot(remDx, remDz);
    const speedLerp = 1 - Math.exp(-(isJumpCapture ? 8.5 : 11) * dt);

    posRef.current.x = THREE.MathUtils.lerp(posRef.current.x, targetX, speedLerp);
    posRef.current.z = THREE.MathUtils.lerp(posRef.current.z, targetZ, speedLerp);

    yawRef.current += shortestAngleDiff(yawRef.current, targetYawRef.current) * (1 - Math.exp(-12 * dt));

    // Parabolic leap arc during capture jump or subtle step bounce
    let jumpY = 0;
    let pitchX = 0;
    if (remDist > 0.03 && moveStartDistRef.current > 0.1) {
      const u = 1 - Math.min(1, remDist / moveStartDistRef.current);
      const peak = isJumpCapture || moveStartDistRef.current > 1.7 ? 0.62 : 0.1;
      jumpY = Math.sin(u * Math.PI) * peak;
      if (peak > 0.3) {
        pitchX = Math.cos(u * Math.PI) * -0.35;
      }
    } else if (isVictory) {
      jumpY = Math.abs(Math.sin(t * 5.5)) * 0.18;
    }

    const selectLift = isSelected ? 0.05 + Math.sin(t * 5) * 0.02 : 0;
    grp.position.set(posRef.current.x, jumpY + selectLift, posRef.current.z);
    grp.rotation.y = yawRef.current;

    if (bodyRef.current) {
      const breath = 1 + Math.sin(t * 2.6) * 0.022;
      bodyRef.current.scale.set(1, breath, 1);
      bodyRef.current.rotation.x = pitchX;
    }
    if (headRef.current) {
      headRef.current.rotation.y = remDist < 0.03 ? Math.sin(t * 1.3) * 0.14 : 0;
      headRef.current.rotation.x = remDist < 0.03 ? Math.sin(t * 1.9) * 0.05 : -0.08;
    }
    if (tailRef.current) {
      tailRef.current.rotation.y = Math.sin(t * 3.8) * 0.36;
      tailRef.current.rotation.x = 0.45 + Math.cos(t * 2.7) * 0.12;
    }

    // Alternating 4-leg stride while walking
    const walking = remDist > 0.03;
    const stride = walking ? Math.sin(t * 18) * 0.55 : 0;
    const legSwings = [stride, -stride, -stride, stride];
    legRefs.current.forEach((leg, i) => {
      if (leg) leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, legSwings[i], 0.3);
    });
  });

  return (
    <group ref={rootRef} position={[targetX, 0, targetZ]}>
      <group ref={bodyRef} scale={0.76}>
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

        {/* Articulated Head, White Muzzle, Ears & Amber Eyes */}
        <group ref={headRef} position={[0, 0.43, 0.25]}>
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
          {/* White Muzzle + Pink/Dark Nose */}
          <mesh position={[0, -0.035, 0.12]}>
            <sphereGeometry args={[0.075, 12, 10]} />
            <meshStandardMaterial color="#FFFDF9" roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.01, 0.185]}>
            <sphereGeometry args={[0.026, 10, 8]} />
            <meshStandardMaterial color="#2A1810" roughness={0.4} />
          </mesh>
          {/* Glowing Expressive Amber Eyes */}
          {([-1, 1] as const).map((s) => (
            <group key={s} position={[s * 0.062, 0.032, 0.125]}>
              <mesh>
                <sphereGeometry args={[0.024, 10, 10]} />
                <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={0.7} />
              </mesh>
              <mesh position={[0, 0, 0.015]}>
                <sphereGeometry args={[0.012, 8, 8]} />
                <meshBasicMaterial color="#0F172A" />
              </mesh>
            </group>
          ))}
          {/* Rounded Tiger Ears with Dark Backs */}
          {([-1, 1] as const).map((s) => (
            <group key={`ear_${s}`} position={[s * 0.095, 0.12, -0.02]} rotation={[0, 0, -s * 0.3]}>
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

        {/* Four Articulated Legs + White Paws (soles flush at y = 0!) */}
        {(
          [
            [-0.1, 0.22, 0.15],
            [0.1, 0.22, 0.15],
            [-0.1, 0.22, -0.15],
            [0.1, 0.22, -0.15],
          ] as const
        ).map(([lx, ly, lz], idx) => (
          <group
            key={idx}
            ref={(el) => {
              legRefs.current[idx] = el;
            }}
            position={[lx, ly, lz]}
          >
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

        {/* Animated Curved Striped Tail */}
        <group ref={tailRef} position={[0, 0.34, -0.24]}>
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
    </group>
  );
}
