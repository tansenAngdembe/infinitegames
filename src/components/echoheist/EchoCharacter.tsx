"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  computeVisionConeVertices,
  shortestAngleDiff,
  type EchoShape,
  type EchoState,
} from "@/lib/echoheist/core";
import type { EchoRuntimeRef } from "./runtime";

interface EchoCharacterProps {
  echoIndex: number;
  initialEcho: EchoState;
  runtimeRef: MutableRefObject<EchoRuntimeRef>;
  colorBlindMode: boolean;
  showPathOverlay: boolean;
  lowQuality: boolean;
  isNewestEcho: boolean;
}

const CONE_RAYS_HIGH = 28;
const CONE_RAYS_LOW = 16;
const MAX_TRAIL_VERTS = 36;

const GHOST_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform float uGlitch;

  void main() {
    vec3 pos = position;
    // Periodic subtle horizontal scanline glitch offset
    float glitchWave = step(0.94, sin(uTime * 19.0 + pos.y * 24.0)) * uGlitch;
    pos.x += glitchWave * sin(uTime * 90.0) * 0.065;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewPos = -mvPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    vWorldPos = (modelMatrix * vec4(pos, 1.0)).xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const GHOST_FRAG = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vWorldPos;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uAlert;

  void main() {
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(normalize(vNormal), viewDir)), 2.0);
    float scanline = 0.72 + 0.28 * sin(vWorldPos.y * 42.0 - uTime * 10.0);
    float flicker = 0.9 + 0.1 * sin(uTime * 37.0);
    vec3 alertTint = mix(uColor, vec3(1.0, 0.18, 0.22), uAlert * 0.8);
    vec3 finalColor = alertTint * (0.65 + fresnel * 1.45) * scanline * flicker;
    float alpha = clamp((0.36 + fresnel * 0.55) * uOpacity * scanline, 0.08, 0.94);
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

function ShapeBadgeMesh({ shape, color }: { shape: EchoShape; color: string }) {
  switch (shape) {
    case "diamond":
      return (
        <mesh>
          <octahedronGeometry args={[0.14, 0]} />
          <meshBasicMaterial color={color} />
        </mesh>
      );
    case "chevron":
      return (
        <mesh rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.14, 0.22, 3]} />
          <meshBasicMaterial color={color} />
        </mesh>
      );
    case "ring":
      return (
        <mesh>
          <torusGeometry args={[0.12, 0.035, 8, 16]} />
          <meshBasicMaterial color={color} />
        </mesh>
      );
    case "hex":
      return (
        <mesh>
          <cylinderGeometry args={[0.13, 0.13, 0.07, 6]} />
          <meshBasicMaterial color={color} />
        </mesh>
      );
    case "triangle":
      return (
        <mesh>
          <coneGeometry args={[0.14, 0.22, 4]} />
          <meshBasicMaterial color={color} />
        </mesh>
      );
    case "star":
      return (
        <mesh>
          <dodecahedronGeometry args={[0.13, 0]} />
          <meshBasicMaterial color={color} />
        </mesh>
      );
  }
}

export function EchoCharacter({
  echoIndex,
  initialEcho,
  runtimeRef,
  colorBlindMode,
  showPathOverlay,
  lowQuality,
  isNewestEcho,
}: EchoCharacterProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const coneMeshRef = useRef<THREE.Mesh>(null);
  const alertBeaconRef = useRef<THREE.Group>(null);
  const birthRingRef = useRef<THREE.Mesh>(null);
  const shapeBadgeRef = useRef<THREE.Group>(null);

  const rayCount = lowQuality ? CONE_RAYS_LOW : CONE_RAYS_HIGH;

  // Custom translucent ghost hologram ShaderMaterial (disposed on unmount)
  const ghostMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GHOST_VERT,
        fragmentShader: GHOST_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(initialEcho.profile.hex) },
          uTime: { value: 0 },
          uOpacity: { value: 0.92 },
          uGlitch: { value: 1.0 },
          uAlert: { value: 0.0 },
        },
      }),
    [initialEcho.profile.hex]
  );

  // Pre-allocated raycast buffer & dynamic vision cone BufferGeometry (ZERO per-frame GC!)
  const coneResources = useMemo(() => {
    const rayBuf = new Float32Array((rayCount + 2) * 2);
    const positions = new Float32Array((rayCount + 2) * 3);
    const indices: number[] = [];
    for (let i = 1; i <= rayCount; i++) {
      indices.push(0, i + 1, i);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);

    const mat = new THREE.MeshBasicMaterial({
      color: initialEcho.profile.hex,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    return { rayBuf, positions, geo, mat };
  }, [rayCount, initialEcho.profile.hex]);

  // Pooled neon light trail line object
  const trailLine = useMemo(() => {
    const pos = new Float32Array(MAX_TRAIL_VERTS * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setDrawRange(0, 0);
    const mat = new THREE.LineBasicMaterial({
      color: initialEcho.profile.emissiveHex,
      transparent: true,
      opacity: 0.65,
    });
    const line = new THREE.Line(geo, mat);
    return { line, geo, mat, pos };
  }, [initialEcho.profile.emissiveHex]);

  // Practice / Tutorial / Birth-Reveal recorded path ribbon
  const fullPathLine = useMemo(() => {
    const poses = initialEcho.recordedPath;
    const step = Math.max(1, Math.floor(poses.length / 90));
    const sampled: number[] = [];
    for (let i = 0; i < poses.length; i += step) {
      sampled.push(poses[i].x, 0.08, poses[i].y);
    }
    if (poses.length > 0) {
      const last = poses[poses.length - 1];
      sampled.push(last.x, 0.08, last.y);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(sampled, 3)
    );
    const mat = new THREE.LineBasicMaterial({
      color: initialEcho.profile.emissiveHex,
      transparent: true,
      opacity: 0.45,
    });
    const line = new THREE.Line(geo, mat);
    return { line, geo, mat, count: sampled.length / 3 };
  }, [initialEcho.recordedPath, initialEcho.profile.emissiveHex]);

  const ghostMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const coneResRef = useRef<typeof coneResources | null>(null);
  const trailResRef = useRef<typeof trailLine | null>(null);
  const fullPathResRef = useRef<typeof fullPathLine | null>(null);

  useEffect(() => {
    ghostMatRef.current = ghostMat;
    coneResRef.current = coneResources;
    trailResRef.current = trailLine;
    fullPathResRef.current = fullPathLine;
    return () => {
      ghostMat.dispose();
      coneResources.geo.dispose();
      coneResources.mat.dispose();
      trailLine.geo.dispose();
      trailLine.mat.dispose();
      fullPathLine.geo.dispose();
      fullPathLine.mat.dispose();
    };
  }, [ghostMat, coneResources, trailLine, fullPathLine]);

  useFrame(() => {
    const rt = runtimeRef.current;
    const state = rt.sim.getState();
    const echo = state.echoes[echoIndex];
    const gMat = ghostMatRef.current;
    const cRes = coneResRef.current;
    const tRes = trailResRef.current;
    const fpRes = fullPathResRef.current;
    if (!echo || !rootRef.current || !gMat || !cRes || !tRes || !fpRes) return;

    const alpha = rt.alpha;
    const ix = echo.prevX + (echo.x - echo.prevX) * alpha;
    const iz = echo.prevY + (echo.y - echo.prevY) * alpha;
    const fDiff = shortestAngleDiff(echo.prevFacing, echo.facing);
    const iFacing = echo.prevFacing + fDiff * alpha;
    const t = rt.elapsed;

    rootRef.current.position.set(ix, 0, iz);

    // Body rotation & hover bob
    if (bodyRef.current) {
      bodyRef.current.rotation.y = -iFacing + Math.PI / 2;
      const hover = Math.sin(t * 4.5 + echoIndex * 1.4) * 0.06;
      const crouch = echo.sneaking ? -0.1 : 0;
      bodyRef.current.position.y = hover + crouch;
    }

    // Update ghost hologram shader uniforms
    gMat.uniforms.uTime.value = t + echoIndex * 2.7;
    gMat.uniforms.uAlert.value = echo.alertLevel;
    gMat.uniforms.uOpacity.value = echo.blinded ? 0.35 : 0.92;

    // Cinematic birth pulse ring ("Meet your echo")
    const revealingNew = isNewestEcho && rt.echoBirthRevealTime > 0;
    if (birthRingRef.current) {
      birthRingRef.current.visible = revealingNew;
      if (revealingNew) {
        const progress = 1 - rt.echoBirthRevealTime / Math.max(0.01, rt.echoBirthMaxTime);
        const s = 0.4 + progress * 2.4;
        birthRingRef.current.scale.set(s, s, 1);
        const mat = birthRingRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, (1 - progress) * 0.9);
      }
    }

    // Draw recorded path progressively during "Meet your echo" reveal OR fully in Practice/Tutorial
    if (revealingNew) {
      const progress = 1 - rt.echoBirthRevealTime / Math.max(0.01, rt.echoBirthMaxTime);
      fpRes.line.visible = true;
      fpRes.geo.setDrawRange(
        0,
        Math.max(2, Math.floor(fpRes.count * progress))
      );
      fpRes.mat.opacity = 0.85;
    } else if (showPathOverlay) {
      fpRes.line.visible = true;
      fpRes.geo.setDrawRange(0, fpRes.count);
      fpRes.mat.opacity = 0.38;
    } else {
      fpRes.line.visible = false;
    }

    // Update wall-clipped raycast vision cone (zero heap allocation!)
    if (coneMeshRef.current) {
      if (echo.blinded) {
        // Smoke bomb makes cone flicker out!
        coneMeshRef.current.visible = Math.sin(t * 50) > 0.78;
        cRes.mat.opacity = 0.07;
      } else {
        coneMeshRef.current.visible = true;
        const flareWidth = echo.alerted ? echo.visionHalfAngle * 1.24 : echo.visionHalfAngle;
        const flareRange = echo.alerted ? echo.visionRange * 1.08 : echo.visionRange;
        computeVisionConeVertices(
          state.vault,
          ix,
          iz,
          iFacing,
          flareWidth,
          flareRange,
          rayCount,
          cRes.rayBuf
        );

        const posArr = cRes.positions;
        for (let i = 0; i <= rayCount + 1; i++) {
          posArr[i * 3 + 0] = cRes.rayBuf[i * 2 + 0];
          posArr[i * 3 + 1] = 0.04;
          posArr[i * 3 + 2] = cRes.rayBuf[i * 2 + 1];
        }
        (
          cRes.geo.attributes.position as THREE.BufferAttribute
        ).needsUpdate = true;

        // Calm neon pulse -> sharp crimson flare when spotted
        if (echo.alerted || echo.alertLevel > 0.25) {
          cRes.mat.color.set("#EF4444");
          cRes.mat.opacity = 0.44 + Math.sin(t * 24) * 0.1;
        } else if (echo.distracted) {
          cRes.mat.color.set("#38BDF8");
          cRes.mat.opacity = 0.26 + Math.sin(t * 8) * 0.06;
        } else {
          cRes.mat.color.set(echo.profile.hex);
          cRes.mat.opacity = 0.21 + Math.sin(t * 3.2 + echoIndex) * 0.04;
        }
      }
    }

    // Floating alert "!" beacon above Echo when spotted
    if (alertBeaconRef.current) {
      alertBeaconRef.current.visible = echo.alerted || echo.alertLevel > 0.2;
      if (alertBeaconRef.current.visible) {
        alertBeaconRef.current.position.y = 1.68 + Math.sin(t * 20) * 0.08;
        alertBeaconRef.current.rotation.y = t * 5;
      }
    }

    // Color-blind shape crest spin
    if (shapeBadgeRef.current) {
      shapeBadgeRef.current.visible = colorBlindMode || showPathOverlay;
      shapeBadgeRef.current.rotation.y = t * 2.2;
    }

    // Update live fading neon trail geometry
    const trail = echo.trail;
    const len = Math.min(trail.length, MAX_TRAIL_VERTS);
    for (let i = 0; i < len; i++) {
      tRes.pos[i * 3 + 0] = trail[i].x;
      tRes.pos[i * 3 + 1] = 0.16;
      tRes.pos[i * 3 + 2] = trail[i].y;
    }
    tRes.geo.setDrawRange(0, len);
    (tRes.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  });

  return (
    <group>
      {/* Fading Neon Light Trail */}
      <primitive object={trailLine.line} />

      {/* Practice / Tutorial / Birth-Reveal Recorded Path */}
      <primitive object={fullPathLine.line} />

      {/* Echo Actor & Clipped Vision Cone */}
      <group ref={rootRef}>
        {/* Baked Contact Glow */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[0.42, 18]} />
          <meshBasicMaterial
            color={initialEcho.profile.hex}
            transparent
            opacity={0.28}
          />
        </mesh>

        {/* Wall-Clipped Animated Vision Cone */}
        <mesh
          ref={coneMeshRef}
          geometry={coneResources.geo}
          material={coneResources.mat}
        />

        {/* Ghost Body */}
        <group ref={bodyRef}>
          {/* Ghost Cloak Torso */}
          <mesh position={[0, 0.56, 0]} material={ghostMat}>
            <cylinderGeometry args={[0.17, 0.28, 0.62, 8]} />
          </mesh>

          {/* Ghost Hooded Head */}
          <mesh position={[0, 0.98, 0]} material={ghostMat}>
            <dodecahedronGeometry args={[0.21, 0]} />
          </mesh>

          {/* Glowing Guard Visor Facing +Z */}
          <mesh position={[0, 0.98, 0.17]}>
            <boxGeometry args={[0.26, 0.075, 0.08]} />
            <meshBasicMaterial color={initialEcho.profile.emissiveHex} />
          </mesh>
        </group>

        {/* Color-Blind Distinct Shape Crest Above Head */}
        <group ref={shapeBadgeRef} position={[0, 1.44, 0]}>
          <ShapeBadgeMesh
            shape={initialEcho.profile.shape}
            color={initialEcho.profile.emissiveHex}
          />
        </group>

        {/* Alert "!" Marker When Spotting Player */}
        <group ref={alertBeaconRef} position={[0, 1.72, 0]} visible={false}>
          <mesh position={[0, 0.16, 0]}>
            <boxGeometry args={[0.09, 0.28, 0.09]} />
            <meshBasicMaterial color="#EF4444" />
          </mesh>
          <mesh position={[0, -0.06, 0]}>
            <boxGeometry args={[0.09, 0.09, 0.09]} />
            <meshBasicMaterial color="#EF4444" />
          </mesh>
        </group>

        {/* Echo Birth Materialization Pulse Ring */}
        <mesh
          ref={birthRingRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.07, 0]}
          visible={false}
        >
          <ringGeometry args={[0.45, 0.68, 32]} />
          <meshBasicMaterial
            color={initialEcho.profile.emissiveHex}
            transparent
            opacity={0.9}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}
