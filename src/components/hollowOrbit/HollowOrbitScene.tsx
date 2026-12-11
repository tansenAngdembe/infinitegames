"use client";

/**
 * Core 3D Canvas, Fixed 60 Hz Simulation Loop, Predicted Trajectory Arc,
 * Time Trial Ghost playback, Chase/Planet Camera, and Blender-style Inspect Mode.
 */
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import {
  Bloom,
  ChromaticAberration,
  DepthOfField,
  EffectComposer,
  Vignette,
} from "@react-three/postprocessing";
import * as THREE from "three";
import {
  createInitialExplorerState,
  FIXED_DT,
  GhostPlayback,
  GhostRecorder,
  predictTrajectoryArc,
  stepSimulation,
  WORLDS_BY_ID,
  type ExplorerSimState,
} from "@/lib/hollowOrbit/core";
import { hollowOrbitAudio } from "@/lib/hollowOrbit/audio";
import { useHollowOrbitStore } from "@/lib/hollowOrbit/store";
import { ExplorerCharacter3D } from "./ExplorerCharacter3D";
import { HollowPlanet3D } from "./HollowPlanet3D";

export interface HollowOrbitInputRef {
  left: boolean;
  right: boolean;
  flipQueued: boolean;
}

interface HollowOrbitSceneProps {
  inputRef: React.MutableRefObject<HollowOrbitInputRef>;
  onRegisterScreenshot?: (fn: () => void) => void;
}

function HollowOrbitSceneInner({
  inputRef,
  onRegisterScreenshot,
}: HollowOrbitSceneProps) {
  const { gl } = useThree();

  const screen = useHollowOrbitStore((s) => s.screen);
  const mode = useHollowOrbitStore((s) => s.mode);
  const level = useHollowOrbitStore((s) => s.level);
  const hud = useHollowOrbitStore((s) => s.hud);
  const runNonce = useHollowOrbitStore((s) => s.runNonce);
  const inspectMode = useHollowOrbitStore((s) => s.inspectMode);
  const inspectTarget = useHollowOrbitStore((s) => s.inspectTarget);
  const inspectDof = useHollowOrbitStore((s) => s.inspectDof);
  const settings = useHollowOrbitStore((s) => s.save.settings);
  const savedGhost = useHollowOrbitStore((s) => s.save.ghosts[s.level.id] ?? null);

  const theme = WORLDS_BY_ID[level.world];
  const simRef = useRef<ExplorerSimState>(createInitialExplorerState(level));
  const ghostSimRef = useRef<ExplorerSimState>(createInitialExplorerState(level));
  const recorderRef = useRef(new GhostRecorder());
  const playbackRef = useRef(new GhostPlayback(null));

  const accRef = useRef(0);
  const hudSyncAccRef = useRef(0);
  const footstepAccRef = useRef(0);
  const hitChromaRef = useRef(0);
  const flipFovPulseRef = useRef(0);
  const slowMoRef = useRef(0);
  const stuckTimerRef = useRef(0);
  const smoothCamPosRef = useRef(new THREE.Vector3(0, -level.shellRadius * 0.45, 22));
  const smoothCamUpRef = useRef(new THREE.Vector3(0, 1, 0));

  // Trajectory arc preview instanced dots & landing marker refs
  const arcDotsRef = useRef<THREE.InstancedMesh>(null);
  const landMarkerRef = useRef<THREE.Mesh>(null);
  const landMarkerMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const dummyRef = useRef(new THREE.Object3D());

  const arcGeo = useMemo(() => new THREE.SphereGeometry(0.16, 8, 8), []);
  useEffect(() => () => arcGeo.dispose(), [arcGeo]);

  // Register PNG screenshot exporter for Inspect Mode
  useEffect(() => {
    if (!onRegisterScreenshot) return;
    onRegisterScreenshot(() => {
      const dataUrl = gl.domElement.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `hollow-orbit-${level.id}.png`;
      a.click();
    });
  }, [gl, level.id, onRegisterScreenshot]);

  // Reset deterministic simulation on level start / retry
  useEffect(() => {
    simRef.current = createInitialExplorerState(level);
    ghostSimRef.current = createInitialExplorerState(level);
    recorderRef.current.reset();
    playbackRef.current = new GhostPlayback(mode === "time-trial" ? savedGhost : null);
    accRef.current = 0;
    stuckTimerRef.current = 0;
    hitChromaRef.current = 0;
    flipFovPulseRef.current = 0;
    slowMoRef.current = 0;
    hollowOrbitAudio.setWorldTheme(theme);
  }, [level, runNonce, mode, savedGhost, theme]);

  useFrame((frameState, rawDelta) => {
    const store = useHollowOrbitStore.getState();
    const dt = Math.min(0.05, Math.max(0.0001, rawDelta));
    const stSettings = store.save.settings;

    hitChromaRef.current = Math.max(0, hitChromaRef.current - dt * 2.5);
    flipFovPulseRef.current = Math.max(0, flipFovPulseRef.current - dt * 2.2);

    // Subtle 300ms slow-motion on perfect landing or near-miss
    let timeScale = 1;
    if (slowMoRef.current > 0 && !stSettings.reducedMotion) {
      slowMoRef.current = Math.max(0, slowMoRef.current - dt);
      timeScale = 0.45;
    }

    if (store.screen === "playing") {
      // Gamepad API polling (A = flip, Left Stick = steer)
      let gpSteer: -1 | 0 | 1 = 0;
      let gpFlip = false;
      if (typeof navigator !== "undefined" && navigator.getGamepads) {
        const gp = navigator.getGamepads()[0];
        if (gp) {
          if ((gp.axes[0] ?? 0) < -0.3) gpSteer = -1;
          else if ((gp.axes[0] ?? 0) > 0.3) gpSteer = 1;
          if (gp.buttons[0]?.pressed) gpFlip = true;
        }
      }

      accRef.current += dt * timeScale;
      let steps = 0;
      while (accRef.current >= FIXED_DT && steps < 4) {
        accRef.current -= FIXED_DT;
        steps++;

        const inp = inputRef.current;
        const steer: -1 | 0 | 1 =
          gpSteer !== 0
            ? gpSteer
            : inp.right && !inp.left
              ? 1
              : inp.left && !inp.right
                ? -1
                : 0;
        const flipPressed = inp.flipQueued || gpFlip;
        inp.flipQueued = false;

        // Interactive tutorial triggers
        if (store.tutorialActive) {
          if (store.tutorialStep === 0 && steer !== 0) {
            store.advanceTutorial(1);
          } else if (store.tutorialStep === 1 && flipPressed) {
            store.advanceTutorial(2);
          }
        }

        recorderRef.current.record({ steer, flipPressed });
        const ev = stepSimulation(
          level,
          simRef.current,
          { steer, flipPressed },
          stSettings.assistMode,
          FIXED_DT
        );

        // Step Time Trial Ghost deterministically in parallel
        if (store.mode === "time-trial" && savedGhost) {
          stepSimulation(
            level,
            ghostSimRef.current,
            playbackRef.current.nextInput(),
            false,
            FIXED_DT
          );
        }

        if (ev.flipped) {
          hollowOrbitAudio.play("flip");
          if (!stSettings.reducedMotion) flipFovPulseRef.current = 1;
          stuckTimerRef.current = 0;
        }
        if (ev.landed === "perfect") {
          hollowOrbitAudio.play("landPerfect");
          slowMoRef.current = 0.25;
          if (store.tutorialActive && store.tutorialStep === 2) {
            store.advanceTutorial(3);
          }
        } else if (ev.landed === "normal") {
          hollowOrbitAudio.play("landNormal");
          if (store.tutorialActive && store.tutorialStep === 2) {
            store.advanceTutorial(3);
          }
        } else if (ev.landed === "stumble") {
          hollowOrbitAudio.play("stumble");
          hitChromaRef.current = 0.8;
        }
        if (ev.collectedSeeds.length > 0) {
          hollowOrbitAudio.play("seed", {
            combo: simRef.current.collectedSeedIds.length - 1,
          });
        }
        if (ev.nearMiss) {
          slowMoRef.current = 0.22;
        }

        // Surface footsteps
        if (
          simRef.current.grounded &&
          Math.hypot(simRef.current.vx, simRef.current.vy) > 1.2
        ) {
          footstepAccRef.current += FIXED_DT;
          if (footstepAccRef.current >= 0.28) {
            footstepAccRef.current = 0;
            hollowOrbitAudio.play("footstep", { surface: theme.surfaceType });
          }
        }

        if (ev.failed) {
          hollowOrbitAudio.play("fail");
          hollowOrbitAudio.setHeatTension(0);
          hitChromaRef.current = 1;
          store.triggerFail(ev.failed);
          break;
        }
        if (ev.won) {
          hollowOrbitAudio.play("win");
          hollowOrbitAudio.setHeatTension(0);
          const ghost = recorderRef.current.export(
            level.id,
            simRef.current.elapsedSec,
            simRef.current.flipsUsed
          );
          store.triggerWin(simRef.current, ghost);
          break;
        }
      }

      // Heat sizzle audio tension
      hollowOrbitAudio.setHeatTension(simRef.current.heatProximity);

      // Contextual hint if player is stuck for 20s without flipping
      if (simRef.current.flipsUsed === 0) {
        stuckTimerRef.current += dt;
        if (stuckTimerRef.current >= 20 && !store.stuckHintVisible) {
          store.setStuckHint(true);
        }
      }

      // Throttled ~12 Hz HUD sync (keeps React renders light!)
      hudSyncAccRef.current += dt;
      if (hudSyncAccRef.current >= 0.08) {
        hudSyncAccRef.current = 0;
        const s = simRef.current;
        store.syncHud({
          elapsedSec: s.elapsedSec,
          flipsUsed: s.flipsUsed,
          seedsCollected: s.collectedSeedIds.length,
          totalSeeds: level.seeds.length,
          comboCount: s.comboCount,
          heatProximity: s.heatProximity,
          grounded: s.grounded,
          flipped: s.flipped,
          surfaceAngle: s.surfaceAngle,
          explorerX: s.x,
          explorerY: s.y,
        });
      }
    } else {
      hollowOrbitAudio.setHeatTension(0);
    }

    // Update Predicted Trajectory Arc & Green/Red Landing Marker
    if (arcDotsRef.current && landMarkerRef.current) {
      const showArc =
        store.screen === "playing" &&
        (stSettings.showArcPreview || stSettings.assistMode);
      arcDotsRef.current.visible = showArc;
      if (showArc) {
        const inp = inputRef.current;
        const steer: -1 | 0 | 1 =
          inp.right && !inp.left ? 1 : inp.left && !inp.right ? -1 : 0;
        const pred = predictTrajectoryArc(
          level,
          simRef.current,
          steer,
          stSettings.assistMode,
          simRef.current.grounded
        );
        const dummy = dummyRef.current;
        const count = Math.min(48, pred.points.length);
        for (let i = 0; i < count; i++) {
          const pt = pred.points[i]!;
          dummy.position.set(pt.x, pt.y, 0.2);
          dummy.scale.setScalar(1 - (i / Math.max(1, count)) * 0.45);
          dummy.updateMatrix();
          arcDotsRef.current.setMatrixAt(i, dummy.matrix);
        }
        arcDotsRef.current.count = count;
        arcDotsRef.current.instanceMatrix.needsUpdate = true;

        if (pred.landingPoint) {
          landMarkerRef.current.visible = true;
          landMarkerRef.current.position.set(
            pred.landingPoint.x,
            pred.landingPoint.y,
            0.3
          );
          if (landMarkerMatRef.current) {
            landMarkerMatRef.current.color.set(
              pred.landingSafe ? "#22C55E" : "#EF4444"
            );
          }
        } else {
          landMarkerRef.current.visible = false;
        }
      } else {
        landMarkerRef.current.visible = false;
      }
    }

    // Camera control (Inspect Mode uses OrbitControls; Play uses smooth hollow-planet camera)
    if (store.screen !== "inspect") {
      const s = simRef.current;
      const planetView = stSettings.planetViewCamera || store.screen === "menu";
      const targetPos = planetView
        ? new THREE.Vector3(0, 0, level.shellRadius * 2.15)
        : new THREE.Vector3(s.x * 0.42, s.y * 0.42, level.shellRadius * 1.48);

      const damp = stSettings.reducedMotion ? 1 : Math.min(1, dt * 4.5);
      smoothCamPosRef.current.lerp(targetPos, damp);
      frameState.camera.position.copy(smoothCamPosRef.current);

      // Gentle FOV punch on gravity flip
      if (frameState.camera instanceof THREE.PerspectiveCamera) {
        const targetFov = 58 + flipFovPulseRef.current * 6.5;
        if (Math.abs(frameState.camera.fov - targetFov) > 0.1) {
          frameState.camera.fov +=
            (targetFov - frameState.camera.fov) * Math.min(1, dt * 8);
          frameState.camera.updateProjectionMatrix();
        }
      }

      // Smooth up-vector alignment (disabled in Planet View or Reduced Motion)
      const targetUp =
        planetView || stSettings.reducedMotion
          ? new THREE.Vector3(0, 1, 0)
          : new THREE.Vector3(-s.x, -s.y, 0).normalize();
      smoothCamUpRef.current.lerp(targetUp, Math.min(1, dt * 3.0)).normalize();
      frameState.camera.up.copy(smoothCamUpRef.current);
      frameState.camera.lookAt(
        planetView ? 0 : s.x * 0.25,
        planetView ? 0 : s.y * 0.25,
        0
      );
    }
  });

  const lowQuality = settings.quality === "low";
  const isInspect = screen === "inspect";
  const inspectCenter: [number, number, number] =
    inspectTarget === "character"
      ? [hud.explorerX, hud.explorerY, 0]
      : [0, 0, 0];

  const chromaOffset = useMemo(
    () =>
      new THREE.Vector2(
        screen === "fail" ? 0.004 : 0,
        screen === "fail" ? 0.002 : 0
      ),
    [screen]
  );

  return (
    <>
      <color attach="background" args={[theme.fogColor]} />
      <fogExp2 attach="fog" args={[theme.fogColor, 0.014]} />

      <ambientLight intensity={0.62} color="#DCE7FF" />
      <hemisphereLight args={[theme.sunColor, theme.shellColor, 0.7]} />

      <HollowPlanet3D
        level={level}
        simRef={simRef}
        inspectMode={isInspect ? inspectMode : "material"}
        colorblindMode={settings.colorblindMode}
        lowQuality={lowQuality}
        reducedMotion={settings.reducedMotion}
      />

      <ExplorerCharacter3D
        simRef={simRef}
        inspectMode={isInspect ? inspectMode : "material"}
        lowQuality={lowQuality}
      />

      {/* Time Trial Saved Ghost Explorer */}
      {mode === "time-trial" && savedGhost && (
        <ExplorerCharacter3D
          simRef={ghostSimRef}
          isGhost
          lowQuality={lowQuality}
        />
      )}

      {/* Predicted 1.5s Trajectory Arc Dots & Pulsing Green/Red Landing Marker */}
      <instancedMesh ref={arcDotsRef} args={[arcGeo, undefined, 48]}>
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.62} />
      </instancedMesh>
      <mesh ref={landMarkerRef} visible={false}>
        <ringGeometry args={[0.55, 0.92, 24]} />
        <meshBasicMaterial
          ref={landMarkerMatRef}
          color="#22C55E"
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Blender-Style Inspect Mode OrbitControls */}
      {isInspect && (
        <OrbitControls
          makeDefault
          target={inspectCenter}
          enableDamping
          minDistance={2.5}
          maxDistance={level.shellRadius * 3}
        />
      )}

      {!lowQuality && (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={settings.quality === "ultra" ? 0.75 : 0.48}
            luminanceThreshold={0.78}
            mipmapBlur
          />
          <Vignette eskil={false} offset={0.22} darkness={0.48} />
          <ChromaticAberration
            offset={chromaOffset}
            radialModulation={false}
            modulationOffset={0.15}
          />
          <DepthOfField
            focusDistance={0.02}
            focalLength={0.05}
            bokehScale={isInspect ? inspectDof * 5 : 0}
          />
        </EffectComposer>
      )}
    </>
  );
}

export function HollowOrbitScene(props: HollowOrbitSceneProps) {
  const quality = useHollowOrbitStore((s) => s.save.settings.quality);
  const dpr: [number, number] =
    quality === "low" ? [1, 1] : quality === "ultra" ? [1, 2] : [1, 1.5];

  return (
    <Canvas
      dpr={dpr}
      camera={{ position: [0, -8, 32], fov: 58, near: 0.15, far: 160 }}
      gl={{
        antialias: quality !== "low",
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      className="h-full w-full"
    >
      <HollowOrbitSceneInner {...props} />
    </Canvas>
  );
}
