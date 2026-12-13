"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { BOARD_EDGES, BOARD_NODES, hasDiagonalLines, nodeToRowCol } from "@/lib/baghchal/board";
import type { BaghChalMove, BaghChalState } from "@/lib/baghchal/engine";
import type { BaghChalLevelDef } from "@/lib/baghchal/levels";
import type { PieceMoveCommand } from "@/lib/baghchal/animation";
import { TigerModel3D } from "./TigerModel3D";
import { GoatModel3D } from "./GoatModel3D";
import { CaptureParticles3D, type CaptureBurstEvent } from "./CaptureParticles3D";

const CELL_SPACING = 1.25;
const BOARD_SPAN = CELL_SPACING * 4; // 5.0 units between corners

export function nodeToWorld(node: number): [number, number] {
  const { row, col } = nodeToRowCol(node);
  return [(col - 2) * CELL_SPACING, (row - 2) * CELL_SPACING];
}

function createNepaliWoodTexture(woodColor: string, borderColor: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = woodColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle carved walnut/teak wood grain lines
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? "rgba(0,0,0,0.065)" : "rgba(255,235,200,0.035)";
    ctx.fillRect(0, y, 512, 2);
  }

  // Engraved Nepali geometric double border motif
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, 476, 476);
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 448, 448);

  // Corner mandala diamond flourishes
  for (const [cx, cy] of [
    [25, 25],
    [487, 25],
    [25, 487],
    [487, 487],
  ]) {
    ctx.fillStyle = borderColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface PieceTracker {
  uid: string;
  kind: "T" | "G";
  node: number;
  moveCommand: PieceMoveCommand | null;
  skipSpawnPop?: boolean;
}

interface CapturedGoatGhost {
  uid: string;
  node: number;
  moveId: number;
}

/**
 * Tracks persistent UIDs for the 4 Tigers and up to 20 Goats across authoritative moves:
 * - Normal moves emit a 'walk' PieceMoveCommand (both Goats and Tigers WALK smoothly, never teleport or jump).
 * - Captures emit a 'capture' PieceMoveCommand for the Tiger and keep the captured Goat
 *   mounted in `capturedGoats` solely for its 0.78s impact-fall animation before permanent removal.
 */
function useTrackedPieces(state: BaghChalState): {
  activePieces: PieceTracker[];
  capturedGoats: CapturedGoatGhost[];
  markCapturedDisposed: (moveId: number) => void;
} {
  const prevPiecesRef = useRef<PieceTracker[]>([]);
  const prevMoveCountRef = useRef<number>(-1);
  const capturedGhostsRef = useRef<CapturedGoatGhost[]>([]);
  const disposedMoveIdsRef = useRef<Set<number>>(new Set());
  const [, forceGhostCleanupTick] = useState(0);

  const markCapturedDisposed = useCallback((moveId: number) => {
    disposedMoveIdsRef.current.add(moveId);
    capturedGhostsRef.current = capturedGhostsRef.current.filter((g) => g.moveId !== moveId);
    forceGhostCleanupTick((n) => n + 1);
  }, []);

  const tracked = useMemo(() => {
    // Case A: Fresh match or board reset
    if (state.moveCount === 0 || prevPiecesRef.current.length === 0) {
      const fresh: PieceTracker[] = [];
      let tIdx = 1;
      let gIdx = 1;
      state.board.forEach((cell, node) => {
        if (cell === "T") {
          fresh.push({ uid: `T_${tIdx++}`, kind: "T", node, moveCommand: null });
        } else if (cell === "G") {
          fresh.push({
            uid: `G_${gIdx++}`,
            kind: "G",
            node,
            moveCommand: null,
            skipSpawnPop: true,
          });
        }
      });
      prevPiecesRef.current = fresh;
      prevMoveCountRef.current = state.moveCount;
      capturedGhostsRef.current = [];
      disposedMoveIdsRef.current.clear();
      return {
        activePieces: fresh,
        capturedGoats: [],
      };
    }

    // Case B: Re-render at the exact same moveCount -> preserve current trackers & active moveCommands
    if (state.moveCount === prevMoveCountRef.current) {
      return {
        activePieces: prevPiecesRef.current,
        capturedGoats: capturedGhostsRef.current.filter(
          (g) => !disposedMoveIdsRef.current.has(g.moveId)
        ),
      };
    }

    // Case C: Sequential single validated ply (Solo or Online Multiplayer move sync)
    const isSequentialStep = state.moveCount === prevMoveCountRef.current + 1;
    const lm = state.lastMove;
    const nextPieces = prevPiecesRef.current.map((p) => ({ ...p }));

    if (isSequentialStep && lm) {
      if (lm.type === "place") {
        if (!nextPieces.some((p) => p.node === lm.to)) {
          nextPieces.push({
            uid: `G_p${state.moveCount}_${lm.to}`,
            kind: "G",
            node: lm.to,
            moveCommand: null,
            skipSpawnPop: false,
          });
        }
      } else if (lm.type === "move") {
        const mover = nextPieces.find((p) => p.node === lm.from);
        if (mover) {
          const [fromX, fromZ] = nodeToWorld(lm.from);
          const [toX, toZ] = nodeToWorld(lm.to);
          mover.node = lm.to;
          mover.moveCommand = {
            moveId: state.moveCount,
            type: "walk",
            fromX,
            fromZ,
            toX,
            toZ,
          };
        }
      } else if (lm.type === "capture") {
        const capIdx = nextPieces.findIndex((p) => p.node === lm.over && p.kind === "G");
        if (capIdx !== -1) {
          const [capturedGoat] = nextPieces.splice(capIdx, 1);
          if (!disposedMoveIdsRef.current.has(state.moveCount)) {
            capturedGhostsRef.current = [
              ...capturedGhostsRef.current.filter((g) => g.moveId !== state.moveCount),
              {
                uid: capturedGoat.uid,
                node: lm.over,
                moveId: state.moveCount,
              },
            ];
          }
        }
        const mover = nextPieces.find((p) => p.node === lm.from && p.kind === "T");
        if (mover) {
          const [fromX, fromZ] = nodeToWorld(lm.from);
          const [overX, overZ] = nodeToWorld(lm.over);
          const [toX, toZ] = nodeToWorld(lm.to);
          mover.node = lm.to;
          mover.moveCommand = {
            moveId: state.moveCount,
            type: "capture",
            fromX,
            fromZ,
            toX,
            toZ,
            overX,
            overZ,
          };
        }
      }
    }

    // Verify logical board consistency (handles Undo or mid-match online Reconnect cleanly)
    const matchesBoard = (() => {
      const check: Array<"T" | "G" | null> = Array(BOARD_NODES).fill(null);
      for (const p of nextPieces) check[p.node] = p.kind;
      return check.every((c, idx) => c === state.board[idx]);
    })();

    if (!matchesBoard) {
      const rebuilt: PieceTracker[] = [];
      let tIdx = 1;
      let gIdx = 1;
      state.board.forEach((cell, node) => {
        if (cell === "T") {
          rebuilt.push({ uid: `T_${tIdx++}`, kind: "T", node, moveCommand: null });
        } else if (cell === "G") {
          rebuilt.push({
            uid: `G_sync${state.moveCount}_${gIdx++}`,
            kind: "G",
            node,
            moveCommand: null,
            skipSpawnPop: true,
          });
        }
      });
      prevPiecesRef.current = rebuilt;
      prevMoveCountRef.current = state.moveCount;
      capturedGhostsRef.current = [];
      return {
        activePieces: rebuilt,
        capturedGoats: [],
      };
    }

    prevPiecesRef.current = nextPieces;
    prevMoveCountRef.current = state.moveCount;
    return {
      activePieces: nextPieces,
      capturedGoats: capturedGhostsRef.current.filter(
        (g) => !disposedMoveIdsRef.current.has(g.moveId)
      ),
    };
  }, [state]);

  return {
    activePieces: tracked.activePieces,
    capturedGoats: tracked.capturedGoats.filter(
      (g) => !disposedMoveIdsRef.current.has(g.moveId)
    ),
    markCapturedDisposed,
  };
}

function CameraController({
  topDown,
  resetSignal,
}: {
  topDown: boolean;
  resetSignal: number;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  useEffect(() => {
    if (topDown) {
      camera.position.set(0, 9.2, 0.01);
    } else {
      camera.position.set(0, 6.6, 6.2);
    }
    controlsRef.current?.target.set(0, 0, 0);
    controlsRef.current?.update();
  }, [camera, topDown, resetSignal]);

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={5.2}
      maxDistance={12.5}
      maxPolarAngle={Math.PI / 2.25}
      rotateSpeed={0.65}
    />
  );
}

function PulsingHighlightRing({
  x,
  z,
  color,
  inner = 0.22,
  outer = 0.34,
}: {
  x: number;
  z: number;
  color: string;
  inner?: number;
  outer?: number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    if (!ref.current) return;
    const sc = 1 + Math.sin(s.clock.elapsedTime * 5.5) * 0.08;
    ref.current.scale.set(sc, sc, 1);
  });

  return (
    <mesh ref={ref} position={[x, 0.022, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[inner, outer, 28]} />
      <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
    </mesh>
  );
}

export interface BaghChalSceneProps {
  state: BaghChalState;
  theme: BaghChalLevelDef;
  selectedNode: number | null;
  legalTargetMoves: BaghChalMove[];
  quality: "low" | "medium" | "high";
  topDown: boolean;
  cameraResetSignal: number;
  canInteract: boolean;
  onSelectIntersection: (node: number) => void;
}

function BaghChalBoardContent({
  state,
  theme,
  selectedNode,
  legalTargetMoves,
  quality,
  topDown,
  cameraResetSignal,
  canInteract,
  onSelectIntersection,
}: BaghChalSceneProps) {
  const [hoveredNode, setHoveredNode] = useState<number | null>(null);
  const [captureBurst, setCaptureBurst] = useState<CaptureBurstEvent | null>(null);

  const woodTex = useMemo(
    () => createNepaliWoodTexture(theme.woodColor, theme.borderColor),
    [theme.woodColor, theme.borderColor]
  );
  useEffect(() => () => woodTex.dispose(), [woodTex]);

  const { activePieces, capturedGoats, markCapturedDisposed } = useTrackedPieces(state);

  const handleCaptureImpact = useCallback((moveId: number, overX: number, overZ: number) => {
    setCaptureBurst({ moveId, x: overX, z: overZ });
  }, []);

  const destinationMap = useMemo(() => {
    const map = new Map<number, "place" | "move" | "capture">();
    for (const m of legalTargetMoves) {
      map.set(m.to, m.type);
    }
    return map;
  }, [legalTargetMoves]);

  return (
    <>
      <color attach="background" args={[theme.bgColor]} />
      <fog attach="fog" args={[theme.bgColor, 15, 32]} />

      {/* Warm Nepali Courtyard Studio Lighting */}
      <ambientLight intensity={0.62} color={theme.ambientTint} />
      <directionalLight
        position={[5.5, 10.5, 6.5]}
        intensity={1.7}
        color="#FFF7ED"
        castShadow={quality !== "low"}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-6, 5, -5]} intensity={0.55} color="#BAE6FD" />

      {/* Traditional Stone / Courtyard Platform */}
      <mesh position={[0, -0.46, 0]} receiveShadow>
        <cylinderGeometry args={[6.4, 6.8, 0.44, 48]} />
        <meshStandardMaterial color={theme.platformColor} roughness={0.86} />
      </mesh>

      {/* Carved Nepali Wooden Bagh-Chal Board Slab */}
      <group position={[0, -0.14, 0]}>
        {/* Outer Decorative Carved Frame */}
        <mesh position={[0, -0.03, 0]} castShadow receiveShadow>
          <boxGeometry args={[BOARD_SPAN + 1.55, 0.26, BOARD_SPAN + 1.55]} />
          <meshStandardMaterial color={theme.borderColor} roughness={0.55} metalness={0.12} />
        </mesh>
        {/* Main Polished Walnut/Teak Playing Surface (top sits at world y = 0.00!) */}
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <boxGeometry args={[BOARD_SPAN + 1.15, 0.24, BOARD_SPAN + 1.15]} />
          <meshPhysicalMaterial
            map={woodTex}
            roughness={0.42}
            metalness={0.04}
            clearcoat={0.35}
            clearcoatRoughness={0.35}
          />
        </mesh>
        {/* Brass Corner Heritage Finials */}
        {(
          [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ] as const
        ).map(([sx, sz], idx) => (
          <mesh
            key={idx}
            position={[sx * (BOARD_SPAN / 2 + 0.62), 0.12, sz * (BOARD_SPAN / 2 + 0.62)]}
            castShadow
          >
            <cylinderGeometry args={[0.12, 0.14, 0.06, 14]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.78} roughness={0.25} />
          </mesh>
        ))}
      </group>

      {/* Authentic Carved Bagh-Chal Grooves / Lines */}
      {BOARD_EDGES.map(([a, b]) => {
        const [x1, z1] = nodeToWorld(a);
        const [x2, z2] = nodeToWorld(b);
        const len = Math.hypot(x2 - x1, z2 - z1);
        const ang = Math.atan2(z2 - z1, x2 - x1);
        return (
          <mesh
            key={`${a}_${b}`}
            position={[(x1 + x2) / 2, 0.006, (z1 + z2) / 2]}
            rotation={[0, -ang, 0]}
          >
            <boxGeometry args={[len, 0.014, 0.055]} />
            <meshStandardMaterial color={theme.grooveColor} roughness={0.65} />
          </mesh>
        );
      })}

      {/* 25 Carved Intersection Medallions + Accurate Pointer Raycasting */}
      {Array.from({ length: BOARD_NODES }).map((_, node) => {
        const [x, z] = nodeToWorld(node);
        const isMajor = hasDiagonalLines(node);
        const destKind = destinationMap.get(node);
        const isSel = selectedNode === node;
        const isHov = hoveredNode === node && canInteract;

        return (
          <group key={node}>
            <mesh position={[x, 0.01, z]}>
              <cylinderGeometry args={[isMajor ? 0.16 : 0.12, isMajor ? 0.17 : 0.13, 0.018, 20]} />
              <meshStandardMaterial
                color={isMajor ? "#D4AF37" : theme.borderColor}
                metalness={isMajor ? 0.65 : 0.25}
                roughness={0.35}
              />
            </mesh>

            <mesh
              position={[x, 0.18, z]}
              onPointerOver={(e) => {
                e.stopPropagation();
                if (canInteract) setHoveredNode(node);
              }}
              onPointerOut={() => {
                setHoveredNode((cur) => (cur === node ? null : cur));
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (canInteract) onSelectIntersection(node);
              }}
            >
              <cylinderGeometry args={[0.46, 0.46, 0.36, 16]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {isSel && <PulsingHighlightRing x={x} z={z} color="#FACC15" inner={0.28} outer={0.4} />}

            {destKind && (
              <PulsingHighlightRing
                x={x}
                z={z}
                color={destKind === "capture" ? "#F43F5E" : "#22C55E"}
                inner={0.2}
                outer={0.34}
              />
            )}

            {isHov && !isSel && !destKind && (
              <mesh position={[x, 0.02, z]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.24, 0.31, 24]} />
                <meshBasicMaterial color="#E2E8F0" transparent opacity={0.45} side={THREE.DoubleSide} />
              </mesh>
            )}
          </group>
        );
      })}

      {quality !== "low" && (
        <ContactShadows position={[0, 0.005, 0]} opacity={0.48} scale={12} blur={1.7} far={2.0} />
      )}

      {/* Active Animated 3D Bengal Tigers & 3D Himalayan Goats */}
      {activePieces.map((piece, idx) => {
        const [wx, wz] = nodeToWorld(piece.node);
        const isSel = selectedNode === piece.node;
        if (piece.kind === "T") {
          return (
            <TigerModel3D
              key={piece.uid}
              targetX={wx}
              targetZ={wz}
              moveCommand={piece.moveCommand}
              isSelected={isSel}
              isVictory={state.winner === "tiger"}
              seedOffset={idx * 1.3}
              onCaptureImpact={handleCaptureImpact}
            />
          );
        }
        return (
          <GoatModel3D
            key={piece.uid}
            targetX={wx}
            targetZ={wz}
            moveCommand={piece.moveCommand}
            skipSpawnPop={piece.skipSpawnPop}
            isSelected={isSel}
            isVictory={state.winner === "goat"}
            seedOffset={idx * 0.9}
          />
        );
      })}

      {/* Captured Goats Completing Their Impact-Fall Disappearance Animation */}
      {capturedGoats.map((cg) => {
        const [wx, wz] = nodeToWorld(cg.node);
        return (
          <GoatModel3D
            key={`${cg.uid}_cap_${cg.moveId}`}
            targetX={wx}
            targetZ={wz}
            isCaptured={true}
            skipSpawnPop={true}
            onCapturedDisposed={() => markCapturedDisposed(cg.moveId)}
          />
        );
      })}

      {/* Pooled Stylized Red Capture Particle Burst (fires ONLY on Tiger capture impact!) */}
      <CaptureParticles3D burst={captureBurst} />

      <CameraController topDown={topDown} resetSignal={cameraResetSignal} />
    </>
  );
}

export function BaghChalScene(props: BaghChalSceneProps) {
  return (
    <Canvas
      shadows={props.quality !== "low"}
      dpr={props.quality === "low" ? [1, 1] : [1, 1.75]}
      camera={{ position: [0, 6.6, 6.2], fov: 38, near: 0.1, far: 60 }}
      gl={{
        antialias: props.quality !== "low",
        toneMapping: THREE.ACESFilmicToneMapping,
        outputColorSpace: THREE.SRGBColorSpace,
      }}
      className="h-full w-full touch-none select-none"
    >
      <BaghChalBoardContent {...props} />
    </Canvas>
  );
}
