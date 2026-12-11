"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { WORLD_THEMES } from "@/lib/lastSpark/levels";
import { LastSparkPhysicsWorld } from "@/lib/lastSpark/physics";
import {
  areReactorPrereqsReady,
  isDoorUnlocked,
  isLightReflectionSolved,
  isPowerBalanceSolved,
  isPressurePlatesSolved,
  isRoutingSolved,
  type PuzzleRuntimeState,
} from "@/lib/lastSpark/puzzleLogic";
import type {
  LastSparkLevel,
  SparkAnimState,
  SparkExpression,
} from "@/lib/lastSpark/types";
import { SparkRobot } from "./SparkRobot";
import { lastSparkAudio } from "@/lib/lastSpark/audio";

export interface SparkInputState {
  moveX: number;
  moveZ: number;
  jump: boolean;
  sprint: boolean;
  interactRequested: boolean;
  cameraYawDelta: number;
}

export interface SparkHudSnapshot {
  batteryPct: number;
  prompt: string | null;
  doorUnlocked: boolean;
  elapsedSec: number;
  carriedLabel: string | null;
  statusBanner: string | null;
}

interface LastSparkSceneProps {
  level: LastSparkLevel;
  paused: boolean;
  puzzleState: PuzzleRuntimeState;
  onUpdatePuzzle: React.Dispatch<React.SetStateAction<PuzzleRuntimeState>>;
  inputRef: React.MutableRefObject<SparkInputState>;
  onHudUpdate: (hud: SparkHudSnapshot) => void;
  onCollectibleFound: (id: string, title: string, lore: string) => void;
  onLevelComplete: (timeSec: number, batteryPct: number) => void;
  quality: "low" | "medium" | "high";
}

function AmbientDustParticles({ color, count }: { color: string; count: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: ((i * 73) % 100) / 100 * 18 - 9,
        y: ((i * 37) % 100) / 100 * 4.5 + 0.5,
        z: ((i * 59) % 100) / 100 * 18 - 9,
        speed: 0.3 + ((i * 19) % 10) * 0.05,
      })),
    [count]
  );

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      dummy.position.set(
        s.x + Math.sin(t * s.speed + i) * 0.35,
        s.y + Math.cos(t * s.speed * 0.8 + i) * 0.25,
        s.z
      );
      dummy.scale.setScalar(0.035);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color={color} transparent opacity={0.45} />
    </instancedMesh>
  );
}

function CentralReactorMesh({
  ignited,
  ready,
}: {
  ignited: boolean;
  ready: boolean;
}) {
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const speed = ignited ? 2.4 : ready ? 0.9 : 0.2;
    if (ring1Ref.current) ring1Ref.current.rotation.z += delta * speed;
    if (ring2Ref.current) ring2Ref.current.rotation.x += delta * speed * 0.8;
  });

  const col = ignited ? "#38BDF8" : ready ? "#C084FC" : "#475569";

  return (
    <group position={[0, 2.4, -4.5]}>
      {/* Central Core Sphere */}
      <mesh>
        <sphereGeometry args={[1.15, 24, 24]} />
        <meshStandardMaterial
          color={col}
          emissive={col}
          emissiveIntensity={ignited ? 3.2 : ready ? 1.4 : 0.2}
          toneMapped={false}
        />
      </mesh>
      {/* Floating Energy Rings */}
      <mesh ref={ring1Ref} rotation={[Math.PI / 3, 0, 0]}>
        <torusGeometry args={[1.85, 0.08, 12, 36]} />
        <meshStandardMaterial color={col} emissive={col} emissiveIntensity={ignited ? 2.6 : 0.8} toneMapped={false} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[0, Math.PI / 4, Math.PI / 3]}>
        <torusGeometry args={[2.35, 0.06, 12, 36]} />
        <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={ignited ? 2.4 : 0.4} toneMapped={false} />
      </mesh>
      {/* Pedestal Column */}
      <mesh position={[0, -1.7, 0]}>
        <cylinderGeometry args={[1.4, 1.8, 1.4, 24]} />
        <meshStandardMaterial color="#1E1B3A" roughness={0.5} metalness={0.6} />
      </mesh>
      <pointLight color={col} intensity={ignited ? 8 : ready ? 3 : 0.8} distance={14} decay={2} />
    </group>
  );
}

function SceneController({
  level,
  paused,
  puzzleState,
  onUpdatePuzzle,
  inputRef,
  onHudUpdate,
  onCollectibleFound,
  onLevelComplete,
}: Omit<LastSparkSceneProps, "quality">) {
  const { camera } = useThree();
  const theme = WORLD_THEMES[level.worldId];

  const physicsRef = useRef<LastSparkPhysicsWorld | null>(null);
  const playerGroupRef = useRef<THREE.Group>(null);
  const animStateRef = useRef<SparkAnimState>("idle");
  const expressionRef = useRef<SparkExpression>("normal");
  const batteryRef = useRef<number>(85);
  const cameraYawRef = useRef<number>(0);
  const elapsedRef = useRef<number>(0);
  const carriedRef = useRef<{ kind: "crate" | "battery"; id: string; label: string; color: string } | null>(null);
  const completedRef = useRef<boolean>(false);
  const foundCollectiblesRef = useRef<Set<string>>(new Set());
  const puzzleRef = useRef<PuzzleRuntimeState>(puzzleState);
  const hudTimerRef = useRef<number>(0);
  const stepSoundTimerRef = useRef<number>(0);
  const exprTimerRef = useRef<number>(0);
  const statusBannerRef = useRef<string | null>(null);
  const bannerTimerRef = useRef<number>(0);

  useEffect(() => {
    puzzleRef.current = puzzleState;
  }, [puzzleState]);

  // Initialize fresh Rapier physics world when level changes
  useEffect(() => {
    const world = new LastSparkPhysicsWorld(level);
    physicsRef.current = world;
    batteryRef.current = 85;
    elapsedRef.current = 0;
    carriedRef.current = null;
    completedRef.current = false;
    foundCollectiblesRef.current = new Set();
    cameraYawRef.current = 0;
    statusBannerRef.current = level.storyHint;
    bannerTimerRef.current = 5.5;
    return () => {
      world.dispose();
      physicsRef.current = null;
    };
  }, [level]);

  const setTempExpression = (expr: SparkExpression, dur = 1.6) => {
    expressionRef.current = expr;
    exprTimerRef.current = dur;
  };

  const setBanner = (msg: string, dur = 3.2) => {
    statusBannerRef.current = msg;
    bannerTimerRef.current = dur;
  };

  useFrame((_, delta) => {
    const world = physicsRef.current;
    if (!world || paused || completedRef.current) return;

    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;
    const inp = inputRef.current;
    const pState = puzzleRef.current;

    // Camera yaw orbit from mouse drag / touch swipe
    if (Math.abs(inp.cameraYawDelta) > 0.0001) {
      cameraYawRef.current -= inp.cameraYawDelta;
      inp.cameraYawDelta = 0;
    }

    // Rotate WASD input by camera yaw
    const cy = Math.cos(cameraYawRef.current);
    const sy = Math.sin(cameraYawRef.current);
    const worldMoveX = inp.moveX * cy + inp.moveZ * sy;
    const worldMoveZ = -inp.moveX * sy + inp.moveZ * cy;

    const lowEnergy = batteryRef.current <= 8;
    const sprinting = inp.sprint && !lowEnergy && Math.hypot(inp.moveX, inp.moveZ) > 0.1;

    if (sprinting) {
      batteryRef.current = Math.max(0, batteryRef.current - dt * 2.4);
    }

    const body = world.step(dt, worldMoveX, worldMoveZ, inp.jump, sprinting, lowEnergy);
    if (inp.jump && body.vy > 6) {
      lastSparkAudio.play("jump");
    }
    inp.jump = false;

    // Sync 3D SPARK mesh transform
    if (playerGroupRef.current) {
      playerGroupRef.current.position.set(body.x, body.y, body.z);
      playerGroupRef.current.rotation.y = body.yaw;
    }

    // Update SPARK animation & expression
    const speed = Math.hypot(body.vx, body.vz);
    if (!body.grounded) {
      animStateRef.current = "jump";
    } else if (carriedRef.current) {
      animStateRef.current = "carry";
    } else if (lowEnergy && speed < 0.3) {
      animStateRef.current = "low_energy";
    } else if (speed > 4.9) {
      animStateRef.current = "run";
    } else if (speed > 0.3) {
      animStateRef.current = "walk";
    } else {
      animStateRef.current = "idle";
    }

    if (speed > 0.5 && body.grounded) {
      stepSoundTimerRef.current += dt;
      if (stepSoundTimerRef.current >= (sprinting ? 0.24 : 0.36)) {
        stepSoundTimerRef.current = 0;
        lastSparkAudio.play("step");
      }
    }

    if (exprTimerRef.current > 0) {
      exprTimerRef.current -= dt;
      if (exprTimerRef.current <= 0) {
        expressionRef.current = batteryRef.current < 20 ? "low_energy" : "normal";
      }
    } else if (batteryRef.current < 20) {
      expressionRef.current = "low_energy";
    }

    if (bannerTimerRef.current > 0) {
      bannerTimerRef.current -= dt;
      if (bannerTimerRef.current <= 0) statusBannerRef.current = null;
    }

    // 1. Collect Energy Cells on proximity
    for (const cell of level.energyCells) {
      if (pState.collectedCells.includes(cell.id)) continue;
      if (Math.hypot(body.x - cell.x, body.z - cell.z) <= 1.15 && Math.abs(body.y - (cell.y - 0.5)) < 1.3) {
        const gain = cell.size === "small" ? 15 : cell.size === "medium" ? 35 : 70;
        batteryRef.current = Math.min(100, batteryRef.current + gain);
        lastSparkAudio.play("cell");
        setTempExpression("happy", 1.5);
        setBanner(`+${gain}% Energy Cell Collected!`, 2.2);
        onUpdatePuzzle((prev) => ({
          ...prev,
          collectedCells: [...prev.collectedCells, cell.id],
        }));
      }
    }

    // 2. Charging Docks recharge while standing nearby
    for (const dock of level.chargingDocks) {
      if (Math.hypot(body.x - dock.x, body.z - dock.z) <= 1.55) {
        if (batteryRef.current < 100) {
          batteryRef.current = Math.min(100, batteryRef.current + dt * 28);
        }
        if (!pState.chargedAtDock) {
          lastSparkAudio.play("charge");
          setTempExpression("happy", 1.5);
          setBanner("Station Charging Dock Activated!", 2.5);
          onUpdatePuzzle((prev) => ({ ...prev, chargedAtDock: true }));
        }
      }
    }

    // 3. Collectibles (Memory Fragments, Crystals, Badges, Logs)
    for (const col of level.collectibles) {
      if (foundCollectiblesRef.current.has(col.id)) continue;
      if (Math.hypot(body.x - col.x, body.z - col.z) <= 1.25) {
        foundCollectiblesRef.current.add(col.id);
        lastSparkAudio.play("collectible");
        setTempExpression("surprised", 2.0);
        setBanner(`Discovered: ${col.title}`, 3.8);
        onCollectibleFound(col.id, col.title, col.lore);
      }
    }

    // 4. Detect closest interactive object for [E] prompt
    let prompt: string | null = null;
    let actionFn: (() => void) | null = null;

    if (carriedRef.current) {
      const carried = carriedRef.current;
      // Check if near an empty Power Slot when carrying a battery
      const nearSlot =
        carried.kind === "battery"
          ? level.powerSlots?.find(
              (s) =>
                !pState.slottedBatteries[s.id] &&
                Math.hypot(body.x - s.x, body.z - s.z) <= 1.9
            )
          : undefined;

      if (nearSlot) {
        prompt = `[E] Insert Battery into ${nearSlot.label}`;
        actionFn = () => {
          lastSparkAudio.play("slot");
          setTempExpression("happy", 1.8);
          onUpdatePuzzle((prev) => ({
            ...prev,
            slottedBatteries: { ...prev.slottedBatteries, [nearSlot.id]: carried.id },
            batteryPositions: {
              ...prev.batteryPositions,
              [carried.id]: { x: nearSlot.x, z: nearSlot.z },
            },
          }));
          carriedRef.current = null;
        };
      } else {
        prompt = `[E] Place ${carried.label}`;
        actionFn = () => {
          const dropX = body.x + Math.sin(body.yaw) * 1.05;
          const dropZ = body.z + Math.cos(body.yaw) * 1.05;
          lastSparkAudio.play("pickup");
          if (carried.kind === "crate") {
            // Snap cleanly onto pressure plate if close
            const snapPlate = level.pressurePlates?.find(
              (pl) => Math.hypot(dropX - pl.x, dropZ - pl.z) <= pl.radius + 0.55
            );
            const fx = snapPlate ? snapPlate.x : dropX;
            const fz = snapPlate ? snapPlate.z : dropZ;
            onUpdatePuzzle((prev) => ({
              ...prev,
              cratePositions: { ...prev.cratePositions, [carried.id]: { x: fx, z: fz } },
            }));
            if (snapPlate) {
              lastSparkAudio.play("slot");
              setTempExpression("happy", 1.5);
            }
          } else {
            onUpdatePuzzle((prev) => ({
              ...prev,
              batteryPositions: { ...prev.batteryPositions, [carried.id]: { x: dropX, z: dropZ } },
            }));
          }
          carriedRef.current = null;
        };
      }
    } else {
      // Routing Nodes
      const nearNode = level.routingNodes?.find(
        (n) => Math.hypot(body.x - n.x, body.z - n.z) <= 1.85
      );
      if (nearNode) {
        prompt = "[E] Rotate Power Junction (-3% Battery)";
        actionFn = () => {
          batteryRef.current = Math.max(0, batteryRef.current - 3);
          lastSparkAudio.play("rotate");
          onUpdatePuzzle((prev) => ({
            ...prev,
            routingRots: {
              ...prev.routingRots,
              [nearNode.id]: ((prev.routingRots[nearNode.id] ?? nearNode.initialRot) + 1) % 4,
            },
          }));
        };
      }

      // Crates
      if (!actionFn && level.crates) {
        const nearCrate = level.crates.find((c) => {
          const pos = pState.cratePositions[c.id] ?? c;
          return Math.hypot(body.x - pos.x, body.z - pos.z) <= 1.7;
        });
        if (nearCrate) {
          prompt = "[E] Pick Up Heavy Crate";
          actionFn = () => {
            lastSparkAudio.play("pickup");
            carriedRef.current = { kind: "crate", id: nearCrate.id, label: "Heavy Crate", color: "#D97706" };
          };
        }
      }

      // Portable Batteries
      if (!actionFn && level.portableBatteries) {
        const slottedIds = new Set(Object.values(pState.slottedBatteries));
        const nearBat = level.portableBatteries.find((b) => {
          if (slottedIds.has(b.id)) return false;
          const pos = pState.batteryPositions[b.id] ?? b;
          return Math.hypot(body.x - pos.x, body.z - pos.z) <= 1.7;
        });
        if (nearBat) {
          prompt = `[E] Pick Up ${nearBat.capacity}W Battery`;
          actionFn = () => {
            lastSparkAudio.play("pickup");
            carriedRef.current = {
              kind: "battery",
              id: nearBat.id,
              label: `${nearBat.capacity}W Battery`,
              color: nearBat.color,
            };
          };
        }
      }

      // Optical Mirrors
      if (!actionFn && level.lightPuzzle) {
        const nearMirror = level.lightPuzzle.mirrors.find(
          (m) => Math.hypot(body.x - m.x, body.z - m.z) <= 1.9
        );
        if (nearMirror) {
          prompt = "[E] Rotate Solar Mirror (45°)";
          actionFn = () => {
            lastSparkAudio.play("rotate");
            onUpdatePuzzle((prev) => ({
              ...prev,
              mirrorAngles: {
                ...prev.mirrorAngles,
                [nearMirror.id]: ((prev.mirrorAngles[nearMirror.id] ?? nearMirror.initialAngleDeg) + 45) % 180,
              },
            }));
          };
        }
      }

      // Sequence Switches
      if (!actionFn && level.sequenceSwitches) {
        const nearSw = level.sequenceSwitches.find(
          (sw) => Math.hypot(body.x - sw.x, body.z - sw.z) <= 1.85
        );
        if (nearSw && !pState.sequenceProgress.includes(nearSw.index)) {
          prompt = `[E] Activate Switch ${nearSw.label}`;
          actionFn = () => {
            const expectedNext = level.sequenceOrder?.[pState.sequenceProgress.length];
            if (nearSw.index === expectedNext) {
              lastSparkAudio.play("switch");
              setTempExpression("happy", 1.2);
              onUpdatePuzzle((prev) => ({
                ...prev,
                sequenceProgress: [...prev.sequenceProgress, nearSw.index],
              }));
            } else {
              lastSparkAudio.play("errorBeep");
              setTempExpression("confused", 1.5);
              setBanner("Wrong sequence! Resetting switches...", 2.2);
              onUpdatePuzzle((prev) => ({ ...prev, sequenceProgress: [] }));
            }
          };
        }
      }

      // Power Balancing Consoles
      if (!actionFn && level.powerBalance) {
        const systems = level.powerBalance.systems;
        const idx = systems.findIndex((_, i) => {
          const cx = (i - (systems.length - 1) / 2) * 3.8;
          const cz = -2.2;
          return Math.hypot(body.x - cx, body.z - cz) <= 1.9;
        });
        if (idx >= 0) {
          const sys = systems[idx];
          const curVal = pState.powerAllocations[sys.id] ?? sys.initialPower;
          prompt = `[E] Tune ${sys.name} (${curVal} MW → Target ${sys.targetPower} MW)`;
          actionFn = () => {
            lastSparkAudio.play("switch");
            const nextVal = curVal >= 60 ? 10 : curVal + 10;
            onUpdatePuzzle((prev) => ({
              ...prev,
              powerAllocations: { ...prev.powerAllocations, [sys.id]: nextVal },
            }));
          };
        }
      }

      // Final Central Reactor (Level 10)
      if (!actionFn && level.hasReactor && !pState.reactorIgnited) {
        if (Math.hypot(body.x - 0, body.z - -4.5) <= 3.1) {
          if (areReactorPrereqsReady(level, pState)) {
            prompt = "[E] IGNITE CENTRAL REACTOR!";
            actionFn = () => {
              lastSparkAudio.play("reactor");
              setTempExpression("happy", 3.0);
              setBanner("CENTRAL REACTOR ONLINE — STATION RESTORED!", 4.0);
              onUpdatePuzzle((prev) => ({ ...prev, reactorIgnited: true }));
            };
          } else {
            prompt = "Align both conduits & balance Core Power (50/50 MW) first";
          }
        }
      }
    }

    if (inp.interactRequested) {
      inp.interactRequested = false;
      if (actionFn) actionFn();
    }

    // 5. Exit Door check
    const unlocked = isDoorUnlocked(level, pState);
    if (
      unlocked &&
      Math.hypot(body.x - level.exitDoor.x, body.z - level.exitDoor.z) <= 1.65
    ) {
      completedRef.current = true;
      animStateRef.current = "celebrate";
      expressionRef.current = "happy";
      lastSparkAudio.play("door");
      onLevelComplete(elapsedRef.current, batteryRef.current);
      return;
    }

    // 6. Smooth 3rd-Person Follow Camera with Room Wall Collision Clamp
    const camDist = 7.4;
    const camHeight = 4.9;
    const desiredCamX = body.x + Math.sin(cameraYawRef.current) * camDist;
    const desiredCamZ = body.z + Math.cos(cameraYawRef.current) * camDist;
    const clampW = level.roomWidth / 2 - 0.6;
    const clampD = level.roomDepth / 2 - 0.6;
    camera.position.lerp(
      new THREE.Vector3(
        Math.max(-clampW, Math.min(clampW, desiredCamX)),
        body.y + camHeight,
        Math.max(-clampD, Math.min(clampD, desiredCamZ))
      ),
      Math.min(1, dt * 7.5)
    );
    camera.lookAt(body.x, body.y + 0.95, body.z);

    // 7. Throttled HUD updates
    hudTimerRef.current += dt;
    if (hudTimerRef.current >= 0.1) {
      hudTimerRef.current = 0;
      onHudUpdate({
        batteryPct: Math.round(batteryRef.current),
        prompt,
        doorUnlocked: unlocked,
        elapsedSec: elapsedRef.current,
        carriedLabel: carriedRef.current?.label ?? null,
        statusBanner: statusBannerRef.current,
      });
    }
  });

  const doorOpen = isDoorUnlocked(level, puzzleState);
  const routingOk = isRoutingSolved(level, puzzleState);
  const platesOk = isPressurePlatesSolved(level, puzzleState);
  const lightOk = isLightReflectionSolved(level, puzzleState);
  const powerOk = isPowerBalanceSolved(level, puzzleState);

  return (
    <>
      <color attach="background" args={[theme.bgColor]} />
      <fog attach="fog" args={[theme.fogColor, 14, 42]} />

      <ambientLight intensity={0.62} color={theme.ambientColor} />
      <directionalLight
        position={[8, 14, 6]}
        intensity={1.55}
        color={theme.keyLightColor}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight
        position={[0, 4.5, 0]}
        color={theme.accentColor}
        intensity={doorOpen ? 4.5 : 1.8}
        distance={20}
        decay={2}
      />

      <AmbientDustParticles color={theme.accentColor} count={36} />

      {/* Station Floor & Walls */}
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[level.roomWidth, 0.4, level.roomDepth]} />
        <meshStandardMaterial color={theme.floorColor} roughness={0.78} metalness={0.22} />
      </mesh>
      {/* Back North Wall */}
      <mesh position={[0, 2.2, -level.roomDepth / 2 - 0.25]}>
        <boxGeometry args={[level.roomWidth + 0.5, 4.4, 0.5]} />
        <meshStandardMaterial color={theme.wallColor} roughness={0.7} metalness={0.28} />
      </mesh>
      {/* Side Walls */}
      <mesh position={[-level.roomWidth / 2 - 0.25, 2.2, 0]}>
        <boxGeometry args={[0.5, 4.4, level.roomDepth]} />
        <meshStandardMaterial color={theme.wallColor} roughness={0.7} metalness={0.28} />
      </mesh>
      <mesh position={[level.roomWidth / 2 + 0.25, 2.2, 0]}>
        <boxGeometry args={[0.5, 4.4, level.roomDepth]} />
        <meshStandardMaterial color={theme.wallColor} roughness={0.7} metalness={0.28} />
      </mesh>

      {/* Level Architectural Geometry */}
      {level.geometry.map((b) => (
        <mesh key={b.id} position={[b.x, b.y, b.z]} castShadow receiveShadow>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshPhysicalMaterial
            color={b.color ?? (b.kind === "glass" ? "#38BDF8" : theme.wallColor)}
            roughness={b.kind === "glass" ? 0.15 : 0.65}
            metalness={b.kind === "glass" ? 0.1 : 0.35}
            transparent={b.kind === "glass"}
            opacity={b.kind === "glass" ? 0.35 : 1}
          />
        </mesh>
      ))}

      {/* Exit Bulkhead Door */}
      <group position={[level.exitDoor.x, 1.35, level.exitDoor.z]}>
        <mesh>
          <boxGeometry args={[2.5, 2.7, 0.28]} />
          <meshStandardMaterial color="#1E293B" roughness={0.5} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.12]}>
          <boxGeometry args={[1.9, 2.2, 0.14]} />
          <meshStandardMaterial
            color={doorOpen ? "#22D39A" : "#EF4444"}
            emissive={doorOpen ? "#22D39A" : "#EF4444"}
            emissiveIntensity={doorOpen ? 2.2 : 1.0}
            toneMapped={false}
          />
        </mesh>
        <Html position={[0, 1.8, 0]} center distanceFactor={14} style={{ pointerEvents: "none" }}>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
              doorOpen ? "bg-emerald-400 text-slate-950" : "bg-rose-500/90 text-white"
            }`}
          >
            {doorOpen ? "Exit Open" : "Locked"}
          </span>
        </Html>
      </group>

      {/* Charging Docks */}
      {level.chargingDocks.map((dock) => (
        <group key={dock.id} position={[dock.x, 0.05, dock.z]}>
          <mesh>
            <cylinderGeometry args={[1.05, 1.2, 0.1, 24]} />
            <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.62, 0.85, 24]} />
            <meshBasicMaterial color="#38BDF8" />
          </mesh>
          <pointLight position={[0, 0.9, 0]} color="#38BDF8" intensity={2.2} distance={5} decay={2} />
        </group>
      ))}

      {/* Energy Cells */}
      {level.energyCells.map((cell) => {
        if (puzzleState.collectedCells.includes(cell.id)) return null;
        const r = cell.size === "small" ? 0.18 : cell.size === "medium" ? 0.24 : 0.31;
        const col = cell.size === "small" ? "#38BDF8" : cell.size === "medium" ? "#22D3EE" : "#FACC15";
        return (
          <mesh key={cell.id} position={[cell.x, cell.y, cell.z]}>
            <octahedronGeometry args={[r, 0]} />
            <meshStandardMaterial color={col} emissive={col} emissiveIntensity={2.2} toneMapped={false} />
          </mesh>
        );
      })}

      {/* Collectibles */}
      {level.collectibles.map((col) => {
        if (foundCollectiblesRef.current.has(col.id)) return null;
        return (
          <mesh key={col.id} position={[col.x, col.y, col.z]} rotation={[0.4, 0.7, 0]}>
            <dodecahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#F472B6" emissive="#EC4899" emissiveIntensity={2.2} toneMapped={false} />
          </mesh>
        );
      })}

      {/* Puzzle A: Energy Routing / Irrigation Junctions */}
      {level.routingNodes?.map((node) => {
        const rot = puzzleState.routingRots[node.id] ?? node.initialRot;
        const aligned =
          node.shape === "straight" ? rot % 2 === node.targetRot % 2 : rot % 4 === node.targetRot;
        const col = aligned ? "#22D3EE" : "#F59E0B";
        return (
          <group
            key={node.id}
            position={[node.x, 0.14, node.z]}
            rotation={[0, (rot * Math.PI) / 2, 0]}
          >
            <mesh>
              <cylinderGeometry args={[0.78, 0.85, 0.16, 18]} />
              <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.4} />
            </mesh>
            {node.shape === "straight" ? (
              <mesh position={[0, 0.12, 0]}>
                <boxGeometry args={[0.22, 0.12, 1.4]} />
                <meshStandardMaterial color={col} emissive={col} emissiveIntensity={routingOk ? 2.4 : 1.4} toneMapped={false} />
              </mesh>
            ) : (
              <>
                <mesh position={[0, 0.12, -0.35]}>
                  <boxGeometry args={[0.22, 0.12, 0.72]} />
                  <meshStandardMaterial color={col} emissive={col} emissiveIntensity={routingOk ? 2.4 : 1.4} toneMapped={false} />
                </mesh>
                <mesh position={[0.35, 0.12, 0]}>
                  <boxGeometry args={[0.72, 0.12, 0.22]} />
                  <meshStandardMaterial color={col} emissive={col} emissiveIntensity={routingOk ? 2.4 : 1.4} toneMapped={false} />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* Puzzle C: Pressure Plates & Heavy Crates */}
      {level.pressurePlates?.map((pl) => (
        <mesh key={pl.id} position={[pl.x, 0.04, pl.z]}>
          <cylinderGeometry args={[pl.radius, pl.radius, 0.08, 22]} />
          <meshStandardMaterial
            color={platesOk ? "#22D39A" : "#F59E0B"}
            emissive={platesOk ? "#22D39A" : "#F59E0B"}
            emissiveIntensity={platesOk ? 1.8 : 0.7}
          />
        </mesh>
      ))}
      {level.crates?.map((c) => {
        if (carriedRef.current?.kind === "crate" && carriedRef.current.id === c.id) return null;
        const pos = puzzleState.cratePositions[c.id] ?? c;
        return (
          <mesh key={c.id} position={[pos.x, 0.48, pos.z]} castShadow receiveShadow>
            <boxGeometry args={[0.92, 0.92, 0.92]} />
            <meshStandardMaterial color="#D97706" roughness={0.55} metalness={0.35} />
          </mesh>
        );
      })}

      {/* Puzzle B: Portable Batteries & Power Slots */}
      {level.powerSlots?.map((slot) => {
        const filled = Boolean(puzzleState.slottedBatteries[slot.id]);
        return (
          <group key={slot.id} position={[slot.x, 0.45, slot.z]}>
            <mesh>
              <boxGeometry args={[0.9, 0.9, 0.9]} />
              <meshStandardMaterial
                color={filled ? "#22D39A" : "#334155"}
                emissive={filled ? "#22D39A" : "#0EA5E9"}
                emissiveIntensity={filled ? 1.6 : 0.35}
              />
            </mesh>
            <Html position={[0, 0.95, 0]} center distanceFactor={14} style={{ pointerEvents: "none" }}>
              <span className="rounded bg-black/75 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                {filled ? "POWERED" : slot.label}
              </span>
            </Html>
          </group>
        );
      })}
      {level.portableBatteries?.map((bat) => {
        if (carriedRef.current?.kind === "battery" && carriedRef.current.id === bat.id) return null;
        const pos = puzzleState.batteryPositions[bat.id] ?? bat;
        return (
          <mesh key={bat.id} position={[pos.x, 0.36, pos.z]} castShadow>
            <cylinderGeometry args={[0.26, 0.26, 0.68, 16]} />
            <meshStandardMaterial color={bat.color} emissive={bat.color} emissiveIntensity={1.6} toneMapped={false} />
          </mesh>
        );
      })}

      {/* Puzzle D: Solar Mirrors & Light Beam */}
      {level.lightPuzzle && (
        <group>
          <mesh position={[level.lightPuzzle.emitterX, 0.65, level.lightPuzzle.emitterZ]}>
            <boxGeometry args={[0.7, 1.3, 0.7]} />
            <meshStandardMaterial color="#FACC15" emissive="#FACC15" emissiveIntensity={2.0} toneMapped={false} />
          </mesh>
          <mesh position={[level.lightPuzzle.receiverX, 0.65, level.lightPuzzle.receiverZ]}>
            <boxGeometry args={[0.75, 1.3, 0.75]} />
            <meshStandardMaterial
              color={lightOk ? "#22D39A" : "#475569"}
              emissive={lightOk ? "#22D39A" : "#000000"}
              emissiveIntensity={lightOk ? 2.4 : 0}
              toneMapped={false}
            />
          </mesh>
          {level.lightPuzzle.mirrors.map((m) => {
            const ang = puzzleState.mirrorAngles[m.id] ?? m.initialAngleDeg;
            const aligned = ((ang % 180) + 180) % 180 === ((m.targetAngleDeg % 180) + 180) % 180;
            return (
              <group key={m.id} position={[m.x, 0.72, m.z]} rotation={[0, (ang * Math.PI) / 180, 0]}>
                <mesh>
                  <boxGeometry args={[1.1, 1.15, 0.14]} />
                  <meshStandardMaterial
                    color={aligned ? "#67E8F9" : "#94A3B8"}
                    emissive={aligned ? "#38BDF8" : "#000000"}
                    emissiveIntensity={aligned ? 1.1 : 0}
                    metalness={0.85}
                    roughness={0.12}
                  />
                </mesh>
              </group>
            );
          })}
          {/* Glowing Solar Beam Segments when aligned */}
          {lightOk && (
            <mesh position={[0, 0.85, -1.0]} rotation={[0, 0.42, Math.PI / 2]}>
              <cylinderGeometry args={[0.06, 0.06, 15, 10]} />
              <meshStandardMaterial color="#FDE047" emissive="#FACC15" emissiveIntensity={3.2} toneMapped={false} />
            </mesh>
          )}
        </group>
      )}

      {/* Puzzle E: Sequence Switches */}
      {level.sequenceSwitches?.map((sw) => {
        const active = puzzleState.sequenceProgress.includes(sw.index);
        return (
          <group key={sw.id} position={[sw.x, 0.55, sw.z]}>
            <mesh>
              <cylinderGeometry args={[0.42, 0.5, 1.1, 16]} />
              <meshStandardMaterial
                color={active ? sw.color : "#334155"}
                emissive={sw.color}
                emissiveIntensity={active ? 2.4 : 0.45}
                toneMapped={false}
              />
            </mesh>
            <Html position={[0, 0.95, 0]} center distanceFactor={15} style={{ pointerEvents: "none" }}>
              <span className="rounded bg-black/80 px-2 py-0.5 text-[10px] font-bold text-white">
                {sw.label}
              </span>
            </Html>
          </group>
        );
      })}

      {/* Puzzle F: Power Balancing Consoles */}
      {level.powerBalance?.systems.map((sys, idx, arr) => {
        const cx = (idx - (arr.length - 1) / 2) * 3.8;
        const cz = -2.2;
        const val = puzzleState.powerAllocations[sys.id] ?? sys.initialPower;
        const matched = val === sys.targetPower;
        return (
          <group key={sys.id} position={[cx, 0.65, cz]}>
            <mesh>
              <boxGeometry args={[1.1, 1.3, 0.8]} />
              <meshStandardMaterial
                color={matched ? "#22D39A" : "#1E293B"}
                emissive={matched ? "#22D39A" : "#38BDF8"}
                emissiveIntensity={powerOk ? 1.8 : matched ? 1.1 : 0.35}
              />
            </mesh>
            <Html position={[0, 1.15, 0]} center distanceFactor={14} style={{ pointerEvents: "none" }}>
              <div className="whitespace-nowrap rounded-lg border border-white/15 bg-black/85 px-2.5 py-1 text-center text-[10px] font-bold text-white">
                <div>{sys.name}</div>
                <div className={matched ? "text-emerald-300" : "text-amber-300"}>
                  {val} / {sys.targetPower} MW
                </div>
              </div>
            </Html>
          </group>
        );
      })}

      {/* World 5 Central Reactor */}
      {level.hasReactor && (
        <CentralReactorMesh
          ignited={puzzleState.reactorIgnited}
          ready={areReactorPrereqsReady(level, puzzleState)}
        />
      )}

      {/* Player: Collectible 3D SPARK Robot + Carried Object */}
      <group ref={playerGroupRef} position={[level.spawn.x, level.spawn.y, level.spawn.z]}>
        <SparkRobot
          animStateRef={animStateRef}
          expressionRef={expressionRef}
          batteryRef={batteryRef}
          scale={0.92}
        />
        {carriedRef.current && (
          <mesh position={[0, 0.72, 0.62]}>
            <boxGeometry args={[0.42, 0.42, 0.42]} />
            <meshStandardMaterial
              color={carriedRef.current.color}
              emissive={carriedRef.current.color}
              emissiveIntensity={0.6}
            />
          </mesh>
        )}
      </group>
    </>
  );
}

export function LastSparkScene(props: LastSparkSceneProps) {
  const dpr: [number, number] =
    props.quality === "low" ? [1, 1] : props.quality === "medium" ? [1, 1.5] : [1, 2];

  return (
    <Canvas
      shadows={props.quality !== "low"}
      dpr={dpr}
      camera={{ position: [0, 5.5, 13], fov: 44, near: 0.1, far: 100 }}
      gl={{
        antialias: props.quality !== "low",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.06,
      }}
      className="h-full w-full touch-none select-none"
    >
      <SceneController {...props} />
    </Canvas>
  );
}
