"use client";

import React from "react";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";

/**
 * Studio-quality 3-point lighting + procedural PMREM softbox reflections
 * and grounded soft contact shadow beneath the figure's shoes.
 */
export function StudioLighting() {
  return (
    <>
      <ambientLight intensity={0.42} color="#E2E8F0" />

      {/* Large Soft Key Light from Upper Left */}
      <directionalLight
        position={[-3.2, 4.6, 3.8]}
        intensity={2.15}
        color="#FFF5EC"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={15}
        shadow-camera-left={-2.5}
        shadow-camera-right={2.5}
        shadow-camera-top={2.5}
        shadow-camera-bottom={-2.5}
        shadow-bias={-0.0004}
      />

      {/* Gentle Front Fill Light */}
      <directionalLight position={[2.6, 2.0, 3.2]} intensity={0.75} color="#DBEAFE" />

      {/* Subtle Rim Light Behind Character */}
      <spotLight
        position={[1.8, 3.6, -3.5]}
        angle={0.55}
        penumbra={0.9}
        intensity={2.8}
        color="#FDE6D4"
      />

      {/* Procedural PMREM Studio Softboxes (zero external HDRI downloads) */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.0}
          color="#FFF7ED"
          position={[-4, 4, 4]}
          scale={[5, 5, 1]}
          target={[0, 0.8, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#E0F2FE"
          position={[4, 2, 3]}
          scale={4}
          target={[0, 0.8, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#FFE4D6"
          position={[0, 3, -5]}
          scale={[6, 3, 1]}
          target={[0, 0.9, 0]}
        />
      </Environment>

      {/* Soft Studio Contact Shadow Beneath Feet */}
      <ContactShadows
        position={[0, -0.02, 0]}
        opacity={0.62}
        scale={4.2}
        blur={2.2}
        far={2.4}
        color="#05070B"
      />
    </>
  );
}
