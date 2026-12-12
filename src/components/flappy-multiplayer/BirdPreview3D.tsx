"use client";

import { useCallback, useEffect, useRef } from "react";
import * as THREE from "three";
import { BIRDS_BY_ID, type BirdId } from "@/lib/multiplayer/birds";
import { ThreeStage, type ThreeStageContext } from "@/components/three/ThreeStage";
import { setupStudioScene } from "@/lib/three/studioLighting";
import { createBirdRigById, type StylizedBirdRig } from "@/lib/three/birds";
import { createMatteMaterial, createSatinMaterial, disposeObject3D } from "@/lib/three/materials";
import { BirdBadgeSvg } from "./BirdBadgeSvg";

interface BirdPreview3DProps {
  birdId: BirdId;
  className?: string;
}

/**
 * Interactive 3D Three.js character turntable preview for the 10 Flappy birds.
 * Supports smooth character switching, auto-rotation, drag-to-orbit, and tap-to-flap!
 */
export function BirdPreview3D({ birdId, className = "" }: BirdPreview3DProps) {
  const birdIdRef = useRef<BirdId>(birdId);
  const flapImpulseRef = useRef<number>(0);
  const dragStateRef = useRef<{ active: boolean; lastX: number; yawOffset: number }>({
    active: false,
    lastX: 0,
    yawOffset: 0.45,
  });

  useEffect(() => {
    birdIdRef.current = birdId;
    flapImpulseRef.current = 1.0; // celebratory preview flap on switch
  }, [birdId]);

  const setupScene = useCallback((ctx: ThreeStageContext) => {
    const { scene, renderer, camera, profile, onFrame } = ctx;

    setupStudioScene(scene, renderer, profile, {
      backgroundColor: 0xe6f1fa,
      shadowBounds: 4,
      keyPosition: [4, 7, 6],
      keyIntensity: 1.5,
    });

    camera.position.set(0, 1.05, 3.85);
    camera.lookAt(0, 0.15, 0);

    // Sculpted showcase pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.32, 0.28, 36),
      createSatinMaterial(0xffffff, { roughness: 0.36, clearcoat: 0.28 })
    );
    pedestal.position.y = -0.82;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      createMatteMaterial(0xe6f1fa, { roughness: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.97;
    floor.receiveShadow = true;
    scene.add(floor);

    const holder = new THREE.Group();
    scene.add(holder);

    let activeRig: StylizedBirdRig | null = null;
    let activeId: BirdId | null = null;
    let switchPop = 1;

    const mountBird = (id: BirdId) => {
      if (activeRig) {
        holder.remove(activeRig.group);
        disposeObject3D(activeRig.group);
      }
      activeRig = createBirdRigById(id);
      activeRig.group.scale.setScalar(1.05);
      holder.add(activeRig.group);
      activeId = id;
      switchPop = 0;
    };

    mountBird(birdIdRef.current);

    onFrame((dt, elapsed) => {
      if (activeId !== birdIdRef.current) {
        mountBird(birdIdRef.current);
      }
      if (!activeRig) return;

      switchPop = Math.min(1, switchPop + dt * 4.5);
      const popEase =
        switchPop < 1
          ? 1 - Math.pow(2, -8 * switchPop) * Math.cos(switchPop * Math.PI * 2)
          : 1;

      if (!dragStateRef.current.active) {
        dragStateRef.current.yawOffset += dt * 0.52;
      }

      flapImpulseRef.current = Math.max(0, flapImpulseRef.current - dt * 2.8);
      const flapBoost = flapImpulseRef.current;

      const bob = Math.sin(elapsed * 3.2) * 0.08 + flapBoost * 0.2;
      holder.position.y = 0.14 + bob;
      holder.rotation.y = dragStateRef.current.yawOffset;
      holder.scale.setScalar(Math.max(0.01, popEase));

      const wingAngle =
        flapBoost > 0
          ? Math.sin(flapBoost * Math.PI * 3) * 0.85
          : Math.sin(elapsed * 6.5) * 0.34;
      activeRig.leftWing.rotation.x = wingAngle;
      activeRig.rightWing.rotation.x = -wingAngle;
      activeRig.tail.rotation.z = Math.sin(elapsed * 4.5) * 0.12;
    });
  }, []);

  const spec = BIRDS_BY_ID[birdId];

  return (
    <ThreeStage
      setup={setupScene}
      fov={36}
      ariaLabel={`Interactive 3D preview of ${spec.name}`}
      fallback={
        <div className="flex flex-col items-center justify-center gap-2">
          <BirdBadgeSvg birdId={birdId} className="h-24 w-24" />
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            {spec.name}
          </span>
        </div>
      }
      onPointerDown={(e) => {
        dragStateRef.current.active = true;
        dragStateRef.current.lastX = e.clientX;
        flapImpulseRef.current = 1.0;
      }}
      onPointerMove={(e) => {
        if (!dragStateRef.current.active) return;
        const dx = e.clientX - dragStateRef.current.lastX;
        dragStateRef.current.lastX = e.clientX;
        dragStateRef.current.yawOffset += dx * 0.014;
      }}
      onPointerUp={() => {
        dragStateRef.current.active = false;
      }}
      className={`cursor-grab active:cursor-grabbing rounded-[12px] border border-[var(--border)] bg-[#E6F1FA] ${className}`}
    >
      <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center">
        <span className="rounded-full bg-[var(--surface)]/90 px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] shadow-xs ring-1 ring-[var(--border)]">
          Drag to rotate · Tap to flap
        </span>
      </div>
    </ThreeStage>
  );
}
