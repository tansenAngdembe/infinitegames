"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ChibiCharacterConfig } from "./types";

interface CharacterHairProps {
  config: ChibiCharacterConfig;
}

/**
 * Generates a smooth, sculpted, tapered 3D hair strand along a 3D spline
 * with an elliptical cross-section and rounded tip (zero flat planes).
 */
function createSculptedHairLock(
  controlPoints: Array<[number, number, number]>,
  widthBase: number,
  depthBase: number,
  tubularSegs = 22,
  radialSegs = 12
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z))
  );
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    const p = curve.getPointAt(u);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Smooth plump root -> full mid-lock -> soft rounded tapered tip
    const rootEase = Math.sin(Math.min(1, u * 4.5) * (Math.PI / 2));
    const tipEase = Math.pow(Math.max(0.001, 1 - u), 0.72);
    const profile = rootEase * tipEase;

    const rw = widthBase * profile;
    const rd = depthBase * profile;

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const cos = Math.cos(v);
      const sin = Math.sin(v);

      const vx = p.x + N.x * cos * rw + B.x * sin * rd;
      const vy = p.y + N.y * cos * rw + B.y * sin * rd;
      const vz = p.z + N.z * cos * rw + B.z * sin * rd;

      positions.push(vx, vy, vz);
      uvs.push(j / radialSegs, u);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted chocolate-brown chibi hairstyle matching the collectible figure reference:
 * - Full rounded hair dome hugging cranium
 * - Sweeping long left-cheek lock curving down to a tapered point
 * - Layered sculpted forehead bangs with rounded tips
 * - Right side lock tucked behind the red hair bow
 * - Full back hair volume + feathered nape locks flaring gently outward
 */
export function CharacterHair({ config }: CharacterHairProps) {
  const { domeGeo, strands } = useMemo(() => {
    // Sculpted domed hair cap (covers top, sides, and back of the head cleanly)
    const cap = new THREE.SphereGeometry(0.555, 42, 32, 0, Math.PI * 2, 0, Math.PI * 0.66);
    cap.scale(1.04, 0.99, 1.03);
    cap.computeVertexNormals();

    const list: THREE.BufferGeometry[] = [
      // 1. Signature long sweeping left side lock (viewer's left)
      createSculptedHairLock(
        [
          [-0.22, 0.34, 0.32],
          [-0.44, 0.14, 0.38],
          [-0.51, -0.14, 0.32],
          [-0.44, -0.44, 0.22],
          [-0.31, -0.68, 0.16],
        ],
        0.165,
        0.115
      ),
      // 2. Secondary left cheek framing lock
      createSculptedHairLock(
        [
          [-0.36, 0.24, 0.22],
          [-0.54, 0.0, 0.2],
          [-0.53, -0.28, 0.14],
          [-0.42, -0.52, 0.12],
        ],
        0.135,
        0.1
      ),
      // 3. Forehead bangs (5 layered tapered volumetric locks across the brow)
      createSculptedHairLock(
        [
          [-0.14, 0.44, 0.32],
          [-0.22, 0.22, 0.46],
          [-0.23, -0.02, 0.49],
          [-0.2, -0.16, 0.47],
        ],
        0.115,
        0.072
      ),
      createSculptedHairLock(
        [
          [-0.04, 0.46, 0.34],
          [-0.07, 0.24, 0.49],
          [-0.08, 0.03, 0.51],
          [-0.07, -0.11, 0.49],
        ],
        0.11,
        0.07
      ),
      createSculptedHairLock(
        [
          [0.06, 0.45, 0.34],
          [0.07, 0.25, 0.49],
          [0.08, 0.06, 0.51],
          [0.08, -0.08, 0.49],
        ],
        0.105,
        0.068
      ),
      createSculptedHairLock(
        [
          [0.16, 0.42, 0.31],
          [0.2, 0.23, 0.45],
          [0.22, 0.06, 0.47],
          [0.22, -0.05, 0.46],
        ],
        0.095,
        0.065
      ),
      // 4. Right side lock tucked near the red hair bow
      createSculptedHairLock(
        [
          [0.26, 0.34, 0.24],
          [0.46, 0.12, 0.24],
          [0.5, -0.14, 0.14],
          [0.44, -0.4, 0.04],
        ],
        0.135,
        0.095
      ),
      // 5. Back hair flared/feathered locks around the nape (7 overlapping sculpted locks)
      ...[-0.42, -0.28, -0.14, 0.0, 0.14, 0.28, 0.42].map((xOff, idx) => {
        const zCurve = -Math.sqrt(Math.max(0.08, 0.26 - xOff * xOff * 0.7));
        const flare = idx % 2 === 0 ? 0.09 : 0.05;
        return createSculptedHairLock(
          [
            [xOff * 0.85, 0.14, zCurve],
            [xOff * 1.04, -0.14, zCurve - 0.06],
            [xOff * 1.12, -0.38, zCurve - 0.08 - flare],
            [xOff * 1.18, -0.54, zCurve - 0.14 - flare],
          ],
          0.135,
          0.105
        );
      }),
    ];

    return { domeGeo: cap, strands: list };
  }, []);

  useEffect(() => {
    return () => {
      domeGeo.dispose();
      strands.forEach((g) => g.dispose());
    };
  }, [domeGeo, strands]);

  const hairMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: config.hairColor,
        roughness: 0.42,
        metalness: 0.04,
        clearcoat: 0.26,
        clearcoatRoughness: 0.44,
        sheen: 0.4,
        sheenRoughness: 0.55,
        sheenColor: config.hairHighlightColor,
      }),
    [config.hairColor, config.hairHighlightColor]
  );

  useEffect(() => {
    return () => {
      hairMaterial.dispose();
    };
  }, [hairMaterial]);

  return (
    <group name="CharacterHair">
      {/* Main Sculpted Cranium Hair Cap */}
      <mesh
        geometry={domeGeo}
        material={hairMaterial}
        position={[0, 0.06, -0.035]}
        rotation={[-0.22, 0, 0]}
        castShadow
        receiveShadow
      />

      {/* Full Back Hair Shell so back angles look completely smooth and solid */}
      <mesh
        material={hairMaterial}
        position={[0, -0.08, -0.17]}
        scale={[1.04, 1.0, 0.88]}
        castShadow
        receiveShadow
      >
        <sphereGeometry args={[0.48, 32, 24]} />
      </mesh>

      {/* Layered Sculpted Hair Bangs, Side Locks, and Back Feathers */}
      {strands.map((geo, i) => (
        <mesh key={i} geometry={geo} material={hairMaterial} castShadow receiveShadow />
      ))}
    </group>
  );
}
