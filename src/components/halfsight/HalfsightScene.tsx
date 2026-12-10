"use client";

/**
 * Upgraded 3D Canvas & Fixed-Timestep Simulation loop for Halfsight:
 * - Procedural PMREM Image-Based Lighting (IBL) for realistic metallic/floor reflections
 * - Biome-matched exponential fog, ACES Filmic tone mapping, tuned PCF soft shadows
 * - Quality-gated Post-Processing: Bloom, Vignette, subtle Film Grain, Chromatic Aberration on swap/damage
 * - Articulated PBR Explorer rig with velocity-blended animations, swap/ping gestures,
 *   surface-aware footsteps, soft/hard landing thuds, sprint FOV kick & landing shake
 * - Live FPS sampling callback when enabled in Graphics Settings
 */
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Noise,
  Vignette,
} from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import * as THREE from "three";
import {
  applyCoopRopeConstraints,
  checkHazardCollision,
  createInitialDynamicState,
  createPlayerSim,
  DEFAULT_ROPE_CONFIG,
  FIXED_PHYSICS_DT,
  nearestHazardDistance,
  PLAYER_RADIUS,
  selectBiomeForLevel,
  stepDynamicWorld,
  stepPlayerPhysics,
  type PlayerSimState,
  type WorldDynamicState,
} from "@/lib/halfsight/core";
import { halfsightAudio } from "@/lib/halfsight/audio";
import { useHalfsightStore } from "@/lib/halfsight/store";
import { createProceduralPmremEnv } from "@/lib/halfsight/visuals/pbrTextures";
import { HalfsightWorld3D } from "./HalfsightWorld3D";
import {
  LocalExplorer3D,
  RemotePlayers3D,
  WorldPings3D,
} from "./HalfsightPlayers3D";

export interface HalfsightInputRef {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jumpQueued: boolean;
  cameraYaw: number;
  cameraPitch: number;
}

interface HalfsightSceneProps {
  inputRef: React.MutableRefObject<HalfsightInputRef>;
  playerPosRef: React.MutableRefObject<{ x: number; y: number; z: number; yaw: number }>;
  swapGestureRef: React.MutableRefObject<number>;
  pingGestureRef: React.MutableRefObject<number>;
  onFpsSample?: (fps: number) => void;
  onSendMove?: (payload: {
    seq: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    yaw: number;
  }) => void;
  serverCorrectionRef?: React.MutableRefObject<{
    x: number;
    y: number;
    z: number;
  } | null>;
}

function HalfsightSceneInner({
  inputRef,
  playerPosRef,
  swapGestureRef,
  pingGestureRef,
  onFpsSample,
  onSendMove,
  serverCorrectionRef,
}: HalfsightSceneProps) {
  const { camera, gl } = useThree();

  const mode = useHalfsightStore((s) => s.mode);
  const level = useHalfsightStore((s) => s.level);
  const runNonce = useHalfsightStore((s) => s.runNonce);
  const lens = useHalfsightStore((s) => s.lens);
  const swapTransition = useHalfsightStore((s) => s.swapTransition);
  const deathOverlaySec = useHalfsightStore((s) => s.deathOverlaySec);
  const activeCheckpointIndex = useHalfsightStore((s) => s.activeCheckpointIndex);
  const localPings = useHalfsightStore((s) => s.localPings);
  const mpRoom = useHalfsightStore((s) => s.mpRoom);
  const mpPlayerId = useHalfsightStore((s) => s.mpPlayerId);
  const settings = useHalfsightStore((s) => s.save.settings);

  const isMp = mode === "coop" || mode === "versus";
  const biome = useMemo(() => selectBiomeForLevel(level), [level]);

  // Procedural PMREM IBL Environment (cool studio for Architect, warm thermal for Oracle)
  const pmremEnv = useMemo(() => {
    if (settings.quality === "low") return null;
    return createProceduralPmremEnv(gl, lens === "oracle");
  }, [gl, lens, settings.quality]);

  useEffect(() => {
    return () => {
      pmremEnv?.dispose();
    };
  }, [pmremEnv]);

  const simRef = useRef<PlayerSimState>(
    createPlayerSim(level.start.x, level.start.z)
  );
  const dynamicRef = useRef<WorldDynamicState>(createInitialDynamicState(level));
  const elapsedRef = useRef(0);
  const accRef = useRef(0);
  const respawnPosRef = useRef({ x: level.start.x, z: level.start.z });
  const invulnRef = useRef(0);
  const footstepAccRef = useRef(0);
  const netSendAccRef = useRef(0);
  const netSeqRef = useRef(0);
  const wasGroundedRef = useRef(true);
  const shakeRef = useRef(0);
  const fpsFramesRef = useRef(0);
  const fpsAccRef = useRef(0);
  const cameraYawRef = useRef(0);
  const smoothCamPosRef = useRef(
    new THREE.Vector3(level.start.x, 7.5, level.start.z + 8.5)
  );

  useEffect(() => {
    simRef.current = createPlayerSim(level.start.x, level.start.z);
    dynamicRef.current = createInitialDynamicState(level);
    elapsedRef.current = 0;
    accRef.current = 0;
    respawnPosRef.current = { x: level.start.x, z: level.start.z };
    invulnRef.current = 0.6;
    wasGroundedRef.current = true;
    shakeRef.current = 0;
    playerPosRef.current = {
      x: level.start.x,
      y: 0,
      z: level.start.z,
      yaw: 0,
    };
    smoothCamPosRef.current.set(level.start.x, 7.5, level.start.z + 8.5);
  }, [level, runNonce, playerPosRef]);

  useEffect(() => {
    if (isMp && mpRoom?.dynamic) {
      dynamicRef.current = mpRoom.dynamic;
    }
  }, [isMp, mpRoom]);

  const activePings = useMemo(() => {
    if (isMp && mpRoom) return mpRoom.pings;
    return localPings;
  }, [isMp, mpRoom, localPings]);

  useFrame((state, rawDelta) => {
    const store = useHalfsightStore.getState();
    const dt = Math.min(0.05, Math.max(0.0001, rawDelta));
    const stSettings = store.save.settings;

    // Optional lightweight FPS counter (~2 Hz update)
    if (stSettings.showFps && onFpsSample) {
      fpsFramesRef.current += 1;
      fpsAccRef.current += rawDelta;
      if (fpsAccRef.current >= 0.5) {
        onFpsSample(Math.round(fpsFramesRef.current / fpsAccRef.current));
        fpsFramesRef.current = 0;
        fpsAccRef.current = 0;
      }
    }

    // Apply server reconciliation correction if any
    if (serverCorrectionRef?.current) {
      const corr = serverCorrectionRef.current;
      simRef.current.x = corr.x;
      simRef.current.y = corr.y;
      simRef.current.z = corr.z;
      serverCorrectionRef.current = null;
    }

    const canSimulate =
      store.screen === "playing" &&
      (!isMp || store.mpRoom?.phase === "playing");

    if (canSimulate) {
      if (isMp && store.mpRoom) {
        elapsedRef.current = store.mpRoom.elapsedSec;
      } else {
        elapsedRef.current += dt;
        store.tickSoloTimers(dt);
      }

      if (!isMp && store.localPings.length > 0) {
        store.pruneLocalPings(Date.now());
      }

      let gpMoveX = 0;
      let gpMoveZ = 0;
      let gpJump = false;
      if (typeof navigator !== "undefined" && navigator.getGamepads) {
        const gp = navigator.getGamepads()[0];
        if (gp) {
          if (Math.abs(gp.axes[0] ?? 0) > 0.2) gpMoveX = gp.axes[0]!;
          if (Math.abs(gp.axes[1] ?? 0) > 0.2) gpMoveZ = -(gp.axes[1]!);
          if (Math.abs(gp.axes[2] ?? 0) > 0.2) {
            inputRef.current.cameraYaw -= gp.axes[2]! * dt * 2.2;
          }
          if (gp.buttons[0]?.pressed) gpJump = true;
        }
      }

      const meMp = isMp
        ? store.mpRoom?.players.find((p) => p.playerId === store.mpPlayerId)
        : null;
      const localAlive = !isMp || (meMp ? meMp.alive && !meMp.spectator : false);

      accRef.current += dt;
      let steps = 0;
      while (accRef.current >= FIXED_PHYSICS_DT && steps < 4) {
        accRef.current -= FIXED_PHYSICS_DT;
        steps++;

        if (invulnRef.current > 0) {
          invulnRef.current = Math.max(0, invulnRef.current - FIXED_PHYSICS_DT);
        }

        if (localAlive) {
          const inp = inputRef.current;
          const moveX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0) + gpMoveX;
          const moveZ = (inp.forward ? 1 : 0) - (inp.back ? 1 : 0) + gpMoveZ;
          const jumpPressed = inp.jumpQueued || gpJump;
          inp.jumpQueued = false;

          const prevVy = simRef.current.vy;
          stepPlayerPhysics(
            level,
            dynamicRef.current,
            simRef.current,
            {
              moveX: Math.max(-1, Math.min(1, moveX)),
              moveZ: Math.max(-1, Math.min(1, moveZ)),
              sprint: inp.sprint,
              jumpPressed,
              yaw: inp.cameraYaw,
            },
            elapsedRef.current,
            FIXED_PHYSICS_DT
          );

          // Soft vs Hard landing audio & camera shake
          if (simRef.current.grounded && !wasGroundedRef.current) {
            if (prevVy < -7.5) {
              halfsightAudio.play("landHard", biome.surfaceType);
              if (!stSettings.reducedMotion) shakeRef.current = 0.22;
            } else if (prevVy < -2.2) {
              halfsightAudio.play("landSoft", biome.surfaceType);
            }
          }
          wasGroundedRef.current = simRef.current.grounded;

          // Co-op rope constraints
          if (
            isMp &&
            store.mpRoom?.mode === "coop" &&
            store.mpRoom.ropeEnabled &&
            store.mpRoom.players.length >= 2
          ) {
            const chain = store.mpRoom.players
              .filter((p) => !p.spectator)
              .map((p) =>
                p.playerId === store.mpPlayerId
                  ? {
                      x: simRef.current.x,
                      z: simRef.current.z,
                      vx: simRef.current.vx,
                      vz: simRef.current.vz,
                      alive: true,
                      isLocal: true,
                    }
                  : {
                      x: p.x,
                      z: p.z,
                      vx: p.vx,
                      vz: p.vz,
                      alive: p.alive,
                      isLocal: false,
                    }
              );
            applyCoopRopeConstraints(
              level,
              dynamicRef.current,
              chain,
              DEFAULT_ROPE_CONFIG,
              elapsedRef.current,
              FIXED_PHYSICS_DT
            );
            const meInChain = chain.find((c) => c.isLocal);
            if (meInChain) {
              simRef.current.x = meInChain.x;
              simRef.current.z = meInChain.z;
              simRef.current.vx = meInChain.vx;
              simRef.current.vz = meInChain.vz;
            }
          }

          // Surface-aware footsteps
          if (
            simRef.current.grounded &&
            Math.hypot(simRef.current.vx, simRef.current.vz) > 1.2
          ) {
            footstepAccRef.current += FIXED_PHYSICS_DT;
            if (footstepAccRef.current >= (inp.sprint ? 0.23 : 0.34)) {
              footstepAccRef.current = 0;
              halfsightAudio.play("footstep", biome.surfaceType);
            }
          }
        }

        if (!isMp) {
          stepDynamicWorld(
            level,
            dynamicRef.current,
            [
              {
                x: simRef.current.x,
                y: simRef.current.y,
                z: simRef.current.z,
                alive: true,
              },
            ],
            FIXED_PHYSICS_DT
          );

          for (const cp of level.checkpoints) {
            if (
              cp.index > store.activeCheckpointIndex &&
              Math.hypot(simRef.current.x - cp.x, simRef.current.z - cp.z) <=
                cp.radius
            ) {
              respawnPosRef.current = { x: cp.x, z: cp.z };
              store.setActiveCheckpoint(cp.index);
              halfsightAudio.play("checkpoint");
            }
          }

          if (invulnRef.current <= 0) {
            const killedBy = checkHazardCollision(
              level,
              dynamicRef.current,
              simRef.current.x,
              simRef.current.y,
              simRef.current.z,
              PLAYER_RADIUS,
              elapsedRef.current
            );
            if (killedBy) {
              halfsightAudio.play("death");
              if (!stSettings.reducedMotion) shakeRef.current = 0.35;
              store.recordSoloDeath();
              simRef.current = createPlayerSim(
                respawnPosRef.current.x,
                respawnPosRef.current.z
              );
              invulnRef.current = 1.25;
              break;
            }
          }

          if (
            Math.hypot(
              simRef.current.x - level.exit.x,
              simRef.current.z - level.exit.z
            ) < 1.35
          ) {
            halfsightAudio.play("victory");
            halfsightAudio.setDangerProximity(0);
            store.completeSoloLevel();
            return;
          }
        }
      }

      if (lens === "oracle" || lens === "omniscient") {
        const d = nearestHazardDistance(level, simRef.current.x, simRef.current.z);
        halfsightAudio.setDangerProximity(d < 4.5 ? 1 - d / 4.5 : 0);
      } else {
        halfsightAudio.setDangerProximity(0);
      }

      if (isMp && onSendMove && localAlive) {
        netSendAccRef.current += dt;
        if (netSendAccRef.current >= 0.05) {
          netSendAccRef.current = 0;
          netSeqRef.current += 1;
          onSendMove({
            seq: netSeqRef.current,
            x: Number(simRef.current.x.toFixed(3)),
            y: Number(simRef.current.y.toFixed(3)),
            z: Number(simRef.current.z.toFixed(3)),
            vx: Number(simRef.current.vx.toFixed(3)),
            vz: Number(simRef.current.vz.toFixed(3)),
            yaw: Number(simRef.current.yaw.toFixed(3)),
          });
        }
      }
    } else {
      halfsightAudio.setDangerProximity(0);
    }

    cameraYawRef.current = inputRef.current.cameraYaw;
    playerPosRef.current = {
      x: simRef.current.x,
      y: simRef.current.y,
      z: simRef.current.z,
      yaw: inputRef.current.cameraYaw,
    };

    // Sprint FOV kick + dynamic FOV sync
    const speed = Math.hypot(simRef.current.vx, simRef.current.vz);
    const sprintBoost =
      !stSettings.reducedMotion && inputRef.current.sprint && speed > 5.8 ? 4.5 : 0;
    if (state.camera instanceof THREE.PerspectiveCamera) {
      const targetFov = stSettings.fov + sprintBoost;
      if (Math.abs(state.camera.fov - targetFov) > 0.08) {
        state.camera.fov += (targetFov - state.camera.fov) * Math.min(1, dt * 8);
        state.camera.updateProjectionMatrix();
      }
    }

    // Camera follow with subtle landing shake & head-bob
    shakeRef.current = Math.max(0, shakeRef.current - dt * 1.8);
    const shakeX =
      shakeRef.current > 0
        ? (Math.sin(state.clock.elapsedTime * 55) * shakeRef.current * 0.35)
        : 0;
    const shakeY =
      shakeRef.current > 0
        ? (Math.cos(state.clock.elapsedTime * 62) * shakeRef.current * 0.25)
        : 0;

    const p = simRef.current;
    const yaw = inputRef.current.cameraYaw;
    const pitch = inputRef.current.cameraPitch;

    if (stSettings.firstPerson) {
      const bob =
        !stSettings.reducedMotion && p.grounded && speed > 0.8
          ? Math.sin(state.clock.elapsedTime * 11) * 0.04
          : 0;
      camera.position.set(p.x + shakeX, p.y + 1.38 + bob + shakeY, p.z);
      const lookX = p.x - Math.sin(yaw) * Math.cos(pitch) * 6;
      const lookY = p.y + 1.38 - Math.sin(pitch) * 6;
      const lookZ = p.z - Math.cos(yaw) * Math.cos(pitch) * 6;
      camera.lookAt(lookX, lookY, lookZ);
    } else {
      const camDist = 7.4;
      const camHeight = 6.2 + pitch * 2.4;
      let targetX = p.x + Math.sin(yaw) * camDist;
      let targetZ = p.z + Math.cos(yaw) * camDist;

      const halfW = level.cols * level.tileSize * 0.5 - 0.8;
      const halfD = level.rows * level.tileSize * 0.5 - 0.8;
      targetX = Math.max(-halfW, Math.min(halfW, targetX));
      targetZ = Math.max(-halfD, Math.min(halfD, targetZ));

      const damp = stSettings.reducedMotion ? 1 : Math.min(1, dt * 8.5);
      smoothCamPosRef.current.lerp(
        new THREE.Vector3(targetX + shakeX, p.y + camHeight + shakeY, targetZ),
        damp
      );
      camera.position.copy(smoothCamPosRef.current);
      camera.lookAt(p.x, p.y + 0.92, p.z);
    }
  });

  const bgColor =
    lens === "oracle"
      ? biome.oracleBg
      : lens === "omniscient"
        ? "#110B22"
        : biome.architectBg;
  const fogColor =
    lens === "oracle"
      ? biome.oracleFog
      : lens === "omniscient"
        ? "#140D28"
        : biome.architectFog;

  const lowQuality = settings.quality === "low";
  const highOrUltra = settings.quality === "high" || settings.quality === "ultra";
  const castShadows = settings.shadowsEnabled && !lowQuality;
  const shadowSize =
    settings.quality === "ultra" ? 2048 : settings.quality === "high" ? 1024 : 512;

  const enablePost = settings.postProcessing && !lowQuality && !settings.reduceEffects;
  const chromaAmt =
    !settings.reducedMotion && (swapTransition > 0.05 || deathOverlaySec > 0.2)
      ? 0.0035
      : 0;
  const chromaOffset = useMemo(
    () => new THREE.Vector2(chromaAmt, chromaAmt * 0.6),
    [chromaAmt]
  );

  return (
    <>
      <color attach="background" args={[bgColor]} />
      {pmremEnv && <primitive object={pmremEnv} attach="environment" />}
      <fogExp2
        attach="fog"
        args={[fogColor, lens === "oracle" ? 0.036 : 0.022]}
      />

      {/* Balanced Key + Fill Lighting (augmented by PMREM IBL) */}
      <hemisphereLight
        args={[
          lens === "oracle" ? biome.oracleKeyLight : biome.architectKeyLight,
          "#0B1020",
          lens === "oracle" ? 0.45 : 0.62,
        ]}
      />
      <directionalLight
        position={[14, 24, 12]}
        intensity={lens === "oracle" ? 0.85 : 1.35}
        color={lens === "oracle" ? biome.oracleKeyLight : biome.architectKeyLight}
        castShadow={castShadows}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-bias={-0.0005}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
      />

      <HalfsightWorld3D
        level={level}
        lens={lens}
        dynamicRef={dynamicRef}
        elapsedRef={elapsedRef}
        activeCheckpointIndex={activeCheckpointIndex}
        colorblind={settings.colorblindPalette}
        quality={settings.quality}
        shadowsEnabled={settings.shadowsEnabled}
        reduceEffects={settings.reduceEffects}
      />

      <LocalExplorer3D
        simRef={simRef}
        lens={lens}
        firstPerson={settings.firstPerson}
        swapGestureRef={swapGestureRef}
        pingGestureRef={pingGestureRef}
        cameraYawRef={cameraYawRef}
        castShadow={castShadows}
      />

      {isMp && mpRoom && (
        <RemotePlayers3D
          players={mpRoom.players}
          localPlayerId={mpPlayerId}
          ropeEnabled={mpRoom.mode === "coop" && mpRoom.ropeEnabled}
          localSimRef={simRef}
          castShadow={castShadows}
        />
      )}

      <WorldPings3D pings={activePings} />

      {enablePost && (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={
              !settings.bloomEnabled
                ? 0
                : settings.quality === "ultra"
                  ? 0.72
                  : highOrUltra
                    ? 0.56
                    : 0.38
            }
            luminanceThreshold={0.78}
            mipmapBlur
          />
          <Vignette eskil={false} offset={0.22} darkness={0.52} />
          <Noise
            opacity={highOrUltra ? 0.025 : 0}
            blendFunction={BlendFunction.SOFT_LIGHT}
          />
          <ChromaticAberration
            offset={chromaOffset}
            radialModulation={false}
            modulationOffset={0.15}
          />
        </EffectComposer>
      )}
    </>
  );
}

export function HalfsightScene(props: HalfsightSceneProps) {
  const settings = useHalfsightStore((s) => s.save.settings);
  const baseDpr =
    settings.quality === "low"
      ? 1
      : settings.quality === "ultra"
        ? 2
        : settings.quality === "high"
          ? 1.5
          : 1.25;
  const scaledDpr = Math.max(
    0.6,
    Math.min(2, baseDpr * (settings.resolutionScale || 1))
  );

  return (
    <Canvas
      shadows={settings.shadowsEnabled && settings.quality !== "low"}
      dpr={[Math.min(1, scaledDpr), scaledDpr]}
      camera={{ position: [0, 8, 10], fov: 66, near: 0.15, far: 115 }}
      gl={{
        antialias: settings.quality !== "low",
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      className="h-full w-full"
    >
      <HalfsightSceneInner {...props} />
    </Canvas>
  );
}
