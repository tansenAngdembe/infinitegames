"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import type { WorldTheme } from "@/lib/lastSpark/types";

interface AtmosphereAndPostFXProps {
  theme: WorldTheme;
  restored: boolean;
  quality: "low" | "medium" | "high" | "ultra";
}

function FloatingDustAndSparks({
  color,
  count,
  abandoned,
}: {
  color: string;
  count: number;
  abandoned: boolean;
}) {
  const dustRef = useRef<THREE.InstancedMesh>(null);
  const sparkRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: (((i * 73) % 100) / 100) * 18 - 9,
        y: (((i * 37) % 100) / 100) * 4.6 + 0.4,
        z: (((i * 59) % 100) / 100) * 18 - 9,
        speed: 0.25 + ((i * 19) % 10) * 0.04,
      })),
    [count]
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (dustRef.current) {
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        dummy.position.set(
          s.x + Math.sin(t * s.speed + i) * 0.4,
          s.y + Math.cos(t * s.speed * 0.8 + i) * 0.28,
          s.z
        );
        dummy.scale.setScalar(0.03);
        dummy.updateMatrix();
        dustRef.current.setMatrixAt(i, dummy.matrix);
      }
      dustRef.current.instanceMatrix.needsUpdate = true;
    }

    // Occasional electrical sparks near damaged ceiling conduits while abandoned
    if (sparkRef.current) {
      const burstWindow = t % 4.2;
      const active = abandoned && burstWindow < 0.38;
      sparkRef.current.visible = active;
      if (active) {
        const u = burstWindow / 0.38;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          dummy.position.set(
            -4.2 + Math.cos(a) * u * 0.9,
            3.6 - u * u * 1.4 + Math.sin(a) * 0.2,
            -3.2 + Math.sin(a) * u * 0.9
          );
          dummy.scale.setScalar((1 - u) * 0.055);
          dummy.updateMatrix();
          sparkRef.current.setMatrixAt(i, dummy.matrix);
        }
        sparkRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <>
      <instancedMesh ref={dustRef} args={[undefined, undefined, count]}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial color={color} transparent opacity={0.42} />
      </instancedMesh>
      <instancedMesh ref={sparkRef} args={[undefined, undefined, 8]} visible={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#FDE047" />
      </instancedMesh>
    </>
  );
}

/**
 * Cinematic PMREM Environment Lighting + Contact Shadows + Selective Bloom & Vignette
 * Adapts cleanly across Low / Medium / High / Ultra quality presets.
 */
export function AtmosphereAndPostFX({
  theme,
  restored,
  quality,
}: AtmosphereAndPostFXProps) {
  const dustCount = quality === "low" ? 16 : quality === "medium" ? 28 : 48;
  const enablePost = quality === "high" || quality === "ultra";

  return (
    <>
      {/* Procedural PMREM Studio/Sci-Fi Reflection Probe (zero external HDRI files) */}
      {quality !== "low" && (
        <Environment resolution={128} frames={1}>
          <Lightformer
            form="rect"
            intensity={restored ? 2.4 : 1.1}
            color={restored ? "#E0F2FE" : theme.accentColor}
            position={[0, 6, -4]}
            scale={[10, 3, 1]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            color="#93C5FD"
            position={[-6, 3, 2]}
            scale={[6, 2, 1]}
            target={[0, 1, 0]}
          />
          <Lightformer
            form="rect"
            intensity={restored ? 1.5 : 0.9}
            color={restored ? "#FFFFFF" : "#F59E0B"}
            position={[6, 3, 2]}
            scale={[6, 2, 1]}
            target={[0, 1, 0]}
          />
        </Environment>
      )}

      {quality !== "low" && (
        <ContactShadows
          position={[0, 0.01, 0]}
          opacity={0.48}
          scale={22}
          blur={2.0}
          far={3.5}
          frames={1}
        />
      )}

      <FloatingDustAndSparks
        color={restored ? "#E0F2FE" : theme.accentColor}
        count={dustCount}
        abandoned={!restored}
      />

      {enablePost && (
        <EffectComposer multisampling={quality === "ultra" ? 4 : 0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={1.08}
            intensity={quality === "ultra" ? 0.82 : 0.62}
          />
          <Vignette eskil={false} offset={0.22} darkness={0.46} />
        </EffectComposer>
      )}
    </>
  );
}
