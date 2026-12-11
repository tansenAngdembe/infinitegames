"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import {
  type LagstepLevel,
  type LagstepSimState,
  SIM_DT,
  stepLagstepSim,
} from "@/lib/lagstep/core";

export interface LagstepInputRef {
  x: number;
  z: number;
}

interface LagstepSceneProps {
  level: LagstepLevel;
  simRef: React.MutableRefObject<LagstepSimState>;
  inputRef: React.MutableRefObject<LagstepInputRef>;
  paused: boolean;
  onSimEvent: (ev: "key" | "doorOpen" | "laserHit" | "bladeHit" | "victory") => void;
  onHudTick: (snapshot: {
    time: number;
    keysCollected: number;
    keysTotal: number;
    doorUnlocked: boolean;
    status: LagstepSimState["status"];
  }) => void;
}

function ProceduralVaultRoom({ level }: { level: LagstepLevel }) {
  const halfW = level.width / 2;
  const halfH = level.height / 2;
  const wallHeight = 2.05;
  const wallThick = 0.22;

  const gridLines = useMemo(() => {
    const pts: number[] = [];
    for (let x = 0; x <= level.width; x++) {
      const wx = x - halfW;
      pts.push(wx, 0.012, -halfH, wx, 0.012, halfH);
    }
    for (let z = 0; z <= level.height; z++) {
      const wz = z - halfH;
      pts.push(-halfW, 0.012, wz, halfW, 0.012, wz);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, [level.width, level.height, halfW, halfH]);

  useEffect(() => {
    return () => {
      gridLines.dispose();
    };
  }, [gridLines]);

  return (
    <group>
      {/* Main Vault Floor Slab */}
      <mesh position={[0, -0.16, 0]} receiveShadow>
        <boxGeometry args={[level.width + 0.04, 0.32, level.height + 0.04]} />
        <meshStandardMaterial color="#141A2E" roughness={0.82} metalness={0.18} />
      </mesh>

      {/* Crisp Isometric Grid Lines */}
      <lineSegments geometry={gridLines}>
        <lineBasicMaterial color="#253152" transparent opacity={0.85} />
      </lineSegments>

      {/* Back-North Wall (z = -halfH) */}
      <mesh position={[0, wallHeight / 2 - 0.04, -halfH - wallThick / 2]} receiveShadow castShadow>
        <boxGeometry args={[level.width + wallThick * 2, wallHeight, wallThick]} />
        <meshStandardMaterial color="#1C243D" roughness={0.75} metalness={0.22} />
      </mesh>
      {/* Top trim edge on North Wall */}
      <mesh position={[0, wallHeight - 0.02, -halfH - wallThick / 2]}>
        <boxGeometry args={[level.width + wallThick * 2 + 0.02, 0.06, wallThick + 0.03]} />
        <meshStandardMaterial color="#2C385C" roughness={0.5} metalness={0.4} />
      </mesh>

      {/* Back-West Wall (x = -halfW) */}
      <mesh position={[-halfW - wallThick / 2, wallHeight / 2 - 0.04, 0]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, wallHeight, level.height]} />
        <meshStandardMaterial color="#182038" roughness={0.78} metalness={0.2} />
      </mesh>
      {/* Top trim edge on West Wall */}
      <mesh position={[-halfW - wallThick / 2, wallHeight - 0.02, 0]}>
        <boxGeometry args={[wallThick + 0.03, 0.06, level.height + 0.02]} />
        <meshStandardMaterial color="#283456" roughness={0.5} metalness={0.4} />
      </mesh>

      {/* Obstacles: Crates & Pillars */}
      {level.obstacles.map((obs) =>
        obs.kind === "crate" ? (
          <group key={obs.id} position={[obs.x, 0, obs.z]} rotation={[0, obs.rotY ?? 0, 0]}>
            <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.72, 0.72, 0.72]} />
              <meshStandardMaterial color="#232E4D" roughness={0.7} metalness={0.28} />
            </mesh>
            <mesh position={[0, 0.14, 0]}>
              <boxGeometry args={[0.76, 0.09, 0.76]} />
              <meshStandardMaterial color="#33426B" roughness={0.5} metalness={0.45} />
            </mesh>
            <mesh position={[0, 0.58, 0]}>
              <boxGeometry args={[0.76, 0.09, 0.76]} />
              <meshStandardMaterial color="#33426B" roughness={0.5} metalness={0.45} />
            </mesh>
          </group>
        ) : (
          <group key={obs.id} position={[obs.x, 0, obs.z]}>
            <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.62, 0.2, 0.62]} />
              <meshStandardMaterial color="#2B3759" roughness={0.6} metalness={0.35} />
            </mesh>
            <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.46, 1.65, 0.46]} />
              <meshStandardMaterial color="#1E2845" roughness={0.72} metalness={0.25} />
            </mesh>
            <mesh position={[0, 1.88, 0]} castShadow>
              <boxGeometry args={[0.62, 0.16, 0.62]} />
              <meshStandardMaterial color="#314069" roughness={0.5} metalness={0.4} />
            </mesh>
          </group>
        )
      )}
    </group>
  );
}

function ProceduralExitPortal({
  level,
  simRef,
}: {
  level: LagstepLevel;
  simRef: React.MutableRefObject<LagstepSimState>;
}) {
  const halfH = level.height / 2;
  const portalMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lockBarRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  useFrame((state) => {
    const unlocked = simRef.current.doorUnlocked;
    const pulse = 0.85 + 0.2 * Math.sin(state.clock.elapsedTime * 4);
    if (portalMatRef.current) {
      portalMatRef.current.color.set(unlocked ? "#22D39A" : "#334155");
      portalMatRef.current.emissive.set(unlocked ? "#22D39A" : "#EF4444");
      portalMatRef.current.emissiveIntensity = unlocked ? 1.8 * pulse : 0.45;
    }
    if (lockBarRef.current) {
      lockBarRef.current.visible = !unlocked;
    }
    if (lightRef.current) {
      lightRef.current.color.set(unlocked ? "#22D39A" : "#EF4444");
      lightRef.current.intensity = unlocked ? 2.4 * pulse : 0.8;
    }
  });

  return (
    <group position={[level.exit.x, 0.88, -halfH + 0.02]}>
      {/* Outer Frame */}
      <mesh>
        <boxGeometry args={[1.12, 1.48, 0.12]} />
        <meshStandardMaterial color="#2B3D5E" roughness={0.45} metalness={0.5} />
      </mesh>
      {/* Glowing Inner Portal */}
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[0.92, 1.24, 0.08]} />
        <meshStandardMaterial
          ref={portalMatRef}
          color="#22D39A"
          emissive="#22D39A"
          emissiveIntensity={1.8}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>
      {/* Lock Crossbar (visible when locked) */}
      <mesh ref={lockBarRef} position={[0, 0, 0.1]}>
        <boxGeometry args={[0.88, 0.14, 0.06]} />
        <meshStandardMaterial
          color="#EF4444"
          emissive="#EF4444"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>
      <pointLight ref={lightRef} position={[0, 0, 0.55]} distance={4.2} decay={2} />
    </group>
  );
}

function ProceduralRunner({ simRef }: { simRef: React.MutableRefObject<LagstepSimState> }) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const r = simRef.current.runner;

    if (rootRef.current) {
      rootRef.current.position.set(r.x, 0.02, r.z);
      const curY = rootRef.current.rotation.y;
      let diff = r.yaw - curY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rootRef.current.rotation.y = curY + diff * Math.min(1, dt * 14);
    }

    if (bodyRef.current && leftArmRef.current && rightArmRef.current && leftLegRef.current && rightLegRef.current) {
      if (r.anim === "Run") {
        const swing = Math.sin(t * 14);
        bodyRef.current.position.y = Math.abs(Math.cos(t * 14)) * 0.07;
        bodyRef.current.rotation.x = 0.12;
        bodyRef.current.rotation.z = 0;
        leftLegRef.current.rotation.x = swing * 0.7;
        rightLegRef.current.rotation.x = -swing * 0.7;
        leftArmRef.current.rotation.x = -swing * 0.55;
        rightArmRef.current.rotation.x = swing * 0.55;
      } else if (r.anim === "Hit_Laser" || r.anim === "Hit_Blade") {
        bodyRef.current.position.y = 0.05;
        bodyRef.current.rotation.x = -0.75;
        bodyRef.current.rotation.z = Math.sin(t * 40) * 0.14;
        leftArmRef.current.rotation.x = -1.1;
        rightArmRef.current.rotation.x = -1.1;
        leftLegRef.current.rotation.x = 0.3;
        rightLegRef.current.rotation.x = -0.3;
      } else if (r.anim === "Victory") {
        bodyRef.current.position.y = Math.abs(Math.sin(t * 8)) * 0.25;
        bodyRef.current.rotation.x = 0;
        bodyRef.current.rotation.z = 0;
        leftArmRef.current.rotation.x = -2.4;
        rightArmRef.current.rotation.x = -2.4;
        leftLegRef.current.rotation.x = 0;
        rightLegRef.current.rotation.x = 0;
      } else if (r.anim === "PickUp_Key") {
        bodyRef.current.position.y = -0.05;
        bodyRef.current.rotation.x = 0.35;
        bodyRef.current.rotation.z = 0;
        leftArmRef.current.rotation.x = -0.6;
        rightArmRef.current.rotation.x = -0.8;
      } else {
        // Idle breathing
        bodyRef.current.position.y = Math.sin(t * 3.2) * 0.025;
        bodyRef.current.rotation.x = 0;
        bodyRef.current.rotation.z = 0;
        leftLegRef.current.rotation.x = 0;
        rightLegRef.current.rotation.x = 0;
        leftArmRef.current.rotation.x = Math.sin(t * 2.5) * 0.06;
        rightArmRef.current.rotation.x = -Math.sin(t * 2.5) * 0.06;
      }
    }
  });

  return (
    <group ref={rootRef}>
      {/* Contact Shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.34, 20]} />
        <meshBasicMaterial color="#050812" transparent opacity={0.55} />
      </mesh>

      <group ref={bodyRef}>
        {/* Legs (Dark Slate Trousers) */}
        <mesh ref={leftLegRef} position={[-0.1, 0.24, 0]} castShadow>
          <capsuleGeometry args={[0.065, 0.28, 6, 10]} />
          <meshStandardMaterial color="#475569" roughness={0.7} />
        </mesh>
        <mesh ref={rightLegRef} position={[0.1, 0.24, 0]} castShadow>
          <capsuleGeometry args={[0.065, 0.28, 6, 10]} />
          <meshStandardMaterial color="#475569" roughness={0.7} />
        </mesh>

        {/* Orange Jacket Torso */}
        <mesh position={[0, 0.68, 0]} castShadow>
          <boxGeometry args={[0.42, 0.52, 0.24]} />
          <meshStandardMaterial color="#EA7320" roughness={0.55} metalness={0.08} />
        </mesh>

        {/* Red Scarf Collar */}
        <mesh position={[0, 0.94, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.17, 0.09, 14]} />
          <meshStandardMaterial color="#DC2626" roughness={0.6} />
        </mesh>

        {/* Arms */}
        <mesh ref={leftArmRef} position={[-0.27, 0.66, 0]} castShadow>
          <capsuleGeometry args={[0.058, 0.3, 6, 10]} />
          <meshStandardMaterial color="#F97316" roughness={0.55} />
        </mesh>
        <mesh ref={rightArmRef} position={[0.27, 0.66, 0]} castShadow>
          <capsuleGeometry args={[0.058, 0.3, 6, 10]} />
          <meshStandardMaterial color="#F97316" roughness={0.55} />
        </mesh>

        {/* Head */}
        <mesh position={[0, 1.15, 0]} castShadow>
          <sphereGeometry args={[0.17, 16, 16]} />
          <meshStandardMaterial color="#F3C9A6" roughness={0.65} />
        </mesh>
        {/* Hair Cap */}
        <mesh position={[0, 1.21, -0.02]}>
          <sphereGeometry args={[0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#1E293B" roughness={0.8} />
        </mesh>
      </group>

      {/* Floating "You" Tag matching reference UI */}
      <Html position={[0.42, 0.35, 0.25]} center distanceFactor={14} style={{ pointerEvents: "none" }}>
        <span className="select-none text-xs font-semibold tracking-wide text-orange-400 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          You
        </span>
      </Html>
    </group>
  );
}

function ProceduralOrb({ simRef }: { simRef: React.MutableRefObject<LagstepSimState> }) {
  const groupRef = useRef<THREE.Group>(null);
  const sphereRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const o = simRef.current.orb;
    if (groupRef.current) {
      groupRef.current.position.set(o.x, 0, o.z);
    }
    if (sphereRef.current) {
      sphereRef.current.position.y = 0.72 + Math.sin(t * 3.4) * 0.08;
      const s = 1 + Math.sin(t * 4.5) * 0.05;
      sphereRef.current.scale.setScalar(s);
    }
    if (ringRef.current) {
      const rs = 1 + Math.sin(t * 3.0) * 0.1;
      ringRef.current.scale.set(rs, rs, 1);
    }
  });

  return (
    <group ref={groupRef}>
      {/* Translucent Cyan Ground Aura Disc */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <circleGeometry args={[0.68, 28]} />
        <meshBasicMaterial color="#32D9F5" transparent opacity={0.14} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.028, 0]}>
        <ringGeometry args={[0.38, 0.43, 28]} />
        <meshBasicMaterial color="#32D9F5" transparent opacity={0.45} />
      </mesh>

      {/* Glowing Cyan Orb Core + Glass Halo */}
      <group ref={sphereRef} position={[0, 0.72, 0]}>
        <mesh>
          <sphereGeometry args={[0.25, 24, 24]} />
          <meshStandardMaterial
            color="#4EE8FF"
            emissive="#22D3EE"
            emissiveIntensity={2.1}
            roughness={0.15}
            toneMapped={false}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.35, 20, 20]} />
          <meshBasicMaterial color="#32D9F5" transparent opacity={0.22} />
        </mesh>
        <pointLight color="#32D9F5" intensity={3.2} distance={5.2} decay={2} />
      </group>

      {/* Floating "Orb" Tag matching reference UI */}
      <Html position={[0.48, 0.92, -0.1]} center distanceFactor={14} style={{ pointerEvents: "none" }}>
        <span className="select-none text-xs font-semibold tracking-wide text-cyan-300 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          Orb
        </span>
      </Html>
    </group>
  );
}

function DashedLagTrail({ simRef }: { simRef: React.MutableRefObject<LagstepSimState> }) {
  const COUNT = 28;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const trail = simRef.current.trail;
    const step = Math.max(1, Math.floor((trail.length - 1) / COUNT));
    for (let i = 0; i < COUNT; i++) {
      const idxA = Math.min(trail.length - 1, i * step);
      const idxB = Math.min(trail.length - 1, idxA + Math.max(1, Math.floor(step * 0.55)));
      const a = trail[idxA];
      const b = trail[idxB];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.01) {
        dummy.position.set(a.x, 0.05, a.z);
        dummy.scale.set(0.055, 0.02, 0.055);
        dummy.rotation.set(0, 0, 0);
      } else {
        dummy.position.set((a.x + b.x) / 2, 0.055, (a.z + b.z) / 2);
        dummy.rotation.set(0, Math.atan2(dx, dz), 0);
        dummy.scale.set(0.06, 0.02, Math.min(0.22, dist * 0.72));
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, COUNT]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="#32D9F5" transparent opacity={0.85} />
    </instancedMesh>
  );
}

function ProceduralHazardsAndKeys({
  level,
  simRef,
}: {
  level: LagstepLevel;
  simRef: React.MutableRefObject<LagstepSimState>;
}) {
  const activeBeamRefs = useRef<Array<THREE.Group | null>>([]);
  const inactiveDashRefs = useRef<Array<THREE.Group | null>>([]);
  const laserLightRefs = useRef<Array<THREE.PointLight | null>>([]);
  const bladeGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const bladeDiscRefs = useRef<Array<THREE.Group | null>>([]);
  const keyGroupRefs = useRef<Array<THREE.Group | null>>([]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const sim = simRef.current;

    for (let i = 0; i < level.lasers.length; i++) {
      const active = sim.laserActive[i];
      const beam = activeBeamRefs.current[i];
      const dash = inactiveDashRefs.current[i];
      const light = laserLightRefs.current[i];
      if (beam) {
        beam.visible = active;
        if (active) {
          const p = 1 + 0.14 * Math.sin(t * 22 + i);
          beam.scale.set(p, p, 1);
        }
      }
      if (dash) dash.visible = !active;
      if (light) light.intensity = active ? 2.4 : 0.25;
    }

    for (let i = 0; i < level.blades.length; i++) {
      const bg = bladeGroupRefs.current[i];
      const disc = bladeDiscRefs.current[i];
      const bp = sim.bladePositions[i];
      if (bg && bp) {
        bg.position.set(bp.x, 0.06, bp.z);
      }
      if (disc) {
        disc.rotation.y += dt * 7.5;
      }
    }

    for (let i = 0; i < level.keys.length; i++) {
      const kg = keyGroupRefs.current[i];
      const key = level.keys[i];
      if (kg) {
        const collected = sim.collectedKeyIds.includes(key.id);
        kg.visible = !collected;
        if (!collected) {
          kg.position.set(key.x, 0.42 + Math.sin(t * 3.2 + i) * 0.09, key.z);
          kg.rotation.y = t * 2.2;
        }
      }
    }
  });

  return (
    <>
      {/* Lasers with dual slim posts, active beam, and inactive dashed warning line */}
      {level.lasers.map((laser, i) => {
        const mx = (laser.x1 + laser.x2) / 2;
        const mz = (laser.z1 + laser.z2) / 2;
        const length = Math.hypot(laser.x2 - laser.x1, laser.z2 - laser.z1);
        const angle = Math.atan2(laser.x2 - laser.x1, laser.z2 - laser.z1);
        const dashCount = Math.max(4, Math.floor(length * 2.5));

        return (
          <group key={laser.id}>
            {/* Start & End Emitter Posts */}
            {[
              [laser.x1, laser.z1],
              [laser.x2, laser.z2],
            ].map(([px, pz], idx) => (
              <group key={idx} position={[px, 0, pz]}>
                <mesh position={[0, 0.28, 0]} castShadow>
                  <cylinderGeometry args={[0.065, 0.08, 0.56, 12]} />
                  <meshStandardMaterial color="#3B4763" roughness={0.5} metalness={0.5} />
                </mesh>
                <mesh position={[0, 0.58, 0]}>
                  <sphereGeometry args={[0.072, 12, 12]} />
                  <meshStandardMaterial
                    color="#FF3B4E"
                    emissive="#FF3B4E"
                    emissiveIntensity={2.4}
                    toneMapped={false}
                  />
                </mesh>
              </group>
            ))}

            {/* Active Red Laser Beam */}
            <group
              ref={(el) => {
                activeBeamRefs.current[i] = el;
              }}
              position={[mx, 0.46, mz]}
              rotation={[0, angle, 0]}
            >
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.036, 0.036, length, 10]} />
                <meshStandardMaterial
                  color="#FF4D5E"
                  emissive="#FF2E44"
                  emissiveIntensity={3.6}
                  toneMapped={false}
                />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.095, 0.095, length, 10]} />
                <meshBasicMaterial color="#FF2E44" transparent opacity={0.22} />
              </mesh>
            </group>

            {/* Inactive Dashed Red Warning Line (for 2s planning) */}
            <group
              ref={(el) => {
                inactiveDashRefs.current[i] = el;
              }}
              position={[mx, 0.32, mz]}
              rotation={[0, angle, 0]}
            >
              {Array.from({ length: dashCount }).map((_, dIdx) => {
                const frac = (dIdx + 0.5) / dashCount - 0.5;
                return (
                  <mesh key={dIdx} position={[0, 0, frac * length]}>
                    <boxGeometry args={[0.035, 0.02, (length / dashCount) * 0.48]} />
                    <meshBasicMaterial color="#EF4444" transparent opacity={0.38} />
                  </mesh>
                );
              })}
            </group>

            <pointLight
              ref={(el) => {
                laserLightRefs.current[i] = el;
              }}
              position={[mx, 0.55, mz]}
              color="#FF3B4E"
              intensity={2.4}
              distance={4.5}
              decay={2}
            />
          </group>
        );
      })}

      {/* Spinning Metallic Saw Blades */}
      {level.blades.map((blade, i) => (
        <group
          key={blade.id}
          ref={(el) => {
            bladeGroupRefs.current[i] = el;
          }}
          position={[blade.x, 0.06, blade.z]}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
            <circleGeometry args={[0.52, 20]} />
            <meshBasicMaterial color="#050812" transparent opacity={0.45} />
          </mesh>
          <group
            ref={(el) => {
              bladeDiscRefs.current[i] = el;
            }}
          >
            <mesh castShadow>
              <cylinderGeometry args={[0.42, 0.42, 0.06, 24]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.28} metalness={0.82} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((tIdx) => {
              const a = (tIdx * Math.PI) / 3;
              return (
                <mesh
                  key={tIdx}
                  position={[Math.cos(a) * 0.44, 0, Math.sin(a) * 0.44]}
                  rotation={[0, -a + 0.4, 0]}
                  castShadow
                >
                  <boxGeometry args={[0.2, 0.05, 0.09]} />
                  <meshStandardMaterial color="#94A3B8" roughness={0.3} metalness={0.85} />
                </mesh>
              );
            })}
            <mesh position={[0, 0.04, 0]}>
              <cylinderGeometry args={[0.13, 0.13, 0.08, 16]} />
              <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.6} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Collectible Gold Keys */}
      {level.keys.map((key, i) => (
        <group
          key={key.id}
          ref={(el) => {
            keyGroupRefs.current[i] = el;
          }}
          position={[key.x, 0.42, key.z]}
        >
          {/* Key Bow */}
          <mesh position={[-0.14, 0, 0]} castShadow>
            <torusGeometry args={[0.13, 0.042, 10, 20]} />
            <meshStandardMaterial
              color="#FACC15"
              emissive="#EAB308"
              emissiveIntensity={0.85}
              roughness={0.25}
              metalness={0.8}
            />
          </mesh>
          {/* Key Shaft */}
          <mesh position={[0.1, 0, 0]} castShadow>
            <boxGeometry args={[0.3, 0.065, 0.05]} />
            <meshStandardMaterial
              color="#FACC15"
              emissive="#EAB308"
              emissiveIntensity={0.85}
              roughness={0.25}
              metalness={0.8}
            />
          </mesh>
          {/* Key Teeth */}
          <mesh position={[0.16, -0.075, 0]}>
            <boxGeometry args={[0.05, 0.09, 0.045]} />
            <meshStandardMaterial color="#FDE047" roughness={0.25} metalness={0.85} />
          </mesh>
          <mesh position={[0.24, -0.065, 0]}>
            <boxGeometry args={[0.045, 0.075, 0.045]} />
            <meshStandardMaterial color="#FDE047" roughness={0.25} metalness={0.85} />
          </mesh>
          <pointLight color="#FACC15" intensity={2.0} distance={3.5} decay={2} />
        </group>
      ))}
    </>
  );
}

function IsometricCameraRig({ level }: { level: LagstepLevel }) {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const roomSpan = Math.max(level.width, level.height);
    const portraitBoost = aspect < 1 ? 1 / Math.max(0.58, aspect) : 1;
    const dist = (roomSpan * 1.24 + 1.5) * Math.min(1.5, portraitBoost);
    camera.position.set(dist, dist * 1.04, dist);
    camera.lookAt(0, 0.25, 0);
    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const pc = camera as THREE.PerspectiveCamera;
      pc.fov = 33;
      pc.updateProjectionMatrix();
    }
  }, [camera, level.width, level.height, size.width, size.height]);

  return null;
}

function SimulationLoop({
  level,
  simRef,
  inputRef,
  paused,
  onSimEvent,
  onHudTick,
}: LagstepSceneProps) {
  const accumRef = useRef(0);
  const hudTimerRef = useRef(0);

  useFrame((_, delta) => {
    if (paused) return;
    accumRef.current = Math.min(accumRef.current + delta, 0.1);

    // Align screen-space WASD/Arrow directions with isometric (+X, +Y, +Z) camera
    const sx = inputRef.current.x;
    const sz = inputRef.current.z;
    const cos45 = Math.SQRT1_2;
    const worldX = sx * cos45 + sz * cos45;
    const worldZ = -sx * cos45 + sz * cos45;

    while (accumRef.current >= SIM_DT) {
      stepLagstepSim(simRef.current, level, worldX, worldZ);
      for (const ev of simRef.current.events) {
        onSimEvent(ev);
      }
      accumRef.current -= SIM_DT;
    }

    hudTimerRef.current += delta;
    if (hudTimerRef.current >= 0.08) {
      hudTimerRef.current = 0;
      const s = simRef.current;
      onHudTick({
        time: s.time,
        keysCollected: s.collectedKeyIds.length,
        keysTotal: level.keys.length,
        doorUnlocked: s.doorUnlocked,
        status: s.status,
      });
    }
  });

  return null;
}

export function LagstepScene(props: LagstepSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ position: [9.5, 10.0, 9.5], fov: 33, near: 0.1, far: 100 }}
      className="h-full w-full touch-none select-none"
    >
      <color attach="background" args={["#0B0F1A"]} />
      <fog attach="fog" args={["#0B0F1A", 18, 38]} />

      <ambientLight intensity={0.62} color="#8BA6D9" />
      <directionalLight
        position={[7, 13, 6]}
        intensity={1.55}
        color="#DCEBFF"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-6, 5, -6]} intensity={0.55} color="#94A3B8" />

      <IsometricCameraRig level={props.level} />
      <SimulationLoop {...props} />

      <ProceduralVaultRoom level={props.level} />
      <ProceduralExitPortal level={props.level} simRef={props.simRef} />
      <ProceduralHazardsAndKeys level={props.level} simRef={props.simRef} />
      <DashedLagTrail simRef={props.simRef} />
      <ProceduralOrb simRef={props.simRef} />
      <ProceduralRunner simRef={props.simRef} />
    </Canvas>
  );
}
