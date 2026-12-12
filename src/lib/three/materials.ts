import * as THREE from "three";

/**
 * Shared PBR material builders calibrated for a refined, tactile casual-arcade
 * aesthetic (warm satin ceramics, brushed wood, frosted stone, soft enamel—
 * avoiding cheap overly glossy plastic).
 */

export function createSatinMaterial(
  color: number | string,
  options?: {
    roughness?: number;
    metalness?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    emissive?: number | string;
    emissiveIntensity?: number;
    map?: THREE.Texture;
  }
): THREE.MeshPhysicalMaterial {
  const params: THREE.MeshPhysicalMaterialParameters = {
    color,
    roughness: options?.roughness ?? 0.34,
    metalness: options?.metalness ?? 0.04,
    clearcoat: options?.clearcoat ?? 0.28,
    clearcoatRoughness: options?.clearcoatRoughness ?? 0.25,
    emissiveIntensity: options?.emissiveIntensity ?? 0,
  };
  if (options?.emissive !== undefined) {
    params.emissive = new THREE.Color(options.emissive);
  }
  if (options?.map !== undefined) {
    params.map = options.map;
  }
  return new THREE.MeshPhysicalMaterial(params);
}

export function createMatteMaterial(
  color: number | string,
  options?: { roughness?: number; metalness?: number; map?: THREE.Texture }
): THREE.MeshStandardMaterial {
  const params: THREE.MeshStandardMaterialParameters = {
    color,
    roughness: options?.roughness ?? 0.72,
    metalness: options?.metalness ?? 0.02,
  };
  if (options?.map !== undefined) {
    params.map = options.map;
  }
  return new THREE.MeshStandardMaterial(params);
}

export function createMetallicMaterial(
  color: number | string,
  options?: { roughness?: number; metalness?: number }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options?.roughness ?? 0.26,
    metalness: options?.metalness ?? 0.72,
  });
}

/**
 * Creates a rounded-rectangle ExtrudeGeometry centered around X/Z with Y bottom at 0.
 * Ideal for beveled 3D board tiles, cubes, bricks, and arena frames.
 */
export function createRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.14,
  bevelSize = 0.06,
  curveSegments = 6
): THREE.BufferGeometry {
  const r = Math.min(radius, width / 2.2, depth / 2.2);
  const w = Math.max(0.01, width - bevelSize * 2);
  const d = Math.max(0.01, depth - bevelSize * 2);
  const hw = w / 2;
  const hd = d / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const extrudeDepth = Math.max(0.02, height - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
    curveSegments,
  });

  // Rotate so extrusion lies along +Y and center vertically
  geo.rotateX(-Math.PI / 2);
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a crisp HiDPI canvas texture with subtle top bevel + centered numeral
 * (used for glossy 3D 2048 cubes so numbers remain razor-sharp at any angle).
 */
export function createNumberCubeTexture(
  value: number,
  bgHex: string,
  fgHex: string,
  accentHex?: string
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  // Soft studio surface gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, accentHex ?? bgHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle inset inner frame
  ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(14, 14, size - 28, size - 28, 28);
  ctx.stroke();

  // Soft top gloss reflection band
  const sheen = ctx.createLinearGradient(0, 0, 0, size * 0.45);
  sheen.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(16, 16, size - 32, size * 0.4, 24);
  ctx.fill();

  // Crisp numeral
  const label = String(value);
  const fontSize =
    label.length >= 4 ? 78 : label.length === 3 ? 98 : label.length === 2 ? 118 : 132;
  ctx.font = `700 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Subtle embossed drop shadow for readability
  ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
  ctx.fillText(label, size / 2, size / 2 + 5);

  ctx.fillStyle = fgHex;
  ctx.fillText(label, size / 2, size / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a subtle warm checkerboard stone/meadow texture for 3D arenas.
 */
export function createCheckerTexture(
  cells: number,
  colorA: string,
  colorB: string,
  gridLineColor?: string
): THREE.CanvasTexture {
  const cellPx = 32;
  const size = cells * cellPx;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? colorA : colorB;
      ctx.fillRect(x * cellPx, y * cellPx, cellPx, cellPx);
      if (gridLineColor) {
        ctx.strokeStyle = gridLineColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(x * cellPx + 0.5, y * cellPx + 0.5, cellPx - 1, cellPx - 1);
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Recursively disposes every geometry, material, and texture attached to a
 * Three.js Object3D tree so WebGL memory stays completely leak-free.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      if (obj.geometry) geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        materials.add(mat);
        for (const key of Object.keys(mat)) {
          const val = (mat as unknown as Record<string, unknown>)[key];
          if (val instanceof THREE.Texture) {
            textures.add(val);
          }
        }
      }
    }
  });

  for (const tex of textures) tex.dispose();
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();
}
