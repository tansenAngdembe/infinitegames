"use client";

import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type {
  FallingHazardKind,
  HazardInstance,
  HazardSpawnerDef,
} from "@/lib/shadowpuzzle/core";

interface ShadowHazards3DProps {
  spawners: HazardSpawnerDef[];
  hazardsRef: MutableRefObject<HazardInstance[]>;
}

function HazardPropMesh({ kind }: { kind: FallingHazardKind }) {
  switch (kind) {
    case "crate":
      return (
        <group>
          <mesh>
            <boxGeometry args={[0.56, 0.56, 0.52]} />
            <meshStandardMaterial color="#8B5A2B" roughness={0.78} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.6, 0.1, 0.56]} />
            <meshStandardMaterial color="#593518" roughness={0.82} />
          </mesh>
        </group>
      );
    case "book":
      return (
        <group>
          <mesh position={[0, -0.09, 0]}>
            <boxGeometry args={[0.58, 0.16, 0.44]} />
            <meshStandardMaterial color="#9E2A38" roughness={0.62} />
          </mesh>
          <mesh position={[0.02, 0.09, 0]} rotation={[0, 0.25, 0]}>
            <boxGeometry args={[0.52, 0.16, 0.4]} />
            <meshStandardMaterial color="#2C5282" roughness={0.62} />
          </mesh>
        </group>
      );
    case "stone":
      return (
        <mesh>
          <dodecahedronGeometry args={[0.36, 0]} />
          <meshStandardMaterial color="#6B7280" roughness={0.88} metalness={0.08} />
        </mesh>
      );
    case "stool":
      return (
        <group>
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.32, 0.32, 0.12, 10]} />
            <meshStandardMaterial color="#9C6134" roughness={0.7} />
          </mesh>
          <mesh position={[-0.16, -0.1, 0]}>
            <cylinderGeometry args={[0.05, 0.04, 0.42, 6]} />
            <meshStandardMaterial color="#5C361B" roughness={0.75} />
          </mesh>
          <mesh position={[0.16, -0.1, 0]}>
            <cylinderGeometry args={[0.05, 0.04, 0.42, 6]} />
            <meshStandardMaterial color="#5C361B" roughness={0.75} />
          </mesh>
        </group>
      );
    case "urn":
      return (
        <group>
          <mesh>
            <sphereGeometry args={[0.3, 12, 10]} />
            <meshStandardMaterial color="#B45309" roughness={0.45} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.16, 0.12, 0.16, 10]} />
            <meshStandardMaterial color="#D97706" roughness={0.4} metalness={0.3} />
          </mesh>
        </group>
      );
  }
}

/**
 * Pooled 3D falling-object hazards with:
 * - Pulsing red-amber wall warning strip & ceiling danger marker before drop
 * - Gravity-driven tumbling 3D prop
 * - Expanding impact shockwave ring on collision
 * Zero React re-renders during gameplay (mutates Three.js refs in useFrame).
 */
export function ShadowHazards3D({
  spawners,
  hazardsRef,
}: ShadowHazards3DProps) {
  const propRefs = useRef<Array<THREE.Group | null>>([]);
  const warningBeamRefs = useRef<Array<THREE.Mesh | null>>([]);
  const warningOrbRefs = useRef<Array<THREE.Mesh | null>>([]);
  const impactRingRefs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame((state) => {
    const list = hazardsRef.current;
    const t = state.clock.elapsedTime;

    for (let i = 0; i < spawners.length; i++) {
      const h = list[i];
      const prop = propRefs.current[i];
      const beam = warningBeamRefs.current[i];
      const orb = warningOrbRefs.current[i];
      const ring = impactRingRefs.current[i];
      if (!h) continue;

      if (prop) {
        prop.visible = h.phase === "falling";
        if (prop.visible) {
          prop.position.set(h.x, h.y, 0.34);
          prop.rotation.set(h.rotX, 0.3, h.rotZ);
        }
      }

      if (beam) {
        beam.visible = h.phase === "warning" || h.phase === "falling";
        if (beam.visible) {
          const pulse = 0.5 + Math.sin(t * 24) * 0.35;
          const mat = beam.material as THREE.MeshBasicMaterial;
          mat.opacity =
            h.phase === "falling"
              ? 0.24
              : (0.14 + h.warningProgress * 0.24) * pulse;
        }
      }

      if (orb) {
        orb.visible = h.phase === "warning";
        if (orb.visible) {
          const s = 0.75 + h.warningProgress * 0.65;
          orb.scale.setScalar(s);
          orb.position.set(h.x, h.spawnY - 0.45, 0.42);
        }
      }

      if (ring) {
        ring.visible = h.phase === "impact";
        if (ring.visible) {
          const p = Math.min(1, h.impactAge / 0.45);
          ring.position.set(h.x, h.y + 0.08, 0.32);
          ring.scale.setScalar(0.5 + p * 2.1);
          const mat = ring.material as THREE.MeshBasicMaterial;
          mat.opacity = Math.max(0, (1 - p) * 0.85);
        }
      }
    }
  });

  if (spawners.length === 0) return null;

  return (
    <group>
      {spawners.map((sp, idx) => (
        <group key={sp.id}>
          {/* Vertical Red Warning Shadow Strip on Wall */}
          <mesh
            ref={(el) => {
              warningBeamRefs.current[idx] = el;
            }}
            position={[sp.x, sp.spawnY * 0.5, 0.05]}
            visible={false}
          >
            <planeGeometry args={[sp.radius * 2.1, sp.spawnY]} />
            <meshBasicMaterial
              color="#EF4444"
              transparent
              opacity={0.22}
              depthWrite={false}
            />
          </mesh>

          {/* Ceiling Danger Telegraph Orb */}
          <mesh
            ref={(el) => {
              warningOrbRefs.current[idx] = el;
            }}
            position={[sp.x, sp.spawnY - 0.45, 0.42]}
            visible={false}
          >
            <octahedronGeometry args={[0.22, 0]} />
            <meshBasicMaterial color="#F87171" />
          </mesh>

          {/* Falling 3D Prop */}
          <group
            ref={(el) => {
              propRefs.current[idx] = el;
            }}
            visible={false}
          >
            <HazardPropMesh kind={sp.kind} />
          </group>

          {/* Impact Burst Shockwave Ring */}
          <mesh
            ref={(el) => {
              impactRingRefs.current[idx] = el;
            }}
            visible={false}
          >
            <ringGeometry args={[0.25, 0.42, 24]} />
            <meshBasicMaterial
              color="#FCA5A5"
              transparent
              opacity={0.85}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
