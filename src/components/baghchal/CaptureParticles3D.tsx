"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export interface CaptureBurstEvent {
  moveId: number;
  x: number;
  z: number;
}

interface ParticleSlot {
  vx: number;
  vy: number;
  vz: number;
  px: number;
  py: number;
  pz: number;
  baseScale: number;
}

const PARTICLE_COUNT = 16;
const BURST_LIFETIME = 0.48;

/**
 * Pooled stylized red particle burst & subtle impact flash ring.
 * - Zero per-burst geometry or material allocations (reuses 16 pooled meshes).
 * - Appears ONLY on a validated Tiger capture impact (never on normal movement).
 * - Family-friendly, compact, quick fade-out, and full Three.js resource disposal on unmount.
 */
export function CaptureParticles3D({ burst }: { burst: CaptureBurstEvent | null }) {
  const groupRef = useRef<THREE.Group>(null);
  const flashRingRef = useRef<THREE.Mesh>(null);
  const meshRefs = useRef<Array<THREE.Mesh | null>>(Array(PARTICLE_COUNT).fill(null));

  const lastMoveIdRef = useRef<number>(-1);
  const activeTimeRef = useRef<number>(999);
  const originRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });

  const slotsRef = useRef<ParticleSlot[]>(
    Array.from({ length: PARTICLE_COUNT }, () => ({
      vx: 0,
      vy: 0,
      vz: 0,
      px: 0,
      py: 0,
      pz: 0,
      baseScale: 1,
    }))
  );

  const particleGeo = useMemo(() => new THREE.SphereGeometry(0.036, 8, 8), []);
  const particleMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#EF4444",
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    []
  );
  const ringGeo = useMemo(() => new THREE.RingGeometry(0.08, 0.24, 24), []);
  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#FB7185",
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    return () => {
      particleGeo.dispose();
      particleMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
    };
  }, [particleGeo, particleMat, ringGeo, ringMat]);

  useEffect(() => {
    if (!burst || burst.moveId <= lastMoveIdRef.current) return;
    lastMoveIdRef.current = burst.moveId;
    originRef.current = { x: burst.x, z: burst.z };
    activeTimeRef.current = 0;

    // Seed radial particle velocities deterministically around the impact point
    slotsRef.current.forEach((slot, i) => {
      const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + (i % 2) * 0.22;
      const radialSpeed = 0.85 + (i % 4) * 0.26;
      slot.px = 0;
      slot.py = 0.12;
      slot.pz = 0;
      slot.vx = Math.cos(angle) * radialSpeed;
      slot.vy = 1.05 + (i % 3) * 0.35;
      slot.vz = Math.sin(angle) * radialSpeed;
      slot.baseScale = 0.75 + (i % 3) * 0.22;
    });
  }, [burst]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp) return;

    if (activeTimeRef.current >= BURST_LIFETIME) {
      if (grp.visible) grp.visible = false;
      return;
    }

    const dt = Math.min(delta, 0.05);
    activeTimeRef.current += dt;
    const u = Math.min(1, activeTimeRef.current / BURST_LIFETIME);
    const fade = Math.max(0, 1 - u * u);

    grp.visible = true;
    grp.position.set(originRef.current.x, 0.02, originRef.current.z);

    particleMat.opacity = fade * 0.92;

    slotsRef.current.forEach((slot, idx) => {
      slot.vy -= 3.6 * dt; // Gentle gravity arc
      slot.px += slot.vx * dt;
      slot.py = Math.max(0.02, slot.py + slot.vy * dt);
      slot.pz += slot.vz * dt;
      slot.vx *= 1 - 2.4 * dt;
      slot.vz *= 1 - 2.4 * dt;

      const m = meshRefs.current[idx];
      if (m) {
        m.position.set(slot.px, slot.py, slot.pz);
        m.scale.setScalar(Math.max(0.05, slot.baseScale * (1 - u * 0.65)));
      }
    });

    if (flashRingRef.current) {
      const ringProgress = Math.min(1, activeTimeRef.current / 0.26);
      const ringScale = 0.65 + ringProgress * 1.45;
      flashRingRef.current.scale.set(ringScale, ringScale, 1);
      ringMat.opacity = Math.max(0, (1 - ringProgress) * 0.75);
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <mesh
        ref={flashRingRef}
        geometry={ringGeo}
        material={ringMat}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.012, 0]}
      />
      {Array.from({ length: PARTICLE_COUNT }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshRefs.current[i] = el;
          }}
          geometry={particleGeo}
          material={particleMat}
        />
      ))}
    </group>
  );
}
