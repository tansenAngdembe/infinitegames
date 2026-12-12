"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { getBallDef } from "@/lib/bounceduel/characters";
import { BALL_RADIUS, type BallEntity } from "@/lib/bounceduel/core";
import { CharacterFace } from "./CharacterFace";
import { CharacterHeadphones } from "./CharacterHeadphones";
import { CharacterArmor } from "./CharacterArmor";
import { CharacterWeapon } from "./CharacterWeapon";
import { CharacterEffects } from "./CharacterEffects";

interface SphericalCharacter3DProps {
  ball: BallEntity;
  colorblind: boolean;
  reducedMotion: boolean;
}

function shortestAngleDiff(from: number, to: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Premium 3D spherical robotic ball character for Bounce Duel.
 *
 * Hierarchy (strictly decoupled from physics collider):
 *  Physics-Following Root Group (ball.x, BALL_RADIUS, ball.z)
 *    └── Squash-and-Stretch Impact Group
 *         ├── Rolling Metallic Core Sphere (physically rolls with velocity)
 *         ├── Opponent-Facing Gimbal (rotates smoothly toward aimAngle)
 *         │     ├── CharacterArmor (contoured metallic plates & rear core)
 *         │     ├── CharacterFace (real 3D eyes, blinking, animated brows)
 *         │     └── CharacterHeadphones (futuristic side cups + LED rings)
 *         ├── Weapon Aim Mount (CharacterWeapon with rotating barrels + flash)
 *         └── CharacterEffects (transparent glowing energy shield + auras)
 */
export function SphericalCharacter3D({
  ball,
  colorblind,
  reducedMotion,
}: SphericalCharacter3DProps) {
  const def = getBallDef(ball.ballId);
  const rootRef = useRef<THREE.Group>(null);
  const squashRef = useRef<THREE.Group>(null);
  const rollingCoreRef = useRef<THREE.Group>(null);
  const facingGimbalRef = useRef<THREE.Group>(null);
  const weaponGimbalRef = useRef<THREE.Group>(null);
  const coreMatRef = useRef<THREE.MeshPhysicalMaterial>(null);

  const prevVelRef = useRef({ vx: ball.vx, vz: ball.vz });
  const prevHeartsRef = useRef(ball.hearts);
  const squashAmtRef = useRef(0);
  const curYawRef = useRef(0);

  const primaryColor = colorblind ? def.colorblindColor : def.color;
  const glowColor =
    ball.ballId === "blue"
      ? "#38BDF8"
      : ball.ballId === "red"
        ? "#FB7185"
        : primaryColor;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    // Detect bounce or hit impulse -> trigger brief elastic squash-and-stretch
    const dvx = ball.vx - prevVelRef.current.vx;
    const dvz = ball.vz - prevVelRef.current.vz;
    const impulseMag = Math.hypot(dvx, dvz);
    if (impulseMag > 3.2 || ball.hearts < prevHeartsRef.current) {
      squashAmtRef.current = Math.min(0.24, Math.max(squashAmtRef.current, impulseMag * 0.025 + 0.1));
    }
    prevVelRef.current = { vx: ball.vx, vz: ball.vz };
    prevHeartsRef.current = ball.hearts;

    squashAmtRef.current = THREE.MathUtils.lerp(squashAmtRef.current, 0, Math.min(1, dt * 12));

    if (rootRef.current) {
      const posLerp = reducedMotion ? 1 : 1 - Math.exp(-24 * dt);
      rootRef.current.position.x = THREE.MathUtils.lerp(rootRef.current.position.x, ball.x, posLerp);
      rootRef.current.position.z = THREE.MathUtils.lerp(rootRef.current.position.z, ball.z, posLerp);

      // Subtle floating/bouncing energy while alive, flush with arena floor
      const bob = ball.alive && !reducedMotion ? Math.abs(Math.sin(t * 6.5 + ball.slot)) * 0.03 : 0;
      rootRef.current.position.y = BALL_RADIUS + bob;

      // Smooth defeat dizzy-spin & deflate disappearance (ONLY on actual defeat!)
      const targetScale = ball.alive ? 1 : ball.expression === "dizzy" ? 0.84 : 0.001;
      const nextS = THREE.MathUtils.lerp(rootRef.current.scale.x, targetScale, Math.min(1, dt * 10));
      rootRef.current.scale.setScalar(Math.max(0.001, nextS));

      // CRITICAL FIX: Character MUST stay visible during normal hits!
      // Only hide once defeated & fully deflated.
      rootRef.current.visible = ball.alive || nextS > 0.02;
    }

    // Brief white/red emissive impact flash on hit without ever hiding the character
    if (coreMatRef.current) {
      if (ball.alive && ball.invulnTimer > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 42);
        coreMatRef.current.emissive.set(pulse > 0.5 ? "#FFFFFF" : "#FF3B5C");
        coreMatRef.current.emissiveIntensity = 0.9 + pulse * 0.6;
      } else {
        coreMatRef.current.emissive.set(def.emissiveColor);
        coreMatRef.current.emissiveIntensity = 0.22;
      }
    }

    if (squashRef.current && !reducedMotion) {
      const sq = squashAmtRef.current;
      squashRef.current.scale.set(1 + sq, 1 - sq * 0.85, 1 + sq);
    }

    // Physically roll the inner metallic sphere based on velocity (angular speed = v / R)
    if (rollingCoreRef.current && !reducedMotion) {
      rollingCoreRef.current.rotation.x += (ball.vz / BALL_RADIUS) * dt;
      rollingCoreRef.current.rotation.z -= (ball.vx / BALL_RADIUS) * dt;
    }

    // Smoothly orient face & headphones toward opponent (aimAngle -> +Z face needs Math.PI/2 - aimAngle)
    if (facingGimbalRef.current) {
      const desiredYaw = ball.alive ? Math.PI / 2 - ball.aimAngle : curYawRef.current + dt * 12;
      const yawLerp = reducedMotion ? 1 : 1 - Math.exp(-10 * dt);
      curYawRef.current += shortestAngleDiff(curYawRef.current, desiredYaw) * yawLerp;
      facingGimbalRef.current.rotation.y = curYawRef.current;
    }

    // Weapon gimbal aligns directly with aimAngle (+X local axis)
    if (weaponGimbalRef.current) {
      weaponGimbalRef.current.rotation.y = -ball.aimAngle;
    }
  });

  return (
    <group ref={rootRef} position={[ball.x, BALL_RADIUS, ball.z]}>
      <group ref={squashRef}>
        {/* 1. Physically Rolling Glossy Metallic Sphere Core */}
        <group ref={rollingCoreRef}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[BALL_RADIUS, 36, 28]} />
            <meshPhysicalMaterial
              ref={coreMatRef}
              color={primaryColor}
              emissive={def.emissiveColor}
              emissiveIntensity={0.22}
              metalness={0.62}
              roughness={0.16}
              clearcoat={0.95}
              clearcoatRoughness={0.1}
              reflectivity={0.9}
            />
          </mesh>
          {/* Subtle Metallic Meridian Seam Rings that visibly roll with velocity */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[BALL_RADIUS + 0.004, 0.009, 6, 36]} />
            <meshStandardMaterial color="#0F172A" metalness={0.88} roughness={0.25} />
          </mesh>
        </group>

        {/* 2. Opponent-Facing Gimbal (Armor, 3D Face, Futuristic Headphones) */}
        <group ref={facingGimbalRef}>
          <CharacterArmor primaryColor={primaryColor} glowColor={glowColor} />
          <CharacterFace
            expression={ball.expression}
            glowColor={glowColor}
            reducedMotion={reducedMotion}
          />
          <CharacterHeadphones primaryColor={primaryColor} glowColor={glowColor} />
        </group>

        {/* 3. Integrated Front-Side Sci-Fi Weapon Mount (only when carrying a weapon!) */}
        {ball.alive && ball.weapon && (
          <group ref={weaponGimbalRef}>
            <CharacterWeapon
              weapon={ball.weapon}
              teamGlowColor={glowColor}
              swordSwingTimer={ball.swordSwingTimer}
              weaponCooldown={ball.weaponCooldown}
            />
          </group>
        )}

        {/* Small Visual Marker Above Weapon Owner */}
        {ball.alive && ball.weapon && (
          <Html position={[0, BALL_RADIUS + 0.56, 0]} center distanceFactor={15} style={{ pointerEvents: "none" }}>
            <span className="rounded-full border border-amber-300/80 bg-slate-950/90 px-2 py-0.5 text-[10px] font-black tracking-wider text-amber-300 shadow">
              GUN
            </span>
          </Html>
        )}

        {/* 4. Active Energy Shield & Power-up Auras */}
        <CharacterEffects
          shieldHp={ball.shieldActiveTimer > 0 ? 1 : 0}
          magnetTimer={ball.magnetTimer}
          bootsTimer={ball.bootsTimer}
          teamGlowColor={glowColor}
          alive={ball.alive}
        />
      </group>
    </group>
  );
}
