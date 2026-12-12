"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getBallDef, type BallExpression } from "@/lib/bounceduel/characters";
import { BALL_RADIUS, type BallEntity } from "@/lib/bounceduel/core";
import { getWeaponDef, type WeaponId } from "@/lib/bounceduel/weapons";

function createFaceCanvasTexture(expr: BallExpression): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const drawWhiteEye = (cx: number, cy: number, rx: number, ry: number, pupilOffsetY = 0) => {
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.arc(cx, cy + pupilOffsetY, Math.min(rx, ry) * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 6 + pupilOffsetY, 5, 0, Math.PI * 2);
    ctx.fill();
  };

  if (expr === "dead" || expr === "dizzy") {
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 11;
    // X eyes
    for (const cx of [86, 170]) {
      ctx.beginPath();
      ctx.moveTo(cx - 18, 88);
      ctx.lineTo(cx + 18, 124);
      ctx.moveTo(cx + 18, 88);
      ctx.lineTo(cx - 18, 124);
      ctx.stroke();
    }
    // Wavy dizzy mouth
    ctx.beginPath();
    ctx.moveTo(92, 174);
    ctx.quadraticCurveTo(110, 158, 128, 174);
    ctx.quadraticCurveTo(146, 190, 164, 174);
    ctx.stroke();
  } else if (expr === "hurt") {
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 10;
    // > < wince eyes
    ctx.beginPath();
    ctx.moveTo(68, 90);
    ctx.lineTo(100, 108);
    ctx.lineTo(68, 124);
    ctx.moveTo(188, 90);
    ctx.lineTo(156, 108);
    ctx.lineTo(188, 124);
    ctx.stroke();
    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.ellipse(128, 170, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expr === "angry") {
    drawWhiteEye(86, 110, 22, 22, 2);
    drawWhiteEye(170, 110, 22, 22, 2);
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(58, 76);
    ctx.lineTo(108, 94);
    ctx.moveTo(198, 76);
    ctx.lineTo(148, 94);
    ctx.stroke();
    // Gritted frown
    ctx.beginPath();
    ctx.moveTo(96, 174);
    ctx.quadraticCurveTo(128, 152, 160, 174);
    ctx.stroke();
  } else if (expr === "worried" || expr === "scared") {
    drawWhiteEye(86, 110, 24, expr === "scared" ? 28 : 22, 2);
    drawWhiteEye(170, 110, 24, expr === "scared" ? 28 : 22, 2);
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(62, 86);
    ctx.lineTo(102, 74);
    ctx.moveTo(194, 86);
    ctx.lineTo(154, 74);
    ctx.stroke();
    if (expr === "scared") {
      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.ellipse(128, 174, 18, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(98, 172);
      ctx.quadraticCurveTo(128, 158, 158, 172);
      ctx.stroke();
    }
  } else if (expr === "sleepy") {
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(64, 112);
    ctx.lineTo(106, 112);
    ctx.moveTo(150, 112);
    ctx.lineTo(192, 112);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 168, 12, 0, Math.PI * 2);
    ctx.stroke();
  } else if (expr === "goofy") {
    drawWhiteEye(86, 108, 26, 26, -4);
    drawWhiteEye(170, 112, 19, 19, 4);
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(86, 162);
    ctx.quadraticCurveTo(128, 196, 170, 162);
    ctx.stroke();
    // Playful tongue
    ctx.fillStyle = "#FB7185";
    ctx.beginPath();
    ctx.arc(138, 178, 13, 0, Math.PI);
    ctx.fill();
  } else if (expr === "smug" || expr === "winning" || expr === "cool") {
    drawWhiteEye(86, 108, 22, 22, 0);
    drawWhiteEye(170, 108, 22, 22, 0);
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 10;
    ctx.beginPath();
    if (expr === "winning") {
      ctx.moveTo(84, 156);
      ctx.quadraticCurveTo(128, 204, 172, 156);
    } else {
      ctx.moveTo(94, 164);
      ctx.quadraticCurveTo(132, 184, 168, 154);
    }
    ctx.stroke();
  } else {
    drawWhiteEye(86, 108, 22, 22, 0);
    drawWhiteEye(170, 108, 22, 22, 0);
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(96, 164);
    ctx.quadraticCurveTo(128, 184, 160, 164);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function AttachedWeapon3D({
  weapon,
  swordSwingTimer,
}: {
  weapon: WeaponId;
  swordSwingTimer: number;
}) {
  const wDef = getWeaponDef(weapon);
  const barrelRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (barrelRef.current && weapon === "minigun") {
      barrelRef.current.rotation.x += delta * 14;
    }
  });

  if (weapon === "sword") {
    const swingAngle = swordSwingTimer > 0 ? Math.sin((swordSwingTimer / 0.24) * Math.PI) * 1.6 : 0;
    return (
      <group rotation={[0, -0.45 + swingAngle, 0]} position={[BALL_RADIUS + 0.12, 0.05, 0]}>
        <mesh position={[0.55, 0, 0]} castShadow>
          <boxGeometry args={[1.05, 0.08, 0.16]} />
          <meshStandardMaterial
            color={wDef.color}
            emissive={wDef.color}
            emissiveIntensity={0.85}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0.05, 0, 0]}>
          <boxGeometry args={[0.12, 0.24, 0.32]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>
    );
  }

  if (weapon === "minigun") {
    return (
      <group position={[BALL_RADIUS + 0.22, 0.04, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.38, 0.26, 0.26]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
        </mesh>
        <group ref={barrelRef} position={[0.38, 0, 0]}>
          {[0, 1, 2, 3].map((i) => {
            const a = (i / 4) * Math.PI * 2;
            return (
              <mesh
                key={i}
                position={[0, Math.cos(a) * 0.075, Math.sin(a) * 0.075]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <cylinderGeometry args={[0.035, 0.035, 0.52, 8]} />
                <meshStandardMaterial
                  color={wDef.color}
                  emissive={wDef.color}
                  emissiveIntensity={0.45}
                  metalness={0.5}
                />
              </mesh>
            );
          })}
        </group>
      </group>
    );
  }

  if (weapon === "boomerang") {
    return (
      <group position={[BALL_RADIUS + 0.28, 0.05, 0]} rotation={[Math.PI / 2, 0, 0.5]}>
        <mesh castShadow>
          <torusGeometry args={[0.24, 0.055, 8, 14, Math.PI * 1.15]} />
          <meshStandardMaterial
            color={wDef.color}
            emissive={wDef.color}
            emissiveIntensity={0.7}
          />
        </mesh>
      </group>
    );
  }

  // Ranged & beam launchers (pistol, shotgun, sniper, bomb, laser)
  const length =
    weapon === "sniper" ? 0.92 : weapon === "laser" ? 0.68 : weapon === "shotgun" ? 0.6 : 0.44;
  const thickness = weapon === "bomb" ? 0.22 : weapon === "shotgun" ? 0.16 : 0.12;

  return (
    <group position={[BALL_RADIUS + length * 0.35, 0.04, 0]}>
      <mesh castShadow>
        <boxGeometry args={[length, thickness, thickness]} />
        <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.3} />
      </mesh>
      <mesh position={[length * 0.45, 0, 0]}>
        <boxGeometry args={[0.14, thickness * 1.15, thickness * 1.15]} />
        <meshStandardMaterial
          color={wDef.color}
          emissive={wDef.color}
          emissiveIntensity={0.9}
        />
      </mesh>
    </group>
  );
}

interface BallCharacter3DProps {
  ball: BallEntity;
  colorblind: boolean;
  reducedMotion: boolean;
}

export function BallCharacter3D({
  ball,
  colorblind,
  reducedMotion,
}: BallCharacter3DProps) {
  const def = getBallDef(ball.ballId);
  const rootRef = useRef<THREE.Group>(null);
  const weaponRef = useRef<THREE.Group>(null);
  const propRef = useRef<THREE.Group>(null);
  const shieldRef = useRef<THREE.Mesh>(null);

  const faceTex = useMemo(() => createFaceCanvasTexture(ball.expression), [ball.expression]);
  useEffect(() => () => faceTex.dispose(), [faceTex]);

  const baseColor = colorblind ? def.colorblindColor : def.color;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    if (rootRef.current) {
      // Smoothly interpolate visual position so online snapshots never snap!
      const lerp = reducedMotion ? 1 : 1 - Math.exp(-24 * dt);
      rootRef.current.position.x = THREE.MathUtils.lerp(rootRef.current.position.x, ball.x, lerp);
      rootRef.current.position.z = THREE.MathUtils.lerp(rootRef.current.position.z, ball.z, lerp);

      // Defeat deflate-and-pop scale transition
      const targetScale = ball.alive ? 1 : ball.expression === "dizzy" ? 0.85 : 0.01;
      const curS = rootRef.current.scale.x;
      const nextS = THREE.MathUtils.lerp(curS, targetScale, Math.min(1, dt * 10));
      rootRef.current.scale.setScalar(Math.max(0.001, nextS));

      // Subtle energetic hover/squash bounce
      const hop = ball.alive && !reducedMotion ? Math.abs(Math.sin(t * 7 + ball.slot)) * 0.05 : 0;
      rootRef.current.position.y = BALL_RADIUS + hop;

      // Invulnerability blink
      rootRef.current.visible =
        ball.invulnTimer <= 0 || Math.floor(t * 22) % 2 === 0 || !ball.alive;
    }

    if (weaponRef.current) {
      // Weapon faces target smoothly (+X local axis points toward aimAngle)
      weaponRef.current.rotation.y = -ball.aimAngle;
    }

    if (propRef.current) {
      propRef.current.rotation.y += dt * 12;
    }
    if (shieldRef.current) {
      shieldRef.current.rotation.y += dt * 1.8;
    }
  });

  return (
    <group ref={rootRef} position={[ball.x, BALL_RADIUS, ball.z]}>
      {/* Glossy PBR 3D Ball Body */}
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[BALL_RADIUS, 32, 24]} />
        <meshPhysicalMaterial
          color={baseColor}
          emissive={def.emissiveColor}
          emissiveIntensity={0.28}
          roughness={0.18}
          metalness={0.08}
          clearcoat={0.85}
          clearcoatRoughness={0.12}
        />
      </mesh>

      {/* Expressive Cartoon Face Plane curved slightly in front toward camera (+Z) */}
      <mesh position={[0, 0.04, BALL_RADIUS * 0.94]}>
        <planeGeometry args={[BALL_RADIUS * 1.48, BALL_RADIUS * 1.48]} />
        <meshBasicMaterial map={faceTex} transparent depthWrite={false} />
      </mesh>

      {/* Per-Character Unique 3D Accessory */}
      {def.accessory === "sunglasses" && (
        <group position={[0, 0.14, BALL_RADIUS * 0.96]}>
          <mesh position={[-0.18, 0, 0]}>
            <boxGeometry args={[0.24, 0.13, 0.06]} />
            <meshStandardMaterial color="#0F172A" metalness={0.85} roughness={0.15} />
          </mesh>
          <mesh position={[0.18, 0, 0]}>
            <boxGeometry args={[0.24, 0.13, 0.06]} />
            <meshStandardMaterial color="#0F172A" metalness={0.85} roughness={0.15} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.14, 0.04, 0.05]} />
            <meshStandardMaterial color="#0F172A" />
          </mesh>
        </group>
      )}
      {def.accessory === "horns" && (
        <group position={[0, BALL_RADIUS * 0.85, 0]}>
          <mesh position={[-0.26, 0.08, 0]} rotation={[0, 0, 0.45]}>
            <coneGeometry args={[0.1, 0.28, 10]} />
            <meshStandardMaterial color="#E0F2FE" roughness={0.3} />
          </mesh>
          <mesh position={[0.26, 0.08, 0]} rotation={[0, 0, -0.45]}>
            <coneGeometry args={[0.1, 0.28, 10]} />
            <meshStandardMaterial color="#E0F2FE" roughness={0.3} />
          </mesh>
        </group>
      )}
      {def.accessory === "crown" && (
        <mesh position={[0, BALL_RADIUS + 0.1, 0]}>
          <cylinderGeometry args={[0.22, 0.16, 0.2, 6]} />
          <meshStandardMaterial color="#FACC15" emissive="#CA8A04" emissiveIntensity={0.4} metalness={0.7} roughness={0.25} />
        </mesh>
      )}
      {def.accessory === "headband" && (
        <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[BALL_RADIUS * 0.94, 0.055, 8, 28]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.6} />
        </mesh>
      )}
      {def.accessory === "propeller" && (
        <group position={[0, BALL_RADIUS + 0.08, 0]}>
          <mesh>
            <cylinderGeometry args={[0.04, 0.04, 0.14, 8]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          <group ref={propRef} position={[0, 0.08, 0]}>
            <mesh>
              <boxGeometry args={[0.48, 0.03, 0.09]} />
              <meshStandardMaterial color="#EF4444" />
            </mesh>
          </group>
        </group>
      )}
      {def.accessory === "halo" && (
        <mesh position={[0, BALL_RADIUS + 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.32, 0.04, 8, 24]} />
          <meshStandardMaterial color="#E879F9" emissive="#D946EF" emissiveIntensity={1.2} />
        </mesh>
      )}

      {/* Equipped 3D Weapon rotating smoothly toward aim target */}
      {ball.alive && (
        <group ref={weaponRef}>
          <AttachedWeapon3D weapon={ball.weapon} swordSwingTimer={ball.swordSwingTimer} />
        </group>
      )}

      {/* Glowing Hexagonal Shield Bubble */}
      {ball.alive && ball.shieldHp > 0 && (
        <mesh ref={shieldRef}>
          <icosahedronGeometry args={[BALL_RADIUS + 0.24, 1]} />
          <meshStandardMaterial
            color="#60A5FA"
            emissive="#38BDF8"
            emissiveIntensity={0.8}
            transparent
            opacity={0.32}
            wireframe
          />
        </mesh>
      )}

      {/* Magnet / Turbo Boots Aura Rings */}
      {ball.alive && ball.magnetTimer > 0 && (
        <mesh position={[0, -BALL_RADIUS + 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[BALL_RADIUS + 0.22, BALL_RADIUS + 0.36, 24]} />
          <meshBasicMaterial color="#C084FC" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
      )}
      {ball.alive && ball.bootsTimer > 0 && (
        <mesh position={[0, -BALL_RADIUS + 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[BALL_RADIUS + 0.1, BALL_RADIUS + 0.22, 24]} />
          <meshBasicMaterial color="#FDE047" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}
