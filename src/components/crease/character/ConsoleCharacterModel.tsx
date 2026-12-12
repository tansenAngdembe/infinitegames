"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { CreaseCharacterDef } from "@/lib/crease/characters";
import { createConsoleCharacterMaterials } from "./materials";
import {
  type ConsoleCharacterAnimState,
  createAnimationControllerState,
  updateConsoleCharacterAnimation,
} from "./CharacterAnimationController";

interface ConsoleCharacterModelProps {
  character: CreaseCharacterDef;
  anim?: ConsoleCharacterAnimState;
  scale?: number;
  colorblind?: boolean;
  reducedMotion?: boolean;
  showContactShadow?: boolean;
}

/**
 * Collectible-toy 3D handheld-console robot character for CREASE.
 * Built with sculpted smooth-beveled geometry (RoundedBoxGeometry, ExtrudeGeometry,
 * TubeGeometry, CapsuleGeometry, SphereGeometry) — every console detail (recessed
 * face & display slot, raised D-pad, action & menu buttons, side speaker holes,
 * rear cartridge slot, shoulder/hip joints, oversized hands, and rounded shoes)
 * is real 3D geometry.
 *
 * Local coordinate convention:
 * - Bottom of both shoes rests flush at y = 0.00 (exact paper contact!).
 * - Front face looks toward +Z.
 */
export function ConsoleCharacterModel({
  character,
  anim = "idle",
  scale = 1,
  colorblind = false,
  reducedMotion = false,
  showContactShadow = true,
}: ConsoleCharacterModelProps) {
  const bodyGroupRef = useRef<THREE.Group>(null);
  const faceEyesRef = useRef<THREE.Group>(null);
  const mouthRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const shadowMeshRef = useRef<THREE.Mesh>(null);
  const ctrlRef = useRef(createAnimationControllerState());

  const mats = useMemo(
    () => createConsoleCharacterMaterials(character, colorblind),
    [character, colorblind]
  );

  useEffect(() => {
    return () => mats.dispose();
  }, [mats]);

  // Sculpted reusable 3D geometries (disposed cleanly on unmount)
  const geos = useMemo(() => {
    // 1. Main vertical handheld console body with soft collectible-toy bevels
    const mainBody = new RoundedBoxGeometry(0.56, 0.72, 0.28, 6, 0.075);

    // 2. Front face panel bezel frame (slightly raised border)
    const faceBezel = new RoundedBoxGeometry(0.45, 0.30, 0.032, 4, 0.028);

    // 3. Recessed lighter-ivory face plate inside the bezel
    const facePlate = new RoundedBoxGeometry(0.41, 0.26, 0.022, 4, 0.022);

    // 4. Curved smiling mouth (real 3D tube along bezier arc)
    const smileCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.068, 0.012, 0),
      new THREE.Vector3(0, -0.032, 0.008),
      new THREE.Vector3(0.068, 0.012, 0)
    );
    const smileTube = new THREE.TubeGeometry(smileCurve, 20, 0.0115, 10, false);

    // 5. Recessed horizontal display slot bezel + interior
    const slotBezel = new RoundedBoxGeometry(0.24, 0.064, 0.022, 3, 0.012);
    const slotInset = new RoundedBoxGeometry(0.21, 0.038, 0.018, 2, 0.008);

    // 6. Physically extruded & beveled D-pad cross geometry
    const armHalf = 0.024;
    const armLen = 0.068;
    const dpadShape = new THREE.Shape();
    dpadShape.moveTo(-armHalf, armLen);
    dpadShape.lineTo(armHalf, armLen);
    dpadShape.lineTo(armHalf, armHalf);
    dpadShape.lineTo(armLen, armHalf);
    dpadShape.lineTo(armLen, -armHalf);
    dpadShape.lineTo(armHalf, -armHalf);
    dpadShape.lineTo(armHalf, -armLen);
    dpadShape.lineTo(-armHalf, -armLen);
    dpadShape.lineTo(-armHalf, -armHalf);
    dpadShape.lineTo(-armLen, -armHalf);
    dpadShape.lineTo(-armLen, armHalf);
    dpadShape.lineTo(-armHalf, armHalf);
    dpadShape.closePath();

    const dpadGeo = new THREE.ExtrudeGeometry(dpadShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 3,
    });

    // 7. Rear battery cover plate & top cartridge ridge (back view polish!)
    const backPlate = new RoundedBoxGeometry(0.38, 0.28, 0.016, 3, 0.016);
    const cartridgeSlot = new RoundedBoxGeometry(0.32, 0.14, 0.02, 3, 0.012);

    // 8. Rounded collectible shoe geometry (flat sole at y = 0!)
    const shoeMain = new RoundedBoxGeometry(0.145, 0.095, 0.215, 5, 0.042);

    // 9. Soft radial contact shadow texture
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = 64;
    shadowCanvas.height = 64;
    const sctx = shadowCanvas.getContext("2d")!;
    const grad = sctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, "rgba(18, 14, 10, 0.85)");
    grad.addColorStop(0.6, "rgba(18, 14, 10, 0.35)");
    grad.addColorStop(1, "rgba(18, 14, 10, 0)");
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 64, 64);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);

    return {
      mainBody,
      faceBezel,
      facePlate,
      smileTube,
      slotBezel,
      slotInset,
      dpadGeo,
      backPlate,
      cartridgeSlot,
      shoeMain,
      shadowTex,
    };
  }, []);

  useEffect(() => {
    return () => {
      geos.mainBody.dispose();
      geos.faceBezel.dispose();
      geos.facePlate.dispose();
      geos.smileTube.dispose();
      geos.slotBezel.dispose();
      geos.slotInset.dispose();
      geos.dpadGeo.dispose();
      geos.backPlate.dispose();
      geos.cartridgeSlot.dispose();
      geos.shoeMain.dispose();
      geos.shadowTex.dispose();
    };
  }, [geos]);

  useFrame((state, delta) => {
    updateConsoleCharacterAnimation(
      {
        bodyGroup: bodyGroupRef.current,
        faceEyesGroup: faceEyesRef.current,
        mouthGroup: mouthRef.current,
        leftArmGroup: leftArmRef.current,
        rightArmGroup: rightArmRef.current,
        leftLegGroup: leftLegRef.current,
        rightLegGroup: rightLegRef.current,
        shadowMesh: shadowMeshRef.current,
      },
      ctrlRef.current,
      anim,
      state.clock.elapsedTime,
      delta,
      reducedMotion
    );
  });

  return (
    <group scale={scale}>
      {/* Soft Ground Contact Shadow (always flush at y = 0.004) */}
      {showContactShadow && (
        <mesh
          ref={shadowMeshRef}
          position={[0, 0.004, 0.01]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={1}
        >
          <planeGeometry args={[0.64, 0.56]} />
          <meshBasicMaterial
            map={geos.shadowTex}
            transparent
            opacity={0.34}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Animated Character Root */}
      <group ref={bodyGroupRef}>
        {/* ================= MAIN HANDHELD CONSOLE BODY ================= */}
        {/* Bottom of body sits at y = 0.24, center at y = 0.60, top at y = 0.96 */}
        <group position={[0, 0.6, 0]}>
          <mesh geometry={geos.mainBody} material={mats.body} castShadow receiveShadow />

          {/* ---------- UPPER FRONT FACE PANEL (Recessed Look) ---------- */}
          <group position={[0, 0.145, 0.132]}>
            <mesh geometry={geos.faceBezel} material={mats.button} castShadow receiveShadow />
            <mesh
              geometry={geos.facePlate}
              material={mats.facePanel}
              position={[0, 0, 0.008]}
              receiveShadow
            />

            {/* Two Expressive Circular Charcoal Eyes (with Blink) */}
            <group ref={faceEyesRef} position={[0, 0.025, 0.022]}>
              <mesh position={[-0.088, 0, 0]} material={mats.faceDetail} castShadow>
                <sphereGeometry args={[0.024, 16, 14]} />
              </mesh>
              <mesh position={[0.088, 0, 0]} material={mats.faceDetail} castShadow>
                <sphereGeometry args={[0.024, 16, 14]} />
              </mesh>
            </group>

            {/* Cute Sculpted 3D Curved Smiling Mouth */}
            <group ref={mouthRef} position={[0, -0.042, 0.021]}>
              <mesh geometry={geos.smileTube} material={mats.faceDetail} />
              {/* Rounded smile end-caps */}
              <mesh position={[-0.068, 0.012, 0]} material={mats.faceDetail}>
                <sphereGeometry args={[0.0115, 10, 10]} />
              </mesh>
              <mesh position={[0.068, 0.012, 0]} material={mats.faceDetail}>
                <sphereGeometry args={[0.0115, 10, 10]} />
              </mesh>
            </group>
          </group>

          {/* ---------- HORIZONTAL DISPLAY SLOT + RIGHT BUTTON ---------- */}
          <group position={[0, -0.055, 0.136]}>
            {/* Recessed horizontal display slot */}
            <group position={[-0.055, 0, 0]}>
              <mesh geometry={geos.slotBezel} material={mats.button} receiveShadow />
              <mesh
                geometry={geos.slotInset}
                material={mats.screenInset}
                position={[0, 0, 0.005]}
              />
            </group>
            {/* Circular button on the right of the display slot */}
            <mesh
              position={[0.145, 0, 0.008]}
              rotation={[Math.PI / 2, 0, 0]}
              material={mats.accentButton}
              castShadow
            >
              <cylinderGeometry args={[0.032, 0.035, 0.024, 20]} />
            </mesh>
          </group>

          {/* ---------- LOWER-LEFT RAISED 3D D-PAD ---------- */}
          <group position={[-0.125, -0.185, 0.134]}>
            <mesh geometry={geos.dpadGeo} material={mats.button} castShadow receiveShadow />
            {/* Subtle recessed thumb dimple */}
            <mesh position={[0, 0, 0.027]} material={mats.joint}>
              <sphereGeometry args={[0.012, 12, 10]} />
            </mesh>
          </group>

          {/* ---------- LOWER-RIGHT TWO CIRCULAR ACTION BUTTONS ---------- */}
          <group position={[0.12, -0.185, 0.138]}>
            {/* B button (lower-left of pair) */}
            <mesh
              position={[-0.042, -0.024, 0.008]}
              rotation={[Math.PI / 2, 0, 0]}
              material={mats.button}
              castShadow
            >
              <cylinderGeometry args={[0.034, 0.037, 0.026, 20]} />
            </mesh>
            {/* A button (upper-right of pair, subtle character tint) */}
            <mesh
              position={[0.044, 0.024, 0.008]}
              rotation={[Math.PI / 2, 0, 0]}
              material={mats.accentButton}
              castShadow
            >
              <cylinderGeometry args={[0.034, 0.037, 0.026, 20]} />
            </mesh>
          </group>

          {/* ---------- TWO SMALL BOTTOM MENU BUTTONS (SELECT / START) ---------- */}
          <group position={[0, -0.295, 0.138]}>
            <mesh position={[-0.048, 0, 0.005]} rotation={[0, 0, 0.32]} material={mats.button} castShadow>
              <capsuleGeometry args={[0.013, 0.032, 6, 12]} />
            </mesh>
            <mesh position={[0.048, 0, 0.005]} rotation={[0, 0, 0.32]} material={mats.button} castShadow>
              <capsuleGeometry args={[0.013, 0.032, 6, 12]} />
            </mesh>
          </group>

          {/* ---------- SIDE SPEAKER HOLES (Actual Recessed Depth) ---------- */}
          {([-1, 1] as const).map((side) => (
            <group key={`side_${side}`} position={[side * 0.278, 0.17, 0.01]}>
              {/* 4 recessed speaker holes per upper side panel */}
              {[-0.045, -0.015, 0.015, 0.045].map((dz, idx) => (
                <group key={idx} position={[0, (idx % 2 === 0 ? 0.018 : -0.018), dz]}>
                  <mesh
                    rotation={[0, 0, Math.PI / 2]}
                    material={mats.recessDark}
                  >
                    <cylinderGeometry args={[0.011, 0.011, 0.012, 12]} />
                  </mesh>
                </group>
              ))}
              {/* Subtle side volume wheel / power slider detail */}
              <mesh
                position={[side * 0.004, -0.14, 0]}
                material={mats.button}
                castShadow
              >
                <boxGeometry args={[0.014, 0.07, 0.036]} />
              </mesh>
            </group>
          ))}

          {/* ---------- BACK PANEL DETAILS (Cartridge Slot & Battery Cover) ---------- */}
          <group position={[0, 0, -0.136]}>
            <mesh
              geometry={geos.cartridgeSlot}
              material={mats.button}
              position={[0, 0.15, -0.004]}
              receiveShadow
            />
            <mesh
              geometry={geos.backPlate}
              material={mats.button}
              position={[0, -0.13, -0.004]}
              receiveShadow
            />
            {/* Small recessed screw dimples on back */}
            {[-0.14, 0.14].map((sx) => (
              <mesh key={sx} position={[sx, -0.13, -0.012]} material={mats.recessDark}>
                <sphereGeometry args={[0.01, 8, 8]} />
              </mesh>
            ))}
          </group>
        </group>

        {/* ================= ARTICULATED ROBOTIC ARMS & OVERSIZED HANDS ================= */}
        {([-1, 1] as const).map((side) => (
          <group
            key={`arm_${side}`}
            ref={side === -1 ? leftArmRef : rightArmRef}
            position={[side * 0.305, 0.56, 0.01]}
          >
            {/* Flexible Shoulder Ball Joint */}
            <mesh material={mats.joint} castShadow>
              <sphereGeometry args={[0.052, 16, 14]} />
            </mesh>
            {/* Short Rounded Robotic Arm */}
            <mesh
              position={[side * 0.035, -0.105, 0]}
              rotation={[0, 0, side * 0.18]}
              material={mats.body}
              castShadow
            >
              <capsuleGeometry args={[0.044, 0.12, 8, 16]} />
            </mesh>
            {/* Slightly Oversized Soft White Rounded Hand + Thumb */}
            <group position={[side * 0.058, -0.215, 0.01]}>
              <mesh material={mats.shoe} castShadow>
                <sphereGeometry args={[0.068, 18, 16]} />
              </mesh>
              <mesh position={[-side * 0.048, 0.015, 0.028]} material={mats.shoe} castShadow>
                <sphereGeometry args={[0.028, 12, 10]} />
              </mesh>
            </group>
          </group>
        ))}

        {/* ================= ARTICULATED ROBOTIC LEGS & ROUNDED SHOES ================= */}
        {/* Hip sits at y = 0.24; shoe sole rests cleanly at y = 0.00! */}
        {([-1, 1] as const).map((side) => (
          <group
            key={`leg_${side}`}
            ref={side === -1 ? leftLegRef : rightLegRef}
            position={[side * 0.135, 0.24, 0]}
          >
            {/* Mechanical Hip Joint */}
            <mesh position={[0, 0, 0]} material={mats.joint} castShadow>
              <sphereGeometry args={[0.048, 14, 12]} />
            </mesh>
            {/* Short Robotic Leg */}
            <mesh position={[0, -0.09, 0]} material={mats.body} castShadow>
              <capsuleGeometry args={[0.046, 0.085, 8, 16]} />
            </mesh>
            {/* Subtle Ankle Joint Ring */}
            <mesh position={[0, -0.155, 0]} material={mats.joint} castShadow>
              <cylinderGeometry args={[0.042, 0.046, 0.03, 14]} />
            </mesh>
            {/* Rounded White Shoe — height 0.095, center at -0.1925 => sole at -0.24 => world y = 0.00! */}
            <mesh
              geometry={geos.shoeMain}
              material={mats.shoe}
              position={[0, -0.1925, 0.032]}
              castShadow
              receiveShadow
            />
          </group>
        ))}
      </group>
    </group>
  );
}
