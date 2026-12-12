"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import {
  BALL_RADIUS,
  type DuelState,
  sampleAimDots,
} from "@/lib/bounceduel/core";
import { getWeaponDef } from "@/lib/bounceduel/weapons";
import { BallCharacter3D } from "./BallCharacter3D";

export interface BounceDuelSceneProps {
  stateRef: React.MutableRefObject<DuelState>;
  quality: "low" | "medium" | "high";
  colorblind: boolean;
  reducedMotion: boolean;
  calmMode: boolean;
  freeCamera?: boolean;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}

/** Instanced bullets + always-dotted aim/laser charge telegraph lines */
function DynamicArenaEffects({
  stateRef,
  reducedMotion,
}: {
  stateRef: React.MutableRefObject<DuelState>;
  reducedMotion: boolean;
}) {
  const MAX_BULLETS = 96;
  const MAX_DOTS = 64;
  const bulletTipRef = useRef<THREE.InstancedMesh>(null);
  const bulletTrailRef = useRef<THREE.InstancedMesh>(null);
  const dotMeshRef = useRef<THREE.InstancedMesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorObj = useMemo(() => new THREE.Color(), []);

  useFrame((r3f) => {
    const s = stateRef.current;
    const t = r3f.clock.elapsedTime;

    // 1. Scale neon ring smoothly during Sudden Death
    if (ringRef.current) {
      const ratio = s.arenaRadius / Math.max(1, s.baseArenaRadius);
      ringRef.current.scale.set(ratio, ratio, 1);
    }

    // 2. Update Pointed 3D Energy Projectiles + Subtle Rear Energy Trails (Blue / Red by shooter!)
    const tipMesh = bulletTipRef.current;
    const trailMesh = bulletTrailRef.current;
    if (tipMesh && trailMesh) {
      const count = Math.min(MAX_BULLETS, s.bullets.length);
      tipMesh.count = count;
      trailMesh.count = count;
      for (let i = 0; i < count; i++) {
        const b = s.bullets[i];
        const angle = Math.atan2(b.vz, b.vx);
        const speed = Math.hypot(b.vx, b.vz) || 1;
        const dirX = b.vx / speed;
        const dirZ = b.vz / speed;

        // Pointed cone tip oriented forward along velocity vector (+Y cone -> rotated along travel dir)
        dummy.position.set(b.x, 0.56, b.z);
        dummy.rotation.set(0, -angle, -Math.PI / 2);
        dummy.scale.set(0.085, 0.28, 0.085);
        dummy.updateMatrix();
        tipMesh.setMatrixAt(i, dummy.matrix);
        colorObj.set(b.color);
        tipMesh.setColorAt(i, colorObj);

        // Subtle glowing rear energy tail right behind the pointed projectile
        dummy.position.set(b.x - dirX * 0.22, 0.56, b.z - dirZ * 0.22);
        dummy.rotation.set(0, -angle, -Math.PI / 2);
        dummy.scale.set(0.042, 0.22, 0.042);
        dummy.updateMatrix();
        trailMesh.setMatrixAt(i, dummy.matrix);
        trailMesh.setColorAt(i, colorObj);
      }
      tipMesh.instanceMatrix.needsUpdate = true;
      if (tipMesh.instanceColor) tipMesh.instanceColor.needsUpdate = true;
      trailMesh.instanceMatrix.needsUpdate = true;
      if (trailMesh.instanceColor) trailMesh.instanceColor.needsUpdate = true;
    }

    // 3. Always-dotted arc-length guide lines (laser charge telegraph + player aim guide)
    const dMesh = dotMeshRef.current;
    if (dMesh) {
      let idx = 0;
      const flow = reducedMotion ? 0 : t * 0.9;
      for (const ball of s.balls) {
        if (!ball.alive || !ball.weapon) continue;
        const showGuide = ball.laserCharge > 0 || !ball.isAi;
        if (!showGuide) continue;
        const len = ball.laserCharge > 0 ? 11.5 : 3.4;
        const ang = ball.laserCharge > 0 ? ball.laserAimAngle : ball.aimAngle;
        const x1 = ball.x + Math.cos(ang) * (BALL_RADIUS + 0.3);
        const z1 = ball.z + Math.sin(ang) * (BALL_RADIUS + 0.3);
        const x2 = x1 + Math.cos(ang) * len;
        const z2 = z1 + Math.sin(ang) * len;
        const dots = sampleAimDots(x1, z1, x2, z2, 0.36, flow, 24);
        const dotColor = ball.laserCharge > 0 ? "#FB7185" : "#38BDF8";
        colorObj.set(dotColor);

        for (const d of dots) {
          if (idx >= MAX_DOTS) break;
          dummy.position.set(d.x, 0.45, d.z);
          dummy.scale.set(0.065, 0.03, 0.065);
          dummy.updateMatrix();
          dMesh.setMatrixAt(idx, dummy.matrix);
          dMesh.setColorAt(idx, colorObj);
          idx++;
        }
      }
      dMesh.count = idx;
      dMesh.instanceMatrix.needsUpdate = true;
      if (dMesh.instanceColor) dMesh.instanceColor.needsUpdate = true;
    }
  });

  const s = stateRef.current;

  return (
    <>
      {/* Glowing Circular Neon Ring Wall */}
      <mesh
        ref={ringRef}
        position={[0, 0.32, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <torusGeometry args={[s.baseArenaRadius, 0.16, 16, 80]} />
        <meshStandardMaterial
          color={s.suddenDeath ? "#FB7185" : "#E0F2FE"}
          emissive={s.suddenDeath ? "#F43F5E" : "#38BDF8"}
          emissiveIntensity={s.suddenDeath ? 2.2 : 1.6}
          roughness={0.15}
        />
      </mesh>

      {/* Pointed 3D Energy Projectiles (Blue / Red per shooter, never white circles) */}
      <instancedMesh ref={bulletTipRef} args={[undefined, undefined, MAX_BULLETS]}>
        <coneGeometry args={[1, 1, 8]} />
        <meshStandardMaterial
          color="#FFFFFF"
          emissive="#FFFFFF"
          emissiveIntensity={0.65}
          metalness={0.35}
          roughness={0.2}
        />
      </instancedMesh>
      <instancedMesh ref={bulletTrailRef} args={[undefined, undefined, MAX_BULLETS]}>
        <cylinderGeometry args={[0.8, 0.15, 1, 8]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0.55} />
      </instancedMesh>

      {/* Always-Dotted Arc-Length Aim & Laser Telegraph Guide */}
      <instancedMesh ref={dotMeshRef} args={[undefined, undefined, MAX_DOTS]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#FFFFFF" />
      </instancedMesh>

      {/* Active Fired Laser Beams */}
      {s.beams.map((beam, i) => {
        const dx = beam.x2 - beam.x1;
        const dz = beam.z2 - beam.z1;
        const len = Math.hypot(dx, dz);
        const angle = Math.atan2(dz, dx);
        return (
          <mesh
            key={`beam_${i}`}
            position={[(beam.x1 + beam.x2) / 2, 0.55, (beam.z1 + beam.z2) / 2]}
            rotation={[0, -angle, 0]}
          >
            <boxGeometry args={[len, 0.16, 0.16]} />
            <meshBasicMaterial color={beam.color} />
          </mesh>
        );
      })}

      {/* Floating 3D Futuristic Minigun & Energy Shield Pickups */}
      {s.pickups.map((p) => {
        const w = getWeaponDef(p.weapon);
        const bobY = 0.52 + Math.sin(p.age * 4) * 0.08;
        if (p.kind === "weapon") {
          return (
            <group key={p.id} position={[p.x, 0, p.z]}>
              {/* Glowing Ground Indicator Ring */}
              <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.42, 0.56, 28]} />
                <meshBasicMaterial color="#F59E0B" transparent opacity={0.8} side={THREE.DoubleSide} />
              </mesh>
              {/* Floating Rotating 3D Futuristic Minigun */}
              <group position={[0, bobY, 0]} rotation={[0.15, p.age * 2.2, 0]}>
                <mesh castShadow>
                  <boxGeometry args={[0.44, 0.24, 0.24]} />
                  <meshStandardMaterial color="#111827" metalness={0.8} roughness={0.25} />
                </mesh>
                {/* Glowing Energy Core */}
                <mesh position={[0, 0.14, 0]}>
                  <sphereGeometry args={[0.09, 12, 10]} />
                  <meshStandardMaterial color={w.color} emissive={w.color} emissiveIntensity={1.8} />
                </mesh>
                {/* Multi-barrel cluster */}
                <group position={[0.42, 0, 0]}>
                  {[0, 1, 2, 3, 4, 5].map((i) => {
                    const a = (i / 6) * Math.PI * 2;
                    return (
                      <mesh
                        key={i}
                        position={[0, Math.cos(a) * 0.065, Math.sin(a) * 0.065]}
                        rotation={[0, 0, Math.PI / 2]}
                      >
                        <cylinderGeometry args={[0.022, 0.022, 0.46, 8]} />
                        <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.22} />
                      </mesh>
                    );
                  })}
                </group>
              </group>
              <Html position={[0, 1.05, 0]} center distanceFactor={15} style={{ pointerEvents: "none" }}>
                <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black whitespace-nowrap text-slate-950 shadow">
                  {w.name}
                </span>
              </Html>
            </group>
          );
        }

        // 3D Floating Cyan Energy Shield Pickup
        return (
          <group key={p.id} position={[p.x, 0, p.z]}>
            {/* Distinct Cyan Ground Indicator Ring */}
            <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.4, 0.54, 28]} />
              <meshBasicMaterial color="#38BDF8" transparent opacity={0.8} side={THREE.DoubleSide} />
            </mesh>
            <group position={[0, bobY, 0]} rotation={[p.age * 1.4, p.age * 2.4, 0]}>
              <mesh>
                <icosahedronGeometry args={[0.28, 1]} />
                <meshPhysicalMaterial
                  color="#38BDF8"
                  emissive="#0EA5E9"
                  emissiveIntensity={1.1}
                  transparent
                  opacity={0.42}
                  roughness={0.1}
                />
              </mesh>
              <mesh>
                <icosahedronGeometry args={[0.31, 1]} />
                <meshBasicMaterial color="#7DD3FC" wireframe />
              </mesh>
            </group>
            <Html position={[0, 1.0, 0]} center distanceFactor={15} style={{ pointerEvents: "none" }}>
              <span className="rounded bg-sky-400 px-1.5 py-0.5 text-[10px] font-black whitespace-nowrap text-slate-950 shadow">
                SHIELD
              </span>
            </Html>
          </group>
        );
      })}
    </>
  );
}

/** Smooth framing camera with gentle shake and winner zoom */
function ArenaCameraRig({
  stateRef,
  reducedMotion,
  freeCamera,
}: {
  stateRef: React.MutableRefObject<DuelState>;
  reducedMotion: boolean;
  freeCamera: boolean;
}) {
  const { camera } = useThree();
  const targetLookRef = useRef(new THREE.Vector3(0, 0, 0));

  useFrame((r3f, delta) => {
    if (freeCamera) return;
    const s = stateRef.current;
    const dt = Math.min(delta, 0.05);
    const t = r3f.clock.elapsedTime;

    const baseDist = s.baseArenaRadius * 2.35;
    let targetX = 0;
    let targetY = baseDist * 0.94;
    let targetZ = baseDist * 0.62;
    let lookX = 0;
    let lookZ = 0;

    if (s.phase === "countdown" && !reducedMotion) {
      targetX = Math.sin(t * 0.6) * 2.4;
    } else if (s.phase === "finished" && s.winnerId && !reducedMotion) {
      const winner = s.balls.find((b) => b.id === s.winnerId);
      if (winner) {
        lookX = winner.x;
        lookZ = winner.z;
        targetX = winner.x + Math.sin(t * 0.8) * 3.8;
        targetY = 6.2;
        targetZ = winner.z + Math.cos(t * 0.8) * 3.8;
      }
    }

    // Subtle screen shake
    const shake = !reducedMotion ? s.shakeIntensity * 0.32 : 0;
    const sx = shake > 0 ? Math.sin(t * 62) * shake : 0;
    const sz = shake > 0 ? Math.cos(t * 55) * shake : 0;

    const lerp = 1 - Math.exp(-5 * dt);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX + sx, lerp);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, lerp);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ + sz, lerp);
    targetLookRef.current.x = THREE.MathUtils.lerp(targetLookRef.current.x, lookX, lerp);
    targetLookRef.current.z = THREE.MathUtils.lerp(targetLookRef.current.z, lookZ, lerp);
    camera.lookAt(targetLookRef.current);
  });

  return null;
}

export function BounceDuelScene({
  stateRef,
  quality,
  colorblind,
  reducedMotion,
  calmMode,
  freeCamera = false,
  onCanvasReady,
}: BounceDuelSceneProps) {
  const s = stateRef.current;

  return (
    <Canvas
      shadows={quality !== "low"}
      dpr={quality === "low" ? [1, 1] : [1, 1.75]}
      camera={{ position: [0, 14, 9.5], fov: 40, near: 0.1, far: 100 }}
      gl={{
        antialias: quality !== "low",
        preserveDrawingBuffer: true, // supports Save Clip MediaRecorder cleanly
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
        outputColorSpace: THREE.SRGBColorSpace,
      }}
      onCreated={({ gl }) => onCanvasReady?.(gl.domElement)}
      className="h-full w-full touch-none select-none"
    >
      <color attach="background" args={["#070B16"]} />
      <fog attach="fog" args={["#070B16", 20, 46]} />

      {/* Procedural Studio Environment Reflections for Glossy Metallic Spheres */}
      {quality !== "low" && (
        <Environment resolution={128}>
          <Lightformer form="ring" intensity={2.2} position={[0, 10, 0]} rotation={[Math.PI / 2, 0, 0]} scale={16} color="#E0F2FE" />
          <Lightformer form="rect" intensity={2.4} position={[-10, 5, 4]} rotation={[0, Math.PI / 2, 0]} scale={[10, 4, 1]} color="#38BDF8" />
          <Lightformer form="rect" intensity={2.4} position={[10, 5, 4]} rotation={[0, -Math.PI / 2, 0]} scale={[10, 4, 1]} color="#FB7185" />
          <Lightformer form="rect" intensity={1.2} position={[0, 4, -12]} scale={[14, 4, 1]} color="#F8FAFC" />
        </Environment>
      )}

      {/* Crisp Neon Studio Lighting with Blue & Red Rim Lights */}
      <ambientLight intensity={0.48} color="#CBD5E1" />
      <directionalLight
        position={[7, 15, 8]}
        intensity={1.75}
        color="#FFFFFF"
        castShadow={quality !== "low"}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[-9, 6, -5]} intensity={2.4} color="#38BDF8" distance={30} />
      <pointLight position={[9, 6, 5]} intensity={2.2} color="#F43F5E" distance={30} />

      {/* Dark Neon Grid Floor */}
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#0A1020" roughness={0.85} metalness={0.1} />
      </mesh>
      <gridHelper args={[42, 42, "#1E3A5F", "#12203A"]} position={[0, 0.005, 0]} />

      {/* Arena Floor Disc */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[s.baseArenaRadius, 64]} />
        <meshStandardMaterial color="#0D162C" roughness={0.65} metalness={0.18} />
      </mesh>

      {quality !== "low" && (
        <ContactShadows position={[0, 0.02, 0]} opacity={0.5} scale={18} blur={1.8} far={2.4} />
      )}

      {/* Expressive 3D Balls */}
      {s.balls.map((ball) => (
        <BallCharacter3D
          key={ball.id}
          ball={ball}
          colorblind={colorblind}
          reducedMotion={reducedMotion}
        />
      ))}

      <DynamicArenaEffects stateRef={stateRef} reducedMotion={reducedMotion} />

      <ArenaCameraRig
        stateRef={stateRef}
        reducedMotion={reducedMotion}
        freeCamera={freeCamera}
      />
      {freeCamera && <OrbitControls enablePan={false} maxPolarAngle={Math.PI / 2.2} />}

      {quality !== "low" && !calmMode && (
        <EffectComposer>
          <Bloom luminanceThreshold={0.85} mipmapBlur intensity={0.65} />
          <Vignette eskil={false} offset={0.2} darkness={0.45} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
