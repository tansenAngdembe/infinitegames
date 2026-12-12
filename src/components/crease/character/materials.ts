import * as THREE from "three";
import type { CreaseCharacterDef } from "@/lib/crease/characters";

export interface ConsoleCharacterMaterials {
  body: THREE.MeshPhysicalMaterial;
  facePanel: THREE.MeshPhysicalMaterial;
  faceDetail: THREE.MeshStandardMaterial;
  screenInset: THREE.MeshStandardMaterial;
  button: THREE.MeshPhysicalMaterial;
  accentButton: THREE.MeshPhysicalMaterial;
  joint: THREE.MeshStandardMaterial;
  shoe: THREE.MeshPhysicalMaterial;
  recessDark: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Premium soft-clay / matte collectible vinyl materials for the CREASE
 * handheld-console robot. Keeps the signature warm ivory/cream toy finish
 * while subtly incorporating each character's accent on the power LED &
 * action button trim so players stay distinct in 2-player Fold War.
 */
export function createConsoleCharacterMaterials(
  character: CreaseCharacterDef,
  colorblind = false
): ConsoleCharacterMaterials {
  const accentHex = colorblind ? character.colorblindAccent : character.accentColor;

  // Main warm ivory / soft cream matte vinyl
  const body = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#F4EFE4"),
    roughness: 0.64,
    metalness: 0.02,
    clearcoat: 0.08,
    clearcoatRoughness: 0.62,
  });

  // Slightly lighter ivory for the recessed face plate
  const facePanel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#FAF7F0"),
    roughness: 0.56,
    metalness: 0.01,
    clearcoat: 0.1,
    clearcoatRoughness: 0.52,
  });

  // Dark charcoal for eyes and sculpted smile
  const faceDetail = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#232127"),
    roughness: 0.36,
    metalness: 0.05,
  });

  // Recessed horizontal display slot interior
  const screenInset = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#CFC8B8"),
    roughness: 0.72,
    metalness: 0.04,
  });

  // Raised tactile ivory plastic controls (slightly different roughness/tone)
  const button = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#EAE3D3"),
    roughness: 0.48,
    metalness: 0.02,
    clearcoat: 0.14,
    clearcoatRoughness: 0.45,
  });

  // Subtle tinted accent for power indicator & secondary trim (keeps ivory look)
  const accentButton = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#EFE9DB").lerp(new THREE.Color(accentHex), 0.38),
    roughness: 0.46,
    metalness: 0.03,
    clearcoat: 0.16,
    clearcoatRoughness: 0.42,
  });

  // Soft warm-gray mechanical joints (shoulders, hips, knees)
  const joint = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#D4CCC0"),
    roughness: 0.58,
    metalness: 0.08,
  });

  // Slightly warmer white rounded shoes
  const shoe = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#FAF6EC"),
    roughness: 0.52,
    metalness: 0.02,
    clearcoat: 0.12,
    clearcoatRoughness: 0.48,
  });

  // Deep recessed shadow cavities (speaker holes & cartridge seam)
  const recessDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#575046"),
    roughness: 0.85,
    metalness: 0.05,
  });

  return {
    body,
    facePanel,
    faceDetail,
    screenInset,
    button,
    accentButton,
    joint,
    shoe,
    recessDark,
    dispose: () => {
      body.dispose();
      facePanel.dispose();
      faceDetail.dispose();
      screenInset.dispose();
      button.dispose();
      accentButton.dispose();
      joint.dispose();
      shoe.dispose();
      recessDark.dispose();
    },
  };
}
