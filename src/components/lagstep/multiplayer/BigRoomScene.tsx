"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { getCharacterDefinition } from "@/lib/lagstep/characters";
import type { LagstepBigMap } from "@/lib/lagstep/maps";
import {
  computeBladePosition,
  computeGuardPose,
  computeLaserSegment,
  computeMovingWallPosition,
} from "@/lib/lagstep/multiplayerCore";
import type {
  HazardIntensity,
  LagstepMatchSnapshot,
  LagstepPublicPlayer,
} from "@/lib/lagstep/protocol";
import { CharacterModel } from "@/components/chibi/CharacterModel";
import type { ChibiAnimMode } from "@/components/chibi/types";

export interface MapPingVisual {
  id: string;
  x: number;
  z: number;
  label: string;
  color: string;
  expiresAt: number;
}

interface BigRoomSceneProps {
  map: LagstepBigMap;
  intensity: HazardIntensity;
  myPlayerId: string;
  playersMeta: LagstepPublicPlayer[];
  snapshotRef: React.MutableRefObject<LagstepMatchSnapshot | null>;
  clockOffsetMsRef: React.MutableRefObject<number>;
  matchStartedAtMs: number | null;
  zoomOutMap: boolean;
  colorblindMode: boolean;
  reducedMotion: boolean;
  pings: MapPingVisual[];
}

function InstancedStaticVault({ map }: { map: LagstepBigMap }) {
  const wallMeshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const halfW = map.width / 2;
  const halfH = map.height / 2;

  const gridLines = useMemo(() => {
    const pts: number[] = [];
    for (let x = -halfW; x <= halfW; x += 2) {
      pts.push(x, 0.015, -halfH, x, 0.015, halfH);
    }
    for (let z = -halfH; z <= halfH; z += 2) {
      pts.push(-halfW, 0.015, z, halfW, 0.015, z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, [halfW, halfH]);

  useEffect(() => {
    return () => {
      gridLines.dispose();
    };
  }, [gridLines]);

  useEffect(() => {
    const mesh = wallMeshRef.current;
    if (!mesh) return;
    map.walls.forEach((w, i) => {
      const h = w.kind === "crate" ? 0.95 : w.kind === "pillar" ? 2.2 : 1.75;
      dummy.position.set(w.x, h / 2, w.z);
      dummy.scale.set(w.w, h, w.d);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [map.walls, dummy]);

  return (
    <group>
      {/* Main Floor */}
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[map.width, 0.4, map.height]} />
        <meshStandardMaterial color="#11172A" roughness={0.85} metalness={0.15} />
      </mesh>

      <lineSegments geometry={gridLines}>
        <lineBasicMaterial color="#1F2B4A" transparent opacity={0.75} />
      </lineSegments>

      {/* Perimeter Borders */}
      <mesh position={[0, 1.0, -halfH - 0.3]}>
        <boxGeometry args={[map.width + 0.6, 2.0, 0.6]} />
        <meshStandardMaterial color="#1B243D" roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.0, halfH + 0.3]}>
        <boxGeometry args={[map.width + 0.6, 2.0, 0.6]} />
        <meshStandardMaterial color="#1B243D" roughness={0.78} />
      </mesh>
      <mesh position={[-halfW - 0.3, 1.0, 0]}>
        <boxGeometry args={[0.6, 2.0, map.height]} />
        <meshStandardMaterial color="#182038" roughness={0.78} />
      </mesh>
      <mesh position={[halfW + 0.3, 1.0, 0]}>
        <boxGeometry args={[0.6, 2.0, map.height]} />
        <meshStandardMaterial color="#182038" roughness={0.78} />
      </mesh>

      {/* Instanced Walls, Pillars & Crates (1 draw call!) */}
      {map.walls.length > 0 && (
        <instancedMesh ref={wallMeshRef} args={[undefined, undefined, map.walls.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#232E4D" roughness={0.7} metalness={0.25} />
        </instancedMesh>
      )}

      {/* Conveyors */}
      {map.conveyors.map((cv) => (
        <mesh key={cv.id} position={[cv.x, 0.03, cv.z]}>
          <boxGeometry args={[cv.w, 0.05, cv.d]} />
          <meshStandardMaterial color="#1E3A5F" emissive="#0284C7" emissiveIntensity={0.25} roughness={0.5} />
        </mesh>
      ))}

      {/* Floor Patches (Slow / Slippery) */}
      {map.floorPatches.map((fp) => (
        <mesh key={fp.id} position={[fp.x, 0.025, fp.z]}>
          <boxGeometry args={[fp.w, 0.03, fp.d]} />
          <meshStandardMaterial
            color={fp.kind === "slippery" ? "#38BDF8" : "#A855F7"}
            transparent
            opacity={0.24}
            roughness={fp.kind === "slippery" ? 0.1 : 0.9}
          />
        </mesh>
      ))}

      {/* Teleporter Pairs */}
      {map.teleporters.map((tp) => (
        <group key={tp.id}>
          {[
            [tp.ax, tp.az],
            [tp.bx, tp.bz],
          ].map(([tx, tz], idx) => (
            <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[tx, 0.04, tz]}>
              <ringGeometry args={[0.55, 0.88, 24]} />
              <meshBasicMaterial color={tp.color} transparent opacity={0.85} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Checkpoints */}
      {map.checkpoints.map((cp) => (
        <mesh key={cp.id} rotation={[-Math.PI / 2, 0, 0]} position={[cp.x, 0.03, cp.z]}>
          <ringGeometry args={[cp.radius - 0.14, cp.radius, 28]} />
          <meshBasicMaterial color="#10B981" transparent opacity={0.35} />
        </mesh>
      ))}

      {/* Exit Portal */}
      <group position={[map.exit.x, 0.95, map.exit.z]}>
        <mesh>
          <boxGeometry args={[2.6, 1.9, 0.25]} />
          <meshStandardMaterial
            color="#22D39A"
            emissive="#22D39A"
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </mesh>
        <Html position={[0, 1.45, 0]} center distanceFactor={24} style={{ pointerEvents: "none" }}>
          <span className="rounded bg-emerald-500/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-950">
            Exit
          </span>
        </Html>
      </group>
    </group>
  );
}

function DynamicHazardsLayer({
  map,
  intensity,
  snapshotRef,
  clockOffsetMsRef,
  matchStartedAtMs,
}: {
  map: LagstepBigMap;
  intensity: HazardIntensity;
  snapshotRef: React.MutableRefObject<LagstepMatchSnapshot | null>;
  clockOffsetMsRef: React.MutableRefObject<number>;
  matchStartedAtMs: number | null;
}) {
  const laserRefs = useRef<Array<THREE.Mesh | null>>([]);
  const bladeRefs = useRef<Array<THREE.Group | null>>([]);
  const movingWallRefs = useRef<Array<THREE.Mesh | null>>([]);
  const guardRefs = useRef<Array<THREE.Group | null>>([]);
  const doorRefs = useRef<Array<THREE.Mesh | null>>([]);
  const plateRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const keyRefs = useRef<Array<THREE.Group | null>>([]);

  useFrame((state, delta) => {
    const snap = snapshotRef.current;
    // Synchronized deterministic match clock!
    const t =
      snap?.matchElapsedSec ??
      (matchStartedAtMs
        ? Math.max(0, (Date.now() + clockOffsetMsRef.current - matchStartedAtMs) / 1000)
        : 0);

    // 1. Lasers
    map.lasers.forEach((l, i) => {
      const m = laserRefs.current[i];
      if (!m) return;
      const seg = computeLaserSegment(l, t, intensity);
      m.visible = seg.active;
      const mx = (seg.x1 + seg.x2) / 2;
      const mz = (seg.z1 + seg.z2) / 2;
      const len = Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1);
      const angle = Math.atan2(seg.x2 - seg.x1, seg.z2 - seg.z1);
      m.position.set(mx, 0.52, mz);
      m.rotation.set(Math.PI / 2, 0, -angle);
      m.scale.set(1, Math.max(0.1, len), 1);
    });

    // 2. Blades
    map.blades.forEach((b, i) => {
      const g = bladeRefs.current[i];
      if (!g) return;
      const pos = computeBladePosition(b, t, intensity);
      g.position.set(pos.x, 0.08, pos.z);
      g.rotation.y += Math.min(delta, 0.05) * 7.5;
    });

    // 3. Moving Walls
    map.movingWalls.forEach((mw, i) => {
      const m = movingWallRefs.current[i];
      if (!m) return;
      const pos = computeMovingWallPosition(mw, t, intensity);
      m.position.set(pos.x, 0.85, pos.z);
    });

    // 4. Patrol Guard Robots
    map.guards.forEach((g, i) => {
      const grp = guardRefs.current[i];
      if (!grp) return;
      const pose = computeGuardPose(g, t, intensity);
      grp.position.set(pose.x, 0.05, pose.z);
      grp.rotation.y = pose.yaw;
    });

    // 5. Pressure Plates & Linked Doors
    const pressed = new Set(snap?.platesPressed ?? []);
    map.plates.forEach((pl, i) => {
      const mat = plateRefs.current[i];
      if (mat) {
        mat.emissiveIntensity = pressed.has(pl.id) ? 2.2 : 0.35;
      }
    });
    map.linkedDoors.forEach((door, i) => {
      const m = doorRefs.current[i];
      if (!m) return;
      const isOpen = door.requiredPlateIds.some((pid) => pressed.has(pid));
      m.position.y = isOpen ? -0.9 : 0.9;
    });

    // 6. Keys
    const sharedKeys = new Set(snap?.sharedKeys ?? []);
    map.keys.forEach((k, i) => {
      const g = keyRefs.current[i];
      if (!g) return;
      g.visible = !sharedKeys.has(k.id);
      g.position.y = 0.5 + Math.sin(state.clock.elapsedTime * 3 + i) * 0.1;
      g.rotation.y = state.clock.elapsedTime * 2.0;
    });
  });

  return (
    <>
      {map.lasers.map((l, i) => (
        <mesh
          key={l.id}
          ref={(el) => {
            laserRefs.current[i] = el;
          }}
        >
          <cylinderGeometry args={[0.055, 0.055, 1, 8]} />
          <meshStandardMaterial
            color="#FF3B4E"
            emissive="#FF2E44"
            emissiveIntensity={3.5}
            toneMapped={false}
          />
        </mesh>
      ))}

      {map.blades.map((b, i) => (
        <group
          key={b.id}
          ref={(el) => {
            bladeRefs.current[i] = el;
          }}
        >
          <mesh>
            <cylinderGeometry args={[0.56, 0.56, 0.08, 18]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.1, 12]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
        </group>
      ))}

      {map.movingWalls.map((mw, i) => (
        <mesh
          key={mw.id}
          ref={(el) => {
            movingWallRefs.current[i] = el;
          }}
        >
          <boxGeometry args={[mw.w, 1.7, mw.d]} />
          <meshStandardMaterial color="#334155" emissive="#F97316" emissiveIntensity={0.22} roughness={0.55} />
        </mesh>
      ))}

      {map.guards.map((g, i) => (
        <group
          key={g.id}
          ref={(el) => {
            guardRefs.current[i] = el;
          }}
        >
          {/* Robot Chassis */}
          <mesh position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.32, 0.38, 0.95, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.88, 0.25]}>
            <boxGeometry args={[0.32, 0.12, 0.12]} />
            <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={2.6} toneMapped={false} />
          </mesh>
          {/* Vision Cone */}
          <mesh
            position={[0, 0.06, g.visionRange * 0.5]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <coneGeometry args={[Math.tan(g.visionHalfAngle) * g.visionRange, g.visionRange, 16, 1, true]} />
            <meshBasicMaterial color="#EF4444" transparent opacity={0.18} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      {map.plates.map((pl, i) => (
        <mesh key={pl.id} position={[pl.x, 0.04, pl.z]}>
          <cylinderGeometry args={[pl.radius, pl.radius, 0.06, 20]} />
          <meshStandardMaterial
            ref={(el) => {
              plateRefs.current[i] = el;
            }}
            color={pl.color}
            emissive={pl.color}
            emissiveIntensity={0.4}
          />
        </mesh>
      ))}

      {map.linkedDoors.map((d, i) => (
        <mesh
          key={d.id}
          ref={(el) => {
            doorRefs.current[i] = el;
          }}
          position={[d.x, 0.9, d.z]}
        >
          <boxGeometry args={[d.w, 1.8, d.d]} />
          <meshStandardMaterial color={d.color} emissive={d.color} emissiveIntensity={0.55} transparent opacity={0.82} />
        </mesh>
      ))}

      {map.keys.map((k, i) => (
        <group
          key={k.id}
          ref={(el) => {
            keyRefs.current[i] = el;
          }}
          position={[k.x, 0.5, k.z]}
        >
          <mesh>
            <torusGeometry args={[0.22, 0.07, 10, 18]} />
            <meshStandardMaterial color={k.color} emissive={k.color} emissiveIntensity={1.4} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function RemoteOrLocalPlayerActor({
  playerMeta,
  snapshotRef,
  colorblindMode,
}: {
  playerMeta: LagstepPublicPlayer;
  snapshotRef: React.MutableRefObject<LagstepMatchSnapshot | null>;
  colorblindMode: boolean;
}) {
  const charDef = getCharacterDefinition(playerMeta.characterId);
  const accent = colorblindMode ? charDef.colorblindAccent : charDef.accentColor;

  const orbRef = useRef<THREE.Group>(null);
  const runnerRef = useRef<THREE.Group>(null);
  const linkLineRef = useRef<THREE.Mesh>(null);
  const animModeRef = useRef<ChibiAnimMode>("Idle");

  useFrame((_, delta) => {
    const snap = snapshotRef.current;
    const p = snap?.players.find((sp) => sp.id === playerMeta.playerId);
    if (!p) return;

    const lerp = Math.min(1, delta * 14);
    animModeRef.current = p.anim === "Idle" ? "ShyIdle" : p.anim;

    if (orbRef.current) {
      orbRef.current.position.x = THREE.MathUtils.lerp(orbRef.current.position.x, p.ox, lerp);
      orbRef.current.position.z = THREE.MathUtils.lerp(orbRef.current.position.z, p.oz, lerp);
    }
    if (runnerRef.current) {
      runnerRef.current.position.x = THREE.MathUtils.lerp(runnerRef.current.position.x, p.rx, lerp);
      runnerRef.current.position.z = THREE.MathUtils.lerp(runnerRef.current.position.z, p.rz, lerp);
      runnerRef.current.rotation.y = p.ryaw;
    }
    if (linkLineRef.current && orbRef.current && runnerRef.current) {
      const ox = orbRef.current.position.x;
      const oz = orbRef.current.position.z;
      const rx = runnerRef.current.position.x;
      const rz = runnerRef.current.position.z;
      const dist = Math.hypot(ox - rx, oz - rz);
      linkLineRef.current.visible = dist > 0.15;
      linkLineRef.current.position.set((ox + rx) / 2, 0.12, (oz + rz) / 2);
      linkLineRef.current.rotation.set(0, Math.atan2(ox - rx, oz - rz), 0);
      linkLineRef.current.scale.set(0.08, 0.03, Math.max(0.1, dist));
    }
  });

  const shapeSymbol =
    charDef.shapeIcon === "diamond"
      ? "◆"
      : charDef.shapeIcon === "snowflake"
        ? "❄"
        : charDef.shapeIcon === "triangle"
          ? "▲"
          : charDef.shapeIcon === "bolt"
            ? "⚡"
            : "☾";

  return (
    <group>
      {/* Glowing Lag-Gap Link Line between Orb and Runner */}
      <mesh ref={linkLineRef}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={accent} transparent opacity={0.55} />
      </mesh>

      {/* Player's Accent-Colored Glowing Orb */}
      <group ref={orbRef} position={[0, 0.85, 0]}>
        <mesh>
          <sphereGeometry args={[0.28, 18, 18]} />
          <meshStandardMaterial
            color={accent}
            emissive={accent}
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.78, 0]}>
          <ringGeometry args={[0.42, 0.52, 24]} />
          <meshBasicMaterial color={accent} transparent opacity={0.7} />
        </mesh>
      </group>

      {/* Player's Collectible 3D Chibi Runner */}
      <group ref={runnerRef} position={[0, 0.02, 0]}>
        <CharacterModel characterDef={charDef} animModeRef={animModeRef} scale={0.78} />
        <Html position={[0, 1.55, 0]} center distanceFactor={20} style={{ pointerEvents: "none" }}>
          <div
            className="flex items-center gap-1 whitespace-nowrap rounded-full border bg-[#0B0F1A]/85 px-2 py-0.5 text-[10px] font-bold text-white shadow"
            style={{ borderColor: accent }}
          >
            <span style={{ color: accent }}>{shapeSymbol}</span>
            <span>{playerMeta.nickname}</span>
          </div>
        </Html>
      </group>
    </group>
  );
}

function FollowOrOverviewCamera({
  myPlayerId,
  snapshotRef,
  zoomOutMap,
  reducedMotion,
  map,
}: {
  myPlayerId: string;
  snapshotRef: React.MutableRefObject<LagstepMatchSnapshot | null>;
  zoomOutMap: boolean;
  reducedMotion: boolean;
  map: LagstepBigMap;
}) {
  const { camera } = useThree();
  const focusRef = useRef(new THREE.Vector3(0, 0, 15));

  useFrame((_, delta) => {
    const snap = snapshotRef.current;
    const me = snap?.players.find((p) => p.id === myPlayerId);
    const lerp = reducedMotion ? 1 : Math.min(1, delta * 6.5);

    if (zoomOutMap) {
      const span = Math.max(map.width, map.height);
      camera.position.lerp(new THREE.Vector3(0, span * 1.18, span * 0.48), lerp);
      focusRef.current.lerp(new THREE.Vector3(0, 0, 0), lerp);
      camera.lookAt(focusRef.current);
      return;
    }

    const tx = me ? (me.ox * 0.65 + me.rx * 0.35) : 0;
    const tz = me ? (me.oz * 0.65 + me.rz * 0.35) : 15;
    focusRef.current.lerp(new THREE.Vector3(tx, 0.3, tz), lerp);
    camera.position.lerp(new THREE.Vector3(tx + 10.5, 13.5, tz + 10.5), lerp);
    camera.lookAt(focusRef.current);
  });

  return null;
}

export function BigRoomScene(props: BigRoomSceneProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ position: [10, 14, 26], fov: 38, near: 0.1, far: 140 }}
      className="h-full w-full touch-none select-none"
    >
      <color attach="background" args={["#080C17"]} />
      <fog attach="fog" args={["#080C17", 36, 95]} />

      <ambientLight intensity={0.68} color="#94B2E6" />
      <directionalLight position={[14, 24, 14]} intensity={1.45} color="#E2EFFF" />
      <directionalLight position={[-12, 10, -14]} intensity={0.55} color="#A78BFA" />

      <FollowOrOverviewCamera
        myPlayerId={props.myPlayerId}
        snapshotRef={props.snapshotRef}
        zoomOutMap={props.zoomOutMap}
        reducedMotion={props.reducedMotion}
        map={props.map}
      />

      <InstancedStaticVault map={props.map} />
      <DynamicHazardsLayer
        map={props.map}
        intensity={props.intensity}
        snapshotRef={props.snapshotRef}
        clockOffsetMsRef={props.clockOffsetMsRef}
        matchStartedAtMs={props.matchStartedAtMs}
      />

      {props.playersMeta.map((pm) => (
        <RemoteOrLocalPlayerActor
          key={pm.playerId}
          playerMeta={pm}
          snapshotRef={props.snapshotRef}
          colorblindMode={props.colorblindMode}
        />
      ))}

      {/* Team Map Pings */}
      {props.pings.map((ping) => (
        <group key={ping.id} position={[ping.x, 0.15, ping.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.5, 0.85, 24]} />
            <meshBasicMaterial color={ping.color} transparent opacity={0.9} />
          </mesh>
          <Html position={[0, 1.1, 0]} center distanceFactor={20} style={{ pointerEvents: "none" }}>
            <span
              className="rounded px-2 py-0.5 text-[10px] font-bold text-slate-950 shadow"
              style={{ backgroundColor: ping.color }}
            >
              {ping.label}
            </span>
          </Html>
        </group>
      ))}
    </Canvas>
  );
}
