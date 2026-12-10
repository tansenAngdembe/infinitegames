"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import {
  getObjectPrimitives,
  normalizeDeg,
  snapDeg,
  type ObjectPose,
  type ResolvedObjectTransform,
} from "@/lib/shadowpuzzle/core";
import { shadowAudio } from "@/lib/shadowpuzzle/audio";
import { createMaterialPool, disposeMaterialPool } from "./materials";

interface ShadowObjectsProps {
  transforms: ResolvedObjectTransform[];
  selectedObjectId: string | null;
  interactive: boolean;
  onSelect: (id: string) => void;
  onPoseChange: (id: string, pose: ObjectPose, countMove: boolean) => void;
}

interface SingleObjectProps {
  transform: ResolvedObjectTransform;
  selected: boolean;
  interactive: boolean;
  materialPool: ReturnType<typeof createMaterialPool>;
  onSelect: (id: string) => void;
  onPoseChange: (id: string, pose: ObjectPose, countMove: boolean) => void;
}

function FloatingPuzzleObject({
  transform,
  selected,
  interactive,
  materialPool,
  onSelect,
  onPoseChange,
}: SingleObjectProps) {
  const groupRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const draggingRef = useRef(false);
  const dragStartRef = useRef({
    clientX: 0,
    clientY: 0,
    startYaw: 0,
    startRoll: 0,
    lastSnappedYaw: 0,
    lastSnappedRoll: 0,
    moved: false,
  });

  const primitives = useMemo(
    () => getObjectPrimitives(transform.def.kind),
    [transform.def.kind]
  );

  // Apply exact core 4×4 matrix so Three.js shadow map matches analytical collision 1:1
  useEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;
    grp.matrixAutoUpdate = false;
    grp.matrix.fromArray(Array.from(transform.matrix));
    grp.matrixWorldNeedsUpdate = true;
  }, [transform.matrix]);

  // Global pointermove / pointerup while dragging for silky desktop & mobile drag-to-rotate
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      const d = dragStartRef.current;
      const dx = e.clientX - d.clientX;
      const dy = e.clientY - d.clientY;
      const step = transform.def.stepDeg ?? 15;

      let nextYaw = d.startYaw;
      let nextRoll = d.startRoll;

      if (transform.def.control === "dial") {
        // Horizontal or circular drag rotates roll smoothly
        nextRoll = normalizeDeg(snapDeg(d.startRoll - dx * 0.65, step));
      } else if (transform.def.control === "yaw") {
        nextYaw = normalizeDeg(snapDeg(d.startYaw + dx * 0.7, step));
      } else if (transform.def.control === "both") {
        nextYaw = normalizeDeg(snapDeg(d.startYaw + dx * 0.65, step));
        nextRoll = normalizeDeg(snapDeg(d.startRoll - dy * 0.65, step));
      }

      if (nextYaw !== d.lastSnappedYaw || nextRoll !== d.lastSnappedRoll) {
        d.lastSnappedYaw = nextYaw;
        d.lastSnappedRoll = nextRoll;
        d.moved = true;
        shadowAudio.play("rotate", 0.94 + ((nextRoll % 90) / 90) * 0.14);
        onPoseChange(transform.def.id, { yaw: nextYaw, roll: nextRoll }, false);
      }
    };

    const onPointerUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      const d = dragStartRef.current;
      if (d.moved) {
        onPoseChange(
          transform.def.id,
          { yaw: d.lastSnappedYaw, roll: d.lastSnappedRoll },
          true
        );
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [transform.def.control, transform.def.id, transform.def.stepDeg, onPoseChange]);

  useFrame((state) => {
    if (haloRef.current) {
      haloRef.current.rotation.z = state.clock.elapsedTime * 0.7;
    }
  });

  const canRotate = interactive && transform.def.control !== "fixed";

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    shadowAudio.unlock();
    onSelect(transform.def.id);
    if (!canRotate) {
      shadowAudio.play("select", 0.8);
      return;
    }
    shadowAudio.play("select");
    draggingRef.current = true;
    dragStartRef.current = {
      clientX: e.nativeEvent.clientX,
      clientY: e.nativeEvent.clientY,
      startYaw: transform.yaw,
      startRoll: transform.roll,
      lastSnappedYaw: transform.yaw,
      lastSnappedRoll: transform.roll,
      moved: false,
    };
  };

  return (
    <group>
      {/* Interactive 3D Object driven by exact core matrix */}
      <group
        ref={groupRef}
        onPointerDown={handlePointerDown}
        onPointerOver={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          setHovered(true);
          if (typeof document !== "undefined") {
            document.body.style.cursor = canRotate ? "grab" : "not-allowed";
          }
        }}
        onPointerOut={() => {
          setHovered(false);
          if (typeof document !== "undefined") {
            document.body.style.cursor = "auto";
          }
        }}
      >
        {primitives.map((prim, idx) => (
          <mesh
            key={idx}
            position={prim.pos}
            rotation={prim.rot}
            scale={prim.size}
            material={materialPool[prim.material]}
            castShadow={prim.castShadow !== false}
            receiveShadow={false}
          >
            {prim.kind === "box" ? (
              <boxGeometry args={[1, 1, 1]} />
            ) : prim.kind === "sphere" ? (
              <sphereGeometry args={[0.5, 18, 14]} />
            ) : (
              <cylinderGeometry args={[0.5, 0.5, 1, 16]} />
            )}
          </mesh>
        ))}
      </group>

      {/* Selection / Hover Glow Ring (never casts a shadow!) */}
      {(selected || hovered) && interactive && (
        <mesh
          ref={haloRef}
          position={[
            transform.position[0],
            transform.position[1],
            transform.position[2] - 0.15,
          ]}
        >
          <ringGeometry args={[1.18, 1.3, 36]} />
          <meshBasicMaterial
            color={
              transform.def.control === "fixed"
                ? "#A855F7"
                : selected
                  ? "#FACC15"
                  : "#7DD3FC"
            }
            transparent
            opacity={selected ? 0.85 : 0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

export function ShadowObjects({
  transforms,
  selectedObjectId,
  interactive,
  onSelect,
  onPoseChange,
}: ShadowObjectsProps) {
  const materialPool = useMemo(() => createMaterialPool(), []);

  useEffect(() => {
    return () => {
      disposeMaterialPool(materialPool);
      if (typeof document !== "undefined") {
        document.body.style.cursor = "auto";
      }
    };
  }, [materialPool]);

  return (
    <group>
      {transforms.map((t) => (
        <FloatingPuzzleObject
          key={t.def.id}
          transform={t}
          selected={selectedObjectId === t.def.id}
          interactive={interactive}
          materialPool={materialPool}
          onSelect={onSelect}
          onPoseChange={onPoseChange}
        />
      ))}
    </group>
  );
}
