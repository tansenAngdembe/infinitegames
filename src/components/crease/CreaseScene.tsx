"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Html } from "@react-three/drei";
import * as THREE from "three";
import {
  type CellKind,
  type FoldAction,
  getTopCell,
  sampleCreaseDots,
  type SheetState,
} from "@/lib/crease/core";
import type { CreaseWorldDef } from "@/lib/crease/levels";
import type { CreaseCharacterDef } from "@/lib/crease/characters";
import type { PaperExplorerAnim } from "./PaperExplorer3D";
import { CharacterControllerAdapter } from "./character/CharacterControllerAdapter";

interface CreaseSceneProps {
  sheet: SheetState;
  world: CreaseWorldDef;
  character: CreaseCharacterDef;
  character2?: CreaseCharacterDef;
  previewFold: FoldAction | null;
  animatingFold: { action: FoldAction; progress: number; invalid?: boolean } | null;
  explorerAnim: PaperExplorerAnim;
  colorblind: boolean;
  reducedMotion: boolean;
  quality: "low" | "medium" | "high";
  onClickCrease?: (action: FoldAction) => void;
}

function createWorldPaperTexture(world: CreaseWorldDef): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = world.paperColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle paper fiber grain
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(0,0,0,0.025)" : "rgba(255,255,255,0.04)";
    ctx.fillRect((i * 73) % 256, (i * 41) % 256, 8, 2);
  }

  ctx.strokeStyle = world.inkColor;
  ctx.lineWidth = 2;
  if (world.pattern === "ruled") {
    for (let y = 32; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(239,68,68,0.45)";
    ctx.beginPath();
    ctx.moveTo(36, 0);
    ctx.lineTo(36, 256);
    ctx.stroke();
  } else if (world.pattern === "blueprint") {
    for (let i = 0; i <= 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else if (world.pattern === "comic") {
    ctx.fillStyle = "rgba(234,179,8,0.22)";
    for (let y = 16; y < 256; y += 24) {
      for (let x = 16; x < 256; x += 24) {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (world.pattern === "wrapping") {
    ctx.strokeStyle = "rgba(219,39,119,0.22)";
    ctx.lineWidth = 10;
    for (let x = -256; x < 512; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 256, 256);
      ctx.stroke();
    }
  } else {
    // Subtle tile seam border
    ctx.strokeStyle = "rgba(0,0,0,0.08)";
    ctx.strokeRect(4, 4, 248, 248);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Always-dotted arc-length guide line for crease preview & hint (1 InstancedMesh).
 */
function DottedCreaseGuide({
  x1,
  z1,
  x2,
  z2,
  color,
  reducedMotion,
}: {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  color: string;
  reducedMotion: boolean;
}) {
  const MAX = 40;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const flow = reducedMotion ? 0 : state.clock.elapsedTime * 0.5;
    const dots = sampleCreaseDots(x1, z1, x2, z2, 0.28, flow, MAX);
    mesh.count = dots.length;
    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      dummy.position.set(d.x, 0.26, d.z);
      dummy.scale.set(0.065, 0.03, 0.065);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX]}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial color={color} />
    </instancedMesh>
  );
}

function PaperCellProp({
  kind,
  switchesActivated,
  hasKey,
  colorblind,
}: {
  kind: CellKind;
  switchesActivated: boolean;
  hasKey: boolean;
  colorblind: boolean;
}) {
  if (kind === "exit") {
    return (
      <group position={[0, 0.08, 0]}>
        <mesh position={[0, 0.36, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.72, 8]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh position={[0.18, 0.56, 0]} castShadow>
          <boxGeometry args={[0.36, 0.22, 0.04]} />
          <meshStandardMaterial
            color={colorblind ? "#009E73" : "#10B981"}
            emissive="#10B981"
            emissiveIntensity={0.6}
          />
        </mesh>
      </group>
    );
  }
  if (kind === "spike" || kind === "hazard") {
    return (
      <group position={[0, 0.08, 0]}>
        {[-0.2, 0.2].map((ox) =>
          [-0.2, 0.2].map((oz) => (
            <mesh key={`${ox}_${oz}`} position={[ox, 0.14, oz]} castShadow>
              <coneGeometry args={[0.1, 0.28, 4]} />
              <meshStandardMaterial color={kind === "hazard" ? "#EA580C" : "#EF4444"} flatShading />
            </mesh>
          ))
        )}
      </group>
    );
  }
  if (kind === "wall") {
    return (
      <mesh position={[0, 0.34, 0]} castShadow>
        <boxGeometry args={[0.88, 0.56, 0.88]} />
        <meshStandardMaterial color="#475569" roughness={0.8} flatShading />
      </mesh>
    );
  }
  if (kind === "switch") {
    return (
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.26, 0.3, 0.1, 14]} />
        <meshStandardMaterial
          color={switchesActivated ? "#10B981" : "#F59E0B"}
          emissive={switchesActivated ? "#10B981" : "#F59E0B"}
          emissiveIntensity={0.6}
        />
      </mesh>
    );
  }
  if (kind === "door") {
    const open = switchesActivated || hasKey;
    return (
      <mesh position={[0, open ? 0.06 : 0.36, 0]}>
        <boxGeometry args={[0.82, open ? 0.06 : 0.62, 0.18]} />
        <meshStandardMaterial
          color={open ? "#10B981" : "#DC2626"}
          transparent={open}
          opacity={open ? 0.4 : 1}
        />
      </mesh>
    );
  }
  if (kind === "key") {
    return (
      <mesh position={[0, 0.32, 0]} rotation={[0, 0.4, 0]}>
        <torusGeometry args={[0.16, 0.05, 8, 16]} />
        <meshStandardMaterial color="#FACC15" emissive="#EAB308" emissiveIntensity={0.7} />
      </mesh>
    );
  }
  if (kind === "star") {
    return (
      <mesh position={[0, 0.32, 0]} rotation={[0.4, 0.6, 0]}>
        <octahedronGeometry args={[0.18, 0]} />
        <meshStandardMaterial color="#FDE047" emissive="#FACC15" emissiveIntensity={0.9} />
      </mesh>
    );
  }
  if (kind === "locked") {
    return (
      <mesh position={[0, 0.07, 0]}>
        <boxGeometry args={[0.78, 0.06, 0.78]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.4} />
      </mesh>
    );
  }
  if (kind === "oneway_right" || kind === "oneway_left") {
    return (
      <Html position={[0, 0.12, 0]} center distanceFactor={14} style={{ pointerEvents: "none" }}>
        <span className="text-xs font-black text-pink-600">
          {kind === "oneway_right" ? "→" : "←"}
        </span>
      </Html>
    );
  }
  return null;
}

function PaperDeskContent(props: CreaseSceneProps) {
  const { sheet, world, character, character2, previewFold, animatingFold, explorerAnim, colorblind, reducedMotion } =
    props;

  const paperTex = useMemo(() => createWorldPaperTexture(world), [world]);
  useEffect(() => () => paperTex.dispose(), [paperTex]);

  const halfW = (sheet.width - 1) / 2;
  const halfH = (sheet.height - 1) / 2;
  const toWorldX = (gx: number) => gx - halfW;
  const toWorldZ = (gy: number) => gy - halfH;

  // Compute hinged fold angle during active fold animation
  const foldAngle = animatingFold
    ? animatingFold.invalid
      ? Math.sin(animatingFold.progress * Math.PI) * 0.45
      : animatingFold.progress * Math.PI
    : 0;

  // Preview crease coordinates for always-dotted guide line
  const activeGuide = previewFold;
  const guideCoords = useMemo(() => {
    if (!activeGuide) return null;
    if (activeGuide.axis === "vertical") {
      const cx = activeGuide.index - 0.5 - halfW;
      return { x1: cx, z1: -halfH - 0.6, x2: cx, z2: halfH + 0.6 };
    }
    if (activeGuide.axis === "horizontal") {
      const cz = activeGuide.index - 0.5 - halfH;
      return { x1: -halfW - 0.6, z1: cz, x2: halfW + 0.6, z2: cz };
    }
    return { x1: -halfW - 0.5, z1: halfH + 0.5, x2: halfW + 0.5, z2: -halfH - 0.5 };
  }, [activeGuide, halfW, halfH]);

  const isCellMovingInAnim = (gx: number, gy: number): boolean => {
    if (!animatingFold) return false;
    const a = animatingFold.action;
    if (a.axis === "vertical") return a.side === "left_over_right" ? gx < a.index : gx >= a.index;
    if (a.axis === "horizontal") return a.side === "top_over_bottom" ? gy < a.index : gy >= a.index;
    return a.side === "left_over_right" ? gx + gy < a.index : gx + gy > a.index;
  };

  const hingePivot: [number, number, number] = animatingFold
    ? animatingFold.action.axis === "vertical"
      ? [animatingFold.action.index - 0.5 - halfW, 0.08, 0]
      : [0, 0.08, animatingFold.action.index - 0.5 - halfH]
    : [0, 0.08, 0];

  const hingeRot: [number, number, number] = animatingFold
    ? animatingFold.action.axis === "vertical"
      ? [0, 0, animatingFold.action.side === "left_over_right" ? -foldAngle : foldAngle]
      : [animatingFold.action.side === "top_over_bottom" ? foldAngle : -foldAngle, 0, 0]
    : [0, 0, 0];

  const renderCell = (gx: number, gy: number, relativeToPivot: boolean) => {
    const stack = sheet.layers[gy][gx];
    const top = getTopCell(sheet, gx, gy);
    if (top === "empty") return null;

    const layerThickness = Math.min(0.28, 0.06 + (stack.length - 1) * 0.045);
    const wx = toWorldX(gx) - (relativeToPivot ? hingePivot[0] : 0);
    const wz = toWorldZ(gy) - (relativeToPivot ? hingePivot[2] : 0);
    const wy = layerThickness / 2 - (relativeToPivot ? hingePivot[1] : 0);

    return (
      <group key={`${gx}_${gy}`} position={[wx, wy, wz]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.96, layerThickness, 0.96]} />
          <meshStandardMaterial
            map={paperTex}
            roughness={world.pattern === "gold" ? 0.35 : 0.88}
            metalness={world.pattern === "gold" ? 0.45 : 0.04}
          />
        </mesh>
        <group position={[0, layerThickness / 2, 0]}>
          <PaperCellProp
            kind={top}
            switchesActivated={sheet.switchesActivated}
            hasKey={sheet.hasKey}
            colorblind={colorblind}
          />
        </group>
      </group>
    );
  };

  const getCellSurfaceY = (gx: number, gy: number): number => {
    if (gy < 0 || gy >= sheet.height || gx < 0 || gx >= sheet.width) return 0.06;
    const stack = sheet.layers[gy][gx];
    return Math.min(0.28, 0.06 + Math.max(0, stack.length - 1) * 0.045);
  };

  const p1Moving = isCellMovingInAnim(sheet.player.x, sheet.player.y);
  const p2Moving = sheet.player2 ? isCellMovingInAnim(sheet.player2.x, sheet.player2.y) : false;
  const p1SurfaceY = getCellSurfaceY(sheet.player.x, sheet.player.y);
  const p2SurfaceY = sheet.player2
    ? getCellSurfaceY(sheet.player2.x, sheet.player2.y)
    : 0.06;

  return (
    <>
      <color attach="background" args={[world.deskColor]} />

      {/* Warm Key + Cool Fill Desk Studio Lighting */}
      <ambientLight intensity={0.62} color="#E0E7FF" />
      <directionalLight
        position={[6, 12, 7]}
        intensity={1.65}
        color="#FFF7ED"
        castShadow={props.quality !== "low"}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-6, 6, -5]} intensity={0.55} color="#BAE6FD" />

      {/* Wooden Desk Surface */}
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <boxGeometry args={[28, 0.3, 22]} />
        <meshStandardMaterial color={world.deskColor} roughness={0.85} />
      </mesh>

      {/* Subtle Tactile Desk Props (Pencil & Coffee Mug off to the side) */}
      {props.quality !== "low" && (
        <group>
          <mesh position={[-halfW - 2.2, 0.08, -0.4]} rotation={[Math.PI / 2, 0, 0.14]} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 3.6, 6]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.6} />
          </mesh>
          <mesh position={[halfW + 2.4, 0.42, -1.6]} castShadow>
            <cylinderGeometry args={[0.52, 0.46, 0.84, 18]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
          </mesh>
        </group>
      )}

      {props.quality !== "low" && (
        <ContactShadows position={[0, 0.005, 0]} opacity={0.45} scale={16} blur={1.8} far={2.5} />
      )}

      {/* Stationary Paper Cells */}
      <group>
        {Array.from({ length: sheet.height }).map((_, gy) =>
          Array.from({ length: sheet.width }).map((__, gx) =>
            !isCellMovingInAnim(gx, gy) ? renderCell(gx, gy, false) : null
          )
        )}
      </group>

      {/* Hinged Folding Paper Group (smooth 3D fold rotation!) */}
      <group position={hingePivot} rotation={hingeRot}>
        {Array.from({ length: sheet.height }).map((_, gy) =>
          Array.from({ length: sheet.width }).map((__, gx) =>
            isCellMovingInAnim(gx, gy) ? renderCell(gx, gy, true) : null
          )
        )}
        {/* Carry Player 1 smoothly WITH the folding paper, feet flush on paper surface */}
        {p1Moving && (
          <CharacterControllerAdapter
            character={character}
            targetX={toWorldX(sheet.player.x) - hingePivot[0]}
            targetY={p1SurfaceY - hingePivot[1]}
            targetZ={toWorldZ(sheet.player.y) - hingePivot[2]}
            anim="carried"
            isCarried
            scale={0.84}
            colorblind={colorblind}
            reducedMotion={reducedMotion}
          />
        )}
        {p2Moving && sheet.player2 && character2 && (
          <CharacterControllerAdapter
            character={character2}
            targetX={toWorldX(sheet.player2.x) - hingePivot[0]}
            targetY={p2SurfaceY - hingePivot[1]}
            targetZ={toWorldZ(sheet.player2.y) - hingePivot[2]}
            anim="carried"
            isCarried
            scale={0.84}
            colorblind={colorblind}
            reducedMotion={reducedMotion}
          />
        )}
      </group>

      {/* Stationary Player 1 & Optional Player 2 (smooth glide, movement facing & flush ground contact) */}
      {!p1Moving && (
        <CharacterControllerAdapter
          character={character}
          targetX={toWorldX(sheet.player.x)}
          targetY={p1SurfaceY}
          targetZ={toWorldZ(sheet.player.y)}
          anim={explorerAnim}
          scale={0.84}
          colorblind={colorblind}
          reducedMotion={reducedMotion}
        />
      )}
      {!p2Moving && sheet.player2 && character2 && (
        <CharacterControllerAdapter
          character={character2}
          targetX={toWorldX(sheet.player2.x)}
          targetY={p2SurfaceY}
          targetZ={toWorldZ(sheet.player2.y)}
          anim="idle"
          scale={0.84}
          colorblind={colorblind}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Always-Dotted Arc-Length Crease Preview Guide Line */}
      {guideCoords && (
        <DottedCreaseGuide
          x1={guideCoords.x1}
          z1={guideCoords.z1}
          x2={guideCoords.x2}
          z2={guideCoords.z2}
          color={world.accentColor}
          reducedMotion={reducedMotion}
        />
      )}
    </>
  );
}

export function CreaseScene(props: CreaseSceneProps) {
  const span = Math.max(props.sheet.width, props.sheet.height);
  const camDist = Math.max(6.8, span * 1.12);

  return (
    <Canvas
      shadows={props.quality !== "low"}
      dpr={props.quality === "low" ? [1, 1] : [1, 1.75]}
      camera={{ position: [0, camDist * 0.92, camDist * 0.72], fov: 38, near: 0.1, far: 80 }}
      gl={{ antialias: props.quality !== "low" }}
      className="h-full w-full touch-none select-none"
    >
      <PaperDeskContent {...props} />
    </Canvas>
  );
}
