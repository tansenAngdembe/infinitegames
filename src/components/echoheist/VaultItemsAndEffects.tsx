"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import type {
  LootState,
  PowerUpType,
} from "@/lib/echoheist/core";
import { gridToWorldCenter } from "@/lib/echoheist/core";
import type { EchoRuntimeRef, FloatingPopup } from "./runtime";

interface VaultItemsAndEffectsProps {
  runtimeRef: MutableRefObject<EchoRuntimeRef>;
  lootSlots: LootState[];
  powerUpType: PowerUpType | null;
  popups: FloatingPopup[];
  lowQuality: boolean;
  tutorialMode: boolean;
  tutorialStep: 1 | 2 | 3 | 4 | 5;
}

const POOL_SIZE_HIGH = 150;
const POOL_SIZE_LOW = 64;

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
}

export function VaultItemsAndEffects({
  runtimeRef,
  lootSlots,
  powerUpType,
  popups,
  lowQuality,
  tutorialMode,
  tutorialStep,
}: VaultItemsAndEffectsProps) {
  const poolSize = lowQuality ? POOL_SIZE_LOW : POOL_SIZE_HIGH;

  const lootGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const powerUpRef = useRef<THREE.Group>(null);
  const smokeGroupRef = useRef<THREE.Group>(null);
  const smokeSphereRef = useRef<THREE.Mesh>(null);
  const smokeOuterRef = useRef<THREE.Mesh>(null);
  const smokeRingRef = useRef<THREE.Mesh>(null);
  const decoyGroupRef = useRef<THREE.Group>(null);
  const decoyScanRef = useRef<THREE.Mesh>(null);
  const phaseWallRingRef = useRef<THREE.Mesh>(null);
  const phaseGhost1Ref = useRef<THREE.Mesh>(null);
  const phaseGhost2Ref = useRef<THREE.Mesh>(null);
  const tutorialBeaconRef = useRef<THREE.Group>(null);
  const particleMeshRef = useRef<THREE.InstancedMesh>(null);

  // Pre-allocated particle pool in a mutable ref (ZERO per-frame heap allocations)
  const poolRef = useRef<ParticleSlot[]>([]);
  useEffect(() => {
    poolRef.current = Array.from({ length: poolSize }, () => ({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      life: 0.6,
      size: 0.08,
    }));
  }, [poolSize]);

  const poolCursorRef = useRef(0);
  const tempDummyRef = useRef(new THREE.Object3D());
  const tempColorRef = useRef(new THREE.Color());

  const sharedGeo = useMemo(() => {
    const particleGeo = new THREE.OctahedronGeometry(1, 0);
    const particleMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });
    const gemGeo = new THREE.OctahedronGeometry(0.28, 0);
    return { particleGeo, particleMat, gemGeo };
  }, []);

  useEffect(() => {
    return () => {
      sharedGeo.particleGeo.dispose();
      sharedGeo.particleMat.dispose();
      sharedGeo.gemGeo.dispose();
    };
  }, [sharedGeo]);

  useFrame((_, delta) => {
    const rt = runtimeRef.current;
    const state = rt.sim.getState();
    const t = rt.elapsed;
    const pool = poolRef.current;
    const tempDummy = tempDummyRef.current;
    const tempColor = tempColorRef.current;
    if (pool.length === 0) return;

    // 1. Drain particle spawn queue into the fixed pool
    while (rt.particleQueue.length > 0) {
      const req = rt.particleQueue.shift()!;
      tempColor.set(req.color);
      const count = lowQuality ? Math.max(4, Math.floor(req.count * 0.5)) : req.count;
      for (let i = 0; i < count; i++) {
        const idx = poolCursorRef.current % pool.length;
        poolCursorRef.current = (idx + 1) % pool.length;
        const slot = pool[idx];
        const angle = (i / count) * Math.PI * 2 + (idx % 7) * 0.21;
        const spd = (req.speed ?? 3.2) * (0.55 + ((idx * 37) % 100) / 140);
        slot.active = true;
        slot.x = req.x;
        slot.y = req.height ?? 0.55;
        slot.z = req.y;
        slot.vx = Math.cos(angle) * spd;
        slot.vy = (req.spreadY ?? 2.6) * (0.45 + ((idx * 19) % 100) / 120);
        slot.vz = Math.sin(angle) * spd;
        slot.age = 0;
        slot.life = req.life ?? 0.58;
        slot.size = req.size ?? 0.08;
        particleMeshRef.current?.setColorAt(idx, tempColor);
      }
      if (particleMeshRef.current?.instanceColor) {
        particleMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    // 2. Step pooled particles
    if (particleMeshRef.current) {
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) {
          tempDummy.position.set(0, -50, 0);
          tempDummy.scale.setScalar(0.0001);
          tempDummy.updateMatrix();
          particleMeshRef.current.setMatrixAt(i, tempDummy.matrix);
          continue;
        }
        p.age += delta;
        if (p.age >= p.life) {
          p.active = false;
          tempDummy.position.set(0, -50, 0);
          tempDummy.scale.setScalar(0.0001);
          tempDummy.updateMatrix();
          particleMeshRef.current.setMatrixAt(i, tempDummy.matrix);
          continue;
        }
        p.x += p.vx * delta;
        p.y += p.vy * delta;
        p.z += p.vz * delta;
        p.vy -= 5.8 * delta;
        const s = p.size * (1 - p.age / p.life);
        tempDummy.position.set(p.x, Math.max(0.05, p.y), p.z);
        tempDummy.rotation.set(p.age * 7, p.age * 5, 0);
        tempDummy.scale.setScalar(Math.max(0.001, s));
        tempDummy.updateMatrix();
        particleMeshRef.current.setMatrixAt(i, tempDummy.matrix);
      }
      particleMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. Animate amber loot gems (spin, bob, and short magnetic pull near thief!)
    for (let i = 0; i < state.loot.length; i++) {
      const grp = lootGroupRefs.current[i];
      const item = state.loot[i];
      if (!grp) continue;
      if (item.collected) {
        grp.visible = false;
        continue;
      }
      grp.visible = true;
      const dx = state.player.x - item.x;
      const dz = state.player.y - item.y;
      const dist = Math.hypot(dx, dz);
      const magnet = dist < 1.85 ? (1 - dist / 1.85) * 0.42 : 0;
      grp.position.set(
        item.x + dx * magnet,
        0.58 + Math.sin(t * 3.6 + i * 1.1) * 0.12,
        item.y + dz * magnet
      );
      grp.rotation.y = t * 2.1 + i;
    }

    // 4. Power-up pickup spin
    if (powerUpRef.current) {
      const pu = state.powerUpPickup;
      powerUpRef.current.visible = Boolean(pu && !pu.collected);
      if (pu && !pu.collected) {
        powerUpRef.current.position.set(
          pu.x,
          0.62 + Math.sin(t * 4.0) * 0.11,
          pu.y
        );
        powerUpRef.current.rotation.y = t * 2.4;
      }
    }

    // 5. Active Smoke Bomb volumetric-looking cloud + shockwave
    if (smokeGroupRef.current) {
      const sm = state.smoke;
      smokeGroupRef.current.visible = sm !== null;
      if (sm) {
        const elapsedRatio = 1 - sm.ticksRemaining / sm.maxTicks;
        const fade = sm.ticksRemaining < 35 ? sm.ticksRemaining / 35 : 1;
        smokeGroupRef.current.position.set(sm.x, 0, sm.y);
        if (smokeSphereRef.current) {
          const r = 0.6 + Math.min(1, elapsedRatio * 4.5) * 2.1;
          smokeSphereRef.current.scale.setScalar(r);
          const m = smokeSphereRef.current.material as THREE.MeshStandardMaterial;
          m.opacity = 0.56 * fade;
        }
        if (smokeOuterRef.current) {
          const r2 = 0.8 + Math.min(1, elapsedRatio * 3.2) * 2.8;
          smokeOuterRef.current.scale.setScalar(r2);
          smokeOuterRef.current.rotation.y = t * 1.2;
          const m2 = smokeOuterRef.current.material as THREE.MeshStandardMaterial;
          m2.opacity = 0.28 * fade;
        }
        if (smokeRingRef.current) {
          const shock = Math.min(1, elapsedRatio * 5.2);
          smokeRingRef.current.scale.setScalar(0.5 + shock * 5.5);
          const mr = smokeRingRef.current.material as THREE.MeshBasicMaterial;
          mr.opacity = Math.max(0, (1 - shock) * 0.85);
        }
      }
    }

    // 6. Active Decoy hologram clone + animated scan plane
    if (decoyGroupRef.current) {
      const dec = state.decoy;
      decoyGroupRef.current.visible = dec !== null;
      if (dec) {
        decoyGroupRef.current.position.set(dec.x, 0, dec.y);
        decoyGroupRef.current.rotation.y = -dec.facing + Math.PI / 2;
        if (decoyScanRef.current) {
          decoyScanRef.current.position.y = 0.15 + ((t * 1.5) % 1.05);
        }
      }
    }

    // 7. Phase Step dash blur trail & wall dissolve energy ring
    if (rt.phaseVfx.active) {
      rt.phaseVfx.age += delta;
      if (rt.phaseVfx.age >= rt.phaseVfx.maxAge) {
        rt.phaseVfx.active = false;
      }
    }
    if (phaseWallRingRef.current) {
      const showWallRing =
        rt.phaseVfx.active &&
        rt.phaseVfx.wallX !== null &&
        rt.phaseVfx.wallZ !== null;
      phaseWallRingRef.current.visible = showWallRing;
      if (showWallRing) {
        const p = rt.phaseVfx.age / rt.phaseVfx.maxAge;
        phaseWallRingRef.current.position.set(
          rt.phaseVfx.wallX!,
          0.75,
          rt.phaseVfx.wallZ!
        );
        phaseWallRingRef.current.scale.setScalar(0.7 + p * 1.3);
        const m = phaseWallRingRef.current.material as THREE.MeshBasicMaterial;
        m.opacity = Math.max(0, (1 - p) * 0.95);
      }
    }
    if (phaseGhost1Ref.current && phaseGhost2Ref.current) {
      phaseGhost1Ref.current.visible = rt.phaseVfx.active;
      phaseGhost2Ref.current.visible = rt.phaseVfx.active;
      if (rt.phaseVfx.active) {
        const p = rt.phaseVfx.age / rt.phaseVfx.maxAge;
        const op = Math.max(0, (1 - p) * 0.55);
        phaseGhost1Ref.current.position.set(
          rt.phaseVfx.startX + (rt.phaseVfx.endX - rt.phaseVfx.startX) * 0.3,
          0.55,
          rt.phaseVfx.startZ + (rt.phaseVfx.endZ - rt.phaseVfx.startZ) * 0.3
        );
        phaseGhost2Ref.current.position.set(
          rt.phaseVfx.startX + (rt.phaseVfx.endX - rt.phaseVfx.startX) * 0.65,
          0.55,
          rt.phaseVfx.startZ + (rt.phaseVfx.endZ - rt.phaseVfx.startZ) * 0.65
        );
        (phaseGhost1Ref.current.material as THREE.MeshBasicMaterial).opacity = op;
        (phaseGhost2Ref.current.material as THREE.MeshBasicMaterial).opacity = op * 0.7;
      }
    }

    // 8. Exit unlocked subtle rising particles
    if (state.exitUnlocked && state.tick % 14 === 0 && state.status === "playing") {
      const exitW = gridToWorldCenter(
        state.vault.exitTile.x,
        state.vault.exitTile.y,
        state.vault.tileSize
      );
      rt.enqueueParticles({
        x: exitW.x,
        y: exitW.y,
        height: 0.15,
        color: "#4ADE80",
        count: 3,
        speed: 0.6,
        spreadY: 3.4,
        size: 0.055,
        life: 0.7,
      });
    }

    // 9. Tutorial 3D Spotlight Beacon on target
    if (tutorialBeaconRef.current) {
      tutorialBeaconRef.current.visible = tutorialMode && state.status === "playing";
      if (tutorialMode) {
        let tx = state.loot[0]?.x ?? state.player.x;
        let tz = state.loot[0]?.y ?? state.player.y;
        const exitW = gridToWorldCenter(
          state.vault.exitTile.x,
          state.vault.exitTile.y,
          state.vault.tileSize
        );
        if (tutorialStep === 2) {
          tx = exitW.x;
          tz = exitW.y;
        } else if (tutorialStep === 3 && state.echoes[0]) {
          tx = state.echoes[0].x;
          tz = state.echoes[0].y;
        } else if (tutorialStep === 4) {
          // Behind the center stealth cover wall at tile (3, 3)
          const coverW = gridToWorldCenter(3, 3, state.vault.tileSize);
          tx = coverW.x;
          tz = coverW.y;
        } else if (tutorialStep === 5) {
          if (state.powerUpPickup && !state.powerUpPickup.collected) {
            tx = state.powerUpPickup.x;
            tz = state.powerUpPickup.y;
          } else {
            tx = state.player.x;
            tz = state.player.y;
          }
        }
        tutorialBeaconRef.current.position.set(tx, 0.06, tz);
        tutorialBeaconRef.current.rotation.y = t * 2.5;
      }
    }

    // Age floating "+100" popups
    for (let i = rt.popups.length - 1; i >= 0; i--) {
      rt.popups[i].age += delta;
      if (rt.popups[i].age >= rt.popups[i].maxAge) {
        rt.popups.splice(i, 1);
      }
    }
  });

  const powerUpColor =
    powerUpType === "smoke"
      ? "#94A3B8"
      : powerUpType === "decoy"
        ? "#38BDF8"
        : "#A855F7";

  return (
    <group>
      {/* Amber Loot Gems */}
      {lootSlots.map((item, idx) => (
        <group
          key={item.id}
          ref={(el) => {
            lootGroupRefs.current[idx] = el;
          }}
          position={[item.x, 0.58, item.y]}
        >
          <mesh geometry={sharedGeo.gemGeo}>
            <meshStandardMaterial
              color="#F59E0B"
              emissive="#FBBF24"
              emissiveIntensity={1.65}
              roughness={0.2}
              metalness={0.6}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.52, 0]}>
            <ringGeometry args={[0.25, 0.38, 20]} />
            <meshBasicMaterial color="#F59E0B" transparent opacity={0.42} />
          </mesh>
        </group>
      ))}

      {/* Vault Power-Up Pickup */}
      <group ref={powerUpRef} visible={Boolean(powerUpType)}>
        <mesh>
          {powerUpType === "smoke" ? (
            <icosahedronGeometry args={[0.28, 0]} />
          ) : powerUpType === "decoy" ? (
            <octahedronGeometry args={[0.28, 0]} />
          ) : (
            <torusKnotGeometry args={[0.18, 0.06, 36, 6]} />
          )}
          <meshStandardMaterial
            color={powerUpColor}
            emissive={powerUpColor}
            emissiveIntensity={1.8}
            roughness={0.25}
            metalness={0.5}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.55, 0]}>
          <ringGeometry args={[0.32, 0.46, 24]} />
          <meshBasicMaterial color={powerUpColor} transparent opacity={0.6} />
        </mesh>
      </group>

      {/* Active Smoke Bomb Volumetric-Style Cloud & Shockwave */}
      <group ref={smokeGroupRef} visible={false}>
        <mesh ref={smokeSphereRef} position={[0, 0.85, 0]}>
          <icosahedronGeometry args={[1, 2]} />
          <meshStandardMaterial
            color="#94A3B8"
            emissive="#475569"
            emissiveIntensity={0.4}
            transparent
            opacity={0.55}
            roughness={0.95}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={smokeOuterRef} position={[0, 0.95, 0]}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color="#CBD5E1"
            transparent
            opacity={0.25}
            wireframe
            depthWrite={false}
          />
        </mesh>
        <mesh
          ref={smokeRingRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.08, 0]}
        >
          <ringGeometry args={[0.7, 0.95, 32]} />
          <meshBasicMaterial color="#E2E8F0" transparent opacity={0.8} />
        </mesh>
      </group>

      {/* Active Hologram Decoy Clone + Scan Effect */}
      <group ref={decoyGroupRef} visible={false}>
        <mesh position={[0, 0.56, 0]}>
          <cylinderGeometry args={[0.18, 0.27, 0.54, 8]} />
          <meshBasicMaterial
            color="#38BDF8"
            transparent
            opacity={0.45}
            wireframe
          />
        </mesh>
        <mesh position={[0, 0.96, 0]}>
          <dodecahedronGeometry args={[0.2, 0]} />
          <meshBasicMaterial
            color="#7DD3FC"
            transparent
            opacity={0.6}
            wireframe
          />
        </mesh>
        <mesh ref={decoyScanRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.3, 0.52, 24]} />
          <meshBasicMaterial
            color="#00F0FF"
            transparent
            opacity={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[0.6, 0.72, 28]} />
          <meshBasicMaterial color="#38BDF8" transparent opacity={0.45} />
        </mesh>
      </group>

      {/* Phase Step Wall Dissolve Ring & Dash Afterimage Ghosts */}
      <mesh ref={phaseWallRingRef} visible={false}>
        <torusGeometry args={[0.75, 0.08, 10, 28]} />
        <meshBasicMaterial color="#22D3EE" transparent opacity={0.9} />
      </mesh>
      <mesh ref={phaseGhost1Ref} visible={false}>
        <cylinderGeometry args={[0.16, 0.24, 0.65, 8]} />
        <meshBasicMaterial color="#22D3EE" transparent opacity={0.5} />
      </mesh>
      <mesh ref={phaseGhost2Ref} visible={false}>
        <cylinderGeometry args={[0.16, 0.24, 0.65, 8]} />
        <meshBasicMaterial color="#67E8F9" transparent opacity={0.35} />
      </mesh>

      {/* Tutorial 3D Spotlight Beacon & Bouncing Arrow */}
      <group ref={tutorialBeaconRef} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.62, 0.86, 28]} />
          <meshBasicMaterial color="#FACC15" transparent opacity={0.85} />
        </mesh>
        <mesh position={[0, 1.55, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.24, 0.48, 6]} />
          <meshBasicMaterial color="#FACC15" />
        </mesh>
      </group>

      {/* Pooled Instanced Particle System */}
      <instancedMesh
        ref={particleMeshRef}
        args={[sharedGeo.particleGeo, sharedGeo.particleMat, poolSize]}
      />

      {/* Lightweight Floating "+100" Loot Pickups */}
      {popups.map((pop) => (
        <Html
          key={pop.id}
          position={[pop.x, 1.35, pop.z]}
          center
          distanceFactor={14}
          style={{ pointerEvents: "none" }}
        >
          <span
            className="animate-bounce select-none whitespace-nowrap text-xs font-extrabold tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
            style={{ color: pop.color }}
          >
            {pop.text}
          </span>
        </Html>
      ))}
    </group>
  );
}
