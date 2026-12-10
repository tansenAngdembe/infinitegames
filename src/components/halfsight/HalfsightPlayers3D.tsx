"use client";

/**
 * Renders the articulated local Explorer, velocity-animated remote multiplayer
 * Explorers, metallic glowing Co-op physics rope links, and holographic 3D pings.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import type {
  LensType,
  MpPlayerState,
  PingKind,
  PlayerSimState,
  WorldPing,
} from "@/lib/halfsight/core";
import {
  HalfsightCharacter3D,
  type CharacterAnimInput,
} from "./HalfsightCharacter3D";

const PING_META: Record<PingKind, { label: string; color: string }> = {
  go: { label: "GO", color: "#34D399" },
  wait: { label: "WAIT", color: "#FBBF24" },
  danger: { label: "DANGER", color: "#EF4444" },
  wall: { label: "WALL", color: "#38BDF8" },
  look: { label: "LOOK", color: "#A78BFA" },
  safe: { label: "SAFE", color: "#22C55E" },
};

interface LocalExplorerProps {
  simRef: React.MutableRefObject<PlayerSimState>;
  lens: LensType;
  firstPerson: boolean;
  swapGestureRef: React.MutableRefObject<number>;
  pingGestureRef: React.MutableRefObject<number>;
  cameraYawRef: React.MutableRefObject<number>;
  castShadow: boolean;
}

export function LocalExplorer3D({
  simRef,
  lens,
  firstPerson,
  swapGestureRef,
  pingGestureRef,
  cameraYawRef,
  castShadow,
}: LocalExplorerProps) {
  const groupRef = useRef<THREE.Group>(null);
  const animRef = useRef<CharacterAnimInput>({
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    alive: true,
    swapGestureTimer: 0,
    pingGestureTimer: 0,
    headLookYaw: 0,
    ropeStrain: 0,
  });

  useFrame((_, delta) => {
    const p = simRef.current;
    if (groupRef.current) {
      groupRef.current.position.set(p.x, p.y, p.z);
      groupRef.current.rotation.y = p.yaw;
    }

    swapGestureRef.current = Math.max(0, swapGestureRef.current - delta);
    pingGestureRef.current = Math.max(0, pingGestureRef.current - delta);

    animRef.current.vx = p.vx;
    animRef.current.vy = p.vy;
    animRef.current.vz = p.vz;
    animRef.current.grounded = p.grounded;
    animRef.current.alive = true;
    animRef.current.swapGestureTimer = swapGestureRef.current;
    animRef.current.pingGestureTimer = pingGestureRef.current;
    animRef.current.headLookYaw = (cameraYawRef.current - p.yaw) * 0.25;
  });

  if (firstPerson) return null;

  return (
    <group ref={groupRef}>
      <HalfsightCharacter3D
        lens={lens}
        isLocal
        animRef={animRef}
        castShadow={castShadow}
      />
    </group>
  );
}

interface RemotePlayerNodeProps {
  player: MpPlayerState;
  interpMapRef: React.MutableRefObject<
    Record<string, { x: number; y: number; z: number; yaw: number }>
  >;
  castShadow: boolean;
}

function RemotePlayerNode({
  player,
  interpMapRef,
  castShadow,
}: RemotePlayerNodeProps) {
  const groupRef = useRef<THREE.Group>(null);
  const animRef = useRef<CharacterAnimInput>({
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    alive: true,
    swapGestureTimer: 0,
    pingGestureTimer: 0,
    headLookYaw: 0,
    ropeStrain: 0,
  });

  useFrame((_, delta) => {
    const blend = Math.min(1, delta * 14);
    let cur = interpMapRef.current[player.playerId];
    if (!cur) {
      cur = { x: player.x, y: player.y, z: player.z, yaw: player.yaw };
      interpMapRef.current[player.playerId] = cur;
    } else {
      cur.x += (player.x - cur.x) * blend;
      cur.y += (player.y - cur.y) * blend;
      cur.z += (player.z - cur.z) * blend;
      cur.yaw = player.yaw;
    }

    if (groupRef.current) {
      groupRef.current.position.set(cur.x, cur.y, cur.z);
      groupRef.current.rotation.y = cur.yaw;
    }

    // Derive remote character animation purely from synced velocity & alive flags!
    animRef.current.vx = player.vx;
    animRef.current.vy = 0;
    animRef.current.vz = player.vz;
    animRef.current.grounded = player.y <= 0.08;
    animRef.current.alive = player.alive;
  });

  return (
    <group ref={groupRef} position={[player.x, player.y, player.z]}>
      <HalfsightCharacter3D
        lens={player.lens}
        isLocal={false}
        animRef={animRef}
        castShadow={castShadow}
      />
      <Html position={[0, 1.85, 0]} center distanceFactor={14}>
        <div className="pointer-events-none whitespace-nowrap rounded-full border border-white/20 bg-slate-950/88 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-lg backdrop-blur-xs">
          {player.nickname}{" "}
          <span className="text-[9px] text-sky-300">
            ({player.role.toUpperCase()})
          </span>
        </div>
      </Html>
    </group>
  );
}

interface RemotePlayers3DProps {
  players: MpPlayerState[];
  localPlayerId: string | null;
  ropeEnabled: boolean;
  localSimRef: React.MutableRefObject<PlayerSimState>;
  castShadow: boolean;
}

export function RemotePlayers3D({
  players,
  localPlayerId,
  ropeEnabled,
  localSimRef,
  castShadow,
}: RemotePlayers3DProps) {
  const interpPosRef = useRef<
    Record<string, { x: number; y: number; z: number; yaw: number }>
  >({});

  const activePlayers = players.filter((p) => !p.spectator && p.alive);

  return (
    <group>
      {players
        .filter((p) => p.playerId !== localPlayerId && !p.spectator)
        .map((p) => (
          <RemotePlayerNode
            key={p.playerId}
            player={p}
            interpMapRef={interpPosRef}
            castShadow={castShadow}
          />
        ))}

      {ropeEnabled && activePlayers.length >= 2 && (
        <CoopRopeVisuals
          players={activePlayers}
          localPlayerId={localPlayerId}
          localSimRef={localSimRef}
          interpPosRef={interpPosRef}
        />
      )}
    </group>
  );
}

function CoopRopeVisuals({
  players,
  localPlayerId,
  localSimRef,
  interpPosRef,
}: {
  players: MpPlayerState[];
  localPlayerId: string | null;
  localSimRef: React.MutableRefObject<PlayerSimState>;
  interpPosRef: React.MutableRefObject<
    Record<string, { x: number; y: number; z: number; yaw: number }>
  >;
}) {
  const segRefs = useRef<Array<THREE.Mesh | null>>([]);
  const pairCount = Math.max(0, players.length - 1);
  const segsPerPair = 8;
  const totalSegs = pairCount * segsPerPair;
  const indices = useMemo(
    () => Array.from({ length: totalSegs }, (_, i) => i),
    [totalSegs]
  );

  useFrame(() => {
    let idx = 0;
    for (let i = 0; i < players.length - 1; i++) {
      const a = players[i]!;
      const b = players[i + 1]!;
      const pa =
        a.playerId === localPlayerId
          ? localSimRef.current
          : interpPosRef.current[a.playerId] ?? a;
      const pb =
        b.playerId === localPlayerId
          ? localSimRef.current
          : interpPosRef.current[b.playerId] ?? b;

      const dist = Math.hypot(pb.x - pa.x, pb.z - pa.z);
      const sagAmount = Math.max(0.04, 0.32 - dist * 0.045);

      for (let s = 0; s < segsPerPair; s++) {
        const mesh = segRefs.current[idx++];
        if (!mesh) continue;
        const f = (s + 0.5) / segsPerPair;
        const sag = Math.sin(f * Math.PI) * sagAmount;
        mesh.position.set(
          pa.x + (pb.x - pa.x) * f,
          Math.max(0.14, 0.72 + (pa.y + (pb.y - pa.y) * f) - sag),
          pa.z + (pb.z - pa.z) * f
        );
      }
    }
  });

  return (
    <group>
      {indices.map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            segRefs.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshStandardMaterial
            color="#FDE047"
            emissive="#F59E0B"
            emissiveIntensity={1.3}
            metalness={0.75}
            roughness={0.2}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}

export function WorldPings3D({ pings }: { pings: WorldPing[] }) {
  return (
    <group>
      {pings.map((ping) => {
        const meta = PING_META[ping.kind] ?? PING_META.look;
        return (
          <group key={ping.id} position={[ping.x, 0.08, ping.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.38, 0.62, 24]} />
              <meshBasicMaterial color={meta.color} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 1.0, 0]}>
              <cylinderGeometry args={[0.045, 0.045, 2.0, 10]} />
              <meshBasicMaterial color={meta.color} transparent opacity={0.72} />
            </mesh>
            <mesh position={[0, 2.05, 0]}>
              <octahedronGeometry args={[0.16, 0]} />
              <meshStandardMaterial
                color={meta.color}
                emissive={meta.color}
                emissiveIntensity={1.6}
                toneMapped={false}
              />
            </mesh>
            <Html position={[0, 2.4, 0]} center distanceFactor={14}>
              <div
                className="pointer-events-none whitespace-nowrap rounded-lg border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-xl backdrop-blur-xs"
                style={{
                  borderColor: meta.color,
                  backgroundColor: "rgba(8, 13, 28, 0.92)",
                  boxShadow: `0 0 12px ${meta.color}55`,
                }}
              >
                {meta.label} · {ping.playerName}
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
