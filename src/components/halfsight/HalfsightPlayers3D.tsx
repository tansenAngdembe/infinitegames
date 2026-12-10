"use client";

/**
 * Renders the local 3D explorer, interpolated remote multiplayer players,
 * Co-op glowing rope chains between consecutive players, and world-space 3D pings.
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

const PING_META: Record<PingKind, { label: string; color: string }> = {
  go: { label: "GO", color: "#34D399" },
  wait: { label: "WAIT", color: "#FBBF24" },
  danger: { label: "DANGER", color: "#EF4444" },
  wall: { label: "WALL", color: "#38BDF8" },
  look: { label: "LOOK", color: "#A78BFA" },
  safe: { label: "SAFE", color: "#22C55E" },
};

function getSuitColors(lens: LensType, isLocal: boolean) {
  if (lens === "omniscient") {
    return { body: "#E9D5FF", visor: "#C084FC", glow: "#A855F7" };
  }
  if (lens === "oracle") {
    return { body: "#FECACA", visor: "#EF4444", glow: "#F97316" };
  }
  return {
    body: isLocal ? "#E0F2FE" : "#BAE6FD",
    visor: "#0EA5E9",
    glow: "#38BDF8",
  };
}

interface LocalExplorerProps {
  simRef: React.MutableRefObject<PlayerSimState>;
  lens: LensType;
  firstPerson: boolean;
}

export function LocalExplorer3D({ simRef, lens, firstPerson }: LocalExplorerProps) {
  const groupRef = useRef<THREE.Group>(null);
  const colors = getSuitColors(lens, true);

  useFrame((state) => {
    const g = groupRef.current;
    if (!g) return;
    const p = simRef.current;
    const speed = Math.hypot(p.vx, p.vz);
    const bob = p.grounded && speed > 0.4 ? Math.abs(Math.sin(state.clock.elapsedTime * 11)) * 0.08 : 0;
    g.position.set(p.x, p.y + bob, p.z);
    g.rotation.y = p.yaw;
  });

  if (firstPerson) return null;

  return (
    <group ref={groupRef}>
      {/* Ground ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.38, 0.54, 20]} />
        <meshBasicMaterial color={colors.glow} side={THREE.DoubleSide} />
      </mesh>
      {/* Body */}
      <mesh position={[0, 0.52, 0]} castShadow>
        <capsuleGeometry args={[0.26, 0.36, 8, 12]} />
        <meshStandardMaterial color={colors.body} roughness={0.35} metalness={0.15} />
      </mesh>
      {/* Helmet */}
      <mesh position={[0, 1.06, 0]} castShadow>
        <sphereGeometry args={[0.31, 14, 14]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.25} metalness={0.2} />
      </mesh>
      {/* Glowing Visor */}
      <mesh position={[0, 1.06, 0.24]}>
        <boxGeometry args={[0.36, 0.16, 0.14]} />
        <meshStandardMaterial
          color={colors.visor}
          emissive={colors.glow}
          emissiveIntensity={1.4}
          toneMapped={false}
        />
      </mesh>
      {/* Backpack */}
      <mesh position={[0, 0.62, -0.26]}>
        <boxGeometry args={[0.32, 0.36, 0.16]} />
        <meshStandardMaterial color={colors.visor} roughness={0.4} />
      </mesh>
    </group>
  );
}

interface RemotePlayers3DProps {
  players: MpPlayerState[];
  localPlayerId: string | null;
  ropeEnabled: boolean;
  localSimRef: React.MutableRefObject<PlayerSimState>;
}

export function RemotePlayers3D({
  players,
  localPlayerId,
  ropeEnabled,
  localSimRef,
}: RemotePlayers3DProps) {
  const remoteRefs = useRef<Record<string, THREE.Group | null>>({});
  const interpPosRef = useRef<Record<string, { x: number; y: number; z: number; yaw: number }>>({});

  useFrame((_, delta) => {
    const blend = Math.min(1, delta * 14);
    for (const p of players) {
      if (p.playerId === localPlayerId || p.spectator) continue;
      let cur = interpPosRef.current[p.playerId];
      if (!cur) {
        cur = { x: p.x, y: p.y, z: p.z, yaw: p.yaw };
        interpPosRef.current[p.playerId] = cur;
      } else {
        cur.x += (p.x - cur.x) * blend;
        cur.y += (p.y - cur.y) * blend;
        cur.z += (p.z - cur.z) * blend;
        cur.yaw = p.yaw;
      }
      const g = remoteRefs.current[p.playerId];
      if (g) {
        g.position.set(cur.x, cur.y, cur.z);
        g.rotation.y = cur.yaw;
      }
    }
  });

  const activePlayers = players.filter((p) => !p.spectator && p.alive);

  return (
    <group>
      {players
        .filter((p) => p.playerId !== localPlayerId && !p.spectator)
        .map((p) => {
          const colors = getSuitColors(p.lens, false);
          return (
            <group
              key={p.playerId}
              ref={(el) => {
                remoteRefs.current[p.playerId] = el;
              }}
              position={[p.x, p.y, p.z]}
              visible={p.alive}
            >
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                <ringGeometry args={[0.36, 0.5, 18]} />
                <meshBasicMaterial color={colors.glow} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, 0.52, 0]}>
                <capsuleGeometry args={[0.25, 0.35, 8, 12]} />
                <meshStandardMaterial color={colors.body} roughness={0.35} />
              </mesh>
              <mesh position={[0, 1.05, 0]}>
                <sphereGeometry args={[0.3, 12, 12]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.25} />
              </mesh>
              <mesh position={[0, 1.05, 0.23]}>
                <boxGeometry args={[0.34, 0.15, 0.14]} />
                <meshStandardMaterial
                  color={colors.visor}
                  emissive={colors.glow}
                  emissiveIntensity={1.3}
                  toneMapped={false}
                />
              </mesh>
              <Html position={[0, 1.65, 0]} center distanceFactor={14}>
                <div className="pointer-events-none whitespace-nowrap rounded-full border border-white/20 bg-slate-950/85 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                  {p.nickname}{" "}
                  <span className="text-[9px] opacity-80">
                    ({p.role.toUpperCase()})
                  </span>
                </div>
              </Html>
            </group>
          );
        })}

      {/* Co-op Rope visual tether between consecutive active players */}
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
  const segsPerPair = 6;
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

      for (let s = 0; s < segsPerPair; s++) {
        const mesh = segRefs.current[idx++];
        if (!mesh) continue;
        const f = (s + 0.5) / segsPerPair;
        const sag = Math.sin(f * Math.PI) * 0.22;
        mesh.position.set(
          pa.x + (pb.x - pa.x) * f,
          Math.max(0.12, 0.55 + (pa.y + (pb.y - pa.y) * f) - sag),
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
          <sphereGeometry args={[0.09, 8, 8]} />
          <meshStandardMaterial
            color="#FDE047"
            emissive="#F59E0B"
            emissiveIntensity={1.1}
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
              <ringGeometry args={[0.35, 0.58, 20]} />
              <meshBasicMaterial color={meta.color} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.9, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 1.8, 8]} />
              <meshBasicMaterial color={meta.color} transparent opacity={0.7} />
            </mesh>
            <Html position={[0, 2.05, 0]} center distanceFactor={14}>
              <div
                className="pointer-events-none whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-lg"
                style={{
                  borderColor: meta.color,
                  backgroundColor: "rgba(11, 16, 32, 0.92)",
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
