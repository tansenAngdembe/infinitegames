"use client";

import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { shortestAngleDiff } from "@/lib/echoheist/core";
import type { EchoRuntimeRef } from "./runtime";

interface ThiefCharacterProps {
  runtimeRef: MutableRefObject<EchoRuntimeRef>;
}

/**
 * Stylized low-poly neo-noir stealth thief:
 * - Idle breathing loop
 * - Crisp run cycle + lower crouched sneak cycle
 * - Body lean into turns
 * - Squash & stretch on start/stop
 * - Stumble & fall animation when caught
 * - Victory spin/hop pose at exit
 * - Phase Step cyan dissolve flicker
 * - Baked soft blob shadow underneath (mobile-friendly, no shadow maps!)
 */
export function ThiefCharacter({ runtimeRef }: ThiefCharacterProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRigRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const visorMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const cloakMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const phaseAuraRef = useRef<THREE.Mesh>(null);

  const gaitPhaseRef = useRef(0);
  const fallProgressRef = useRef(0);
  const victoryTimeRef = useRef(0);

  useFrame((_, delta) => {
    const rt = runtimeRef.current;
    const state = rt.sim.getState();
    const p = state.player;
    const alpha = rt.alpha;

    if (!rootRef.current || !bodyRigRef.current) return;

    // Interpolated position & facing for silky 60 -> 144 Hz fluidity
    const ix = p.prevX + (p.x - p.prevX) * alpha;
    const iz = p.prevY + (p.y - p.prevY) * alpha;
    const facingDiff = shortestAngleDiff(p.prevFacing, p.facing);
    const iFacing = p.prevFacing + facingDiff * alpha;

    rootRef.current.position.set(ix, 0, iz);
    // Three.js Y rotation: angle 0 faces +X, so rotation.y = -angle + PI/2 aligns +Z model nose
    rootRef.current.rotation.y = -iFacing + Math.PI / 2;

    const moving = p.speed > 0.35;
    if (p.alive && !p.victory) {
      fallProgressRef.current = 0;
      victoryTimeRef.current = 0;

      const strideFreq = p.sneaking ? 7.0 : 12.5;
      if (moving) {
        gaitPhaseRef.current += delta * strideFreq;
      }

      const swing = moving ? Math.sin(gaitPhaseRef.current) : 0;
      const bounce = moving
        ? Math.abs(Math.sin(gaitPhaseRef.current)) * (p.sneaking ? 0.04 : 0.095)
        : Math.sin(rt.elapsed * 3.2) * 0.032; // Idle breathing loop

      // Crouch stance when sneaking
      const crouchY = p.sneaking ? -0.14 : 0;
      const forwardPitch = p.sneaking
        ? 0.28
        : moving
          ? 0.16
          : 0.02;

      // Subtle squash & stretch on start and stop
      const stretchY =
        1 +
        p.startSquash * 0.14 -
        p.stopSquash * 0.13 +
        (p.sneaking ? -0.1 : 0);
      const squashXZ =
        1 -
        p.startSquash * 0.08 +
        p.stopSquash * 0.09 +
        (p.sneaking ? 0.06 : 0);

      bodyRigRef.current.position.set(0, Math.max(0, bounce) + crouchY, 0);
      bodyRigRef.current.scale.set(squashXZ, stretchY, squashXZ);
      bodyRigRef.current.rotation.set(
        forwardPitch,
        0,
        -p.turnLean * 0.75 // Dynamic lean into turns!
      );

      // Articulated limbs
      const armAmp = p.sneaking ? 0.38 : 0.72;
      const legAmp = p.sneaking ? 0.42 : 0.8;
      if (leftArmRef.current) leftArmRef.current.rotation.x = swing * armAmp;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -swing * armAmp;
      if (leftLegRef.current) leftLegRef.current.rotation.x = -swing * legAmp;
      if (rightLegRef.current) rightLegRef.current.rotation.x = swing * legAmp;
    } else if (!p.alive) {
      // Stumble & fall when caught
      fallProgressRef.current = Math.min(1, fallProgressRef.current + delta * 3.8);
      const f = fallProgressRef.current;
      bodyRigRef.current.rotation.set(-f * 1.35, f * 0.5, f * 0.4);
      bodyRigRef.current.position.set(0, Math.sin(f * Math.PI) * 0.16 - f * 0.24, 0);
      bodyRigRef.current.scale.set(1, 1, 1);
      if (leftArmRef.current) leftArmRef.current.rotation.x = -f * 1.4;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -f * 1.2;
    } else if (p.victory) {
      // Victory celebratory hop & spin at exit
      victoryTimeRef.current += delta;
      const vt = victoryTimeRef.current;
      const hop = Math.abs(Math.sin(vt * 6.5)) * 0.36;
      bodyRigRef.current.position.set(0, hop, 0);
      bodyRigRef.current.rotation.set(-0.08, vt * 5.2, 0);
      bodyRigRef.current.scale.set(1, 1 + hop * 0.25, 1);
      if (leftArmRef.current) leftArmRef.current.rotation.x = -2.4;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -2.4;
    }

    // Phase Step dissolve & cyan glow flicker
    const phasing = p.phaseTicks > 0;
    if (cloakMatRef.current) {
      cloakMatRef.current.transparent = phasing;
      cloakMatRef.current.opacity = phasing ? 0.42 + Math.sin(rt.elapsed * 45) * 0.2 : 1;
      cloakMatRef.current.emissiveIntensity = phasing ? 2.2 : p.sneaking ? 0.35 : 0.75;
    }
    if (visorMatRef.current) {
      visorMatRef.current.emissiveIntensity =
        p.victory ? 3.0 : !p.alive ? 0.4 : phasing ? 3.2 : 2.1 + Math.sin(rt.elapsed * 5) * 0.25;
    }
    if (phaseAuraRef.current) {
      phaseAuraRef.current.visible = phasing;
      if (phasing) {
        phaseAuraRef.current.rotation.y += delta * 14;
      }
    }
  });

  return (
    <group ref={rootRef}>
      {/* Baked Soft Blob Shadow (Zero shadow-map cost on mobile!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.55} />
      </mesh>

      {/* Articulated Stylized Neo-Noir Thief */}
      <group ref={bodyRigRef}>
        {/* Legs */}
        <mesh ref={leftLegRef} position={[-0.12, 0.22, 0]}>
          <boxGeometry args={[0.13, 0.34, 0.14]} />
          <meshStandardMaterial color="#0F172A" roughness={0.6} metalness={0.2} />
        </mesh>
        <mesh ref={rightLegRef} position={[0.12, 0.22, 0]}>
          <boxGeometry args={[0.13, 0.34, 0.14]} />
          <meshStandardMaterial color="#0F172A" roughness={0.6} metalness={0.2} />
        </mesh>

        {/* Sleek Stealth Cloak / Torso */}
        <mesh position={[0, 0.56, 0]}>
          <cylinderGeometry args={[0.18, 0.27, 0.5, 8]} />
          <meshStandardMaterial
            ref={cloakMatRef}
            color="#0B243A"
            emissive="#06B6D4"
            emissiveIntensity={0.75}
            roughness={0.35}
            metalness={0.45}
          />
        </mesh>

        {/* Glowing Cyan Utility Belt Trim */}
        <mesh position={[0, 0.42, 0]}>
          <cylinderGeometry args={[0.245, 0.255, 0.06, 8]} />
          <meshStandardMaterial
            color="#22D3EE"
            emissive="#22D3EE"
            emissiveIntensity={1.6}
          />
        </mesh>

        {/* Arms */}
        <mesh ref={leftArmRef} position={[-0.26, 0.58, 0]}>
          <boxGeometry args={[0.11, 0.34, 0.12]} />
          <meshStandardMaterial color="#132B45" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh ref={rightArmRef} position={[0.26, 0.58, 0]}>
          <boxGeometry args={[0.11, 0.34, 0.12]} />
          <meshStandardMaterial color="#132B45" roughness={0.45} metalness={0.35} />
        </mesh>

        {/* Hooded Head */}
        <mesh position={[0, 0.94, 0]}>
          <dodecahedronGeometry args={[0.21, 0]} />
          <meshStandardMaterial
            color="#0E1E36"
            emissive="#0891B2"
            emissiveIntensity={0.45}
            roughness={0.35}
            metalness={0.4}
          />
        </mesh>

        {/* Glowing Cyan Neo-Noir Visor Facing +Z */}
        <mesh position={[0, 0.94, 0.17]}>
          <boxGeometry args={[0.24, 0.08, 0.08]} />
          <meshStandardMaterial
            ref={visorMatRef}
            color="#67E8F9"
            emissive="#00F0FF"
            emissiveIntensity={2.2}
          />
        </mesh>

        {/* Phase Step Cyber Ring Aura */}
        <mesh ref={phaseAuraRef} position={[0, 0.55, 0]} visible={false}>
          <torusGeometry args={[0.45, 0.04, 8, 24]} />
          <meshBasicMaterial color="#22D3EE" transparent opacity={0.85} />
        </mesh>
      </group>
    </group>
  );
}
