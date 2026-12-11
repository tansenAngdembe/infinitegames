"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ChibiCharacterConfig } from "./types";

interface CharacterFaceProps {
  config: ChibiCharacterConfig;
  leftEyeRef?: React.RefObject<THREE.Group | null>;
  rightEyeRef?: React.RefObject<THREE.Group | null>;
}

function createRoundedRectGeometry(w: number, h: number, r: number, depth: number) {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

/**
 * Collectible anime chibi face:
 * - Large dark rounded-rectangle eyes with thick upper eyelashes
 * - Subtle reddish-brown lower crescent iris highlights & glossy catchlights
 * - Slightly shy angled eyebrows & soft blush marks
 * - Tiny sculpted nose & subtle shy mouth
 */
export function CharacterFace({ config, leftEyeRef, rightEyeRef }: CharacterFaceProps) {
  const { eyeGeo, irisGeo, lashGeo, browGeo } = useMemo(() => {
    return {
      eyeGeo: createRoundedRectGeometry(0.145, 0.165, 0.042, 0.025),
      irisGeo: createRoundedRectGeometry(0.092, 0.06, 0.026, 0.014),
      lashGeo: createRoundedRectGeometry(0.18, 0.036, 0.014, 0.022),
      browGeo: createRoundedRectGeometry(0.14, 0.016, 0.007, 0.012),
    };
  }, []);

  useEffect(() => {
    return () => {
      eyeGeo.dispose();
      irisGeo.dispose();
      lashGeo.dispose();
      browGeo.dispose();
    };
  }, [eyeGeo, irisGeo, lashGeo, browGeo]);

  return (
    <group name="CharacterFace">
      {/* Left & Right Eyes */}
      {([-1, 1] as const).map((side) => {
        const ref = side === -1 ? leftEyeRef : rightEyeRef;
        return (
          <group
            key={side}
            position={[side * 0.185, -0.105, 0.435]}
            rotation={[0.04, side * 0.24, side * -0.03]}
          >
            {/* Animated Blink Group */}
            <group ref={ref}>
              {/* Main Dark Glossy Eye */}
              <mesh geometry={eyeGeo}>
                <meshPhysicalMaterial
                  color={config.eyeBaseColor}
                  roughness={0.14}
                  metalness={0.05}
                  clearcoat={0.85}
                  clearcoatRoughness={0.1}
                />
              </mesh>

              {/* Reddish-Brown Lower Crescent Highlight */}
              <mesh geometry={irisGeo} position={[0, -0.044, 0.013]}>
                <meshStandardMaterial
                  color={config.eyeIrisColor}
                  emissive={config.eyeIrisColor}
                  emissiveIntensity={0.28}
                  roughness={0.22}
                />
              </mesh>

              {/* Subtle Glossy Specular Catchlight */}
              <mesh position={[side * -0.032, 0.026, 0.022]}>
                <sphereGeometry args={[0.016, 12, 12]} />
                <meshBasicMaterial color="#FFF6F0" transparent opacity={0.82} />
              </mesh>

              {/* Thick Dark Upper Eyelash Bar */}
              <mesh
                geometry={lashGeo}
                position={[0, 0.086, 0.012]}
                rotation={[0, 0, side * -0.04]}
              >
                <meshStandardMaterial color="#120C0B" roughness={0.35} />
              </mesh>
            </group>

            {/* Soft Blush Accent above/under eyes */}
            <mesh position={[side * 0.015, 0.135, -0.005]} scale={[1.2, 0.45, 0.4]}>
              <sphereGeometry args={[0.032, 12, 12]} />
              <meshStandardMaterial
                color={config.blushColor}
                roughness={0.75}
                transparent
                opacity={0.45}
              />
            </mesh>
            <mesh position={[side * 0.055, -0.105, -0.012]} scale={[1.45, 0.72, 0.35]}>
              <sphereGeometry args={[0.04, 12, 12]} />
              <meshStandardMaterial
                color={config.blushColor}
                roughness={0.8}
                transparent
                opacity={0.3}
              />
            </mesh>

            {/* Shy Slightly Worried Angled Eyebrow */}
            <mesh
              geometry={browGeo}
              position={[0, 0.195, -0.008]}
              rotation={[0, 0, side * -0.22]}
            >
              <meshStandardMaterial color="#241714" roughness={0.5} />
            </mesh>
          </group>
        );
      })}

      {/* Tiny Sculpted Nose */}
      <mesh position={[0, -0.195, 0.472]} scale={[0.9, 0.75, 0.85]}>
        <sphereGeometry args={[0.022, 12, 12]} />
        <meshPhysicalMaterial color={config.skinColor} roughness={0.5} clearcoat={0.12} />
      </mesh>

      {/* Subtle Cute Shy Mouth */}
      <mesh position={[0, -0.265, 0.454]} rotation={[0.15, 0, 0]} scale={[1.4, 0.48, 0.5]}>
        <capsuleGeometry args={[0.012, 0.022, 6, 10]} />
        <meshStandardMaterial color="#8E5649" roughness={0.55} />
      </mesh>
    </group>
  );
}
