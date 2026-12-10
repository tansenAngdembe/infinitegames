"use client";

/**
 * Core 3D Canvas & Fixed-Timestep Simulation loop for Halfsight.
 * Handles:
 * - Fixed 60 Hz physics simulation (wall blocking, hidden hazards, checkpoints, exit)
 * - Collision-aware third-person camera + optional first-person mode
 * - Smooth gamepad + keyboard + mouse-drag camera yaw
 * - 20 Hz multiplayer position sync & server correction reconciliation
 * - Optional lightweight Bloom/Vignette post-processing on Medium/High presets
 */
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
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
  stepDynamicWorld,
  stepPlayerPhysics,
  type PlayerSimState,
  type WorldDynamicState,
} from "@/lib/halfsight/core";
import { halfsightAudio } from "@/lib/halfsight/audio";
import { useHalfsightStore } from "@/lib/halfsight/store";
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
  onSendMove,
  serverCorrectionRef,
}: HalfsightSceneProps) {
  const { camera } = useThree();

  const mode = useHalfsightStore((s) => s.mode);
  const level = useHalfsightStore((s) => s.level);
  const runNonce = useHalfsightStore((s) => s.runNonce);
  const lens = useHalfsightStore((s) => s.lens);
  const activeCheckpointIndex = useHalfsightStore((s) => s.activeCheckpointIndex);
  const localPings = useHalfsightStore((s) => s.localPings);
  const mpRoom = useHalfsightStore((s) => s.mpRoom);
  const mpPlayerId = useHalfsightStore((s) => s.mpPlayerId);
  const settings = useHalfsightStore((s) => s.save.settings);

  const isMp = mode === "coop" || mode === "versus";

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
  const smoothCamPosRef = useRef(
    new THREE.Vector3(level.start.x, 7.5, level.start.z + 8.5)
  );

  // Reset simulation on new level or restart
  useEffect(() => {
    simRef.current = createPlayerSim(level.start.x, level.start.z);
    dynamicRef.current = createInitialDynamicState(level);
    elapsedRef.current = 0;
    accRef.current = 0;
    respawnPosRef.current = { x: level.start.x, z: level.start.z };
    invulnRef.current = 0.6;
    playerPosRef.current = {
      x: level.start.x,
      y: 0,
      z: level.start.z,
      yaw: 0,
    };
    smoothCamPosRef.current.set(level.start.x, 7.5, level.start.z + 8.5);
  }, [level, runNonce, playerPosRef]);

  // Keep dynamic state mirrored from multiplayer snapshot when online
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
    if (
      state.camera instanceof THREE.PerspectiveCamera &&
      state.camera.fov !== store.save.settings.fov
    ) {
      state.camera.fov = store.save.settings.fov;
      state.camera.updateProjectionMatrix();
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
      (!isMp || (store.mpRoom?.phase === "playing"));

    if (canSimulate) {
      if (isMp && store.mpRoom) {
        elapsedRef.current = store.mpRoom.elapsedSec;
      } else {
        elapsedRef.current += dt;
        store.tickSoloTimers(dt);
      }

      // Prune expired local pings
      if (!isMp && store.localPings.length > 0) {
        store.pruneLocalPings(Date.now());
      }

      // Poll basic gamepad support (left stick move, right stick yaw, A jump, LB/RB swap)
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

          // Apply local predicted Co-op rope pull if enabled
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

          // Footstep audio
          if (
            simRef.current.grounded &&
            Math.hypot(simRef.current.vx, simRef.current.vz) > 1.2
          ) {
            footstepAccRef.current += FIXED_PHYSICS_DT;
            if (footstepAccRef.current >= (inp.sprint ? 0.24 : 0.34)) {
              footstepAccRef.current = 0;
              halfsightAudio.play("footstep");
            }
          }
        }

        // Solo dynamic world & authoritative solo checks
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

          // Checkpoints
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

          // Hazards (ALWAYS lethal even when invisible in Architect lens!)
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
              store.recordSoloDeath();
              simRef.current = createPlayerSim(
                respawnPosRef.current.x,
                respawnPosRef.current.z
              );
              invulnRef.current = 1.25;
              break;
            }
          }

          // Exit reached!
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

      // Danger proximity hum (only when Oracle or Omniscient)
      if (lens === "oracle" || lens === "omniscient") {
        const d = nearestHazardDistance(level, simRef.current.x, simRef.current.z);
        halfsightAudio.setDangerProximity(d < 4.5 ? 1 - d / 4.5 : 0);
      } else {
        halfsightAudio.setDangerProximity(0);
      }

      // 20 Hz multiplayer position sync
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

    // Export latest player position for HUD compass & ping placement
    playerPosRef.current = {
      x: simRef.current.x,
      y: simRef.current.y,
      z: simRef.current.z,
      yaw: inputRef.current.cameraYaw,
    };

    // Camera follow (first-person OR collision-aware smooth third-person)
    const p = simRef.current;
    const yaw = inputRef.current.cameraYaw;
    const pitch = inputRef.current.cameraPitch;

    if (settings.firstPerson) {
      camera.position.set(p.x, p.y + 1.28, p.z);
      const lookX = p.x - Math.sin(yaw) * Math.cos(pitch) * 6;
      const lookY = p.y + 1.28 - Math.sin(pitch) * 6;
      const lookZ = p.z - Math.cos(yaw) * Math.cos(pitch) * 6;
      camera.lookAt(lookX, lookY, lookZ);
    } else {
      // Third-person angled camera with subtle wall-avoidance clamping
      const camDist = 7.4;
      const camHeight = 6.2 + pitch * 2.4;
      let targetX = p.x + Math.sin(yaw) * camDist;
      let targetZ = p.z + Math.cos(yaw) * camDist;

      // Keep camera inside outer arena perimeter so outer walls never block view
      const halfW = level.cols * level.tileSize * 0.5 - 0.8;
      const halfD = level.rows * level.tileSize * 0.5 - 0.8;
      targetX = Math.max(-halfW, Math.min(halfW, targetX));
      targetZ = Math.max(-halfD, Math.min(halfD, targetZ));

      const damp = settings.reducedMotion ? 1 : Math.min(1, dt * 8.5);
      smoothCamPosRef.current.lerp(
        new THREE.Vector3(targetX, p.y + camHeight, targetZ),
        damp
      );
      camera.position.copy(smoothCamPosRef.current);
      camera.lookAt(p.x, p.y + 0.85, p.z);
    }
  });

  const fogColor =
    lens === "oracle"
      ? "#14060D"
      : lens === "omniscient"
        ? "#110B22"
        : "#091224";

  const lowQuality = settings.quality === "low";
  const highQuality = settings.quality === "high";

  return (
    <>
      <color attach="background" args={[fogColor]} />
      <fog attach="fog" args={[fogColor, 14, lens === "oracle" ? 30 : 42]} />

      <ambientLight intensity={lens === "oracle" ? 0.5 : 0.72} color="#CBD5E1" />
      <directionalLight
        position={[14, 24, 12]}
        intensity={lens === "oracle" ? 0.7 : 1.15}
        color={lens === "oracle" ? "#FCA5A5" : "#BAE6FD"}
        castShadow={!lowQuality}
        shadow-mapSize-width={highQuality ? 1024 : 512}
        shadow-mapSize-height={highQuality ? 1024 : 512}
      />

      <HalfsightWorld3D
        level={level}
        lens={lens}
        dynamicRef={dynamicRef}
        elapsedRef={elapsedRef}
        activeCheckpointIndex={activeCheckpointIndex}
        colorblind={settings.colorblindPalette}
        lowQuality={lowQuality}
      />

      <LocalExplorer3D
        simRef={simRef}
        lens={lens}
        firstPerson={settings.firstPerson}
      />

      {isMp && mpRoom && (
        <RemotePlayers3D
          players={mpRoom.players}
          localPlayerId={mpPlayerId}
          ropeEnabled={mpRoom.mode === "coop" && mpRoom.ropeEnabled}
          localSimRef={simRef}
        />
      )}

      <WorldPings3D pings={activePings} />

      {!lowQuality && (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={highQuality ? 0.65 : 0.4}
            luminanceThreshold={0.75}
            mipmapBlur
          />
          <Vignette eskil={false} offset={0.22} darkness={0.55} />
        </EffectComposer>
      )}
    </>
  );
}

export function HalfsightScene(props: HalfsightSceneProps) {
  const quality = useHalfsightStore((s) => s.save.settings.quality);
  const dpr: [number, number] =
    quality === "low" ? [1, 1] : quality === "high" ? [1, 2] : [1, 1.5];

  return (
    <Canvas
      shadows={quality !== "low"}
      dpr={dpr}
      camera={{ position: [0, 8, 10], fov: 66, near: 0.15, far: 110 }}
      gl={{ antialias: quality !== "low", powerPreference: "high-performance" }}
      className="h-full w-full"
    >
      <HalfsightSceneInner {...props} />
    </Canvas>
  );
}
