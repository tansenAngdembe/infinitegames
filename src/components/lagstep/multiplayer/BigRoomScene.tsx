"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { getCharacterDefinition } from "@/lib/lagstep/characters";
import type { LagstepArena } from "@/lib/lagstep/maps";
import {
  computeBladePosition,
  computeGuardPose,
  computeLaserSegment,
  computeMovingWallPosition,
} from "@/lib/lagstep/multiplayerCore";
import { sampleArcLengthDots } from "@/lib/lagstep/dottedPath";
import type {
  HazardIntensity,
  LagstepMatchSnapshot,
  LagstepPublicPlayer,
} from "@/lib/lagstep/protocol";
import { CharacterModel } from "@/components/chibi/CharacterModel";
import type { ChibiAnimMode } from "@/components/chibi/types";

interface BigRoomSceneProps {
  arena: LagstepArena;
  intensity: HazardIntensity;
  myPlayerId: string;
  spectatePlayerId: string | null;
  playersMeta: LagstepPublicPlayer[];
  snapshotRef: React.MutableRefObject<LagstepMatchSnapshot | null>;
  clockOffsetMsRef: React.MutableRefObject<number>;
  matchStartedAtMs: number | null;
  zoomOutMap: boolean;
  colorblindMode: boolean;
  reducedMotion: boolean;
}

/**
 * Matches the exact single-player Lagstep room look:
 * - Dark navy floor with glowing blue grid lines & slim raised rim
 * - Two tall back walls (North & West) with lighter top trim; open front sides
 * - Bevelled navy pillars & crates, trap pads, checkpoints, conveyors
 */
function SingleModeStyleArenaShell({
  arena,
  myPlayerId,
  snapshotRef,
}: {
  arena: LagstepArena;
  myPlayerId: string;
  snapshotRef: React.MutableRefObject<LagstepMatchSnapshot | null>;
}) {
  const halfW = arena.width / 2;
  const halfH = arena.height / 2;
  const wallHeight = 2.15;
  const wallThick = 0.24;

  const doorMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const doorLightRef = useRef<THREE.PointLight>(null);
  const keyGroupRef = useRef<THREE.Group>(null);
  const trapMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  const gridLines = useMemo(() => {
    const pts: number[] = [];
    for (let x = 0; x <= arena.width; x++) {
      const wx = x - halfW;
      pts.push(wx, 0.015, -halfH, wx, 0.015, halfH);
    }
    for (let z = 0; z <= arena.height; z++) {
      const wz = z - halfH;
      pts.push(-halfW, 0.015, wz, halfW, 0.015, wz);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, [arena.width, arena.height, halfW, halfH]);

  useEffect(() => {
    return () => {
      gridLines.dispose();
    };
  }, [gridLines]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const snap = snapshotRef.current;
    const me = snap?.players.find((p) => p.id === myPlayerId);
    const hasKey = Boolean(me?.hasKey);

    // Door glows GREEN for a player holding their key, RED otherwise!
    if (doorMatRef.current) {
      doorMatRef.current.color.set(hasKey ? "#22D39A" : "#EF4444");
      doorMatRef.current.emissive.set(hasKey ? "#22D39A" : "#EF4444");
      doorMatRef.current.emissiveIntensity = hasKey ? 1.9 : 1.3;
    }
    if (doorLightRef.current) {
      doorLightRef.current.color.set(hasKey ? "#22D39A" : "#EF4444");
    }

    // Per-player floating gold key (only visible while YOU haven't picked it up)
    if (keyGroupRef.current) {
      keyGroupRef.current.visible = !hasKey;
      keyGroupRef.current.position.y = 0.45 + Math.sin(t * 3.2) * 0.09;
      keyGroupRef.current.rotation.y = t * 2.2;
    }

    // Trap pad emissive feedback
    arena.trapPads.forEach((tp, idx) => {
      const mat = trapMatRefs.current[idx];
      const rt = snap?.trapPads.find((item) => item.id === tp.id);
      if (!mat) return;
      if (rt && rt.activeSec > 0) {
        mat.color.set("#F43F5E");
        mat.emissive.set("#F43F5E");
        mat.emissiveIntensity = 2.6;
      } else if (rt && rt.cooldownSec > 0) {
        mat.color.set("#475569");
        mat.emissive.set("#334155");
        mat.emissiveIntensity = 0.25;
      } else {
        const col = tp.boostKind === "laser" ? "#FB7185" : "#F59E0B";
        mat.color.set(col);
        mat.emissive.set(col);
        mat.emissiveIntensity = 1.0 + Math.sin(t * 4 + idx) * 0.25;
      }
    });
  });

  return (
    <group>
      {/* Main Dark Navy Floor Slab */}
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <boxGeometry args={[arena.width + 0.08, 0.36, arena.height + 0.08]} />
        <meshStandardMaterial color="#141A2E" roughness={0.82} metalness={0.18} />
      </mesh>

      {/* Thin Glowing Blue Grid Lines */}
      <lineSegments geometry={gridLines}>
        <lineBasicMaterial color="#253152" transparent opacity={0.9} />
      </lineSegments>

      {/* Two Tall Back Walls (North & West) with Lighter Top Edges — Front Open */}
      <mesh position={[0, wallHeight / 2 - 0.04, -halfH - wallThick / 2]} receiveShadow>
        <boxGeometry args={[arena.width + wallThick * 2, wallHeight, wallThick]} />
        <meshStandardMaterial color="#1C243D" roughness={0.75} metalness={0.22} />
      </mesh>
      <mesh position={[0, wallHeight - 0.02, -halfH - wallThick / 2]}>
        <boxGeometry args={[arena.width + wallThick * 2 + 0.02, 0.06, wallThick + 0.04]} />
        <meshStandardMaterial color="#2E3B61" roughness={0.5} metalness={0.4} />
      </mesh>

      <mesh position={[-halfW - wallThick / 2, wallHeight / 2 - 0.04, 0]} receiveShadow>
        <boxGeometry args={[wallThick, wallHeight, arena.height]} />
        <meshStandardMaterial color="#182038" roughness={0.78} metalness={0.2} />
      </mesh>
      <mesh position={[-halfW - wallThick / 2, wallHeight - 0.02, 0]}>
        <boxGeometry args={[wallThick + 0.04, 0.06, arena.height + 0.02]} />
        <meshStandardMaterial color="#29365A" roughness={0.5} metalness={0.4} />
      </mesh>

      {/* Soft Blue Glow on Left Wall (matching single-player room) */}
      <pointLight position={[-halfW + 0.6, 1.4, 0]} color="#38BDF8" intensity={1.6} distance={7} decay={2} />

      {/* Bevelled Navy Pillars & Crates */}
      {arena.walls.map((w) =>
        w.kind === "crate" ? (
          <group key={w.id} position={[w.x, 0, w.z]}>
            <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
              <boxGeometry args={[w.w, 0.84, w.d]} />
              <meshStandardMaterial color="#232E4D" roughness={0.7} metalness={0.28} />
            </mesh>
            <mesh position={[0, 0.68, 0]}>
              <boxGeometry args={[w.w + 0.04, 0.09, w.d + 0.04]} />
              <meshStandardMaterial color="#33426B" roughness={0.5} metalness={0.45} />
            </mesh>
          </group>
        ) : (
          <group key={w.id} position={[w.x, 0, w.z]}>
            <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
              <boxGeometry args={[w.w * 0.82, 1.9, w.d * 0.82]} />
              <meshStandardMaterial color="#1E2845" roughness={0.72} metalness={0.25} />
            </mesh>
            <mesh position={[0, 1.92, 0]}>
              <boxGeometry args={[w.w, 0.14, w.d]} />
              <meshStandardMaterial color="#32416B" roughness={0.5} metalness={0.4} />
            </mesh>
          </group>
        )
      )}

      {/* 4 Symmetric Spawn Pads */}
      {arena.spawns.map((sp, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[sp.x, 0.02, sp.z]}>
          <ringGeometry args={[0.38, 0.5, 20]} />
          <meshBasicMaterial color="#38BDF8" transparent opacity={0.35} />
        </mesh>
      ))}

      {/* Checkpoints */}
      {arena.checkpoints.map((cp) => (
        <mesh key={cp.id} rotation={[-Math.PI / 2, 0, 0]} position={[cp.x, 0.022, cp.z]}>
          <ringGeometry args={[cp.radius - 0.1, cp.radius, 24]} />
          <meshBasicMaterial color="#10B981" transparent opacity={0.4} />
        </mesh>
      ))}

      {/* Conveyors */}
      {arena.conveyors.map((cv) => (
        <mesh key={cv.id} position={[cv.x, 0.025, cv.z]}>
          <boxGeometry args={[cv.w, 0.04, cv.d]} />
          <meshStandardMaterial color="#1E3A5F" emissive="#0284C7" emissiveIntensity={0.3} roughness={0.5} />
        </mesh>
      ))}

      {/* Orb-Triggered Trap Pads */}
      {arena.trapPads.map((tp, idx) => (
        <group key={tp.id} position={[tp.x, 0.03, tp.z]}>
          <mesh>
            <cylinderGeometry args={[tp.radius, tp.radius * 1.08, 0.06, 20]} />
            <meshStandardMaterial
              ref={(el) => {
                trapMatRefs.current[idx] = el;
              }}
              color="#FB7185"
              emissive="#FB7185"
              emissiveIntensity={1.1}
              toneMapped={false}
            />
          </mesh>
          <Html position={[0, 0.35, 0]} center distanceFactor={16} style={{ pointerEvents: "none" }}>
            <span className="whitespace-nowrap rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
              TRAP
            </span>
          </Html>
        </group>
      ))}

      {/* Shared Exit Door on North/Right Wall (Red when locked for you, Green when you hold Key!) */}
      <group position={[arena.exit.x, 0.92, -halfH + 0.03]}>
        <mesh>
          <boxGeometry args={[1.35, 1.55, 0.14]} />
          <meshStandardMaterial color="#2B3D5E" roughness={0.45} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <boxGeometry args={[1.1, 1.3, 0.08]} />
          <meshStandardMaterial
            ref={doorMatRef}
            color="#EF4444"
            emissive="#EF4444"
            emissiveIntensity={1.4}
            toneMapped={false}
          />
        </mesh>
        <pointLight ref={doorLightRef} position={[0, 0, 0.65]} intensity={2.2} distance={4.8} decay={2} />
      </group>

      {/* Per-Player Floating Gold Key Ring */}
      <group ref={keyGroupRef} position={[arena.keyPos.x, 0.45, arena.keyPos.z]}>
        <mesh position={[-0.14, 0, 0]}>
          <torusGeometry args={[0.14, 0.045, 10, 20]} />
          <meshStandardMaterial color="#FACC15" emissive="#EAB308" emissiveIntensity={1.2} metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0.1, 0, 0]}>
          <boxGeometry args={[0.3, 0.065, 0.05]} />
          <meshStandardMaterial color="#FACC15" emissive="#EAB308" emissiveIntensity={1.2} metalness={0.8} roughness={0.2} />
        </mesh>
        <pointLight color="#FACC15" intensity={2.0} distance={3.8} decay={2} />
      </group>
    </group>
  );
}

function ArenaHazardsLayer({
  arena,
  intensity,
  snapshotRef,
  clockOffsetMsRef,
  matchStartedAtMs,
}: {
  arena: LagstepArena;
  intensity: HazardIntensity;
  snapshotRef: React.MutableRefObject<LagstepMatchSnapshot | null>;
  clockOffsetMsRef: React.MutableRefObject<number>;
  matchStartedAtMs: number | null;
}) {
  const activeBeamRefs = useRef<Array<THREE.Mesh | null>>([]);
  const offDashRefs = useRef<Array<THREE.Group | null>>([]);
  const bladeRefs = useRef<Array<THREE.Group | null>>([]);
  const movingWallRefs = useRef<Array<THREE.Mesh | null>>([]);
  const guardRefs = useRef<Array<THREE.Group | null>>([]);

  useFrame((_, delta) => {
    const snap = snapshotRef.current;
    const t =
      snap?.matchElapsedSec ??
      (matchStartedAtMs
        ? Math.max(0, (Date.now() + clockOffsetMsRef.current - matchStartedAtMs) / 1000)
        : 0);
    const suddenDeath = Boolean(snap?.suddenDeath);
    const laserBoost = Boolean(
      snap?.trapPads.some((tp) => {
        const def = arena.trapPads.find((d) => d.id === tp.id);
        return def?.boostKind === "laser" && tp.activeSec > 0;
      })
    );
    const bladeBoost = Boolean(
      snap?.trapPads.some((tp) => {
        const def = arena.trapPads.find((d) => d.id === tp.id);
        return def?.boostKind === "blade" && tp.activeSec > 0;
      })
    );

    arena.lasers.forEach((l, i) => {
      const seg = computeLaserSegment(l, t, intensity, suddenDeath, laserBoost);
      const beam = activeBeamRefs.current[i];
      const dash = offDashRefs.current[i];
      if (beam) {
        beam.visible = seg.active;
        const mx = (seg.x1 + seg.x2) / 2;
        const mz = (seg.z1 + seg.z2) / 2;
        const len = Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1);
        const angle = Math.atan2(seg.x2 - seg.x1, seg.z2 - seg.z1);
        beam.position.set(mx, 0.48, mz);
        beam.rotation.set(Math.PI / 2, 0, -angle);
        beam.scale.set(1, Math.max(0.1, len), 1);
      }
      if (dash) {
        dash.visible = !seg.active;
      }
    });

    arena.blades.forEach((b, i) => {
      const g = bladeRefs.current[i];
      if (!g) return;
      const pos = computeBladePosition(b, t, intensity, suddenDeath, bladeBoost);
      g.position.set(pos.x, 0.06, pos.z);
      g.rotation.y += Math.min(delta, 0.05) * (bladeBoost ? 13 : 7.5);
    });

    arena.movingWalls.forEach((mw, i) => {
      const m = movingWallRefs.current[i];
      if (!m) return;
      const pos = computeMovingWallPosition(mw, t, intensity, suddenDeath);
      m.position.set(pos.x, 0.72, pos.z);
    });

    arena.guards.forEach((g, i) => {
      const grp = guardRefs.current[i];
      if (!grp) return;
      const pose = computeGuardPose(g, t, intensity, suddenDeath);
      grp.position.set(pose.x, 0.05, pose.z);
      grp.rotation.y = pose.yaw;
    });
  });

  return (
    <>
      {arena.lasers.map((l, i) => {
        const mx = (l.x1 + l.x2) / 2;
        const mz = (l.z1 + l.z2) / 2;
        const len = Math.hypot(l.x2 - l.x1, l.z2 - l.z1);
        const angle = Math.atan2(l.x2 - l.x1, l.z2 - l.z1);
        const dashCount = Math.max(5, Math.floor(len * 2.2));
        return (
          <group key={l.id}>
            {/* Dark Emitter Posts with Glowing Pink Tips */}
            {[
              [l.x1, l.z1],
              [l.x2, l.z2],
            ].map(([px, pz], idx) => (
              <group key={idx} position={[px, 0, pz]}>
                <mesh position={[0, 0.28, 0]}>
                  <cylinderGeometry args={[0.065, 0.08, 0.56, 12]} />
                  <meshStandardMaterial color="#3B4763" roughness={0.5} metalness={0.5} />
                </mesh>
                <mesh position={[0, 0.58, 0]}>
                  <sphereGeometry args={[0.075, 12, 12]} />
                  <meshStandardMaterial color="#FB7185" emissive="#FF3B6B" emissiveIntensity={2.5} toneMapped={false} />
                </mesh>
              </group>
            ))}

            {/* Active Red Beam */}
            <mesh
              ref={(el) => {
                activeBeamRefs.current[i] = el;
              }}
            >
              <cylinderGeometry args={[0.042, 0.042, 1, 10]} />
              <meshStandardMaterial color="#FF4D5E" emissive="#FF2E44" emissiveIntensity={3.6} toneMapped={false} />
            </mesh>

            {/* Dim Dashed Line When Off */}
            <group
              ref={(el) => {
                offDashRefs.current[i] = el;
              }}
              position={[mx, 0.34, mz]}
              rotation={[0, angle, 0]}
            >
              {Array.from({ length: dashCount }).map((_, dIdx) => {
                const frac = (dIdx + 0.5) / dashCount - 0.5;
                return (
                  <mesh key={dIdx} position={[0, 0, frac * len]}>
                    <boxGeometry args={[0.032, 0.02, (len / dashCount) * 0.45]} />
                    <meshBasicMaterial color="#FB7185" transparent opacity={0.35} />
                  </mesh>
                );
              })}
            </group>

            <pointLight position={[mx, 0.65, mz]} color="#FF3B4E" intensity={1.8} distance={4.5} decay={2} />
          </group>
        );
      })}

      {/* Pale Metal Gear-Like Spinning Blades */}
      {arena.blades.map((b, i) => (
        <group
          key={b.id}
          ref={(el) => {
            bladeRefs.current[i] = el;
          }}
        >
          <mesh>
            <cylinderGeometry args={[0.45, 0.45, 0.06, 22]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.82} roughness={0.26} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((tIdx) => {
            const a = (tIdx * Math.PI) / 3;
            return (
              <mesh
                key={tIdx}
                position={[Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46]}
                rotation={[0, -a + 0.35, 0]}
              >
                <boxGeometry args={[0.2, 0.05, 0.09]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.28} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.08, 14]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
        </group>
      ))}

      {/* Moving Sliding Walls */}
      {arena.movingWalls.map((mw, i) => (
        <mesh
          key={mw.id}
          ref={(el) => {
            movingWallRefs.current[i] = el;
          }}
        >
          <boxGeometry args={[mw.w, 1.44, mw.d]} />
          <meshStandardMaterial color="#334155" emissive="#F97316" emissiveIntensity={0.28} roughness={0.5} />
        </mesh>
      ))}

      {/* Patrol Guard Robots */}
      {arena.guards.map((g, i) => (
        <group
          key={g.id}
          ref={(el) => {
            guardRefs.current[i] = el;
          }}
        >
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.28, 0.34, 0.85, 14]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.72, 0.22]}>
            <boxGeometry args={[0.28, 0.1, 0.1]} />
            <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={2.8} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

const MAX_GUIDE_DOTS = 48;
const DISSOLVE_PARTICLES = 12;

function ArenaPlayerActor({
  playerMeta,
  isLocal,
  snapshotRef,
  colorblindMode,
  reducedMotion,
}: {
  playerMeta: LagstepPublicPlayer;
  isLocal: boolean;
  snapshotRef: React.MutableRefObject<LagstepMatchSnapshot | null>;
  colorblindMode: boolean;
  reducedMotion: boolean;
}) {
  const charDef = getCharacterDefinition(playerMeta.characterId);
  const accent = colorblindMode ? charDef.colorblindAccent : charDef.accentColor;

  const rootRef = useRef<THREE.Group>(null);
  const orbRef = useRef<THREE.Group>(null);
  const runnerRef = useRef<THREE.Group>(null);
  const dotsMeshRef = useRef<THREE.InstancedMesh>(null);
  const particlesMeshRef = useRef<THREE.InstancedMesh>(null);
  const spawnPulseRef = useRef<THREE.Mesh>(null);
  const animModeRef = useRef<ChibiAnimMode>("ShyIdle");

  // Client-side orb path history for evenly spaced arc-length dotted guide line
  const orbHistoryRef = useRef<Array<{ x: number; z: number }>>([]);
  const lastEpochRef = useRef<number | null>(null);
  const lastStatusRef = useRef<string>("alive");
  const respawnAnimRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    hitX: number;
    hitZ: number;
    eliminated: boolean;
  }>({ active: false, elapsed: 0, duration: 0.72, hitX: 0, hitZ: 0, eliminated: false });

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particleDirs = useMemo(
    () =>
      Array.from({ length: DISSOLVE_PARTICLES }, (_, i) => {
        const a = (i / DISSOLVE_PARTICLES) * Math.PI * 2;
        return { dx: Math.cos(a), dy: 0.6 + (i % 3) * 0.35, dz: Math.sin(a) };
      }),
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const snap = snapshotRef.current;
    const p = snap?.players.find((sp) => sp.id === playerMeta.playerId);
    if (!p || !rootRef.current) return;

    const anim = respawnAnimRef.current;

    // Detect initial spawn or respawnEpoch bump (NEVER interpolate across a respawn!)
    if (lastEpochRef.current === null) {
      lastEpochRef.current = p.respawnEpoch;
      orbRef.current?.position.set(p.ox, 0.72, p.oz);
      runnerRef.current?.position.set(p.rx, 0.02, p.rz);
      orbHistoryRef.current = [{ x: p.ox, z: p.oz }];
    } else if (p.respawnEpoch !== lastEpochRef.current) {
      const oldRx = runnerRef.current?.position.x ?? p.rx;
      const oldRz = runnerRef.current?.position.z ?? p.rz;
      lastEpochRef.current = p.respawnEpoch;
      // Clear orb history immediately so dotted guide line NEVER streaks across map!
      orbHistoryRef.current = [];
      // Snap hidden actor directly to spawn pad (zero sliding glitch)
      orbRef.current?.position.set(p.ox, 0.72, p.oz);
      runnerRef.current?.position.set(p.rx, 0.02, p.rz);
      anim.active = true;
      anim.elapsed = 0;
      anim.duration = reducedMotion ? 0.25 : 0.78;
      anim.hitX = oldRx;
      anim.hitZ = oldRz;
      anim.eliminated = false;
    } else if (lastStatusRef.current === "alive" && p.status === "eliminated") {
      const oldRx = runnerRef.current?.position.x ?? p.rx;
      const oldRz = runnerRef.current?.position.z ?? p.rz;
      orbHistoryRef.current = [];
      anim.active = true;
      anim.elapsed = 0;
      anim.duration = reducedMotion ? 0.25 : 0.65;
      anim.hitX = oldRx;
      anim.hitZ = oldRz;
      anim.eliminated = true;
    }
    lastStatusRef.current = p.status;

    // Step dissolve particles & spawn ring pulse if respawn/elimination transition active
    let hideDuringFade = false;
    if (anim.active) {
      anim.elapsed += dt;
      const u = Math.min(1, anim.elapsed / anim.duration);
      hideDuringFade = u < 0.55 || anim.eliminated;

      // Burst dissolve particles at old hit position during first 55%
      if (particlesMeshRef.current) {
        const showParticles = u < 0.6;
        particlesMeshRef.current.visible = showParticles;
        if (showParticles) {
          const pu = u / 0.6;
          for (let i = 0; i < DISSOLVE_PARTICLES; i++) {
            const dir = particleDirs[i];
            const spread = pu * 1.15;
            const s = (1 - pu) * 0.11;
            dummy.position.set(
              anim.hitX + dir.dx * spread,
              0.35 + dir.dy * spread - pu * pu * 0.4,
              anim.hitZ + dir.dz * spread
            );
            dummy.scale.setScalar(Math.max(0.001, s));
            dummy.updateMatrix();
            particlesMeshRef.current.setMatrixAt(i, dummy.matrix);
          }
          particlesMeshRef.current.instanceMatrix.needsUpdate = true;
        }
      }

      // Expanding ring pulse on spawn pad during re-materialization (55%..100%)
      if (spawnPulseRef.current) {
        const showPulse = !anim.eliminated && u >= 0.52;
        spawnPulseRef.current.visible = showPulse;
        if (showPulse) {
          const ru = (u - 0.52) / 0.48;
          spawnPulseRef.current.position.set(p.rx, 0.04, p.rz);
          const scale = 0.4 + ru * 1.35;
          spawnPulseRef.current.scale.set(scale, scale, 1);
        }
      }

      if (u >= 1) {
        anim.active = false;
        if (particlesMeshRef.current) particlesMeshRef.current.visible = false;
        if (spawnPulseRef.current) spawnPulseRef.current.visible = false;
      }
    } else {
      if (particlesMeshRef.current) particlesMeshRef.current.visible = false;
      if (spawnPulseRef.current) spawnPulseRef.current.visible = false;
    }

    if (p.status === "eliminated" && !anim.active) {
      rootRef.current.visible = false;
      return;
    }
    rootRef.current.visible = true;

    // Smooth interpolation (only when NOT hidden in respawn fade)
    const lerp = Math.min(1, dt * 15);
    animModeRef.current = p.anim === "Idle" ? "ShyIdle" : p.anim;

    if (!hideDuringFade) {
      if (orbRef.current) {
        orbRef.current.position.x = THREE.MathUtils.lerp(orbRef.current.position.x, p.ox, lerp);
        orbRef.current.position.z = THREE.MathUtils.lerp(orbRef.current.position.z, p.oz, lerp);
      }
      if (runnerRef.current) {
        runnerRef.current.position.x = THREE.MathUtils.lerp(runnerRef.current.position.x, p.rx, lerp);
        runnerRef.current.position.z = THREE.MathUtils.lerp(runnerRef.current.position.z, p.rz, lerp);
        runnerRef.current.rotation.y = p.ryaw;
      }

      // Record orb point if moved >= 0.08m
      const hist = orbHistoryRef.current;
      const lastPt = hist[hist.length - 1];
      if (!lastPt || Math.hypot(p.ox - lastPt.x, p.oz - lastPt.z) >= 0.08) {
        hist.push({ x: p.ox, z: p.oz });
        if (hist.length > 90) hist.shift();
      }
    }

    // Invulnerability blink (eases out smoothly)
    const blinkFreq = p.invulnSec > 0.6 ? 14 : 8;
    const blinkHide =
      p.invulnSec > 0 && Math.floor(state.clock.elapsedTime * blinkFreq) % 2 === 0;

    if (orbRef.current) orbRef.current.visible = !hideDuringFade && p.status !== "eliminated";
    if (runnerRef.current) {
      runnerRef.current.visible = !hideDuringFade && !blinkHide && p.status !== "eliminated";
    }

    // ALWAYS-DOTTED ARC-LENGTH GUIDE LINE (single InstancedMesh, never solid!)
    if (dotsMeshRef.current) {
      if (hideDuringFade || p.status === "eliminated") {
        dotsMeshRef.current.count = 0;
      } else {
        const ox = orbRef.current?.position.x ?? p.ox;
        const oz = orbRef.current?.position.z ?? p.oz;
        const rx = runnerRef.current?.position.x ?? p.rx;
        const rz = runnerRef.current?.position.z ?? p.rz;

        // Build polyline from Orb -> recorded history -> Runner
        const poly: Array<{ x: number; z: number }> = [{ x: ox, z: oz }];
        const hist = orbHistoryRef.current;
        for (let i = hist.length - 1; i >= 0; i--) {
          const pt = hist[i];
          if (Math.hypot(pt.x - rx, pt.z - rz) < 0.28) break;
          poly.push(pt);
        }
        poly.push({ x: rx, z: rz });

        const flowOffset = reducedMotion ? 0 : state.clock.elapsedTime * 0.75;
        const dots = sampleArcLengthDots(poly, 0.36, flowOffset, MAX_GUIDE_DOTS);
        dotsMeshRef.current.count = dots.length;
        for (let i = 0; i < dots.length; i++) {
          const d = dots[i];
          // Gently taper dot size toward the runner
          const radius = 0.072 * (1 - d.progress * 0.45);
          dummy.position.set(d.x, 0.1 + (1 - d.progress) * 0.14, d.z);
          dummy.scale.set(radius, radius * 0.6, radius);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          dotsMeshRef.current.setMatrixAt(i, dummy.matrix);
        }
        dotsMeshRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  const shapeSymbol =
    charDef.shapeIcon === "diamond"
      ? "◆"
      : charDef.shapeIcon === "snowflake"
        ? "❄"
        : charDef.shapeIcon === "triangle"
          ? "▲"
          : charDef.shapeIcon === "bolt"
            ? "⚡"
            : "☾";

  return (
    <group ref={rootRef}>
      {/* Always-Dotted Arc-Length Guide Line (1 InstancedMesh per player) */}
      <instancedMesh ref={dotsMeshRef} args={[undefined, undefined, MAX_GUIDE_DOTS]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color={accent} transparent opacity={0.88} />
      </instancedMesh>

      {/* Dissolve Burst Particles on Hit / Elimination */}
      <instancedMesh ref={particlesMeshRef} args={[undefined, undefined, DISSOLVE_PARTICLES]} visible={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#FB7185" />
      </instancedMesh>

      {/* Spawn Pad Re-Materialization Ring Pulse */}
      <mesh ref={spawnPulseRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.45, 0.58, 28]} />
        <meshBasicMaterial color={accent} transparent opacity={0.85} />
      </mesh>

      {/* Player's Accent-Colored Orb */}
      <group ref={orbRef} position={[0, 0.72, 0]}>
        <mesh>
          <sphereGeometry args={[0.24, 18, 18]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2.1} toneMapped={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.68, 0]}>
          <ringGeometry args={[0.36, 0.44, 24]} />
          <meshBasicMaterial color={accent} transparent opacity={0.65} />
        </mesh>
      </group>

      {/* Player's Chibi Runner standing on glowing ring */}
      <group ref={runnerRef} position={[0, 0.02, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[0.34, 0.44, 24]} />
          <meshBasicMaterial color={isLocal ? "#32D9F5" : accent} transparent opacity={0.85} />
        </mesh>
        <CharacterModel characterDef={charDef} animModeRef={animModeRef} scale={0.74} />
        <Html position={[0, 1.48, 0]} center distanceFactor={16} style={{ pointerEvents: "none" }}>
          <div
            className="flex items-center gap-1 whitespace-nowrap rounded-full border bg-[#0B0F1A]/85 px-2 py-0.5 text-[10px] font-bold shadow"
            style={{ borderColor: isLocal ? "#F97316" : accent, color: isLocal ? "#FB923C" : "#FFFFFF" }}
          >
            <span style={{ color: accent }}>{shapeSymbol}</span>
            <span>{isLocal ? "You" : playerMeta.nickname}</span>
          </div>
        </Html>
      </group>
    </group>
  );
}

function ArenaIsometricCamera({
  arena,
  spectatePlayerId,
  snapshotRef,
  zoomOutMap,
  reducedMotion,
}: {
  arena: LagstepArena;
  spectatePlayerId: string | null;
  snapshotRef: React.MutableRefObject<LagstepMatchSnapshot | null>;
  zoomOutMap: boolean;
  reducedMotion: boolean;
}) {
  const { camera, size } = useThree();
  const focusRef = useRef(new THREE.Vector3(0, 0.25, 0));

  useFrame((_, delta) => {
    const aspect = size.width / Math.max(1, size.height);
    const portraitBoost = aspect < 1 ? 1 / Math.max(0.58, aspect) : 1;
    const span = Math.max(arena.width, arena.height);
    const lerp = reducedMotion ? 1 : Math.min(1, delta * 6);

    const spec = spectatePlayerId
      ? snapshotRef.current?.players.find((p) => p.id === spectatePlayerId && p.status === "alive")
      : null;

    if (spec && !zoomOutMap) {
      focusRef.current.lerp(new THREE.Vector3(spec.rx, 0.3, spec.rz), lerp);
      camera.position.lerp(new THREE.Vector3(spec.rx + 8.5, 9.5, spec.rz + 8.5), lerp);
      camera.lookAt(focusRef.current);
      return;
    }

    // Frame the ENTIRE single-mode-style arena cleanly in one isometric shot!
    const zoomMult = zoomOutMap ? 1.25 : 1.0;
    const dist = (span * 1.15 + 1.8) * Math.min(1.48, portraitBoost) * zoomMult;
    focusRef.current.lerp(new THREE.Vector3(0, 0.25, 0), lerp);
    camera.position.lerp(new THREE.Vector3(dist, dist * 1.02, dist), lerp);
    camera.lookAt(focusRef.current);
  });

  return null;
}

export function BigRoomScene(props: BigRoomSceneProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ position: [14, 14.5, 14], fov: 33, near: 0.1, far: 120 }}
      className="h-full w-full touch-none select-none"
    >
      <color attach="background" args={["#0B0F1A"]} />
      <fog attach="fog" args={["#0B0F1A", 26, 65]} />

      <ambientLight intensity={0.64} color="#8BA6D9" />
      <directionalLight position={[8, 15, 7]} intensity={1.55} color="#DCEBFF" />
      <directionalLight position={[-7, 6, -7]} intensity={0.55} color="#94A3B8" />

      <ArenaIsometricCamera
        arena={props.arena}
        spectatePlayerId={props.spectatePlayerId}
        snapshotRef={props.snapshotRef}
        zoomOutMap={props.zoomOutMap}
        reducedMotion={props.reducedMotion}
      />

      <SingleModeStyleArenaShell
        arena={props.arena}
        myPlayerId={props.myPlayerId}
        snapshotRef={props.snapshotRef}
      />
      <ArenaHazardsLayer
        arena={props.arena}
        intensity={props.intensity}
        snapshotRef={props.snapshotRef}
        clockOffsetMsRef={props.clockOffsetMsRef}
        matchStartedAtMs={props.matchStartedAtMs}
      />

      {props.playersMeta.map((pm) => (
        <ArenaPlayerActor
          key={pm.playerId}
          playerMeta={pm}
          isLocal={pm.playerId === props.myPlayerId}
          snapshotRef={props.snapshotRef}
          colorblindMode={props.colorblindMode}
          reducedMotion={props.reducedMotion}
        />
      ))}
    </Canvas>
  );
}
