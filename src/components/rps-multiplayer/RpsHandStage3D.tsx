"use client";

import { useCallback, useEffect, useRef } from "react";
import * as THREE from "three";
import type { RpsChoice } from "@/lib/rps-multiplayer/protocol";
import { ThreeStage, type ThreeStageContext } from "@/components/three/ThreeStage";
import { setupStudioScene } from "@/lib/three/studioLighting";
import {
  createMatteMaterial,
  createSatinMaterial,
} from "@/lib/three/materials";
import { createStylizedHandRig } from "@/lib/three/characters";
import { ParticleSystem3D } from "@/lib/three/particles";

export interface RpsStageVisualState {
  phase: "idle" | "countdown" | "choosing" | "revealed";
  myChoice: RpsChoice | null;
  opponentChoice: RpsChoice | null;
  mySubmitted: boolean;
  opponentSubmitted: boolean;
  outcome: "win" | "loss" | "draw" | null;
  burstKey: number;
}

interface RpsHandStage3DProps {
  visual: RpsStageVisualState;
  myLabel: string;
  opponentLabel: string;
  countdownSeconds: number | null;
}

/**
 * Reusable 3D sculpted dual-hand arena for Multiplayer Rock Paper Scissors.
 * Keeps opponent's hand strictly as a closed fist until simultaneous server reveal.
 */
export function RpsHandStage3D({
  visual,
  myLabel,
  opponentLabel,
  countdownSeconds,
}: RpsHandStage3DProps) {
  const visRef = useRef<RpsStageVisualState>(visual);
  const lastBurstKeyRef = useRef<number>(visual.burstKey);

  useEffect(() => {
    visRef.current = visual;
  }, [visual]);

  const setupScene = useCallback((ctx: ThreeStageContext) => {
    const { scene, renderer, camera, profile, onFrame } = ctx;

    setupStudioScene(scene, renderer, profile, {
      backgroundColor: 0xf4efe9,
      shadowBounds: 7,
      keyPosition: [4, 9, 8],
      keyIntensity: 1.5,
    });

    camera.position.set(0, 2.2, 7.6);
    camera.lookAt(0, 0.2, 0);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.8, 0.4, 40),
      createMatteMaterial(0xebe4da, { roughness: 0.78 })
    );
    floor.position.y = -1.6;
    floor.receiveShadow = true;
    scene.add(floor);

    const buildPedestal = (x: number, ringColor: number) => {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.3, 1.46, 0.34, 28),
        createSatinMaterial(0xffffff, { roughness: 0.38, clearcoat: 0.25 })
      );
      base.position.set(x, -1.24, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      scene.add(base);

      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(1.31, 0.055, 10, 32),
        createSatinMaterial(ringColor, { roughness: 0.3, clearcoat: 0.4 })
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.set(x, -1.07, 0);
      scene.add(trim);
    };

    buildPedestal(-2.0, 0x466387);
    buildPedestal(2.0, 0xc77738);

    const myHand = createStylizedHandRig(0x466387);
    myHand.group.position.set(-2.0, 0.15, 0);
    myHand.group.rotation.y = 0.45;
    scene.add(myHand.group);

    const oppHand = createStylizedHandRig(0xc77738);
    oppHand.group.position.set(2.0, 0.15, 0);
    oppHand.group.rotation.y = -0.45;
    oppHand.group.scale.x = -1;
    scene.add(oppHand.group);

    const particles = new ParticleSystem3D(90, profile.particleScale, "cube");
    scene.add(particles.mesh);

    let appliedMyPose: RpsChoice = "rock";
    let appliedOppPose: RpsChoice = "rock";

    onFrame((dt, elapsed) => {
      const v = visRef.current;

      // Determine visible poses (opponent choice is NEVER shown unless phase === "revealed")
      const targetMyPose: RpsChoice =
        v.phase === "revealed" && v.myChoice
          ? v.myChoice
          : v.phase === "choosing" && v.myChoice
          ? v.myChoice
          : "rock";
      const targetOppPose: RpsChoice =
        v.phase === "revealed" && v.opponentChoice ? v.opponentChoice : "rock";

      if (appliedMyPose !== targetMyPose) {
        myHand.setPose(targetMyPose);
        appliedMyPose = targetMyPose;
      }
      if (appliedOppPose !== targetOppPose) {
        oppHand.setPose(targetOppPose);
        appliedOppPose = targetOppPose;
      }

      if (v.phase === "countdown") {
        const bounce = Math.abs(Math.sin(elapsed * 7.5)) * 0.42;
        myHand.group.position.set(-2.0, 0.1 + bounce, 0);
        myHand.group.rotation.set(0.18 - bounce * 0.4, 0.45, 0);
        oppHand.group.position.set(2.0, 0.1 + bounce, 0);
        oppHand.group.rotation.set(0.18 - bounce * 0.4, -0.45, 0);
      } else if (v.phase === "revealed") {
        const myBoost = v.outcome === "win" ? 0.35 : v.outcome === "loss" ? -0.1 : 0.08;
        const oppBoost = v.outcome === "loss" ? 0.35 : v.outcome === "win" ? -0.1 : 0.08;
        myHand.group.position.set(
          -1.65,
          0.18 + myBoost + Math.sin(elapsed * 4.5) * 0.06,
          0.2
        );
        myHand.group.rotation.set(0, 0.32, 0);
        oppHand.group.position.set(
          1.65,
          0.18 + oppBoost + Math.sin(elapsed * 4.5 + 0.6) * 0.06,
          0.2
        );
        oppHand.group.rotation.set(0, -0.32, 0);

        if (v.burstKey !== lastBurstKeyRef.current && v.outcome) {
          lastBurstKeyRef.current = v.burstKey;
          const burstX = v.outcome === "win" ? -1.65 : v.outcome === "loss" ? 1.65 : 0;
          const colors =
            v.outcome === "win"
              ? [0x2f855a, 0xf5c85b, 0x466387]
              : v.outcome === "loss"
              ? [0xc77738, 0xe05252, 0xf6ad55]
              : [0x687080, 0xd4c9bd, 0x526b8a];
          particles.burst({
            position: [burstX, 0.7, 0.2],
            count: 20,
            colors,
            speed: 4.2,
            upwardBias: 2.6,
          });
        }
      } else {
        // Idle or Choosing suspense
        const myBob = v.mySubmitted ? 0.22 : Math.sin(elapsed * 2.8) * 0.08;
        const oppBob = v.opponentSubmitted
          ? 0.22
          : Math.sin(elapsed * 2.8 + 1.2) * 0.08;
        myHand.group.position.set(-2.0, 0.15 + myBob, 0);
        myHand.group.rotation.set(0, 0.45, 0);
        oppHand.group.position.set(2.0, 0.15 + oppBob, 0);
        oppHand.group.rotation.set(0, -0.45, 0);
      }

      particles.update(dt);
    });
  }, []);

  return (
    <div className="relative overflow-hidden rounded-[12px] border border-[var(--border-strong)] bg-[#F4EFE9]">
      <ThreeStage
        setup={setupScene}
        fov={38}
        ariaLabel="3D Rock Paper Scissors multiplayer arena"
        fallback={
          <div className="flex h-full w-full items-center justify-around px-6 py-8 text-center">
            <div>
              <p className="text-xs font-semibold text-[var(--accent)]">
                {myLabel}
              </p>
              <p className="mt-1 text-lg font-bold capitalize text-[var(--text-primary)]">
                {visual.phase === "revealed" && visual.myChoice
                  ? visual.myChoice
                  : visual.mySubmitted
                  ? "Locked In"
                  : "Choosing..."}
              </p>
            </div>
            <span className="text-sm font-bold text-[var(--text-muted)]">VS</span>
            <div>
              <p className="text-xs font-semibold text-amber-700">
                {opponentLabel}
              </p>
              <p className="mt-1 text-lg font-bold capitalize text-[var(--text-primary)]">
                {visual.phase === "revealed" && visual.opponentChoice
                  ? visual.opponentChoice
                  : visual.opponentSubmitted
                  ? "Locked In"
                  : "Choosing..."}
              </p>
            </div>
          </div>
        }
        className="aspect-[16/8] w-full sm:aspect-[16/7]"
      />

      {/* Side Name Labels */}
      <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center justify-between text-[11px] font-semibold">
        <span className="rounded-full bg-[var(--surface)]/90 px-2.5 py-0.5 text-[var(--accent)] shadow-xs ring-1 ring-[var(--border)]">
          {myLabel} (You)
        </span>
        <span className="rounded-full bg-[var(--surface)]/90 px-2.5 py-0.5 text-amber-800 shadow-xs ring-1 ring-[var(--border)] dark:text-amber-300">
          {opponentLabel}
        </span>
      </div>

      {/* Synchronized 3-2-1 Countdown Overlay */}
      {countdownSeconds !== null && countdownSeconds > 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#182230]/35 backdrop-blur-[1px]">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 px-8 py-4 text-center shadow-lg">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--accent)]">
              Get Ready
            </p>
            <p className="mt-0.5 font-mono text-5xl font-bold tabular-nums text-[var(--text-primary)]">
              {countdownSeconds}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
