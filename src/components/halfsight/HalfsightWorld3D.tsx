"use client";

/**
 * 3D World renderer for Halfsight with strict dual-lens visibility:
 * - Architect lens: crisp blue-white architectural walls & glowing edges; floor looks safe everywhere (hazards hidden).
 * - Oracle lens: glowing crimson/amber traps (spikes, lasers, sweepers, collapsing tiles, pits); walls faded to dark mist.
 * - Omniscient lens (Versus Guide): sees BOTH walls and traps simultaneously.
 * Note: Hidden geometry ALWAYS remains solid/lethal in the physics engine; only rendering changes.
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
  type HazardDef,
  type LensType,
  type LevelDef,
  type WorldDynamicState,
} from "@/lib/halfsight/core";

interface HalfsightWorld3DProps {
  level: LevelDef;
  lens: LensType;
  dynamicRef: React.MutableRefObject<WorldDynamicState>;
  elapsedRef: React.MutableRefObject<number>;
  activeCheckpointIndex: number;
  colorblind: boolean;
  lowQuality: boolean;
}

export function HalfsightWorld3D({
  level,
  lens,
  dynamicRef,
  elapsedRef,
  activeCheckpointIndex,
  colorblind,
  lowQuality,
}: HalfsightWorld3DProps) {
  const showWalls = lens === "architect" || lens === "omniscient";
  const showHazards = lens === "oracle" || lens === "omniscient";

  // Colorblind-safe palette swaps red-orange -> vivid amber/magenta while keeping blue-cyan for Architect
  const wallColor = "#1B2E4B";
  const wallEdgeColor = colorblind ? "#38BDF8" : "#38BDF8";
  const hazardPrimary = colorblind ? "#F59E0B" : "#EF4444";
  const hazardEmissive = colorblind ? "#FBBF24" : "#FF3B30";
  const laserColor = colorblind ? "#E879F9" : "#FF2D55";

  const arenaW = level.cols * level.tileSize;
  const arenaD = level.rows * level.tileSize;

  // Instanced floor grid lines texture (procedural canvas texture, zero external assets)
  const floorTex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#10182B";
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = "rgba(96, 165, 250, 0.22)";
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, 124, 124);
      ctx.fillStyle = "rgba(255,255,255,0.03)";
      ctx.fillRect(10, 10, 108, 108);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(level.cols, level.rows);
    tex.needsUpdate = true;
    return tex;
  }, [level.cols, level.rows]);

  useEffect(() => {
    return () => {
      floorTex.dispose();
    };
  }, [floorTex]);

  // Instanced static walls for 60fps performance
  const wallMeshRef = useRef<THREE.InstancedMesh>(null);
  const wallCapMeshRef = useRef<THREE.InstancedMesh>(null);
  const staticWalls = useMemo(
    () => level.walls.filter((w) => w.kind !== "door"),
    [level.walls]
  );

  const wallResources = useMemo(() => {
    const bodyGeo = new THREE.BoxGeometry(1, 1, 1);
    const capGeo = new THREE.BoxGeometry(1.01, 0.08, 1.01);
    return { bodyGeo, capGeo };
  }, []);

  useEffect(() => {
    return () => {
      wallResources.bodyGeo.dispose();
      wallResources.capGeo.dispose();
    };
  }, [wallResources]);

  useEffect(() => {
    const mesh = wallMeshRef.current;
    const capMesh = wallCapMeshRef.current;
    if (!mesh || !capMesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < staticWalls.length; i++) {
      const w = staticWalls[i]!;
      dummy.position.set(w.x, w.y, w.z);
      dummy.scale.set(w.w, w.h, w.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(w.x, w.h + 0.02, w.z);
      dummy.scale.set(w.w, 1, w.d);
      dummy.updateMatrix();
      capMesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.count = staticWalls.length;
    mesh.instanceMatrix.needsUpdate = true;
    capMesh.count = staticWalls.length;
    capMesh.instanceMatrix.needsUpdate = true;
  }, [staticWalls]);

  // Moving walls refs
  const movingWallRefs = useRef<Array<THREE.Mesh | null>>([]);
  // Exit portal ring animation ref
  const exitRingRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const t = elapsedRef.current;
    for (let i = 0; i < level.movingWalls.length; i++) {
      const mw = level.movingWalls[i]!;
      const mesh = movingWallRefs.current[i];
      if (!mesh) continue;
      const pos = evaluateMovingWallPos(mw, t);
      mesh.position.set(pos.x, pos.y, pos.z);
    }
    if (exitRingRef.current) {
      exitRingRef.current.rotation.z += delta * 1.1;
    }
  });

  return (
    <group>
      {/* Solid arena floor (looks continuous and safe in Architect view!) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.01, 0]}
        receiveShadow={!lowQuality}
      >
        <planeGeometry args={[arenaW, arenaD]} />
        <meshStandardMaterial
          map={floorTex}
          color={lens === "oracle" ? "#2A1520" : "#182848"}
          roughness={0.82}
          metalness={0.12}
        />
      </mesh>

      {/* Instanced Static Walls — Visible in Architect & Omniscient, faint mist in Oracle */}
      {staticWalls.length > 0 && (
        <group>
          <instancedMesh
            ref={wallMeshRef}
            args={[wallResources.bodyGeo, undefined, staticWalls.length]}
            castShadow={!lowQuality && showWalls}
            receiveShadow={!lowQuality && showWalls}
            visible={showWalls}
          >
            <meshStandardMaterial
              color={wallColor}
              emissive="#0C264A"
              emissiveIntensity={0.45}
              roughness={0.55}
              metalness={0.25}
            />
          </instancedMesh>
          <instancedMesh
            ref={wallCapMeshRef}
            args={[wallResources.capGeo, undefined, staticWalls.length]}
            visible={showWalls}
          >
            <meshStandardMaterial
              color={wallEdgeColor}
              emissive={wallEdgeColor}
              emissiveIntensity={lens === "omniscient" ? 0.85 : 1.15}
              roughness={0.3}
              toneMapped={false}
            />
          </instancedMesh>
        </group>
      )}

      {/* Moving Walls (visible in Architect / Omniscient) */}
      {level.movingWalls.map((mw, i) => (
        <mesh
          key={mw.id}
          ref={(el) => {
            movingWallRefs.current[i] = el;
          }}
          position={[mw.origin.x, mw.origin.y, mw.origin.z]}
          visible={showWalls}
          castShadow={!lowQuality && showWalls}
        >
          <boxGeometry args={[mw.w, mw.h, mw.d]} />
          <meshStandardMaterial
            color="#1E3A5F"
            emissive="#38BDF8"
            emissiveIntensity={0.55}
            roughness={0.35}
            metalness={0.35}
          />
        </mesh>
      ))}

      {/* Start Pad (visible in all lenses) */}
      <group position={[level.start.x, 0.03, level.start.z]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.7, 1.05, 24]} />
          <meshBasicMaterial color="#38BDF8" side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Checkpoints (visible in all lenses) */}
      {level.checkpoints.map((cp) => {
        const reached = activeCheckpointIndex >= cp.index;
        return (
          <group key={cp.id} position={[cp.x, 0.04, cp.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.72, 1.02, 24]} />
              <meshBasicMaterial
                color={reached ? "#34D399" : "#FBBF24"}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0, 0.75, 0]}>
              <octahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial
                color={reached ? "#34D399" : "#FBBF24"}
                emissive={reached ? "#10B981" : "#F59E0B"}
                emissiveIntensity={1.1}
                toneMapped={false}
              />
            </mesh>
          </group>
        );
      })}

      {/* Golden Exit Portal (ALWAYS visible in Architect, Oracle, and Omniscient!) */}
      <group position={[level.exit.x, 0, level.exit.z]}>
        <mesh position={[0, 1.35, 0]}>
          <torusGeometry args={[1.05, 0.14, 12, 28]} />
          <meshStandardMaterial
            color="#FDE047"
            emissive="#F59E0B"
            emissiveIntensity={1.4}
            toneMapped={false}
          />
        </mesh>
        <mesh ref={exitRingRef} position={[0, 1.35, 0]}>
          <ringGeometry args={[0.35, 0.92, 24]} />
          <meshBasicMaterial
            color="#FACC15"
            transparent
            opacity={0.48}
            side={THREE.DoubleSide}
          />
        </mesh>
        <pointLight
          position={[0, 1.5, 0]}
          color="#FBBF24"
          intensity={6}
          distance={9}
        />
      </group>

      {/* ORACLE HAZARDS — Completely invisible in Architect lens! */}
      {showHazards &&
        level.hazards.map((hz) => (
          <HazardMesh
            key={hz.id}
            hazard={hz}
            dynamicRef={dynamicRef}
            elapsedRef={elapsedRef}
            primaryColor={hazardPrimary}
            emissiveColor={hazardEmissive}
            laserColor={laserColor}
          />
        ))}
    </group>
  );
}

interface HazardMeshProps {
  hazard: HazardDef;
  dynamicRef: React.MutableRefObject<WorldDynamicState>;
  elapsedRef: React.MutableRefObject<number>;
  primaryColor: string;
  emissiveColor: string;
  laserColor: string;
}

function HazardMesh({
  hazard,
  dynamicRef,
  elapsedRef,
  primaryColor,
  emissiveColor,
  laserColor,
}: HazardMeshProps) {
  const spikeGroupRef = useRef<THREE.Group>(null);
  const plateMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const laserGroupRef = useRef<THREE.Group>(null);
  const laserBeamRef = useRef<THREE.Mesh>(null);
  const sweeperRef = useRef<THREE.Mesh>(null);
  const collapseRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const t = elapsedRef.current;

    if (hazard.kind === "spike") {
      const ev = evaluateSpikePlate(hazard, t);
      if (spikeGroupRef.current) {
        spikeGroupRef.current.position.y = -0.55 + ev.extension * 0.65;
        spikeGroupRef.current.visible = ev.extension > 0.02;
      }
      if (plateMatRef.current) {
        plateMatRef.current.emissiveIntensity = ev.active
          ? 1.5
          : ev.warning
            ? 0.95
            : 0.25;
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
              ? Math.sin(st.triggeredAt * 45) *
                0.08 *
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
          <meshBasicMaterial color="#05020A" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[hazard.halfW * 0.72, hazard.halfW * 0.96, 4]} />
          <meshBasicMaterial color={emissiveColor} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  if (hazard.kind === "spike") {
    const offsets = [
      [-0.45, -0.45],
      [0.45, -0.45],
      [0, 0],
      [-0.45, 0.45],
      [0.45, 0.45],
    ];
    return (
      <group position={[hazard.x, 0, hazard.z]}>
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[hazard.halfW * 2, 0.06, hazard.halfD * 2]} />
          <meshStandardMaterial
            ref={plateMatRef}
            color="#3B0D16"
            emissive={emissiveColor}
            emissiveIntensity={0.35}
          />
        </mesh>
        <group ref={spikeGroupRef}>
          {offsets.map(([ox, oz], idx) => (
            <mesh key={idx} position={[ox!, 0.32, oz!]}>
              <coneGeometry args={[0.17, 0.64, 6]} />
              <meshStandardMaterial
                color={primaryColor}
                emissive={emissiveColor}
                emissiveIntensity={1.1}
                toneMapped={false}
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
        <mesh position={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.24, 0.3, 0.8, 10]} />
          <meshStandardMaterial
            color="#2D1020"
            emissive={laserColor}
            emissiveIntensity={0.8}
          />
        </mesh>
        <group ref={laserGroupRef} position={[0, 0.65, 0]}>
          <mesh ref={laserBeamRef} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.075, 0.075, span, 8]} />
            <meshBasicMaterial color={laserColor} toneMapped={false} />
          </mesh>
        </group>
      </group>
    );
  }

  if (hazard.kind === "sweeper") {
    const isX = hazard.axis !== "z";
    const barW = isX ? 0.55 : hazard.halfW * 2;
    const barD = isX ? hazard.halfD * 2 : 0.55;
    return (
      <group>
        {/* Rail track */}
        <mesh position={[hazard.x, 0.03, hazard.z]}>
          <boxGeometry
            args={[
              isX ? (hazard.span ?? 2.2) + 0.5 : 0.16,
              0.04,
              isX ? 0.16 : (hazard.span ?? 2.2) + 0.5,
            ]}
          />
          <meshStandardMaterial
            color="#451A25"
            emissive={emissiveColor}
            emissiveIntensity={0.45}
          />
        </mesh>
        {/* Moving glowing sweeper bar */}
        <mesh ref={sweeperRef} position={[hazard.x, 0.45, hazard.z]}>
          <boxGeometry args={[barW, 0.72, barD]} />
          <meshStandardMaterial
            color={primaryColor}
            emissive={emissiveColor}
            emissiveIntensity={1.25}
            toneMapped={false}
          />
        </mesh>
      </group>
    );
  }

  // Collapsing tile
  return (
    <group>
      {/* Underlying void pit indicator */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[hazard.x, 0.01, hazard.z]}
      >
        <planeGeometry args={[hazard.halfW * 1.9, hazard.halfD * 1.9]} />
        <meshBasicMaterial color="#09030D" />
      </mesh>
      <mesh ref={collapseRef} position={[hazard.x, 0.05, hazard.z]}>
        <boxGeometry args={[hazard.halfW * 1.92, 0.1, hazard.halfD * 1.92]} />
        <meshStandardMaterial
          color="#78350F"
          emissive="#F59E0B"
          emissiveIntensity={0.65}
          roughness={0.6}
        />
      </mesh>
    </group>
  );
}
