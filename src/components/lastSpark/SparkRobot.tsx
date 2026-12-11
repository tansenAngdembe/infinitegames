"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { SparkAnimState, SparkExpression } from "@/lib/lastSpark/types";

interface SparkRobotProps {
  animState?: SparkAnimState;
  animStateRef?: React.MutableRefObject<SparkAnimState>;
  expression?: SparkExpression;
  expressionRef?: React.MutableRefObject<SparkExpression>;
  batteryPct?: number;
  batteryRef?: React.MutableRefObject<number>;
  scale?: number;
}

/**
 * Collectible chibi 3D maintenance robot SPARK:
 * - Proportions: 45% oversized rounded head, 30% compact torso, 25% rounded legs/feet
 * - Smooth sculpted white & warm-gray metallic vinyl body
 * - Glowing cyan chest energy core (pulses & shifts to amber when low battery)
 * - Glossy dark faceplate with 6 animated cyan-blue facial expressions + natural blinking
 * - Springy glowing top antenna + articulated arms & legs
 */
export function SparkRobot({
  animState = "idle",
  animStateRef,
  expression = "normal",
  expressionRef,
  batteryPct = 100,
  batteryRef,
  scale = 1,
}: SparkRobotProps) {
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const antennaRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Group>(null);
  const rightEyeRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const headGeo = useMemo(() => {
    // Smooth rounded TV/vinyl-figurine chibi helmet via LatheGeometry
    const pts: THREE.Vector2[] = [];
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = (t - 0.5) * Math.PI;
      const y = Math.sin(ang) * 0.34;
      const sq = Math.pow(Math.abs(Math.cos(ang)), 0.72);
      const r = Math.max(0.001, sq * 0.42);
      pts.push(new THREE.Vector2(r, y));
    }
    const geo = new THREE.LatheGeometry(pts, 36);
    geo.scale(1.12, 0.96, 0.92);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const torsoGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.01, -0.2),
      new THREE.Vector2(0.21, -0.19),
      new THREE.Vector2(0.25, -0.04),
      new THREE.Vector2(0.24, 0.14),
      new THREE.Vector2(0.18, 0.22),
      new THREE.Vector2(0.01, 0.22),
    ];
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.scale(1.02, 1.0, 0.88);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      headGeo.dispose();
      torsoGeo.dispose();
    };
  }, [headGeo, torsoGeo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const lerp = Math.min(1, dt * 13);

    const mode = animStateRef ? animStateRef.current : animState;
    const expr = expressionRef ? expressionRef.current : expression;
    const batt = batteryRef ? batteryRef.current : batteryPct;

    // Blinking every 3.6s
    const blinkCycle = t % 3.6;
    let blinkY = 1;
    if (blinkCycle > 3.44) {
      blinkY = Math.max(0.08, Math.abs(Math.cos(((blinkCycle - 3.44) / 0.16) * Math.PI)));
    }

    // Expression eye scaling & tilt
    let eyeScaleY = blinkY;
    let eyeRotL = 0;
    let eyeRotR = 0;
    if (expr === "happy") {
      eyeScaleY = 0.45;
      eyeRotL = -0.22;
      eyeRotR = 0.22;
    } else if (expr === "worried" || expr === "low_energy") {
      eyeScaleY = 0.62 * blinkY;
      eyeRotL = 0.24;
      eyeRotR = -0.24;
    } else if (expr === "surprised") {
      eyeScaleY = 1.28;
    } else if (expr === "confused") {
      eyeRotL = 0.28;
      eyeRotR = 0.0;
    }

    if (leftEyeRef.current) {
      leftEyeRef.current.scale.y = THREE.MathUtils.lerp(leftEyeRef.current.scale.y, eyeScaleY, lerp);
      leftEyeRef.current.rotation.z = THREE.MathUtils.lerp(leftEyeRef.current.rotation.z, eyeRotL, lerp);
    }
    if (rightEyeRef.current) {
      rightEyeRef.current.scale.y = THREE.MathUtils.lerp(rightEyeRef.current.scale.y, eyeScaleY, lerp);
      rightEyeRef.current.rotation.z = THREE.MathUtils.lerp(rightEyeRef.current.rotation.z, eyeRotR, lerp);
    }

    // Chest core glow reflects battery level
    if (coreMatRef.current) {
      const low = batt < 22;
      const pulse = 1.4 + Math.sin(t * (low ? 9 : 3.2)) * 0.45;
      coreMatRef.current.color.set(low ? "#F59E0B" : "#38BDF8");
      coreMatRef.current.emissive.set(low ? "#F59E0B" : "#22D3EE");
      coreMatRef.current.emissiveIntensity = pulse;
    }

    // Body & limb animations
    let bodyY = Math.sin(t * 2.5) * 0.018;
    let bodyRotX = 0;
    let headRotZ = Math.sin(t * 1.4) * 0.04;
    let headRotX = 0;
    let lArmX = 0;
    let rArmX = 0;
    let lLegX = 0;
    let rLegX = 0;

    if (mode === "walk" || mode === "run") {
      const freq = mode === "run" ? 13 : 8.5;
      const amp = mode === "run" ? 0.72 : 0.48;
      const s = Math.sin(t * freq);
      bodyY = Math.abs(Math.cos(t * freq)) * (mode === "run" ? 0.065 : 0.035);
      bodyRotX = mode === "run" ? 0.14 : 0.06;
      lLegX = s * amp;
      rLegX = -s * amp;
      lArmX = -s * amp * 0.85;
      rArmX = s * amp * 0.85;
    } else if (mode === "jump") {
      bodyY = 0.06;
      lArmX = -1.1;
      rArmX = -1.1;
      lLegX = 0.35;
      rLegX = -0.25;
    } else if (mode === "carry") {
      const s = Math.sin(t * 8);
      lArmX = -1.25;
      rArmX = -1.25;
      lLegX = s * 0.32;
      rLegX = -s * 0.32;
    } else if (mode === "interact") {
      rArmX = -1.1 + Math.sin(t * 16) * 0.25;
      lArmX = -0.35;
      headRotX = 0.12;
    } else if (mode === "celebrate") {
      bodyY = Math.abs(Math.sin(t * 7.5)) * 0.18;
      lArmX = -2.4;
      rArmX = -2.4;
      headRotZ = Math.sin(t * 5) * 0.14;
    } else if (mode === "low_energy") {
      bodyRotX = 0.18;
      headRotX = 0.22;
      lArmX = 0.2;
      rArmX = 0.2;
    }

    if (rootRef.current) {
      rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, bodyY, lerp);
      rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, bodyRotX, lerp);
    }
    if (headRef.current) {
      headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, headRotX, lerp);
      headRef.current.rotation.z = THREE.MathUtils.lerp(headRef.current.rotation.z, headRotZ, lerp);
    }
    if (antennaRef.current) {
      antennaRef.current.rotation.z = Math.sin(t * 4.2) * 0.12;
    }
    if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, lArmX, lerp);
    if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, rArmX, lerp);
    if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, lLegX, lerp);
    if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, rLegX, lerp);
  });

  return (
    <group scale={scale}>
      <group ref={rootRef}>
        {/* LEGS & ROUNDED FEET (~25% height) */}
        {([-1, 1] as const).map((side) => (
          <group
            key={side}
            ref={side === -1 ? leftLegRef : rightLegRef}
            position={[side * 0.13, 0.26, 0]}
          >
            {/* Hip Joint */}
            <mesh position={[0, 0.02, 0]}>
              <sphereGeometry args={[0.065, 14, 14]} />
              <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.5} />
            </mesh>
            {/* Lower Leg */}
            <mesh position={[0, -0.09, 0]} castShadow>
              <capsuleGeometry args={[0.062, 0.1, 10, 14]} />
              <meshPhysicalMaterial color="#E6E9EF" roughness={0.35} clearcoat={0.3} />
            </mesh>
            {/* Rounded Boot Foot */}
            <mesh position={[0, -0.2, 0.03]} scale={[1.05, 0.65, 1.38]} castShadow>
              <sphereGeometry args={[0.08, 16, 14]} />
              <meshPhysicalMaterial color="#CBD5E1" roughness={0.32} metalness={0.2} clearcoat={0.35} />
            </mesh>
          </group>
        ))}

        {/* COMPACT ROBOT TORSO (~30% height) */}
        <group position={[0, 0.52, 0]}>
          <mesh geometry={torsoGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#F3F5F8"
              roughness={0.32}
              metalness={0.12}
              clearcoat={0.42}
              clearcoatRoughness={0.28}
            />
          </mesh>
          {/* Warm-Gray Collar Trim */}
          <mesh position={[0, 0.21, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.15, 0.032, 10, 22]} />
            <meshStandardMaterial color="#64748B" roughness={0.4} metalness={0.5} />
          </mesh>
          {/* Glowing Blue Chest Energy Core */}
          <mesh position={[0, 0.02, 0.215]}>
            <cylinderGeometry args={[0.095, 0.095, 0.03, 20]} />
            <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.02, 0.23]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.072, 0.072, 0.025, 20]} />
            <meshStandardMaterial
              ref={coreMatRef}
              color="#38BDF8"
              emissive="#22D3EE"
              emissiveIntensity={1.8}
              toneMapped={false}
            />
          </mesh>
          {/* Compact Backpack Battery Pack */}
          <mesh position={[0, 0.03, -0.21]} castShadow>
            <boxGeometry args={[0.26, 0.26, 0.12]} />
            <meshPhysicalMaterial color="#D8DEE6" roughness={0.38} metalness={0.18} clearcoat={0.25} />
          </mesh>
        </group>

        {/* ARTICULATED MECHANICAL ARMS */}
        {([-1, 1] as const).map((side) => (
          <group
            key={side}
            ref={side === -1 ? leftArmRef : rightArmRef}
            position={[side * 0.29, 0.62, 0]}
          >
            <mesh>
              <sphereGeometry args={[0.062, 14, 14]} />
              <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.5} />
            </mesh>
            <mesh position={[side * 0.02, -0.13, 0]} castShadow>
              <capsuleGeometry args={[0.056, 0.14, 10, 14]} />
              <meshPhysicalMaterial color="#F1F5F9" roughness={0.34} clearcoat={0.35} />
            </mesh>
            {/* Rounded Mitt Hand */}
            <mesh position={[side * 0.02, -0.25, 0.01]} castShadow>
              <sphereGeometry args={[0.068, 16, 16]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.35} metalness={0.35} />
            </mesh>
          </group>
        ))}

        {/* OVERSIZED CHIBI HEAD (~45% height) */}
        <group ref={headRef} position={[0, 1.07, 0]}>
          {/* Smooth White/Warm-Gray Helmet Shell */}
          <mesh geometry={headGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#F8FAFC"
              roughness={0.28}
              metalness={0.1}
              clearcoat={0.52}
              clearcoatRoughness={0.22}
            />
          </mesh>

          {/* Glossy Dark Visor Faceplate */}
          <mesh position={[0, -0.01, 0.29]} scale={[1.0, 0.72, 0.45]}>
            <sphereGeometry args={[0.32, 28, 20]} />
            <meshPhysicalMaterial
              color="#0B1324"
              roughness={0.12}
              metalness={0.2}
              clearcoat={0.95}
              clearcoatRoughness={0.08}
            />
          </mesh>

          {/* Large Expressive Glowing Cyan-Blue Eyes */}
          {([-1, 1] as const).map((side) => (
            <group
              key={side}
              ref={side === -1 ? leftEyeRef : rightEyeRef}
              position={[side * 0.125, 0.0, 0.425]}
              rotation={[0, side * 0.22, 0]}
            >
              <mesh scale={[1.0, 1.22, 0.35]}>
                <sphereGeometry args={[0.068, 18, 18]} />
                <meshStandardMaterial
                  color="#67E8F9"
                  emissive="#22D3EE"
                  emissiveIntensity={2.4}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[side * -0.02, 0.028, 0.022]}>
                <sphereGeometry args={[0.018, 10, 10]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>
            </group>
          ))}

          {/* Cute Rounded Ear-Pods on Sides of Head */}
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * 0.46, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.11, 0.11, 0.07, 18]} />
                <meshStandardMaterial color="#CBD5E1" roughness={0.35} metalness={0.35} />
              </mesh>
              <mesh position={[0, side * 0.038, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.015, 16]} />
                <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.4} toneMapped={false} />
              </mesh>
            </group>
          ))}

          {/* Top Springy Antenna with Glowing Cyan Bulb */}
          <group ref={antennaRef} position={[0, 0.33, 0]}>
            <mesh position={[0, 0.1, 0]}>
              <cylinderGeometry args={[0.014, 0.02, 0.2, 10]} />
              <meshStandardMaterial color="#64748B" roughness={0.35} metalness={0.65} />
            </mesh>
            <mesh position={[0, 0.22, 0]}>
              <sphereGeometry args={[0.052, 16, 16]} />
              <meshStandardMaterial
                color="#67E8F9"
                emissive="#22D3EE"
                emissiveIntensity={2.5}
                toneMapped={false}
              />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
