"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { LastSparkLevel, WorldTheme } from "@/lib/lastSpark/types";
import { createSciFiTextures } from "./ProceduralSciFiMaterials";

interface StationArchitectureProps {
  level: LastSparkLevel;
  theme: WorldTheme;
  restored: boolean;
}

/**
 * Constructed AAA Sci-Fi Space Station Architecture:
 * - Brushed metallic floor plates & grated walkways with subtle PBR roughness variation
 * - Ribbed steel bulkhead walls with instanced structural support buttresses & corner stanchions
 * - Overhead ceiling trusses, exposed industrial pipes, suspended cables & recessed light bars
 * - Rotating ventilation fans & wall-mounted diagnostic monitors
 * - World Restoration Visual System: abandoned dim/flickering amber-red -> bright operational cyan/white
 */
export function StationArchitecture({
  level,
  theme,
  restored,
}: StationArchitectureProps) {
  const halfW = level.roomWidth / 2;
  const halfD = level.roomDepth / 2;
  const wallH = 5.4;

  const textures = useMemo(
    () => createSciFiTextures(theme.floorColor, theme.wallColor, theme.accentColor),
    [theme.floorColor, theme.wallColor, theme.accentColor]
  );

  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  const ceilingStripMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const floorStripMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const screenMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const fanLeftRef = useRef<THREE.Group>(null);
  const fanRightRef = useRef<THREE.Group>(null);
  const ribInstRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Build instanced structural bulkhead ribs along North, West, and East walls
  const ribTransforms = useMemo(() => {
    const list: Array<{ pos: [number, number, number]; rotY: number }> = [];
    const step = 3.2;
    for (let x = -halfW + 1.6; x <= halfW - 1.6; x += step) {
      if (Math.abs(x - level.exitDoor.x) < 1.8) continue;
      list.push({ pos: [x, wallH / 2, -halfD + 0.08], rotY: 0 });
    }
    for (let z = -halfD + 1.8; z <= halfD - 1.8; z += step) {
      list.push({ pos: [-halfW + 0.08, wallH / 2, z], rotY: Math.PI / 2 });
      list.push({ pos: [halfW - 0.08, wallH / 2, z], rotY: -Math.PI / 2 });
    }
    return list;
  }, [halfW, halfD, wallH, level.exitDoor.x]);

  useEffect(() => {
    const mesh = ribInstRef.current;
    if (!mesh) return;
    ribTransforms.forEach((r, i) => {
      dummy.position.set(r.pos[0], r.pos[1], r.pos[2]);
      dummy.rotation.set(0, r.rotY, 0);
      dummy.scale.set(0.36, wallH, 0.34);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [ribTransforms, wallH, dummy]);

  // Animate World Restoration transitions, emergency flicker, and ventilation fans
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    // Flickering damaged emergency light when abandoned vs steady bright white/cyan when restored
    const flicker =
      Math.sin(t * 17) > 0.78 && Math.sin(t * 4.3) > 0.2 ? 0.15 : 0.72;

    if (ceilingStripMatRef.current) {
      ceilingStripMatRef.current.color.set(restored ? "#E0F2FE" : "#64748B");
      ceilingStripMatRef.current.emissive.set(restored ? "#E0F2FE" : theme.accentColor);
      ceilingStripMatRef.current.emissiveIntensity = restored ? 2.4 : 0.42 * flicker;
    }

    if (floorStripMatRef.current) {
      floorStripMatRef.current.emissive.set(restored ? "#22D3EE" : theme.accentColor);
      floorStripMatRef.current.emissiveIntensity = restored ? 2.1 : 0.55;
    }

    if (beaconMatRef.current) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
      beaconMatRef.current.color.set(restored ? "#22D39A" : "#EF4444");
      beaconMatRef.current.emissive.set(restored ? "#22D39A" : "#EF4444");
      beaconMatRef.current.emissiveIntensity = restored ? 1.4 : 0.4 + pulse * 2.2;
    }

    if (screenMatRef.current) {
      screenMatRef.current.emissiveIntensity = restored ? 1.55 : 0.25 * flicker;
    }

    // Ventilation fans spin slowly when abandoned, briskly when power returns
    const fanSpeed = restored ? 4.8 : 0.85;
    if (fanLeftRef.current) fanLeftRef.current.rotation.z += dt * fanSpeed;
    if (fanRightRef.current) fanRightRef.current.rotation.z -= dt * fanSpeed;
  });

  const isWetGreenhouse = level.worldId === 3;

  return (
    <group name="StationArchitecture">
      {/* 1. Brushed Metallic Plated Floor with Grates & Roughness Variation */}
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[level.roomWidth, 0.4, level.roomDepth]} />
        <meshPhysicalMaterial
          map={textures.floorMap}
          roughnessMap={textures.floorRoughness}
          roughness={isWetGreenhouse ? 0.28 : 0.52}
          metalness={isWetGreenhouse ? 0.45 : 0.62}
          clearcoat={isWetGreenhouse ? 0.6 : 0.16}
          clearcoatRoughness={0.35}
        />
      </mesh>

      {/* Embedded Floor Walkway Light Strips (Left & Right) */}
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * (halfW - 1.2), 0.015, 0]}>
          <boxGeometry args={[0.12, 0.02, level.roomDepth - 2.2]} />
          <meshStandardMaterial
            ref={side === -1 ? floorStripMatRef : undefined}
            color={theme.accentColor}
            emissive={theme.accentColor}
            emissiveIntensity={restored ? 2.1 : 0.55}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* 2. Ribbed Steel Bulkhead Walls (North, West, East) */}
      <mesh position={[0, wallH / 2, -halfD - 0.28]} receiveShadow>
        <boxGeometry args={[level.roomWidth + 0.6, wallH, 0.56]} />
        <meshStandardMaterial
          map={textures.wallMap}
          bumpMap={textures.wallBump}
          bumpScale={0.04}
          roughness={0.56}
          metalness={0.58}
        />
      </mesh>
      <mesh position={[-halfW - 0.28, wallH / 2, 0]} receiveShadow>
        <boxGeometry args={[0.56, wallH, level.roomDepth]} />
        <meshStandardMaterial
          map={textures.wallMap}
          bumpMap={textures.wallBump}
          bumpScale={0.04}
          roughness={0.58}
          metalness={0.56}
        />
      </mesh>
      <mesh position={[halfW + 0.28, wallH / 2, 0]} receiveShadow>
        <boxGeometry args={[0.56, wallH, level.roomDepth]} />
        <meshStandardMaterial
          map={textures.wallMap}
          bumpMap={textures.wallBump}
          bumpScale={0.04}
          roughness={0.58}
          metalness={0.56}
        />
      </mesh>

      {/* Instanced Structural Wall Buttress Ribs (1 draw call!) */}
      <instancedMesh
        ref={ribInstRef}
        args={[undefined, undefined, ribTransforms.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1B2336" roughness={0.48} metalness={0.72} />
      </instancedMesh>

      {/* Reinforced Corner Stanchions */}
      {[
        [-halfW + 0.25, -halfD + 0.25],
        [halfW - 0.25, -halfD + 0.25],
        [-halfW + 0.25, halfD - 0.25],
        [halfW - 0.25, halfD - 0.25],
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, wallH / 2, cz]}>
          <boxGeometry args={[0.72, wallH + 0.2, 0.72]} />
          <meshStandardMaterial color="#141B2B" roughness={0.42} metalness={0.78} />
        </mesh>
      ))}

      {/* 3. Overhead Ceiling Trusses, Exposed Conduits & Recessed Light Bars */}
      {[-halfD * 0.55, 0, halfD * 0.55].map((zPos, i) => (
        <group key={i} position={[0, wallH - 0.25, zPos]}>
          {/* Heavy Steel Cross-Beam */}
          <mesh>
            <boxGeometry args={[level.roomWidth, 0.34, 0.42]} />
            <meshStandardMaterial color="#161E2E" roughness={0.5} metalness={0.75} />
          </mesh>
          {/* Recessed Ceiling Light Strip */}
          <mesh position={[0, -0.2, 0]}>
            <boxGeometry args={[level.roomWidth * 0.62, 0.08, 0.16]} />
            <meshStandardMaterial
              ref={i === 0 ? ceilingStripMatRef : undefined}
              color="#E0F2FE"
              emissive={theme.accentColor}
              emissiveIntensity={restored ? 2.4 : 0.42}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Overhead Longitudinal Industrial Pipes */}
      {[-halfW + 1.1, halfW - 1.1].map((px, i) => (
        <mesh
          key={i}
          position={[px, wallH - 0.55, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.14, 0.14, level.roomDepth, 12]} />
          <meshStandardMaterial color="#2C384F" roughness={0.4} metalness={0.8} />
        </mesh>
      ))}

      {/* 4. Rotating Ventilation Fans on Upper Left & Right Walls */}
      {[
        { ref: fanLeftRef, pos: [-halfW + 0.14, 3.6, -2.5] as [number, number, number], rotY: Math.PI / 2 },
        { ref: fanRightRef, pos: [halfW - 0.14, 3.6, -2.5] as [number, number, number], rotY: -Math.PI / 2 },
      ].map((f, idx) => (
        <group key={idx} position={f.pos} rotation={[0, f.rotY, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.82, 0.09, 10, 24]} />
            <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.4} />
          </mesh>
          <group ref={f.ref}>
            {[0, 1, 2, 3].map((b) => (
              <mesh key={b} rotation={[0, 0, (b * Math.PI) / 2]}>
                <boxGeometry args={[1.45, 0.22, 0.04]} />
                <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.45} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* 5. Wall-Mounted Diagnostic Monitors & Emergency Beacons */}
      {[-halfW * 0.52, halfW * 0.52].map((mx, i) => (
        <group key={i} position={[mx, 2.3, -halfD + 0.14]}>
          <mesh>
            <boxGeometry args={[2.1, 1.15, 0.16]} />
            <meshStandardMaterial color="#111827" roughness={0.45} metalness={0.7} />
          </mesh>
          <mesh position={[0, 0, 0.09]}>
            <planeGeometry args={[1.88, 0.94]} />
            <meshStandardMaterial
              ref={i === 0 ? screenMatRef : undefined}
              map={textures.screenMap}
              emissiveMap={textures.screenMap}
              emissive="#FFFFFF"
              emissiveIntensity={restored ? 1.55 : 0.25}
              roughness={0.2}
            />
          </mesh>
          {/* Emergency Status Beacon above monitor */}
          <mesh position={[0, 0.82, 0.08]}>
            <sphereGeometry args={[0.1, 12, 12]} />
            <meshStandardMaterial
              ref={i === 0 ? beaconMatRef : undefined}
              color="#EF4444"
              emissive="#EF4444"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* 6. Subtle Volumetric-Style Angled Ceiling Light Shafts (matching Reference Images 1 & 4) */}
      <mesh position={[-halfW * 0.35, 2.6, -halfD * 0.25]} rotation={[0.15, 0, -0.22]}>
        <coneGeometry args={[2.4, 5.6, 20, 1, true]} />
        <meshBasicMaterial
          color={restored ? "#E0F2FE" : theme.accentColor}
          transparent
          opacity={restored ? 0.075 : 0.045}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh position={[halfW * 0.35, 2.6, -halfD * 0.25]} rotation={[0.15, 0, 0.22]}>
        <coneGeometry args={[2.4, 5.6, 20, 1, true]} />
        <meshBasicMaterial
          color={restored ? "#E0F2FE" : theme.accentColor}
          transparent
          opacity={restored ? 0.075 : 0.045}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
