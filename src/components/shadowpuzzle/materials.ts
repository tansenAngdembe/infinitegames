import * as THREE from "three";
import type { MaterialId } from "@/lib/shadowpuzzle/core";

export interface MaterialSpec {
  color: string;
  roughness: number;
  metalness: number;
  emissive?: string;
  emissiveIntensity?: number;
}

export const MATERIAL_SPECS: Record<MaterialId, MaterialSpec> = {
  wood: { color: "#A36436", roughness: 0.65, metalness: 0.05 },
  woodDark: { color: "#683C20", roughness: 0.72, metalness: 0.05 },
  woodLight: { color: "#C98D58", roughness: 0.6, metalness: 0.04 },
  fabric: { color: "#EAE0CE", roughness: 0.88, metalness: 0.0 },
  ceramicTeal: { color: "#1DA3AD", roughness: 0.22, metalness: 0.12 },
  gold: { color: "#F2B830", roughness: 0.26, metalness: 0.78, emissive: "#5E3B00", emissiveIntensity: 0.25 },
  glossBlue: { color: "#4D82F3", roughness: 0.18, metalness: 0.22 },
  stone: { color: "#9C9286", roughness: 0.84, metalness: 0.04 },
  stoneDark: { color: "#5E5852", roughness: 0.88, metalness: 0.08 },
  marble: { color: "#DDD5C8", roughness: 0.35, metalness: 0.08 },
  bark: { color: "#5C402D", roughness: 0.9, metalness: 0.02 },
  moss: { color: "#3A8F55", roughness: 0.82, metalness: 0.02, emissive: "#113D22", emissiveIntensity: 0.35 },
  mushroomRed: { color: "#D9434F", roughness: 0.48, metalness: 0.04, emissive: "#470F16", emissiveIntensity: 0.2 },
  mushroomStem: { color: "#EFE3CE", roughness: 0.72, metalness: 0.0 },
  spotWhite: { color: "#FFFDF7", roughness: 0.6, metalness: 0.0, emissive: "#FFFFFF", emissiveIntensity: 0.25 },
  iron: { color: "#3B4252", roughness: 0.42, metalness: 0.78 },
  steel: { color: "#B8C4D4", roughness: 0.24, metalness: 0.86 },
  shieldRed: { color: "#9C2634", roughness: 0.4, metalness: 0.32 },
  leather: { color: "#543222", roughness: 0.78, metalness: 0.06 },
  bookRed: { color: "#A82A36", roughness: 0.62, metalness: 0.06 },
  bookBlue: { color: "#2D5B9E", roughness: 0.62, metalness: 0.06 },
  bookGreen: { color: "#2D7A52", roughness: 0.62, metalness: 0.06 },
  bookPurple: { color: "#6D3494", roughness: 0.58, metalness: 0.08 },
  paper: { color: "#F4ECD8", roughness: 0.85, metalness: 0.0 },
  brass: { color: "#CC9A3B", roughness: 0.32, metalness: 0.74 },
  glowCyan: { color: "#38BDF8", roughness: 0.2, metalness: 0.1, emissive: "#38BDF8", emissiveIntensity: 1.5 },
  candleWax: { color: "#F7EFE0", roughness: 0.6, metalness: 0.0 },
  flame: { color: "#FFBD38", roughness: 0.1, metalness: 0.0, emissive: "#FFA200", emissiveIntensity: 2.2 },
};

/**
 * Creates a reusable map of Three.js MeshStandardMaterials (dispose on unmount).
 */
export function createMaterialPool(): Record<MaterialId, THREE.MeshStandardMaterial> {
  const pool = {} as Record<MaterialId, THREE.MeshStandardMaterial>;
  (Object.keys(MATERIAL_SPECS) as MaterialId[]).forEach((id) => {
    const spec = MATERIAL_SPECS[id];
    pool[id] = new THREE.MeshStandardMaterial({
      color: spec.color,
      roughness: spec.roughness,
      metalness: spec.metalness,
      emissive: spec.emissive ?? "#000000",
      emissiveIntensity: spec.emissiveIntensity ?? 0,
    });
  });
  return pool;
}

export function disposeMaterialPool(
  pool: Record<MaterialId, THREE.MeshStandardMaterial>
): void {
  Object.values(pool).forEach((m) => m.dispose());
}
