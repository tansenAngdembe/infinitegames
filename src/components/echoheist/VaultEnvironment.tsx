"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  CELL_FLOOR,
  CELL_THIN_WALL,
  CELL_WALL,
  gridToWorldCenter,
  SPAWN_GRACE_TICKS,
  type VaultGrid,
} from "@/lib/echoheist/core";
import type { EchoRuntimeRef } from "./runtime";

interface VaultEnvironmentProps {
  vault: VaultGrid;
  runtimeRef: MutableRefObject<EchoRuntimeRef>;
  lowQuality: boolean;
  reducedMotion: boolean;
}

const THEME_COLORS = {
  obsidian: {
    floorA: "#0B1224",
    floorB: "#0E172E",
    solidWall: "#15203B",
    thinWall: "#1D2C4F",
    strip: "#00E5FF",
    lamp: "#38BDF8",
  },
  cobalt: {
    floorA: "#0A1429",
    floorB: "#0F1D38",
    solidWall: "#162647",
    thinWall: "#203661",
    strip: "#22D3EE",
    lamp: "#60A5FA",
  },
  "crimson-wire": {
    floorA: "#110E22",
    floorB: "#181330",
    solidWall: "#231B3E",
    thinWall: "#302454",
    strip: "#F472B6",
    lamp: "#FB7185",
  },
} as const;

const WALL_HEIGHT = 1.65;
const THIN_WALL_HEIGHT = 1.38;
const DUST_COUNT_HIGH = 72;
const DUST_COUNT_LOW = 28;

export function VaultEnvironment({
  vault,
  runtimeRef,
  lowQuality,
  reducedMotion,
}: VaultEnvironmentProps) {
  const palette = THEME_COLORS[vault.themeId];
  const ts = vault.tileSize;

  const floorRef = useRef<THREE.InstancedMesh>(null);
  const solidWallRef = useRef<THREE.InstancedMesh>(null);
  const dustRef = useRef<THREE.InstancedMesh>(null);
  const exitRingRef = useRef<THREE.Mesh>(null);
  const exitCoreRef = useRef<THREE.Mesh>(null);
  const exitBeamRef = useRef<THREE.Mesh>(null);
  const spawnShieldRef = useRef<THREE.Mesh>(null);
  const lampRefs = useRef<Array<THREE.Mesh | null>>([]);
  const thinWallMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  // Precompute tile transforms once per vault (zero per-frame allocations)
  const layout = useMemo(() => {
    const floorCoords: Array<{ x: number; z: number; alt: boolean }> = [];
    const solidCoords: Array<{ x: number; z: number }> = [];
    const thinCoords: Array<{ x: number; z: number; gx: number; gy: number }> = [];
    const lamps: Array<{ x: number; z: number }> = [];

    for (let y = 0; y < vault.height; y++) {
      for (let x = 0; x < vault.width; x++) {
        const cell = vault.cells[y * vault.width + x];
        const wx = (x + 0.5) * ts;
        const wz = (y + 0.5) * ts;
        floorCoords.push({ x: wx, z: wz, alt: (x + y) % 2 === 0 });
        if (cell === CELL_WALL) {
          solidCoords.push({ x: wx, z: wz });
          if ((x === 0 || x === vault.width - 1) && y % 3 === 1) {
            lamps.push({
              x: x === 0 ? wx + ts * 0.45 : wx - ts * 0.45,
              z: wz,
            });
          }
        } else if (cell === CELL_THIN_WALL) {
          thinCoords.push({ x: wx, z: wz, gx: x, gy: y });
        }
      }
    }

    const startW = gridToWorldCenter(vault.startTile.x, vault.startTile.y, ts);
    const exitW = gridToWorldCenter(vault.exitTile.x, vault.exitTile.y, ts);

    // Build floor light strips leading horizontally toward exit
    const strips: Array<{ x: number; z: number; length: number; phase: number }> = [];
    const centerZ = exitW.y;
    for (let x = 1; x < vault.width - 1; x++) {
      if (vault.cells[vault.exitTile.y * vault.width + x] === CELL_FLOOR) {
        strips.push({
          x: (x + 0.5) * ts,
          z: centerZ,
          length: ts * 0.82,
          phase: x * 0.55,
        });
      }
    }

    return {
      floorCoords,
      solidCoords,
      thinCoords,
      lamps,
      strips,
      startW,
      exitW,
      worldW: vault.width * ts,
      worldH: vault.height * ts,
    };
  }, [vault, ts]);

  // Shared disposable geometries & materials
  const resources = useMemo(() => {
    const floorGeo = new THREE.BoxGeometry(ts * 0.98, 0.14, ts * 0.98);
    const solidGeo = new THREE.BoxGeometry(ts, WALL_HEIGHT, ts);
    const thinGeo = new THREE.BoxGeometry(ts * 0.92, THIN_WALL_HEIGHT, ts * 0.92);
    const dustGeo = new THREE.OctahedronGeometry(0.035, 0);

    const floorMat = new THREE.MeshStandardMaterial({
      color: "#FFFFFF",
      roughness: 0.78,
      metalness: 0.2,
    });
    const solidMat = new THREE.MeshStandardMaterial({
      color: palette.solidWall,
      roughness: 0.55,
      metalness: 0.35,
    });
    const dustMat = new THREE.MeshBasicMaterial({
      color: "#7DD3FC",
      transparent: true,
      opacity: 0.45,
    });
    const stripMat = new THREE.MeshBasicMaterial({
      color: palette.strip,
      transparent: true,
      opacity: 0.36,
    });
    return { floorGeo, solidGeo, thinGeo, dustGeo, floorMat, solidMat, dustMat, stripMat };
  }, [ts, palette.solidWall, palette.strip]);

  const stripMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  useEffect(() => {
    stripMatRef.current = resources.stripMat;
    return () => {
      resources.floorGeo.dispose();
      resources.solidGeo.dispose();
      resources.thinGeo.dispose();
      resources.dustGeo.dispose();
      resources.floorMat.dispose();
      resources.solidMat.dispose();
      resources.dustMat.dispose();
      resources.stripMat.dispose();
    };
  }, [resources]);

  // Populate instanced floor & solid walls whenever vault changes
  useEffect(() => {
    const dummy = new THREE.Object3D();
    const colorA = new THREE.Color(palette.floorA);
    const colorB = new THREE.Color(palette.floorB);

    if (floorRef.current) {
      layout.floorCoords.forEach((c, idx) => {
        dummy.position.set(c.x, -0.07, c.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        floorRef.current!.setMatrixAt(idx, dummy.matrix);
        floorRef.current!.setColorAt(idx, c.alt ? colorA : colorB);
      });
      floorRef.current.instanceMatrix.needsUpdate = true;
      if (floorRef.current.instanceColor) {
        floorRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (solidWallRef.current) {
      layout.solidCoords.forEach((c, idx) => {
        dummy.position.set(c.x, WALL_HEIGHT * 0.5, c.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        solidWallRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      solidWallRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [layout, palette.floorA, palette.floorB]);

  // Pre-seeded deterministic dust motes (no Math.random in render)
  const dustCount = lowQuality ? DUST_COUNT_LOW : DUST_COUNT_HIGH;
  const dustSeeds = useMemo(() => {
    const arr = new Float32Array(dustCount * 4);
    let s = (vault.seed ^ 0x45d9f3b) >>> 0;
    const next = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < dustCount; i++) {
      arr[i * 4 + 0] = (0.8 + next() * (vault.width - 1.6)) * ts;
      arr[i * 4 + 1] = 0.4 + next() * 2.1;
      arr[i * 4 + 2] = (0.8 + next() * (vault.height - 1.6)) * ts;
      arr[i * 4 + 3] = next() * Math.PI * 2;
    }
    return arr;
  }, [dustCount, vault.seed, vault.width, vault.height, ts]);

  const tempDummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, delta) => {
    const rt = runtimeRef.current;
    const state = rt.sim.getState();
    const t = rt.elapsed;

    // 1. Animate floor light strips pulsing toward exit
    if (stripMatRef.current) {
      const baseOp = state.exitUnlocked ? 0.72 : 0.34;
      stripMatRef.current.opacity =
        baseOp + Math.sin(t * 3.4) * (reducedMotion ? 0.04 : 0.16);
      stripMatRef.current.color.set(
        state.exitUnlocked ? "#22C55E" : palette.strip
      );
    }

    // 2. Wall occlusion fade: thin interior walls directly south of player/echoes fade translucent!
    const px = state.player.x;
    const pz = state.player.y;
    for (let i = 0; i < layout.thinCoords.length; i++) {
      const mat = thinWallMatRefs.current[i];
      if (!mat) continue;
      const w = layout.thinCoords[i];
      let occluded = false;

      // Camera looks from +Z toward -Z at ~55 deg, so walls slightly south (+Z) of an actor hide them
      const dzP = w.z - pz;
      const dxP = Math.abs(w.x - px);
      if (dzP > 0.25 && dzP < ts * 1.45 && dxP < ts * 0.95) {
        occluded = true;
      }
      if (!occluded) {
        for (let e = 0; e < state.echoes.length; e++) {
          const echo = state.echoes[e];
          const dzE = w.z - echo.y;
          const dxE = Math.abs(w.x - echo.x);
          if (dzE > 0.25 && dzE < ts * 1.35 && dxE < ts * 0.85) {
            occluded = true;
            break;
          }
        }
      }

      // Phase Step dissolve highlight if player is phasing through this wall!
      const isPhasingThisWall =
        rt.phaseVfx.active &&
        rt.phaseVfx.wallX !== null &&
        rt.phaseVfx.wallZ !== null &&
        Math.abs(w.x - rt.phaseVfx.wallX) < 0.6 &&
        Math.abs(w.z - rt.phaseVfx.wallZ) < 0.6;

      const targetOpacity = isPhasingThisWall ? 0.14 : occluded ? 0.28 : 1.0;
      const nextOp = mat.opacity + (targetOpacity - mat.opacity) * Math.min(1, delta * 12);
      mat.opacity = nextOp;
      mat.transparent = nextOp < 0.98;
      mat.emissive.set(
        isPhasingThisWall
          ? "#22D3EE"
          : rt.winFlashPulse > 0.05
            ? "#22C55E"
            : "#0A1730"
      );
      mat.emissiveIntensity = isPhasingThisWall
        ? 1.5
        : rt.winFlashPulse * 0.85 + 0.15;
    }

    // 3. Flickering security lamps
    for (let i = 0; i < lampRefs.current.length; i++) {
      const m = lampRefs.current[i];
      if (!m) continue;
      const mat = m.material as THREE.MeshBasicMaterial;
      const flick = reducedMotion
        ? 0.8
        : 0.72 + Math.sin(t * 6.5 + i * 2.1) * 0.16 + (Math.sin(t * 23 + i * 5) > 0.94 ? -0.35 : 0);
      mat.opacity = Math.max(0.2, Math.min(1, flick));
      mat.color.set(
        state.status === "caught"
          ? "#EF4444"
          : state.exitUnlocked
            ? "#34D399"
            : palette.lamp
      );
    }

    // 4. Exit portal locked (dim red) vs unlocked (bright green rising column)
    if (exitRingRef.current) {
      exitRingRef.current.rotation.z = t * (state.exitUnlocked ? 1.8 : 0.35);
      const scale = state.exitUnlocked ? 1 + Math.sin(t * 5) * 0.07 : 0.92;
      exitRingRef.current.scale.set(scale, scale, 1);
      const mat = exitRingRef.current.material as THREE.MeshBasicMaterial;
      mat.color.set(state.exitUnlocked ? "#22C55E" : "#EF4444");
      mat.opacity = state.exitUnlocked ? 0.95 : 0.4;
    }
    if (exitCoreRef.current) {
      const mat = exitCoreRef.current.material as THREE.MeshBasicMaterial;
      mat.color.set(state.exitUnlocked ? "#4ADE80" : "#7F1D1D");
      mat.opacity = state.exitUnlocked ? 0.52 + Math.sin(t * 4) * 0.15 : 0.18;
    }
    if (exitBeamRef.current) {
      exitBeamRef.current.visible = state.exitUnlocked;
      if (state.exitUnlocked) {
        const mat = exitBeamRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.22 + Math.sin(t * 4.5) * 0.08;
      }
    }

    // 5. Spawn protection cyan ring on start pad (first 1.5s)
    if (spawnShieldRef.current) {
      const graceRatio = Math.max(
        0,
        1 - state.tick / SPAWN_GRACE_TICKS
      );
      spawnShieldRef.current.visible = graceRatio > 0.01 && state.echoes.length > 0;
      if (spawnShieldRef.current.visible) {
        const mat = spawnShieldRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = graceRatio * 0.65;
        const s = 0.9 + (1 - graceRatio) * 0.35;
        spawnShieldRef.current.scale.set(s, s, 1);
      }
    }

    // 6. Floating atmospheric vault dust motes (pooled InstancedMesh, zero allocations)
    if (dustRef.current) {
      for (let i = 0; i < dustCount; i++) {
        const bx = dustSeeds[i * 4 + 0];
        const by = dustSeeds[i * 4 + 1];
        const bz = dustSeeds[i * 4 + 2];
        const phase = dustSeeds[i * 4 + 3];
        tempDummy.position.set(
          bx + Math.sin(t * 0.45 + phase) * 0.25,
          by + Math.sin(t * 0.8 + phase * 1.7) * 0.15,
          bz + Math.cos(t * 0.38 + phase) * 0.25
        );
        tempDummy.rotation.set(t * 0.4, phase + t * 0.3, 0);
        tempDummy.scale.setScalar(1);
        tempDummy.updateMatrix();
        dustRef.current.setMatrixAt(i, tempDummy.matrix);
      }
      dustRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Instanced Vault Floor Tiles */}
      <instancedMesh
        ref={floorRef}
        args={[resources.floorGeo, resources.floorMat, layout.floorCoords.length]}
      />

      {/* Instanced Solid Perimeter Walls */}
      <instancedMesh
        ref={solidWallRef}
        args={[resources.solidGeo, resources.solidMat, layout.solidCoords.length]}
      />

      {/* Interior Thin Cover Walls (individually opacity-faded for occlusion + Phase Step) */}
      <group>
        {layout.thinCoords.map((c, idx) => (
          <mesh
            key={`${c.gx}_${c.gy}`}
            position={[c.x, THIN_WALL_HEIGHT * 0.5, c.z]}
            geometry={resources.thinGeo}
          >
            <meshStandardMaterial
              ref={(el) => {
                thinWallMatRefs.current[idx] = el;
              }}
              color={palette.thinWall}
              roughness={0.42}
              metalness={0.4}
              emissive="#0A1730"
              emissiveIntensity={0.15}
            />
          </mesh>
        ))}
      </group>

      {/* Subtle Neon Laser-Grid Trim around top of perimeter */}
      <mesh
        position={[layout.worldW * 0.5, WALL_HEIGHT + 0.03, ts * 0.5]}
      >
        <boxGeometry args={[layout.worldW - ts, 0.04, 0.06]} />
        <meshBasicMaterial color={palette.strip} transparent opacity={0.55} />
      </mesh>
      <mesh
        position={[layout.worldW * 0.5, WALL_HEIGHT + 0.03, layout.worldH - ts * 0.5]}
      >
        <boxGeometry args={[layout.worldW - ts, 0.04, 0.06]} />
        <meshBasicMaterial color={palette.strip} transparent opacity={0.4} />
      </mesh>

      {/* Animated Floor Light Strips Leading Toward Exit */}
      {layout.strips.map((s, idx) => (
        <mesh
          key={idx}
          position={[s.x, 0.015, s.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={resources.stripMat}
        >
          <planeGeometry args={[s.length, 0.12]} />
        </mesh>
      ))}

      {/* Flickering Wall Security Lamps */}
      {layout.lamps.map((lamp, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            lampRefs.current[idx] = el;
          }}
          position={[lamp.x, WALL_HEIGHT * 0.85, lamp.z]}
        >
          <boxGeometry args={[0.14, 0.12, 0.42]} />
          <meshBasicMaterial color={palette.lamp} transparent opacity={0.8} />
        </mesh>
      ))}

      {/* Start Pad & Spawn Grace Ring */}
      <mesh
        position={[layout.startW.x, 0.018, layout.startW.y]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.52, 0.68, 28]} />
        <meshBasicMaterial color="#06B6D4" transparent opacity={0.45} />
      </mesh>
      <mesh
        ref={spawnShieldRef}
        position={[layout.startW.x, 0.04, layout.startW.y]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.72, 0.92, 32]} />
        <meshBasicMaterial color="#22D3EE" transparent opacity={0.65} />
      </mesh>

      {/* Exit Portal (Locked Dim Red -> Unlocked Bright Emerald Green) */}
      <group position={[layout.exitW.x, 0.02, layout.exitW.y]}>
        <mesh ref={exitRingRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.62, 0.86, 32]} />
          <meshBasicMaterial
            color="#EF4444"
            transparent
            opacity={0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh ref={exitCoreRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]}>
          <circleGeometry args={[0.6, 28]} />
          <meshBasicMaterial color="#7F1D1D" transparent opacity={0.2} />
        </mesh>
        <mesh ref={exitBeamRef} position={[0, 1.35, 0]} visible={false}>
          <cylinderGeometry args={[0.58, 0.68, 2.7, 20, 1, true]} />
          <meshBasicMaterial
            color="#22C55E"
            transparent
            opacity={0.22}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Pooled Atmospheric Vault Dust Motes */}
      <instancedMesh
        ref={dustRef}
        args={[resources.dustGeo, resources.dustMat, dustCount]}
      />
    </group>
  );
}
