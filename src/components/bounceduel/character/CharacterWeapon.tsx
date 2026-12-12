"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BALL_RADIUS } from "@/lib/bounceduel/core";
import { getWeaponDef, type WeaponId } from "@/lib/bounceduel/weapons";

interface CharacterWeaponProps {
  weapon: WeaponId;
  teamGlowColor: string;
  swordSwingTimer: number;
  weaponCooldown: number;
}

/**
 * Integrated futuristic weapon mount attached to the front-side gimbal of the
 * spherical robotic ball. Features a 6-barrel rotating sci-fi minigun,
 * glowing team-colored LED accents, recoil kickback, and muzzle flash.
 */
export function CharacterWeapon({
  weapon,
  teamGlowColor,
  swordSwingTimer,
  weaponCooldown,
}: CharacterWeaponProps) {
  const wDef = getWeaponDef(weapon);
  const barrelGroupRef = useRef<THREE.Group>(null);
  const recoilGroupRef = useRef<THREE.Group>(null);
  const muzzleRef = useRef<THREE.Mesh>(null);
  const prevCooldownRef = useRef(weaponCooldown);
  const flashTimerRef = useRef(0);
  const recoilRef = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // Detect fresh shot when cooldown jumps up
    if (weaponCooldown > prevCooldownRef.current + 0.08) {
      flashTimerRef.current = 0.085;
      recoilRef.current = 0.14;
    }
    prevCooldownRef.current = weaponCooldown;

    if (flashTimerRef.current > 0) {
      flashTimerRef.current = Math.max(0, flashTimerRef.current - dt);
    }
    recoilRef.current = THREE.MathUtils.lerp(recoilRef.current, 0, Math.min(1, dt * 16));

    if (recoilGroupRef.current) {
      recoilGroupRef.current.position.x = -recoilRef.current;
    }
    if (barrelGroupRef.current) {
      const spinSpeed = flashTimerRef.current > 0 ? 28 : 8;
      barrelGroupRef.current.rotation.x += dt * spinSpeed;
    }
    if (muzzleRef.current) {
      muzzleRef.current.visible = flashTimerRef.current > 0;
      const s = 0.8 + flashTimerRef.current * 6;
      muzzleRef.current.scale.set(s, s, s);
    }
  });

  // Weapon mounts along +X (front-side gimbal) so parent rotation.y = -aimAngle aims at target
  if (weapon === "sword") {
    const swingAngle =
      swordSwingTimer > 0 ? Math.sin((swordSwingTimer / 0.24) * Math.PI) * 1.7 : 0;
    return (
      <group rotation={[0, -0.45 + swingAngle, 0]} position={[BALL_RADIUS + 0.08, 0.02, 0.14]}>
        <mesh position={[0.56, 0, 0]} castShadow>
          <boxGeometry args={[1.05, 0.06, 0.16]} />
          <meshStandardMaterial
            color={wDef.color}
            emissive={wDef.color}
            emissiveIntensity={1.1}
            roughness={0.18}
          />
        </mesh>
        <mesh position={[0.04, 0, 0]}>
          <boxGeometry args={[0.16, 0.2, 0.28]} />
          <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>
    );
  }

  if (weapon === "boomerang") {
    return (
      <group position={[BALL_RADIUS + 0.24, 0.04, 0.14]} rotation={[Math.PI / 2, 0, 0.5]}>
        <mesh castShadow>
          <torusGeometry args={[0.25, 0.055, 10, 16, Math.PI * 1.15]} />
          <meshStandardMaterial
            color={wDef.color}
            emissive={wDef.color}
            emissiveIntensity={0.95}
            metalness={0.4}
          />
        </mesh>
      </group>
    );
  }

  // Signature Compact Sci-Fi Multi-Barrel Minigun (for minigun & pistol default look, or scaled per weapon)
  const isMinigunStyle = weapon === "minigun" || weapon === "pistol";
  const barrelLen =
    weapon === "sniper" ? 0.86 : weapon === "laser" ? 0.62 : weapon === "shotgun" ? 0.52 : 0.48;

  return (
    <group position={[BALL_RADIUS + 0.1, -0.02, 0.22]}>
      {/* Gimbal Mounting Bracket */}
      <mesh position={[-0.06, 0, -0.06]} castShadow>
        <boxGeometry args={[0.16, 0.14, 0.16]} />
        <meshStandardMaterial color="#1E293B" metalness={0.82} roughness={0.26} />
      </mesh>

      <group ref={recoilGroupRef}>
        {/* Main Receiver Housing (Metallic Black / Dark Gray) */}
        <mesh position={[0.12, 0, 0]} castShadow>
          <boxGeometry args={[0.34, 0.22, 0.22]} />
          <meshStandardMaterial color="#111827" metalness={0.78} roughness={0.28} />
        </mesh>

        {/* Glowing Team LED Strip on Receiver Side */}
        <mesh position={[0.12, 0.04, 0.115]}>
          <boxGeometry args={[0.24, 0.035, 0.015]} />
          <meshStandardMaterial
            color={teamGlowColor}
            emissive={teamGlowColor}
            emissiveIntensity={1.6}
          />
        </mesh>

        {isMinigunStyle ? (
          /* 6-Barrel Rotating Sci-Fi Minigun Assembly */
          <group ref={barrelGroupRef} position={[0.48, 0, 0]}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const a = (i / 6) * Math.PI * 2;
              return (
                <mesh
                  key={i}
                  position={[0, Math.cos(a) * 0.062, Math.sin(a) * 0.062]}
                  rotation={[0, 0, Math.PI / 2]}
                  castShadow
                >
                  <cylinderGeometry args={[0.022, 0.022, barrelLen, 8]} />
                  <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.22} />
                </mesh>
              );
            })}
            {/* Barrel Clamp Rings with Glowing Accent */}
            <mesh position={[0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.095, 0.095, 0.055, 14]} />
              <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.098, 0.098, 0.02, 14]} />
              <meshStandardMaterial
                color={teamGlowColor}
                emissive={teamGlowColor}
                emissiveIntensity={1.5}
              />
            </mesh>
          </group>
        ) : (
          /* Heavy Sci-Fi Cannon Barrel (Shotgun / Sniper / Bomb / Laser) */
          <group position={[0.28 + barrelLen * 0.4, 0, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry
                args={[
                  weapon === "bomb" ? 0.095 : 0.058,
                  weapon === "bomb" ? 0.11 : 0.072,
                  barrelLen,
                  14,
                ]}
              />
              <meshStandardMaterial color="#1E293B" metalness={0.84} roughness={0.22} />
            </mesh>
            <mesh position={[barrelLen * 0.45, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.085, 0.085, 0.06, 14]} />
              <meshStandardMaterial
                color={wDef.color}
                emissive={wDef.color}
                emissiveIntensity={1.5}
              />
            </mesh>
          </group>
        )}

        {/* Muzzle Flash Burst Cone */}
        <mesh
          ref={muzzleRef}
          visible={false}
          position={[0.35 + barrelLen, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
        >
          <coneGeometry args={[0.14, 0.34, 8]} />
          <meshBasicMaterial color={teamGlowColor} transparent opacity={0.9} />
        </mesh>
      </group>
    </group>
  );
}
