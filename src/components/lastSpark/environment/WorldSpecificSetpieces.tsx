"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { LastSparkLevel } from "@/lib/lastSpark/types";

interface WorldSpecificSetpiecesProps {
  level: LastSparkLevel;
  restored: boolean;
  reactorIgnited?: boolean;
  reactorReady?: boolean;
}

/**
 * World-specific AAA sci-fi setpieces inspired by the reference concepts,
 * placed cleanly along perimeters & upper ceilings so they never block player movement or puzzles.
 */
export function WorldSpecificSetpieces({
  level,
  restored,
  reactorIgnited = false,
  reactorReady = false,
}: WorldSpecificSetpiecesProps) {
  const halfW = level.roomWidth / 2;
  const halfD = level.roomDepth / 2;

  const armRef1 = useRef<THREE.Group>(null);
  const armRef2 = useRef<THREE.Group>(null);
  const turbineLRef = useRef<THREE.Group>(null);
  const turbineRRef = useRef<THREE.Group>(null);
  const reactorRing1 = useRef<THREE.Mesh>(null);
  const reactorRing2 = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    if (armRef1.current) armRef1.current.rotation.z = Math.sin(t * (restored ? 1.4 : 0.3)) * 0.18;
    if (armRef2.current) armRef2.current.rotation.z = Math.cos(t * (restored ? 1.2 : 0.25)) * 0.18;

    const turbSpeed = restored ? 3.2 : 0.4;
    if (turbineLRef.current) turbineLRef.current.rotation.x += dt * turbSpeed;
    if (turbineRRef.current) turbineRRef.current.rotation.x -= dt * turbSpeed;

    const coreSpeed = reactorIgnited ? 2.2 : reactorReady ? 0.9 : 0.25;
    if (reactorRing1.current) reactorRing1.current.rotation.y += dt * coreSpeed;
    if (reactorRing2.current) reactorRing2.current.rotation.y -= dt * coreSpeed * 0.7;
  });

  // WORLD 1: MAINTENANCE STATION (Overhead Gantry, Robotic Repair Arms & Work Lights)
  if (level.worldId === 1) {
    return (
      <group name="World1MaintenanceSetpieces">
        {/* Overhead Repair Gantry Frame */}
        <group position={[0, 4.4, -1.0]}>
          <mesh>
            <boxGeometry args={[6.4, 0.22, 2.2]} />
            <meshStandardMaterial color="#182133" metalness={0.78} roughness={0.4} />
          </mesh>
          {/* Suspended Robotic Repair Arms */}
          <group ref={armRef1} position={[-1.8, -0.2, 0]}>
            <mesh position={[0, -0.65, 0]}>
              <cylinderGeometry args={[0.1, 0.12, 1.3, 12]} />
              <meshStandardMaterial color="#2A3955" metalness={0.75} roughness={0.38} />
            </mesh>
            <mesh position={[0.18, -1.35, 0]} rotation={[0, 0, 0.35]}>
              <boxGeometry args={[0.14, 0.75, 0.14]} />
              <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={restored ? 1.2 : 0.2} />
            </mesh>
          </group>
          <group ref={armRef2} position={[1.8, -0.2, 0]}>
            <mesh position={[0, -0.65, 0]}>
              <cylinderGeometry args={[0.1, 0.12, 1.3, 12]} />
              <meshStandardMaterial color="#2A3955" metalness={0.75} roughness={0.38} />
            </mesh>
            <mesh position={[-0.18, -1.35, 0]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[0.14, 0.75, 0.14]} />
              <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={restored ? 1.2 : 0.2} />
            </mesh>
          </group>
        </group>

        {/* Side Tool Cabinets & Emergency Work Floodlights */}
        {([-1, 1] as const).map((side) => (
          <group key={side} position={[side * (halfW - 0.7), 0, 1.2]}>
            <mesh position={[0, 0.65, 0]} castShadow>
              <boxGeometry args={[0.8, 1.3, 2.2]} />
              <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.48} />
            </mesh>
            <mesh position={[0, 1.45, 0]}>
              <boxGeometry args={[0.25, 0.3, 0.45]} />
              <meshStandardMaterial
                color="#FBBF24"
                emissive="#F59E0B"
                emissiveIntensity={restored ? 0.6 : 2.1}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  // WORLD 2: INDUSTRIAL MAINTENANCE WING (Huge Side Turbines & Heavy Exhaust Pipes)
  if (level.worldId === 2) {
    return (
      <group name="World2IndustrialSetpieces">
        {[
          { ref: turbineLRef, x: -halfW + 0.45 },
          { ref: turbineRRef, x: halfW - 0.45 },
        ].map((t, idx) => (
          <group key={idx} position={[t.x, 2.4, -0.8]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[1.55, 1.55, 0.45, 22]} />
              <meshStandardMaterial color="#27211C" metalness={0.75} roughness={0.45} />
            </mesh>
            <group ref={t.ref}>
              {[0, 1, 2, 3, 4, 5].map((b) => (
                <mesh key={b} rotation={[(b * Math.PI) / 3, 0, 0]}>
                  <boxGeometry args={[0.35, 2.6, 0.22]} />
                  <meshStandardMaterial
                    color="#78634B"
                    emissive="#F59E0B"
                    emissiveIntensity={restored ? 0.35 : 0.05}
                    metalness={0.7}
                    roughness={0.4}
                  />
                </mesh>
              ))}
            </group>
          </group>
        ))}
      </group>
    );
  }

  // WORLD 3: HYDROPONIC GARDEN (Glowing Cylindrical Bio-Containment Glass Pods — Reference Image 6!)
  if (level.worldId === 3) {
    const podZ = [-4.2, 0.0, 4.2];
    return (
      <group name="World3HydroponicSetpieces">
        {([-1, 1] as const).map((side) =>
          podZ.map((z, idx) => (
            <group key={`${side}_${idx}`} position={[side * (halfW - 0.95), 0, z]}>
              {/* Metal Base & Cap */}
              <mesh position={[0, 0.25, 0]}>
                <cylinderGeometry args={[0.62, 0.72, 0.5, 18]} />
                <meshStandardMaterial color="#182B27" metalness={0.7} roughness={0.45} />
              </mesh>
              <mesh position={[0, 2.75, 0]}>
                <cylinderGeometry args={[0.68, 0.62, 0.4, 18]} />
                <meshStandardMaterial color="#182B27" metalness={0.7} roughness={0.45} />
              </mesh>
              {/* Transparent Bio-Containment Glass Cylinder */}
              <mesh position={[0, 1.5, 0]}>
                <cylinderGeometry args={[0.56, 0.56, 2.1, 20]} />
                <meshPhysicalMaterial
                  color="#2DD4BF"
                  emissive="#10B981"
                  emissiveIntensity={restored ? 1.35 : 0.45}
                  transparent
                  opacity={0.42}
                  roughness={0.12}
                  metalness={0.1}
                  clearcoat={0.9}
                />
              </mesh>
              {/* Bioluminescent Flora Core Inside Pod (grows brighter & taller when restored!) */}
              <mesh
                position={[0, 1.15, 0]}
                scale={[1, restored ? 1.35 : 0.85, 1]}
              >
                <dodecahedronGeometry args={[0.32, 0]} />
                <meshStandardMaterial
                  color="#6EE7B7"
                  emissive="#34D399"
                  emissiveIntensity={restored ? 2.6 : 0.9}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))
        )}
      </group>
    );
  }

  // WORLD 4: RESEARCH LABORATORY (Overhead Circular Skylight Ring & Console Banks — Reference Images 3 & 4!)
  if (level.worldId === 4) {
    return (
      <group name="World4LabSetpieces">
        {/* Overhead Circular Skylight & Gantry Ring */}
        <group position={[0, 4.9, -1.5]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[3.4, 0.24, 12, 36]} />
            <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.35} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.18, 0]}>
            <torusGeometry args={[2.9, 0.08, 10, 36]} />
            <meshStandardMaterial
              color="#60A5FA"
              emissive="#38BDF8"
              emissiveIntensity={restored ? 2.4 : 0.65}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Side Holographic Lab Console Banks */}
        {([-1, 1] as const).map((side) => (
          <group key={side} position={[side * (halfW - 0.75), 0.75, -1.2]}>
            <mesh>
              <boxGeometry args={[0.85, 1.5, 4.8]} />
              <meshStandardMaterial color="#17203B" metalness={0.7} roughness={0.4} />
            </mesh>
            <mesh position={[side * -0.44, 0.35, 0]} rotation={[0, side * -Math.PI / 2, 0]}>
              <planeGeometry args={[4.2, 0.55]} />
              <meshStandardMaterial
                color="#38BDF8"
                emissive="#38BDF8"
                emissiveIntensity={restored ? 1.8 : 0.45}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  // WORLD 5: CENTRAL REACTOR (Colossal Vertical Cyan Plasma Core Column — Reference Image 5!)
  const col = reactorIgnited ? "#38BDF8" : reactorReady ? "#C084FC" : "#475569";
  return (
    <group name="World5ReactorSetpieces">
      {/* Massive Cylindrical Glass Reactor Chamber */}
      <group position={[0, 0, -4.5]}>
        {/* Lower Illuminated Concentric Ring Platform */}
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[2.55, 2.85, 0.28, 32]} />
          <meshStandardMaterial color="#1B1932" metalness={0.78} roughness={0.38} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 0]}>
          <ringGeometry args={[1.95, 2.35, 36]} />
          <meshStandardMaterial
            color={col}
            emissive={col}
            emissiveIntensity={reactorIgnited ? 3.0 : reactorReady ? 1.5 : 0.4}
            toneMapped={false}
          />
        </mesh>

        {/* Colossal Vertical Cyan Plasma Column */}
        <mesh position={[0, 2.8, 0]}>
          <cylinderGeometry args={[0.92, 0.92, 4.9, 24]} />
          <meshStandardMaterial
            color={col}
            emissive={col}
            emissiveIntensity={reactorIgnited ? 3.6 : reactorReady ? 1.6 : 0.3}
            transparent
            opacity={reactorIgnited ? 0.88 : 0.55}
            toneMapped={false}
          />
        </mesh>

        {/* Outer Transparent Containment Glass Cylinder */}
        <mesh position={[0, 2.8, 0]}>
          <cylinderGeometry args={[1.65, 1.65, 4.8, 28, 1, true]} />
          <meshPhysicalMaterial
            color="#BAE6FD"
            transparent
            opacity={0.22}
            roughness={0.08}
            metalness={0.15}
            clearcoat={1.0}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Heavy Rotating Mechanical Containment Rings */}
        <mesh ref={reactorRing1} position={[0, 1.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.1, 0.12, 12, 36]} />
          <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.3} />
        </mesh>
        <mesh ref={reactorRing2} position={[0, 3.7, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.25, 0.1, 12, 36]} />
          <meshStandardMaterial
            color={col}
            emissive={col}
            emissiveIntensity={reactorIgnited ? 2.4 : 0.6}
            toneMapped={false}
          />
        </mesh>

        {/* Upper Ceiling Ring Housing */}
        <mesh position={[0, 5.1, 0]}>
          <cylinderGeometry args={[2.6, 2.2, 0.5, 32]} />
          <meshStandardMaterial color="#15182B" metalness={0.8} roughness={0.35} />
        </mesh>

        <pointLight
          position={[0, 2.8, 0]}
          color={col}
          intensity={reactorIgnited ? 10 : reactorReady ? 4.5 : 1.4}
          distance={18}
          decay={2}
        />
      </group>

      {/* Recessed Horizontal Cyan Light Strips Along Side Walls (Reference Image 5!) */}
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * (halfW - 0.12), 2.2, 0]}>
          <boxGeometry args={[0.08, 0.14, halfD * 1.6]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#22D3EE"
            emissiveIntensity={reactorIgnited || restored ? 2.6 : 0.6}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
