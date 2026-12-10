"use client";

/**
 * Upgraded PBR 3D World renderer for Halfsight:
 * - Procedural PBR concrete, tile, and brushed-metal maps (albedo, bump, roughness)
 * - 3 deterministic architectural biomes (Industrial Lab, Flooded Archive, Glass & Steel Vault)
 * - Architect lens: cold blueprint-architectural PBR walls, metallic baseboards, pipes, lamps, light cones
 * - Oracle lens: warm thermal floor, chevron warning decals, metallic spikes, sparking volumetric lasers,
 *   cracked collapsing tiles, streaking rail sweepers, glowing pits
 * - Strict dual-lens visibility preserved; colliders and gameplay untouched!
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  COLLAPSE_DELAY_SEC,
  evaluateLaserBeam,
  evaluateMovingWallPos,
  evaluateSpikePlate,
  evaluateSweeper,
  generateLevelDressing,
  WALL_HEIGHT,
  type HazardDef,
  type LensType,
  type LevelDef,
  type WorldDynamicState,
} from "@/lib/halfsight/core";
import { createHalfsightPbrTextures } from "@/lib/halfsight/visuals/pbrTextures";
import type { HalfsightQuality } from "@/lib/halfsight/storage";

interface HalfsightWorld3DProps {
  level: LevelDef;
  lens: LensType;
  dynamicRef: React.MutableRefObject<WorldDynamicState>;
  elapsedRef: React.MutableRefObject<number>;
  activeCheckpointIndex: number;
  colorblind: boolean;
  quality: HalfsightQuality;
  shadowsEnabled: boolean;
  reduceEffects: boolean;
}

export function HalfsightWorld3D({
  level,
  lens,
  dynamicRef,
  elapsedRef,
  activeCheckpointIndex,
  colorblind,
  quality,
  shadowsEnabled,
  reduceEffects,
}: HalfsightWorld3DProps) {
  const showWalls = lens === "architect" || lens === "omniscient";
  const showHazards = lens === "oracle" || lens === "omniscient";
  const lowQuality = quality === "low";
  const highOrUltra = quality === "high" || quality === "ultra";
  const castShadows = shadowsEnabled && !lowQuality;

  const dressing = useMemo(() => generateLevelDressing(level), [level]);
  const { biome } = dressing;

  // Colorblind-safe hazard palette (vivid amber/magenta vs default crimson/orange)
  const hazardPrimary = colorblind ? "#F59E0B" : "#EF4444";
  const hazardEmissive = colorblind ? "#FBBF24" : "#FF3B30";
  const laserColor = colorblind ? "#E879F9" : "#FF2D55";

  const arenaW = level.cols * level.tileSize;
  const arenaD = level.rows * level.tileSize;

  // Procedural PBR texture set (disposed cleanly on level unload)
  const pbr = useMemo(
    () => createHalfsightPbrTextures(level.cols, level.rows),
    [level.cols, level.rows]
  );

  useEffect(() => {
    return () => {
      pbr.dispose();
    };
  }, [pbr]);

  // Instanced wall body, bevelled glowing top trim, and dark steel baseboards
  const wallMeshRef = useRef<THREE.InstancedMesh>(null);
  const wallCapMeshRef = useRef<THREE.InstancedMesh>(null);
  const baseboardMeshRef = useRef<THREE.InstancedMesh>(null);
  const pipeMeshRef = useRef<THREE.InstancedMesh>(null);
  const lampMeshRef = useRef<THREE.InstancedMesh>(null);
  const coneMeshRef = useRef<THREE.InstancedMesh>(null);
  const dustMeshRef = useRef<THREE.InstancedMesh>(null);

  const staticWalls = useMemo(
    () => level.walls.filter((w) => w.kind !== "door"),
    [level.walls]
  );

  const sharedGeos = useMemo(() => {
    return {
      box: new THREE.BoxGeometry(1, 1, 1),
      cap: new THREE.BoxGeometry(1.015, 0.09, 1.015),
      baseboard: new THREE.BoxGeometry(1.025, 0.22, 1.025),
      pipe: new THREE.CylinderGeometry(0.08, 0.08, 1, 8),
      lamp: new THREE.BoxGeometry(0.9, 0.1, 0.26),
      cone: new THREE.ConeGeometry(1.45, WALL_HEIGHT + 0.2, 12, 1, true),
      dust: new THREE.OctahedronGeometry(0.032, 0),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(sharedGeos).forEach((g) => g.dispose());
    };
  }, [sharedGeos]);

  // Populate static instanced wall matrices
  useEffect(() => {
    const dummy = new THREE.Object3D();
    const wMesh = wallMeshRef.current;
    const cMesh = wallCapMeshRef.current;
    const bMesh = baseboardMeshRef.current;
    if (!wMesh || !cMesh || !bMesh) return;

    for (let i = 0; i < staticWalls.length; i++) {
      const w = staticWalls[i]!;
      dummy.position.set(w.x, w.y, w.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w.w, w.h, w.d);
      dummy.updateMatrix();
      wMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(w.x, w.h + 0.03, w.z);
      dummy.scale.set(w.w, 1, w.d);
      dummy.updateMatrix();
      cMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(w.x, 0.11, w.z);
      dummy.scale.set(w.w, 1, w.d);
      dummy.updateMatrix();
      bMesh.setMatrixAt(i, dummy.matrix);
    }
    wMesh.count = staticWalls.length;
    wMesh.instanceMatrix.needsUpdate = true;
    cMesh.count = staticWalls.length;
    cMesh.instanceMatrix.needsUpdate = true;
    bMesh.count = staticWalls.length;
    bMesh.instanceMatrix.needsUpdate = true;
  }, [staticWalls]);

  // Populate instanced architectural pipes & overhead lamps + volumetric cones
  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (pipeMeshRef.current && dressing.pipes.length > 0) {
      for (let i = 0; i < dressing.pipes.length; i++) {
        const p = dressing.pipes[i]!;
        dummy.position.set(p.x, p.y, p.z + (level.tileSize * 0.5 + 0.1));
        dummy.rotation.set(0, 0, Math.PI / 2);
        dummy.scale.set(1, p.length, 1);
        dummy.updateMatrix();
        pipeMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      pipeMeshRef.current.count = dressing.pipes.length;
      pipeMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (lampMeshRef.current && dressing.lamps.length > 0) {
      for (let i = 0; i < dressing.lamps.length; i++) {
        const l = dressing.lamps[i]!;
        dummy.position.set(l.x, l.y, l.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      lampMeshRef.current.count = dressing.lamps.length;
      lampMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (coneMeshRef.current && dressing.lamps.length > 0) {
      for (let i = 0; i < dressing.lamps.length; i++) {
        const l = dressing.lamps[i]!;
        dummy.position.set(l.x, l.y * 0.5, l.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        coneMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      coneMeshRef.current.count = dressing.lamps.length;
      coneMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [dressing.pipes, dressing.lamps, level.tileSize]);

  // GPU instanced atmospheric dust motes (deterministic positions)
  const dustCount = reduceEffects
    ? 0
    : quality === "ultra"
      ? 140
      : quality === "high"
        ? 90
        : quality === "medium"
          ? 45
          : 0;

  const dustSeeds = useMemo(() => {
    const arr = new Float32Array(dustCount * 4);
    let s = (level.seed ^ 0x55aa) >>> 0;
    const next = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < dustCount; i++) {
      arr[i * 4 + 0] = (next() - 0.5) * arenaW * 0.92;
      arr[i * 4 + 1] = 0.4 + next() * (WALL_HEIGHT + 0.5);
      arr[i * 4 + 2] = (next() - 0.5) * arenaD * 0.92;
      arr[i * 4 + 3] = next() * Math.PI * 2;
    }
    return arr;
  }, [dustCount, level.seed, arenaW, arenaD]);

  const movingWallRefs = useRef<Array<THREE.Mesh | null>>([]);
  const fanRefs = useRef<Array<THREE.Group | null>>([]);
  const exitOuterRingRef = useRef<THREE.Mesh>(null);
  const exitInnerRingRef = useRef<THREE.Mesh>(null);
  const tempDummyRef = useRef(new THREE.Object3D());

  useFrame((state, delta) => {
    const t = elapsedRef.current;
    const clockT = state.clock.elapsedTime;

    for (let i = 0; i < level.movingWalls.length; i++) {
      const mw = level.movingWalls[i]!;
      const mesh = movingWallRefs.current[i];
      if (!mesh) continue;
      const pos = evaluateMovingWallPos(mw, t);
      mesh.position.set(pos.x, pos.y, pos.z);
    }

    if (!reduceEffects) {
      for (let i = 0; i < dressing.fans.length; i++) {
        const fan = fanRefs.current[i];
        if (fan) fan.rotation.y += delta * dressing.fans[i]!.speed;
      }
    }

    if (exitOuterRingRef.current) {
      exitOuterRingRef.current.rotation.z += delta * 0.9;
    }
    if (exitInnerRingRef.current) {
      exitInnerRingRef.current.rotation.z -= delta * 1.5;
    }

    // Animate floating dust motes smoothly
    if (dustMeshRef.current && dustCount > 0) {
      const dummy = tempDummyRef.current;
      for (let i = 0; i < dustCount; i++) {
        const bx = dustSeeds[i * 4 + 0]!;
        const by = dustSeeds[i * 4 + 1]!;
        const bz = dustSeeds[i * 4 + 2]!;
        const ph = dustSeeds[i * 4 + 3]!;
        dummy.position.set(
          bx + Math.sin(clockT * 0.4 + ph) * 0.35,
          by + Math.cos(clockT * 0.55 + ph) * 0.25,
          bz + Math.cos(clockT * 0.35 + ph) * 0.35
        );
        dummy.rotation.set(clockT * 0.5, ph, 0);
        dummy.scale.setScalar(0.75 + Math.sin(clockT * 1.6 + ph) * 0.3);
        dummy.updateMatrix();
        dustMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      dustMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const warningDecals = useMemo(
    () => dressing.decals.filter((d) => d.kind === "warning"),
    [dressing.decals]
  );
  const scuffDecals = useMemo(
    () => dressing.decals.filter((d) => d.kind === "scuff"),
    [dressing.decals]
  );

  return (
    <group>
      {/* PBR Architectural Floor (continuous & safe-looking in Architect view!) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.01, 0]}
        receiveShadow={castShadows}
      >
        <planeGeometry args={[arenaW, arenaD]} />
        <meshStandardMaterial
          map={pbr.floorMap}
          bumpMap={lowQuality ? undefined : pbr.floorBumpMap}
          bumpScale={0.045}
          roughnessMap={lowQuality ? undefined : pbr.floorRoughnessMap}
          color={lens === "oracle" ? biome.oracleFloorTint : biome.architectFloorTint}
          roughness={biome.floorRoughness}
          metalness={biome.floorMetalness}
        />
      </mesh>

      {/* Architect-only subtle floor scuffs */}
      {showWalls &&
        !lowQuality &&
        scuffDecals.map((dec) => (
          <mesh
            key={dec.id}
            rotation={[-Math.PI / 2, 0, dec.rotY]}
            position={[dec.x, 0.005, dec.z]}
          >
            <planeGeometry args={[dec.size, dec.size]} />
            <meshBasicMaterial
              map={pbr.scuffDecalMap}
              transparent
              opacity={0.42}
              depthWrite={false}
            />
          </mesh>
        ))}

      {/* Instanced PBR Static Walls + Bevelled Glowing Caps + Steel Baseboards (Architect / Omniscient) */}
      {staticWalls.length > 0 && (
        <group visible={showWalls}>
          <instancedMesh
            ref={wallMeshRef}
            args={[sharedGeos.box, undefined, staticWalls.length]}
            castShadow={castShadows && showWalls}
            receiveShadow={castShadows && showWalls}
          >
            <meshStandardMaterial
              map={pbr.wallMap}
              bumpMap={lowQuality ? undefined : pbr.wallBumpMap}
              bumpScale={0.055}
              roughnessMap={lowQuality ? undefined : pbr.wallRoughnessMap}
              color={biome.architectWallTint}
              emissive={biome.architectBg}
              emissiveIntensity={0.32}
              roughness={0.62}
              metalness={0.32}
            />
          </instancedMesh>
          <instancedMesh
            ref={wallCapMeshRef}
            args={[sharedGeos.cap, undefined, staticWalls.length]}
          >
            <meshStandardMaterial
              color={biome.architectEdgeGlow}
              emissive={biome.architectEdgeGlow}
              emissiveIntensity={lens === "omniscient" ? 0.9 : 1.25}
              roughness={0.25}
              metalness={0.6}
              toneMapped={false}
            />
          </instancedMesh>
          <instancedMesh
            ref={baseboardMeshRef}
            args={[sharedGeos.baseboard, undefined, staticWalls.length]}
          >
            <meshStandardMaterial
              color={biome.trimMetalColor}
              roughness={0.35}
              metalness={0.78}
            />
          </instancedMesh>
        </group>
      )}

      {/* Architectural Dressing: Metallic Conduit Pipes, Lamps, Light Cones & Ceiling Fans (Architect / Omniscient) */}
      <group visible={showWalls}>
        {dressing.pipes.length > 0 && (
          <instancedMesh
            ref={pipeMeshRef}
            args={[sharedGeos.pipe, undefined, dressing.pipes.length]}
          >
            <meshStandardMaterial
              color={biome.trimMetalColor}
              roughness={0.28}
              metalness={0.85}
            />
          </instancedMesh>
        )}

        {dressing.lamps.length > 0 && (
          <>
            <instancedMesh
              ref={lampMeshRef}
              args={[sharedGeos.lamp, undefined, dressing.lamps.length]}
            >
              <meshStandardMaterial
                color={biome.lampColor}
                emissive={biome.lampColor}
                emissiveIntensity={1.5}
                toneMapped={false}
              />
            </instancedMesh>
            {highOrUltra && !reduceEffects && (
              <instancedMesh
                ref={coneMeshRef}
                args={[sharedGeos.cone, undefined, dressing.lamps.length]}
              >
                <meshBasicMaterial
                  color={biome.lampColor}
                  transparent
                  opacity={0.045}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </instancedMesh>
            )}
          </>
        )}

        {!lowQuality &&
          dressing.fans.map((fan, i) => (
            <group
              key={fan.id}
              ref={(el) => {
                fanRefs.current[i] = el;
              }}
              position={[fan.x, fan.y, fan.z]}
            >
              <mesh>
                <cylinderGeometry args={[0.16, 0.16, 0.14, 10]} />
                <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
              </mesh>
              <mesh>
                <boxGeometry args={[1.6, 0.04, 0.18]} />
                <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.35} />
              </mesh>
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <boxGeometry args={[1.6, 0.04, 0.18]} />
                <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.35} />
              </mesh>
            </group>
          ))}
      </group>

      {/* Moving PBR Walls (Architect / Omniscient) */}
      {level.movingWalls.map((mw, i) => (
        <mesh
          key={mw.id}
          ref={(el) => {
            movingWallRefs.current[i] = el;
          }}
          position={[mw.origin.x, mw.origin.y, mw.origin.z]}
          visible={showWalls}
          castShadow={castShadows && showWalls}
        >
          <boxGeometry args={[mw.w, mw.h, mw.d]} />
          <meshStandardMaterial
            map={pbr.wallMap}
            color="#26456E"
            emissive={biome.architectEdgeGlow}
            emissiveIntensity={0.48}
            roughness={0.35}
            metalness={0.55}
          />
        </mesh>
      ))}

      {/* Start Pad (visible in all lenses) */}
      <group position={[level.start.x, 0.025, level.start.z]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.72, 1.08, 28]} />
          <meshBasicMaterial color={biome.architectEdgeGlow} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Polished Dual-Lens Checkpoints */}
      {level.checkpoints.map((cp) => {
        const reached = activeCheckpointIndex >= cp.index;
        const col = reached ? "#34D399" : "#FBBF24";
        return (
          <group key={cp.id} position={[cp.x, 0, cp.z]}>
            <mesh position={[0, 0.06, 0]}>
              <cylinderGeometry args={[0.85, 0.98, 0.12, 20]} />
              <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.13, 0]}>
              <ringGeometry args={[0.58, 0.82, 24]} />
              <meshBasicMaterial color={col} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.95, 0]}>
              <octahedronGeometry args={[0.25, 0]} />
              <meshStandardMaterial
                color={col}
                emissive={col}
                emissiveIntensity={1.35}
                metalness={0.4}
                roughness={0.2}
                toneMapped={false}
              />
            </mesh>
          </group>
        );
      })}

      {/* Upgraded Animated Golden Exit Portal (ALWAYS visible in all lenses!) */}
      <group position={[level.exit.x, 0, level.exit.z]}>
        {/* Pedestal */}
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[1.15, 1.32, 0.16, 24]} />
          <meshStandardMaterial color="#1E293B" metalness={0.82} roughness={0.25} />
        </mesh>
        {/* Outer rotating gilded ring */}
        <mesh ref={exitOuterRingRef} position={[0, 1.4, 0]}>
          <torusGeometry args={[1.12, 0.13, 14, 32]} />
          <meshStandardMaterial
            color="#FDE047"
            emissive="#F59E0B"
            emissiveIntensity={1.45}
            metalness={0.85}
            roughness={0.18}
            toneMapped={false}
          />
        </mesh>
        {/* Counter-rotating inner holographic iris */}
        <mesh ref={exitInnerRingRef} position={[0, 1.4, 0]}>
          <torusGeometry args={[0.78, 0.055, 10, 24]} />
          <meshStandardMaterial
            color="#FEF08A"
            emissive="#FACC15"
            emissiveIntensity={1.8}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 1.4, 0]}>
          <circleGeometry args={[0.72, 24]} />
          <meshBasicMaterial
            color="#FBBF24"
            transparent
            opacity={0.34}
            side={THREE.DoubleSide}
          />
        </mesh>
        <pointLight
          position={[0, 1.5, 0]}
          color="#FBBF24"
          intensity={7}
          distance={10}
        />
      </group>

      {/* Floating GPU Dust Motes */}
      {dustCount > 0 && (
        <instancedMesh
          ref={dustMeshRef}
          args={[sharedGeos.dust, undefined, dustCount]}
        >
          <meshBasicMaterial
            color={lens === "oracle" ? "#FDA4AF" : biome.dustColor}
            transparent
            opacity={0.42}
          />
        </instancedMesh>
      )}

      {/* ORACLE-ONLY WARNING DECALS & POLISHED 3D HAZARDS (Completely hidden in Architect lens!) */}
      {showHazards && (
        <group>
          {!lowQuality &&
            warningDecals.map((dec) => (
              <mesh
                key={dec.id}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[dec.x, 0.008, dec.z]}
              >
                <planeGeometry args={[dec.size, dec.size]} />
                <meshBasicMaterial
                  map={pbr.warningDecalMap}
                  transparent
                  opacity={0.78}
                  depthWrite={false}
                />
              </mesh>
            ))}

          {level.hazards.map((hz) => (
            <HazardMeshPBR
              key={hz.id}
              hazard={hz}
              dynamicRef={dynamicRef}
              elapsedRef={elapsedRef}
              primaryColor={hazardPrimary}
              emissiveColor={hazardEmissive}
              laserColor={laserColor}
              lowQuality={lowQuality}
            />
          ))}
        </group>
      )}
    </group>
  );
}

interface HazardMeshPBRProps {
  hazard: HazardDef;
  dynamicRef: React.MutableRefObject<WorldDynamicState>;
  elapsedRef: React.MutableRefObject<number>;
  primaryColor: string;
  emissiveColor: string;
  laserColor: string;
  lowQuality: boolean;
}

function HazardMeshPBR({
  hazard,
  dynamicRef,
  elapsedRef,
  primaryColor,
  emissiveColor,
  laserColor,
  lowQuality,
}: HazardMeshPBRProps) {
  const spikeGroupRef = useRef<THREE.Group>(null);
  const plateMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const laserGroupRef = useRef<THREE.Group>(null);
  const laserBeamRef = useRef<THREE.Group>(null);
  const sweeperRef = useRef<THREE.Group>(null);
  const collapseRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const t = elapsedRef.current;

    if (hazard.kind === "spike") {
      const ev = evaluateSpikePlate(hazard, t);
      if (spikeGroupRef.current) {
        spikeGroupRef.current.position.y = -0.58 + ev.extension * 0.68;
        spikeGroupRef.current.visible = ev.extension > 0.02;
      }
      if (plateMatRef.current) {
        plateMatRef.current.emissiveIntensity = ev.active
          ? 1.75
          : ev.warning
            ? 1.05
            : 0.28;
      }
    } else if (hazard.kind === "laser") {
      const ev = evaluateLaserBeam(hazard, t);
      if (laserGroupRef.current) {
        laserGroupRef.current.rotation.y = -ev.angle;
      }
      if (laserBeamRef.current) {
        laserBeamRef.current.visible = ev.active;
      }
    } else if (hazard.kind === "sweeper") {
      const ev = evaluateSweeper(hazard, t);
      if (sweeperRef.current) {
        sweeperRef.current.position.set(ev.x, 0.45, ev.z);
      }
    } else if (hazard.kind === "collapsing") {
      const st = dynamicRef.current.collapsing[hazard.id];
      if (collapseRef.current && st) {
        if (st.broken) {
          collapseRef.current.visible = false;
        } else {
          collapseRef.current.visible = true;
          const shake =
            st.triggeredAt >= 0
              ? Math.sin(st.triggeredAt * 48) *
                0.09 *
                Math.min(1, st.triggeredAt / COLLAPSE_DELAY_SEC)
              : 0;
          collapseRef.current.position.set(hazard.x + shake, 0.05, hazard.z);
        }
      }
    }
  });

  if (hazard.kind === "pit") {
    return (
      <group position={[hazard.x, 0.02, hazard.z]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[hazard.halfW * 2, hazard.halfD * 2]} />
          <meshBasicMaterial color="#040108" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <ringGeometry args={[hazard.halfW * 0.72, hazard.halfW * 0.96, 4]} />
          <meshBasicMaterial color={emissiveColor} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  if (hazard.kind === "spike") {
    const offsets = [
      [-0.46, -0.46],
      [0.46, -0.46],
      [0, 0],
      [-0.46, 0.46],
      [0.46, 0.46],
    ];
    return (
      <group position={[hazard.x, 0, hazard.z]}>
        {/* Brushed steel trap housing */}
        <mesh position={[0, 0.035, 0]}>
          <boxGeometry args={[hazard.halfW * 2, 0.07, hazard.halfD * 2]} />
          <meshStandardMaterial
            ref={plateMatRef}
            color="#2D1018"
            emissive={emissiveColor}
            emissiveIntensity={0.35}
            metalness={0.78}
            roughness={0.32}
          />
        </mesh>
        {/* Metallic chrome-tipped spike teeth */}
        <group ref={spikeGroupRef}>
          {offsets.map(([ox, oz], idx) => (
            <mesh key={idx} position={[ox!, 0.34, oz!]}>
              <coneGeometry args={[0.16, 0.68, 8]} />
              <meshStandardMaterial
                color="#E2E8F0"
                emissive={primaryColor}
                emissiveIntensity={0.85}
                metalness={0.92}
                roughness={0.18}
              />
            </mesh>
          ))}
        </group>
      </group>
    );
  }

  if (hazard.kind === "laser") {
    const span = hazard.span ?? 2.4;
    return (
      <group position={[hazard.x, 0, hazard.z]}>
        {/* Industrial Emitter Turret */}
        <mesh position={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.24, 0.34, 0.8, 12]} />
          <meshStandardMaterial
            color="#1E1B2E"
            emissive={laserColor}
            emissiveIntensity={0.55}
            metalness={0.82}
            roughness={0.28}
          />
        </mesh>
        <group ref={laserGroupRef} position={[0, 0.65, 0]}>
          <group ref={laserBeamRef}>
            {/* Hot inner core */}
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.045, 0.045, span, 8]} />
              <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
            </mesh>
            {/* Outer volumetric plasma haze */}
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.12, 0.12, span, 10]} />
              <meshBasicMaterial
                color={laserColor}
                transparent
                opacity={0.48}
                toneMapped={false}
              />
            </mesh>
            {/* Contact spark orbs at beam tips */}
            {!lowQuality && (
              <>
                <mesh position={[span * 0.5, 0, 0]}>
                  <sphereGeometry args={[0.14, 8, 8]} />
                  <meshBasicMaterial color="#FDE047" toneMapped={false} />
                </mesh>
                <mesh position={[-span * 0.5, 0, 0]}>
                  <sphereGeometry args={[0.14, 8, 8]} />
                  <meshBasicMaterial color="#FDE047" toneMapped={false} />
                </mesh>
              </>
            )}
          </group>
        </group>
      </group>
    );
  }

  if (hazard.kind === "sweeper") {
    const isX = hazard.axis !== "z";
    const barW = isX ? 0.52 : hazard.halfW * 2;
    const barD = isX ? hazard.halfD * 2 : 0.52;
    return (
      <group>
        {/* Recessed steel rail track */}
        <mesh position={[hazard.x, 0.03, hazard.z]}>
          <boxGeometry
            args={[
              isX ? (hazard.span ?? 2.2) + 0.6 : 0.2,
              0.05,
              isX ? 0.2 : (hazard.span ?? 2.2) + 0.6,
            ]}
          />
          <meshStandardMaterial
            color="#3B1220"
            emissive={emissiveColor}
            emissiveIntensity={0.5}
            metalness={0.85}
            roughness={0.3}
          />
        </mesh>
        {/* Sweeper blade + subtle motion haze */}
        <group ref={sweeperRef} position={[hazard.x, 0.45, hazard.z]}>
          <mesh>
            <boxGeometry args={[barW, 0.72, barD]} />
            <meshStandardMaterial
              color={primaryColor}
              emissive={emissiveColor}
              emissiveIntensity={1.35}
              metalness={0.75}
              roughness={0.22}
              toneMapped={false}
            />
          </mesh>
          {!lowQuality && (
            <mesh>
              <boxGeometry args={[barW * 1.35, 0.55, barD * 1.15]} />
              <meshBasicMaterial
                color={emissiveColor}
                transparent
                opacity={0.18}
                depthWrite={false}
              />
            </mesh>
          )}
        </group>
      </group>
    );
  }

  // Collapsing cracked tile
  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[hazard.x, 0.01, hazard.z]}
      >
        <planeGeometry args={[hazard.halfW * 1.9, hazard.halfD * 1.9]} />
        <meshBasicMaterial color="#07020A" />
      </mesh>
      <mesh ref={collapseRef} position={[hazard.x, 0.055, hazard.z]}>
        <boxGeometry args={[hazard.halfW * 1.92, 0.11, hazard.halfD * 1.92]} />
        <meshStandardMaterial
          color="#78350F"
          emissive="#F59E0B"
          emissiveIntensity={0.62}
          roughness={0.75}
          metalness={0.25}
        />
      </mesh>
    </group>
  );
}
