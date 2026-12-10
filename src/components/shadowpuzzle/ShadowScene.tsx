"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import {
  CELL,
  COLS,
  createCharacter,
  createHazardInstances,
  DEFAULT_CHARACTER,
  evaluateLevelShadow,
  extractSurfaceCells,
  FIXED_DT,
  getExitRect,
  overlapsRect,
  resetHazardsForRespawn,
  resolveEmbedding,
  stepCharacter,
  stepHazards,
  WALL_H,
  WALL_W,
  type CharacterState,
  type HazardInstance,
  type LanternState,
  type LevelDef,
  type ObjectPose,
  type PoseMap,
} from "@/lib/shadowpuzzle/core";
import { shadowAudio } from "@/lib/shadowpuzzle/audio";
import { useShadowPuzzleStore } from "@/lib/shadowpuzzle/store";
import { ShadowCharacter3D } from "./ShadowCharacter3D";
import { ShadowHazards3D } from "./ShadowHazards3D";
import { ShadowObjects } from "./ShadowObjects";
import { ShadowRoom } from "./ShadowRoom";

export interface ShadowInputRef {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpQueued: boolean;
}

interface ShadowSceneInnerProps {
  level: LevelDef;
  poses: PoseMap;
  lantern: LanternState;
  runNonce: number;
  inputRef: MutableRefObject<ShadowInputRef>;
  lowQuality: boolean;
}

function ShadowSurfaceRim({
  walkable,
  visible,
}: {
  walkable: Uint8Array;
  visible: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const surfaceCells = useMemo(
    () => (visible ? extractSurfaceCells(walkable) : []),
    [walkable, visible]
  );

  const geoMat = useMemo(() => {
    const geo = new THREE.BoxGeometry(CELL * 0.92, 0.045, 0.04);
    const mat = new THREE.MeshBasicMaterial({
      color: "#7DD3FC",
      transparent: true,
      opacity: 0.42,
    });
    return { geo, mat };
  }, []);

  useEffect(() => {
    return () => {
      geoMat.geo.dispose();
      geoMat.mat.dispose();
    };
  }, [geoMat]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < surfaceCells.length; i++) {
      const idx = surfaceCells[i];
      const c = idx % COLS;
      const r = (idx / COLS) | 0;
      dummy.position.set((c + 0.5) * CELL, (r + 1) * CELL, 0.03);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.count = surfaceCells.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [surfaceCells]);

  if (!visible || surfaceCells.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[geoMat.geo, geoMat.mat, Math.max(1, surfaceCells.length)]}
    />
  );
}

function ShadowSceneInner({
  level,
  poses,
  lantern,
  runNonce,
  inputRef,
  lowQuality,
}: ShadowSceneInnerProps) {
  const screen = useShadowPuzzleStore((s) => s.screen);
  const interactionMode = useShadowPuzzleStore((s) => s.interactionMode);
  const selectedObjectId = useShadowPuzzleStore((s) => s.selectedObjectId);
  const lanternRemaining = useShadowPuzzleStore((s) => s.lanternRemaining);
  const lanternMax = useShadowPuzzleStore((s) => s.lanternMax);
  const showShadowGuide = useShadowPuzzleStore(
    (s) => s.save.settings.showShadowGuide
  );
  const selectObject = useShadowPuzzleStore((s) => s.selectObject);
  const setObjectPose = useShadowPuzzleStore((s) => s.setObjectPose);
  const setInteractionMode = useShadowPuzzleStore((s) => s.setInteractionMode);
  const updateLantern = useShadowPuzzleStore((s) => s.updateLantern);

  // Recalculate synchronized 3D transforms & analytical shadow collision ONLY when level, poses, or lantern position change!
  const evaluated = useMemo(
    () => evaluateLevelShadow(level, poses, [lantern.x, lantern.y, lantern.z]),
    [level, poses, lantern.x, lantern.y, lantern.z]
  );

  const worldRef = useRef(evaluated.world);
  const exitRectRef = useRef(getExitRect(level));
  const charRef = useRef<CharacterState>(
    createCharacter(level.start.x, level.start.y)
  );
  const hazardsRef = useRef<HazardInstance[]>(
    createHazardInstances(level.hazards)
  );
  const invulnRef = useRef(0);
  const hitFreezeRef = useRef(0);
  const checkpointRef = useRef({ x: level.start.x, y: level.start.y, idx: 0 });
  const accumulatorRef = useRef(0);
  const lanternTickAccRef = useRef(0);
  const footstepAccRef = useRef(0);

  useEffect(() => {
    worldRef.current = evaluated.world;
    resolveEmbedding(charRef.current, evaluated.world, DEFAULT_CHARACTER);
  }, [evaluated.world]);

  useEffect(() => {
    exitRectRef.current = getExitRect(level);
    charRef.current = createCharacter(level.start.x, level.start.y);
    hazardsRef.current = createHazardInstances(level.hazards);
    invulnRef.current = 0;
    hitFreezeRef.current = 0;
    checkpointRef.current = { x: level.start.x, y: level.start.y, idx: 0 };
    accumulatorRef.current = 0;
  }, [level, runNonce]);

  useFrame((_, rawDelta) => {
    const store = useShadowPuzzleStore.getState();
    if (store.screen !== "playing") return;

    const dt = Math.min(0.05, Math.max(0.0001, rawDelta));

    // Tick lantern energy smoothly (paused automatically when not playing!)
    lanternTickAccRef.current += dt;
    if (lanternTickAccRef.current >= 0.1) {
      const stepSec = lanternTickAccRef.current;
      lanternTickAccRef.current = 0;
      const prevRatio = store.lanternRemaining / Math.max(1, store.lanternMax);
      store.tickLantern(stepSec);
      const nextRatio =
        useShadowPuzzleStore.getState().lanternRemaining /
        Math.max(1, store.lanternMax);
      if (prevRatio >= 0.25 && nextRatio < 0.25) {
        shadowAudio.play("lantern");
      }
      if (useShadowPuzzleStore.getState().screen === "gameover") {
        shadowAudio.play("fail");
        return;
      }
    }

    // Fixed 60 Hz 2.5D character controller simulation
    accumulatorRef.current += dt;
    let steps = 0;
    while (accumulatorRef.current >= FIXED_DT && steps < 5) {
      accumulatorRef.current -= FIXED_DT;
      steps++;

      const inp = inputRef.current;
      const move = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const jumpPressed = inp.jumpQueued;
      inp.jumpQueued = false;

      const ev = stepCharacter(
        charRef.current,
        { move, jumpPressed, jumpHeld: inp.jumpHeld },
        worldRef.current,
        DEFAULT_CHARACTER,
        FIXED_DT
      );

      if (ev.jumped) {
        shadowAudio.play("jump");
      }
      if (ev.landed && ev.landingSpeed > 3.5) {
        shadowAudio.play("land");
      }
      if (charRef.current.grounded && Math.abs(charRef.current.vx) > 0.8) {
        footstepAccRef.current += FIXED_DT;
        if (footstepAccRef.current >= 0.26) {
          footstepAccRef.current = 0;
          shadowAudio.play("footstep");
        }
      }

      // Activate checkpoints if crossed while grounded
      for (let ci = 0; ci < level.checkpoints.length; ci++) {
        const cp = level.checkpoints[ci];
        if (
          charRef.current.grounded &&
          Math.hypot(charRef.current.x - cp.x, charRef.current.y - cp.y) < 0.9
        ) {
          if (checkpointRef.current.idx < ci + 1) {
            checkpointRef.current = { x: cp.x, y: cp.y, idx: ci + 1 };
            store.setActiveCheckpoint(ci + 1);
            shadowAudio.play("select", 1.35);
          }
        }
      }

      // Tick post-respawn invulnerability & brief non-graphic hit freeze
      if (invulnRef.current > 0) {
        invulnRef.current = Math.max(0, invulnRef.current - FIXED_DT);
      }
      if (hitFreezeRef.current > 0) {
        hitFreezeRef.current = Math.max(0, hitFreezeRef.current - FIXED_DT);
        if (hitFreezeRef.current <= 0) {
          store.setHazardHitFlash(false);
          const cp = checkpointRef.current;
          charRef.current = createCharacter(cp.x, cp.y + 0.15);
          resolveEmbedding(charRef.current, worldRef.current, DEFAULT_CHARACTER);
          invulnRef.current = 1.6;
          resetHazardsForRespawn(hazardsRef.current, level.hazards);
        }
        continue;
      }

      // Step falling-object hazards (Levels 15-30)
      if (hazardsRef.current.length > 0) {
        const hazEv = stepHazards(
          hazardsRef.current,
          FIXED_DT,
          charRef.current.x,
          charRef.current.y,
          invulnRef.current > 0
        );
        if (hazEv.warningStarted.length > 0) {
          shadowAudio.play("warning");
        }
        if (hazEv.impacts.length > 0) {
          shadowAudio.play("impact");
        }
        if (store.activeHazardWarnings !== hazEv.activeWarningCount) {
          store.setHazardWarnings(hazEv.activeWarningCount);
        }
        if (hazEv.hitPlayer) {
          shadowAudio.play("fail");
          store.setHazardHitFlash(true);
          store.applyFallPenalty();
          if (useShadowPuzzleStore.getState().screen === "playing") {
            hitFreezeRef.current = 0.35;
          }
          return;
        }
      }

      // Check exit door victory!
      if (overlapsRect(charRef.current, DEFAULT_CHARACTER, exitRectRef.current)) {
        shadowAudio.play("victory");
        store.completeLevel();
        return;
      }

      // Handle falling off shadow platforms -> respawn at checkpoint with lantern penalty
      if (ev.dead) {
        shadowAudio.play("fail");
        store.applyFallPenalty();
        if (useShadowPuzzleStore.getState().screen === "playing") {
          const cp = checkpointRef.current;
          charRef.current = createCharacter(cp.x, cp.y + 0.15);
          resolveEmbedding(charRef.current, worldRef.current, DEFAULT_CHARACTER);
          invulnRef.current = 1.2;
          resetHazardsForRespawn(hazardsRef.current, level.hazards);
        }
        return;
      }
    }
  });

  const handlePoseChange = (
    id: string,
    pose: ObjectPose,
    countMove: boolean
  ) => {
    setObjectPose(id, pose, countMove);
  };

  const lanternRatio = Math.max(
    0,
    Math.min(1, lanternRemaining / Math.max(1, lanternMax))
  );

  return (
    <>
      <color attach="background" args={["#1A0E29"]} />

      <ShadowRoom
        level={level}
        lantern={lantern}
        lanternRatio={lanternRatio}
        lanternSelected={interactionMode === "lantern"}
        interactive={screen === "playing"}
        doorOpen={screen === "victory"}
        lowQuality={lowQuality}
        onSelectLantern={() => setInteractionMode("lantern")}
        onMoveLantern={(patch, countMove) => updateLantern(patch, countMove)}
      />

      <ShadowSurfaceRim
        walkable={evaluated.grid.walkable}
        visible={showShadowGuide && screen === "playing"}
      />

      <ShadowObjects
        transforms={evaluated.transforms}
        selectedObjectId={
          interactionMode === "object" ? selectedObjectId : null
        }
        interactive={screen === "playing"}
        onSelect={selectObject}
        onPoseChange={handlePoseChange}
      />

      {level.hazards && level.hazards.length > 0 && (
        <ShadowHazards3D spawners={level.hazards} hazardsRef={hazardsRef} />
      )}

      <ShadowCharacter3D
        charRef={charRef}
        invulnRef={invulnRef}
        victory={screen === "victory"}
      />

      {!lowQuality && (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={0.55}
            luminanceThreshold={0.82}
            luminanceSmoothing={0.32}
            mipmapBlur
          />
          <Vignette eskil={false} offset={0.28} darkness={0.45} />
        </EffectComposer>
      )}
    </>
  );
}

interface ShadowSceneProps {
  level: LevelDef;
  poses: PoseMap;
  lantern: LanternState;
  runNonce: number;
  inputRef: MutableRefObject<ShadowInputRef>;
  lowQuality: boolean;
}

export function ShadowScene({
  level,
  poses,
  lantern,
  runNonce,
  inputRef,
  lowQuality,
}: ShadowSceneProps) {
  return (
    <div className="h-full w-full touch-none select-none">
      <Canvas
        shadows="percentage"
        dpr={lowQuality ? [1, 1.25] : [1, 1.75]}
        camera={{
          fov: 38,
          near: 0.5,
          far: 60,
          position: [WALL_W * 0.5, WALL_H * 0.49, 17.6],
        }}
        onCreated={({ camera }) => {
          camera.lookAt(WALL_W * 0.5, WALL_H * 0.49, 0);
        }}
        gl={{
          antialias: !lowQuality,
          powerPreference: "high-performance",
        }}
        onPointerDown={() => shadowAudio.unlock()}
      >
        <ShadowSceneInner
          level={level}
          poses={poses}
          lantern={lantern}
          runNonce={runNonce}
          inputRef={inputRef}
          lowQuality={lowQuality}
        />
      </Canvas>
    </div>
  );
}
