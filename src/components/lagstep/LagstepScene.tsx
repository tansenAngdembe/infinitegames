"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  type LagstepLevel,
  type LagstepSimState,
  type RunnerAnimState,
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

const MODELS = {
  runner: "/models/lagstep/runner.glb",
  orb: "/models/lagstep/orb.glb",
  floor: "/models/lagstep/room/SM_FloorTile.glb",
  floorWorn: "/models/lagstep/room/SM_FloorTile_Worn.glb",
  wallStraight: "/models/lagstep/room/SM_WallStraight.glb",
  wallCorner: "/models/lagstep/room/SM_WallCorner.glb",
  wallDoor: "/models/lagstep/room/SM_WallWithDoorFrame.glb",
  exitDoor: "/models/lagstep/room/SM_ExitDoor.glb",
  laserEmitter: "/models/lagstep/room/SM_LaserEmitter.glb",
  laserBeam: "/models/lagstep/room/SM_LaserBeam.glb",
  blade: "/models/lagstep/room/SM_SpinningBlade.glb",
  key: "/models/lagstep/room/SM_Key.glb",
  crate: "/models/lagstep/room/SM_Crate.glb",
  pillar: "/models/lagstep/room/SM_Pillar.glb",
} as const;

Object.values(MODELS).forEach((path) => useGLTF.preload(path));

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function StaticRoomGeometry({ level }: { level: LagstepLevel }) {
  const floorGltf = useGLTF(MODELS.floor);
  const floorWornGltf = useGLTF(MODELS.floorWorn);
  const wallStraightGltf = useGLTF(MODELS.wallStraight);
  const wallCornerGltf = useGLTF(MODELS.wallCorner);
  const wallDoorGltf = useGLTF(MODELS.wallDoor);
  const crateGltf = useGLTF(MODELS.crate);
  const pillarGltf = useGLTF(MODELS.pillar);

  const builtGroup = useMemo(() => {
    const group = new THREE.Group();
    const halfW = (level.width - 1) / 2;
    const halfH = (level.height - 1) / 2;

    // 1. Floor tiles
    for (let gx = 0; gx < level.width; gx++) {
      for (let gz = 0; gz < level.height; gz++) {
        const worn = (gx + gz) % 3 === 0;
        const tile = (worn ? floorWornGltf.scene : floorGltf.scene).clone(true);
        tile.position.set(gx - halfW, 0, gz - halfH);
        enableShadows(tile);
        group.add(tile);
      }
    }

    // 2. North back wall (z = -halfH - 0.5)
    const exitGridX = Math.round(level.exit.x + halfW);
    for (let gx = 0; gx < level.width; gx++) {
      const isDoor = gx === exitGridX;
      const wall = (isDoor ? wallDoorGltf.scene : wallStraightGltf.scene).clone(true);
      wall.position.set(gx - halfW, 0, -halfH - 0.5);
      enableShadows(wall);
      group.add(wall);
    }

    // 3. West back wall (x = -halfW - 0.5)
    for (let gz = 0; gz < level.height; gz++) {
      const wall = wallStraightGltf.scene.clone(true);
      wall.position.set(-halfW - 0.5, 0, gz - halfH);
      wall.rotation.y = Math.PI / 2;
      enableShadows(wall);
      group.add(wall);
    }

    // 4. NW Corner
    const corner = wallCornerGltf.scene.clone(true);
    corner.position.set(-halfW - 0.5, 0, -halfH - 0.5);
    enableShadows(corner);
    group.add(corner);

    // 5. Obstacles (Crates & Pillars)
    for (const obs of level.obstacles) {
      const src = obs.kind === "crate" ? crateGltf.scene : pillarGltf.scene;
      const inst = src.clone(true);
      inst.position.set(obs.x, 0, obs.z);
      if (obs.rotY) inst.rotation.y = obs.rotY;
      enableShadows(inst);
      group.add(inst);
    }

    return group;
  }, [
    level,
    floorGltf.scene,
    floorWornGltf.scene,
    wallStraightGltf.scene,
    wallCornerGltf.scene,
    wallDoorGltf.scene,
    crateGltf.scene,
    pillarGltf.scene,
  ]);

  return <primitive object={builtGroup} />;
}

function ExitDoorActor({
  level,
  simRef,
}: {
  level: LagstepLevel;
  simRef: React.MutableRefObject<LagstepSimState>;
}) {
  const gltf = useGLTF(MODELS.exitDoor);
  const { scene, mixer, actions } = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    enableShadows(cloned);
    const m = new THREE.AnimationMixer(cloned);
    const map: Record<string, THREE.AnimationAction> = {};
    for (const clip of gltf.animations) {
      map[clip.name] = m.clipAction(clip);
    }
    return { scene: cloned, mixer: m, actions: map };
  }, [gltf]);

  const unlockedRef = useRef<boolean | null>(null);

  useEffect(() => {
    unlockedRef.current = null;
    return () => {
      mixer.stopAllAction();
    };
  }, [level.id, mixer]);

  useFrame((_, delta) => {
    const isUnlocked = simRef.current.doorUnlocked;
    if (unlockedRef.current !== isUnlocked) {
      unlockedRef.current = isUnlocked;
      const lockedAct = actions["Door_Locked"];
      const openAct = actions["Door_Open"];
      if (isUnlocked && openAct) {
        lockedAct?.stop();
        openAct.reset();
        openAct.setLoop(THREE.LoopOnce, 1);
        openAct.clampWhenFinished = true;
        openAct.play();
      } else if (!isUnlocked && lockedAct) {
        openAct?.stop();
        lockedAct.reset().play();
      }
    }
    mixer.update(Math.min(delta, 0.05));
  });

  const halfH = (level.height - 1) / 2;
  const doorX = Math.round(level.exit.x + (level.width - 1) / 2) - (level.width - 1) / 2;

  return (
    <group position={[doorX, 0, -halfH - 0.48]}>
      <primitive object={scene} />
      <pointLight
        position={[0, 1.35, 0.65]}
        color="#2FD39A"
        intensity={2.6}
        distance={4.8}
        decay={2}
      />
    </group>
  );
}

function RunnerActor({
  levelId,
  simRef,
}: {
  levelId: number;
  simRef: React.MutableRefObject<LagstepSimState>;
}) {
  const gltf = useGLTF(MODELS.runner);
  const groupRef = useRef<THREE.Group>(null);
  const currentAnimRef = useRef<RunnerAnimState | null>(null);

  const { clonedScene, mixer, actions } = useMemo(() => {
    const cloned = cloneSkeleton(gltf.scene);
    enableShadows(cloned);
    const m = new THREE.AnimationMixer(cloned);
    const map: Record<string, THREE.AnimationAction> = {};
    for (const clip of gltf.animations) {
      map[clip.name] = m.clipAction(clip);
    }
    return { clonedScene: cloned, mixer: m, actions: map };
  }, [gltf]);

  useEffect(() => {
    currentAnimRef.current = null;
    return () => {
      mixer.stopAllAction();
    };
  }, [levelId, mixer]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const r = simRef.current.runner;
    if (groupRef.current) {
      groupRef.current.position.set(r.x, 0.06, r.z);
      // Smooth yaw interpolation
      const curY = groupRef.current.rotation.y;
      let diff = r.yaw - curY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      groupRef.current.rotation.y = curY + diff * Math.min(1, dt * 14);
    }

    if (currentAnimRef.current !== r.anim) {
      const prev = currentAnimRef.current ? actions[currentAnimRef.current] : undefined;
      const next = actions[r.anim];
      currentAnimRef.current = r.anim;
      if (next) {
        if (r.anim === "Hit_Laser" || r.anim === "Hit_Blade" || r.anim === "PickUp_Key") {
          next.setLoop(THREE.LoopOnce, 1);
          next.clampWhenFinished = true;
        } else {
          next.setLoop(THREE.LoopRepeat, Infinity);
        }
        next.reset().fadeIn(0.12).play();
        if (prev && prev !== next) {
          prev.fadeOut(0.12);
        }
      }
    }
    mixer.update(dt);
  });

  return (
    <group ref={groupRef}>
      <primitive object={clonedScene} />
    </group>
  );
}

function OrbActor({ simRef }: { simRef: React.MutableRefObject<LagstepSimState> }) {
  const gltf = useGLTF(MODELS.orb);
  const groupRef = useRef<THREE.Group>(null);

  const { clonedScene, mixer } = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    const m = new THREE.AnimationMixer(cloned);
    for (const clip of gltf.animations) {
      m.clipAction(clip).play();
    }
    return { clonedScene: cloned, mixer: m };
  }, [gltf]);

  useEffect(() => {
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const o = simRef.current.orb;
    if (groupRef.current) {
      groupRef.current.position.set(o.x, 1.05, o.z);
    }
    mixer.update(dt);
  });

  return (
    <group ref={groupRef}>
      <primitive object={clonedScene} />
      <pointLight color="#3AD6E8" intensity={3.8} distance={5.5} decay={2} />
    </group>
  );
}

function LagTrailRibbon({ simRef }: { simRef: React.MutableRefObject<LagstepSimState> }) {
  const COUNT = 30;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const trail = simRef.current.trail;
    const step = Math.max(1, Math.floor(trail.length / COUNT));
    for (let i = 0; i < COUNT; i++) {
      const idx = Math.min(trail.length - 1, i * step);
      const sample = trail[idx];
      const frac = i / (COUNT - 1);
      const scale = 0.06 + frac * 0.08;
      dummy.position.set(sample.x, 0.14 + frac * 0.18, sample.z);
      dummy.scale.set(scale, 0.035, scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, COUNT]}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshStandardMaterial
        color="#3AD6E8"
        emissive="#3AD6E8"
        emissiveIntensity={2.2}
        roughness={0.2}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

function HazardsAndKeys({
  level,
  simRef,
}: {
  level: LagstepLevel;
  simRef: React.MutableRefObject<LagstepSimState>;
}) {
  const emitterGltf = useGLTF(MODELS.laserEmitter);
  const bladeGltf = useGLTF(MODELS.blade);
  const keyGltf = useGLTF(MODELS.key);

  const laserBeamRefs = useRef<Array<THREE.Mesh | null>>([]);
  const laserLightRefs = useRef<Array<THREE.PointLight | null>>([]);
  const bladeGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const keyGroupRefs = useRef<Array<THREE.Group | null>>([]);

  const emitters = useMemo(
    () =>
      level.lasers.map((l) => {
        const inst = emitterGltf.scene.clone(true);
        enableShadows(inst);
        const angle = Math.atan2(l.x2 - l.x1, l.z2 - l.z1);
        return { inst, x: l.x1, z: l.z1, angle };
      }),
    [level.lasers, emitterGltf.scene]
  );

  const bladeMeshes = useMemo(
    () =>
      level.blades.map(() => {
        const inst = bladeGltf.scene.clone(true);
        enableShadows(inst);
        return inst;
      }),
    [level.blades, bladeGltf.scene]
  );

  const keyMeshes = useMemo(
    () =>
      level.keys.map(() => {
        const inst = keyGltf.scene.clone(true);
        enableShadows(inst);
        return inst;
      }),
    [level.keys, keyGltf.scene]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const sim = simRef.current;

    // Update lasers
    for (let i = 0; i < level.lasers.length; i++) {
      const active = sim.laserActive[i];
      const beamMesh = laserBeamRefs.current[i];
      if (beamMesh) {
        beamMesh.visible = active;
        if (active) {
          const pulse = 1 + 0.15 * Math.sin(t * 24 + i);
          beamMesh.scale.set(pulse, 1, pulse);
        }
      }
      const light = laserLightRefs.current[i];
      if (light) {
        light.intensity = active ? 2.8 : 0.15;
      }
    }

    // Update blades
    for (let i = 0; i < level.blades.length; i++) {
      const bg = bladeGroupRefs.current[i];
      const bp = sim.bladePositions[i];
      if (bg && bp) {
        bg.position.set(bp.x, 0.06, bp.z);
        bg.rotation.y += dt * 7.5;
      }
    }

    // Update keys
    for (let i = 0; i < level.keys.length; i++) {
      const kg = keyGroupRefs.current[i];
      const key = level.keys[i];
      if (kg) {
        const collected = sim.collectedKeyIds.includes(key.id);
        kg.visible = !collected;
        if (!collected) {
          kg.position.set(key.x, 0.16 + Math.sin(t * 3.2 + i) * 0.1, key.z);
          kg.rotation.y = t * 2.1;
        }
      }
    }
  });

  return (
    <>
      {level.lasers.map((laser, i) => {
        const mx = (laser.x1 + laser.x2) / 2;
        const mz = (laser.z1 + laser.z2) / 2;
        const length = Math.hypot(laser.x2 - laser.x1, laser.z2 - laser.z1);
        const angle = Math.atan2(laser.x2 - laser.x1, laser.z2 - laser.z1);
        return (
          <group key={laser.id}>
            <primitive
              object={emitters[i].inst}
              position={[emitters[i].x, 0.04, emitters[i].z]}
              rotation={[0, emitters[i].angle, 0]}
            />
            <mesh
              ref={(el) => {
                laserBeamRefs.current[i] = el;
              }}
              position={[mx, 1.02, mz]}
              rotation={[Math.PI / 2, 0, -angle]}
            >
              <cylinderGeometry args={[0.042, 0.042, length, 10]} />
              <meshStandardMaterial
                color="#FF3B4E"
                emissive="#FF3B4E"
                emissiveIntensity={4.5}
                toneMapped={false}
              />
            </mesh>
            <pointLight
              ref={(el) => {
                laserLightRefs.current[i] = el;
              }}
              position={[mx, 1.05, mz]}
              color="#FF3B4E"
              intensity={2.8}
              distance={5}
              decay={2}
            />
          </group>
        );
      })}

      {level.blades.map((blade, i) => (
        <group
          key={blade.id}
          ref={(el) => {
            bladeGroupRefs.current[i] = el;
          }}
          position={[blade.x, 0.06, blade.z]}
        >
          <primitive object={bladeMeshes[i]} />
        </group>
      ))}

      {level.keys.map((key, i) => (
        <group
          key={key.id}
          ref={(el) => {
            keyGroupRefs.current[i] = el;
          }}
          position={[key.x, 0.18, key.z]}
        >
          <primitive object={keyMeshes[i]} />
          <pointLight position={[0, 0.7, 0]} color="#F0C24B" intensity={2.2} distance={3.8} decay={2} />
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
    const portraitBoost = aspect < 1 ? 1 / Math.max(0.55, aspect) : 1;
    const dist = (roomSpan * 1.25 + 1.4) * Math.min(1.55, portraitBoost);
    camera.position.set(dist, dist * 1.08, dist);
    camera.lookAt(0, 0.25, 0);
    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const pc = camera as THREE.PerspectiveCamera;
      pc.fov = 34;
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

    // Rotate screen-space input by +45 deg to align with isometric camera at (+X, +Y, +Z)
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
      camera={{ position: [9.5, 10.2, 9.5], fov: 34, near: 0.1, far: 100 }}
      className="h-full w-full touch-none select-none"
    >
      <color attach="background" args={["#0B1020"]} />
      <fog attach="fog" args={["#0B1020", 16, 36]} />

      {/* Three-point Neo-Noir Lighting */}
      <ambientLight intensity={0.45} color="#7DA0D9" />
      <directionalLight
        position={[7, 12, 6]}
        intensity={1.65}
        color="#CFE4FF"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-7, 6, -6]} intensity={0.75} color="#FFB673" />

      <IsometricCameraRig level={props.level} />
      <SimulationLoop {...props} />

      <StaticRoomGeometry level={props.level} />
      <ExitDoorActor level={props.level} simRef={props.simRef} />
      <HazardsAndKeys level={props.level} simRef={props.simRef} />
      <LagTrailRibbon simRef={props.simRef} />
      <OrbActor simRef={props.simRef} />
      <RunnerActor levelId={props.level.id} simRef={props.simRef} />
    </Canvas>
  );
}
