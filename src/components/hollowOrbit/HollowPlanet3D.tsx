"use client";

/**
 * Inside-out 3D Hollow Planet environment for Hollow Orbit:
 * - Thick layered hollow-planet ring shell (rocky outer cutaway + lush/themed inner surface)
 *   so the horizon visibly curves UPWARD overhead with upside-down villages, forests & landmarks!
 * - Central glowing miniature sun with pulsing heat-shimmer halo & volumetric light rays
 * - Instanced biome props (trees, village cottages, crystals, neon towers) derived from level.seed
 * - Drifting core rocks, flowing wind-zone rings, violet low-gravity bubbles,
 *   unsafe/safe surface patches (with colorblind-safe distinct shapes), bobbing golden seeds,
 *   and the glowing Exit Gate!
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  createPrng,
  getRockPosition,
  getShellFeatureAngle,
  getSunPosition,
  WORLDS_BY_ID,
  type ExplorerSimState,
  type LevelDef,
} from "@/lib/hollowOrbit/core";
import type { InspectShadeMode } from "@/lib/hollowOrbit/store";

interface HollowPlanet3DProps {
  level: LevelDef;
  simRef: React.MutableRefObject<ExplorerSimState>;
  inspectMode: InspectShadeMode;
  colorblindMode: boolean;
  lowQuality: boolean;
  reducedMotion: boolean;
}

export function HollowPlanet3D({
  level,
  simRef,
  inspectMode,
  colorblindMode,
  lowQuality,
  reducedMotion,
}: HollowPlanet3DProps) {
  const theme = WORLDS_BY_ID[level.world];
  const R = level.shellRadius;
  const isClay = inspectMode === "clay";
  const isWire = inspectMode === "wireframe";

  const shellGroupRef = useRef<THREE.Group>(null);
  const sunGroupRef = useRef<THREE.Group>(null);
  const sunHaloRef = useRef<THREE.Mesh>(null);
  const rockRefs = useRef<Array<THREE.Mesh | null>>([]);
  const seedRefs = useRef<Array<THREE.Group | null>>([]);
  const exitRingRef = useRef<THREE.Mesh>(null);
  const treeMeshRef = useRef<THREE.InstancedMesh>(null);
  const houseMeshRef = useRef<THREE.InstancedMesh>(null);
  const particleMeshRef = useRef<THREE.InstancedMesh>(null);

  // Deterministic procedural inner-shell props (trees/crystals/skyscrapers & tiny villages!)
  const propsData = useMemo(() => {
    const rng = createPrng(level.seed ^ 0x44bb);
    const treeCount = lowQuality ? 28 : 56;
    const houseCount = lowQuality ? 8 : 16;

    const trees = Array.from({ length: treeCount }, () => {
      const ang = rng.range(0, Math.PI * 2);
      const zOff = rng.next() < 0.5 ? rng.range(-7.5, -2.2) : rng.range(2.2, 6.2);
      const scale = rng.range(0.7, 1.55);
      return { ang, zOff, scale };
    });

    const houses = Array.from({ length: houseCount }, () => {
      const ang = rng.range(0, Math.PI * 2);
      const zOff = rng.range(-8.2, -3.2);
      const scale = rng.range(0.85, 1.35);
      return { ang, zOff, scale };
    });

    const particleCount = lowQuality ? 24 : 72;
    const particles = Array.from({ length: particleCount }, () => ({
      r: rng.range(level.sun.heatRadius + 1.5, R - 2.0),
      ang: rng.range(0, Math.PI * 2),
      z: rng.range(-7, 5),
      phase: rng.range(0, Math.PI * 2),
    }));

    return { trees, houses, particles };
  }, [level.seed, level.sun.heatRadius, R, lowQuality]);

  // Procedural hollow-shell surface texture (grass/stone/ice/neon grid)
  const shellTexture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = theme.shellColor;
    ctx.fillRect(0, 0, 256, 256);
    const rng = createPrng(level.seed);
    for (let i = 0; i < 900; i++) {
      const x = rng.range(0, 256);
      const y = rng.range(0, 256);
      const s = rng.range(2, 8);
      ctx.fillStyle =
        rng.next() < 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.08)";
      ctx.fillRect(x, y, s, s);
    }
    // Subtle river / circuit / canyon band along equator
    ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
    ctx.fillRect(0, 114, 256, 28);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [theme.shellColor, level.seed]);

  useEffect(() => {
    return () => shellTexture.dispose();
  }, [shellTexture]);

  // Shared instanced geometries (disposed cleanly)
  const geos = useMemo(
    () => ({
      tree: new THREE.ConeGeometry(0.55, 2.2, 7),
      house: new THREE.BoxGeometry(1.3, 1.1, 1.3),
      particle: new THREE.OctahedronGeometry(0.08, 0),
    }),
    []
  );

  useEffect(() => {
    return () => {
      geos.tree.dispose();
      geos.house.dispose();
      geos.particle.dispose();
    };
  }, [geos]);

  // Populate instanced trees & village houses planted inward along the curved shell!
  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (treeMeshRef.current) {
      propsData.trees.forEach((tr, i) => {
        const dist = R - 0.85 * tr.scale;
        dummy.position.set(Math.cos(tr.ang) * dist, Math.sin(tr.ang) * dist, tr.zOff);
        dummy.rotation.set(0, 0, tr.ang + Math.PI / 2);
        dummy.scale.setScalar(tr.scale);
        dummy.updateMatrix();
        treeMeshRef.current!.setMatrixAt(i, dummy.matrix);
      });
      treeMeshRef.current.count = propsData.trees.length;
      treeMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (houseMeshRef.current) {
      propsData.houses.forEach((h, i) => {
        const dist = R - 0.45 * h.scale;
        dummy.position.set(Math.cos(h.ang) * dist, Math.sin(h.ang) * dist, h.zOff);
        dummy.rotation.set(0, 0, h.ang + Math.PI / 2);
        dummy.scale.setScalar(h.scale);
        dummy.updateMatrix();
        houseMeshRef.current!.setMatrixAt(i, dummy.matrix);
      });
      houseMeshRef.current.count = propsData.houses.length;
      houseMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [propsData, R]);

  const tempDummyRef = useRef(new THREE.Object3D());

  useFrame((state, delta) => {
    const sim = simRef.current;
    const t = sim.elapsedSec;
    const clockT = state.clock.elapsedTime;

    // Rotate inner shell for World 5 Neon City (and Core Forge finale)
    if (shellGroupRef.current) {
      shellGroupRef.current.rotation.z = level.shellSpinSpeed * t;
    }

    // Central sun motion & pulsing heat shimmer halo
    const sunPos = getSunPosition(level, t);
    if (sunGroupRef.current) {
      sunGroupRef.current.position.set(sunPos.x, sunPos.y, 0);
      sunGroupRef.current.rotation.y += delta * 0.35;
    }
    if (sunHaloRef.current && !reducedMotion) {
      const pulse = 1 + Math.sin(clockT * 3.4) * 0.045;
      sunHaloRef.current.scale.setScalar(pulse);
    }

    // Drifting core rocks
    for (let i = 0; i < level.rocks.length; i++) {
      const rock = level.rocks[i]!;
      const mesh = rockRefs.current[i];
      if (!mesh) continue;
      const rp = getRockPosition(rock, t);
      mesh.position.set(rp.x, rp.y, 0);
      mesh.rotation.x += delta * 0.7;
      mesh.rotation.y += delta * 0.9;
    }

    // Bobbing collectible seeds (hide when collected)
    for (let i = 0; i < level.seeds.length; i++) {
      const sd = level.seeds[i]!;
      const grp = seedRefs.current[i];
      if (!grp) continue;
      const collected = sim.collectedSeedIds.includes(sd.id);
      grp.visible = !collected;
      if (!collected) {
        const ang = getShellFeatureAngle(level, sd.angle, t);
        const bob = Math.sin(clockT * 3.5 + i) * 0.22;
        grp.position.set(
          Math.cos(ang) * (sd.r + bob),
          Math.sin(ang) * (sd.r + bob),
          0
        );
        grp.rotation.y += delta * 2.2;
      }
    }

    if (exitRingRef.current) {
      exitRingRef.current.rotation.z += delta * 1.4;
    }

    // Floating atmospheric world particles (fireflies, snow, embers, rain)
    if (particleMeshRef.current && !reducedMotion) {
      const dummy = tempDummyRef.current;
      for (let i = 0; i < propsData.particles.length; i++) {
        const p = propsData.particles[i]!;
        const a = p.ang + clockT * 0.08;
        dummy.position.set(
          Math.cos(a) * p.r,
          Math.sin(a) * p.r,
          p.z + Math.sin(clockT + p.phase) * 0.4
        );
        dummy.scale.setScalar(0.7 + Math.sin(clockT * 2 + p.phase) * 0.35);
        dummy.updateMatrix();
        particleMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      particleMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const exitUnlocked = true; // Exit unlocked by default; seeds grant 2 & 3 stars

  return (
    <group>
      {/* ROTATING INNER SHELL GROUP (inner terrain, cutaway rock, forests, villages, patches, exit) */}
      <group ref={shellGroupRef}>
        {/* Inner Walkable Curved Hollow Shell (viewed from inside!) */}
        <mesh rotation={[Math.PI / 2, 0, 0]} receiveShadow={!lowQuality}>
          <cylinderGeometry args={[R, R, 18, 64, 1, true]} />
          <meshStandardMaterial
            map={isClay ? undefined : shellTexture}
            color={isClay ? "#9CA3AF" : "#FFFFFF"}
            roughness={theme.surfaceType === "ice" ? 0.25 : 0.78}
            metalness={theme.surfaceType === "metal" ? 0.45 : 0.08}
            side={THREE.BackSide}
            wireframe={isWire}
          />
        </mesh>

        {/* Thick Rocky Outer Shell Cutaway Rim (gives solid planetary cross-section feel) */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[R + 1.8, R + 1.8, 18.4, 48, 1, true]} />
          <meshStandardMaterial
            color={isClay ? "#6B7280" : theme.shellOuterRock}
            roughness={0.9}
            side={THREE.DoubleSide}
            wireframe={isWire}
          />
        </mesh>

        {/* Instanced Biome Flora / Crystals / Neon Towers curving overhead */}
        <instancedMesh
          ref={treeMeshRef}
          args={[geos.tree, undefined, propsData.trees.length]}
        >
          <meshStandardMaterial
            color={isClay ? "#A1A1AA" : theme.accentColor}
            emissive={level.world === "neon-city" || level.world === "crystal-caverns" ? theme.accentColor : "#000000"}
            emissiveIntensity={level.world === "neon-city" ? 0.55 : 0.25}
            roughness={0.62}
            wireframe={isWire}
          />
        </instancedMesh>

        {/* Instanced Distant Villages / Ruins / Structures */}
        <instancedMesh
          ref={houseMeshRef}
          args={[geos.house, undefined, propsData.houses.length]}
        >
          <meshStandardMaterial
            color={isClay ? "#CBD5E1" : "#D6C5B3"}
            roughness={0.74}
            wireframe={isWire}
          />
        </instancedMesh>

        {/* Surface Patches (Safe Landing Pads & Unsafe Lava/Thorns/Thin-Ice Hazards) */}
        {level.patches.map((patch) => {
          const isSafe = patch.kind === "safe";
          const patchCol = isSafe
            ? "#22C55E"
            : colorblindMode
              ? "#F59E0B"
              : patch.kind === "thin-ice"
                ? "#38BDF8"
                : "#EF4444";
          const arcLen = patch.halfSpan * 2 * R;
          const px = Math.cos(patch.angle) * (R - 0.14);
          const py = Math.sin(patch.angle) * (R - 0.14);
          return (
            <group
              key={patch.id}
              position={[px, py, 0]}
              rotation={[0, 0, patch.angle + Math.PI / 2]}
            >
              <mesh>
                <boxGeometry args={[arcLen, 0.28, 3.2]} />
                <meshStandardMaterial
                  color={isClay ? "#94A3B8" : patchCol}
                  emissive={patchCol}
                  emissiveIntensity={isSafe ? 0.55 : 0.95}
                  roughness={0.4}
                  wireframe={isWire}
                />
              </mesh>
              {/* Colorblind-safe distinct hazard spikes on unsafe patches */}
              {!isSafe &&
                [-0.35, 0, 0.35].map((f, idx) => (
                  <mesh key={idx} position={[f * arcLen, 0.42, 0]}>
                    <coneGeometry args={[0.24, 0.65, 5]} />
                    <meshStandardMaterial
                      color={patchCol}
                      emissive={patchCol}
                      emissiveIntensity={1.1}
                      wireframe={isWire}
                    />
                  </mesh>
                ))}
            </group>
          );
        })}

        {/* Glowing Exit Gate on the curved inner shell */}
        <group
          position={[
            Math.cos(level.exitAngle) * (R - 1.35),
            Math.sin(level.exitAngle) * (R - 1.35),
            0,
          ]}
          rotation={[0, 0, level.exitAngle + Math.PI / 2]}
        >
          <mesh ref={exitRingRef}>
            <torusGeometry args={[1.35, 0.18, 14, 32]} />
            <meshStandardMaterial
              color={exitUnlocked ? "#22D3EE" : "#EF4444"}
              emissive={exitUnlocked ? "#06B6D4" : "#DC2626"}
              emissiveIntensity={1.6}
              toneMapped={false}
              wireframe={isWire}
            />
          </mesh>
          <mesh>
            <circleGeometry args={[1.1, 24]} />
            <meshBasicMaterial
              color={exitUnlocked ? "#FDE047" : "#7F1D1D"}
              transparent
              opacity={0.42}
              side={THREE.DoubleSide}
            />
          </mesh>
          {!lowQuality && (
            <pointLight
              position={[0, 0.4, 0.5]}
              color="#38BDF8"
              intensity={6}
              distance={10}
            />
          )}
        </group>
      </group>

      {/* CENTRAL GLOWING SUN + HEAT SHIMMER HALO + LIGHT SHAFTS */}
      <group ref={sunGroupRef}>
        <mesh>
          <sphereGeometry args={[level.sun.radius, 28, 28]} />
          <meshBasicMaterial
            color={isClay ? "#E2E8F0" : theme.sunColor}
            toneMapped={false}
            wireframe={isWire}
          />
        </mesh>
        {/* Heat-zone danger boundary shimmer sphere */}
        <mesh ref={sunHaloRef}>
          <sphereGeometry args={[level.sun.heatRadius, 24, 24]} />
          <meshBasicMaterial
            color={colorblindMode ? "#F59E0B" : "#FF5722"}
            transparent
            opacity={0.18}
            side={THREE.DoubleSide}
            depthWrite={false}
            wireframe={isWire}
          />
        </mesh>
        {/* Central Warm Sun Light wrapping the entire inner shell */}
        <pointLight
          color={theme.sunColor}
          intensity={55}
          distance={R * 2.8}
          decay={1.2}
        />
      </group>

      {/* DRIFTING CORE ROCKS */}
      {level.rocks.map((rock, i) => (
        <mesh
          key={rock.id}
          ref={(el) => {
            rockRefs.current[i] = el;
          }}
          position={[Math.cos(rock.angle) * rock.orbitR, Math.sin(rock.angle) * rock.orbitR, 0]}
        >
          <dodecahedronGeometry args={[rock.radius, 0]} />
          <meshStandardMaterial
            color={isClay ? "#94A3B8" : "#57534E"}
            roughness={0.84}
            metalness={0.18}
            wireframe={isWire}
          />
        </mesh>
      ))}

      {/* WIND ZONES (Flowing Rings) */}
      {level.windZones.map((wz) => (
        <group key={wz.id} position={[wz.x, wz.y, 0]}>
          <mesh>
            <ringGeometry args={[wz.radius * 0.72, wz.radius, 24]} />
            <meshBasicMaterial
              color="#7DD3FC"
              transparent
              opacity={0.18}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}

      {/* LOW-GRAVITY ZONES (Violet Crystal Bubbles) */}
      {level.lowGravZones.map((lg) => (
        <mesh key={lg.id} position={[lg.x, lg.y, 0]}>
          <sphereGeometry args={[lg.radius, 20, 20]} />
          <meshBasicMaterial
            color="#A78BFA"
            transparent
            opacity={0.13}
            depthWrite={false}
            wireframe={isWire}
          />
        </mesh>
      ))}

      {/* COLLECTIBLE GLOWING SEEDS */}
      {level.seeds.map((sd, i) => (
        <group
          key={sd.id}
          ref={(el) => {
            seedRefs.current[i] = el;
          }}
        >
          <mesh>
            <octahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial
              color="#FDE047"
              emissive="#F59E0B"
              emissiveIntensity={1.6}
              metalness={0.3}
              roughness={0.2}
              toneMapped={false}
              wireframe={isWire}
            />
          </mesh>
        </group>
      ))}

      {/* FLOATING WORLD PARTICLES */}
      <instancedMesh
        ref={particleMeshRef}
        args={[geos.particle, undefined, propsData.particles.length]}
      >
        <meshBasicMaterial
          color={theme.particleColor}
          transparent
          opacity={0.55}
        />
      </instancedMesh>
    </group>
  );
}
