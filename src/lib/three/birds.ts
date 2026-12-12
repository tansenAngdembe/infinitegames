import * as THREE from "three";
import {
  BIRDS_BY_ID,
  type BirdId,
} from "@/lib/multiplayer/birds";
import {
  createMetallicMaterial,
  createSatinMaterial,
} from "./materials";

export interface StylizedBirdRig {
  id: BirdId;
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  tail: THREE.Group;
  feet: THREE.Group;
  setOpacity: (opacity: number) => void;
}

/**
 * Builds one of 10 original, visually distinct stylized 3D bird characters.
 * Every character has unique anatomical silhouettes (crests, plumes, brows,
 * wing tips, tail fans, feet, and proportions) while keeping identical scale
 * and gameplay bounding volume so character choice is 100% cosmetic.
 */
export function createBirdRigById(birdId: BirdId): StylizedBirdRig {
  const spec = BIRDS_BY_ID[birdId];
  const group = new THREE.Group();

  const bodyMat = createSatinMaterial(spec.bodyHex, {
    roughness: birdId === "pearl" ? 0.24 : birdId === "frost" ? 0.22 : 0.34,
    metalness: birdId === "pearl" ? 0.08 : birdId === "frost" ? 0.12 : 0.03,
    clearcoat: birdId === "frost" || birdId === "pearl" ? 0.65 : 0.3,
  });
  const chestMat = createSatinMaterial(spec.chestHex, {
    roughness: 0.44,
    clearcoat: 0.16,
  });
  const wingMat = createSatinMaterial(spec.wingHex, {
    roughness: 0.34,
    clearcoat: 0.28,
  });
  const accentMat = createSatinMaterial(spec.accentHex, {
    roughness: 0.3,
    clearcoat: 0.35,
  });
  const beakMat =
    birdId === "pearl" || birdId === "coco"
      ? createMetallicMaterial(spec.beakHex, { roughness: 0.28, metalness: 0.55 })
      : createSatinMaterial(spec.beakHex, { roughness: 0.28, clearcoat: 0.45 });
  const feetMat = createSatinMaterial(spec.feetHex, { roughness: 0.42 });
  const eyeWhiteMat = createSatinMaterial(0xffffff, {
    roughness: 0.12,
    clearcoat: 0.78,
  });
  const pupilMat = createSatinMaterial(0x161a22, {
    roughness: 0.08,
    clearcoat: 0.85,
  });

  // 1. Sculpted body shape (subtle species silhouette differences per bird!)
  const torso = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 24, 20),
    bodyMat
  );
  if (birdId === "sky" || birdId === "pearl") {
    torso.scale.set(1.24, 0.9, 0.88); // sleek aerodynamic songbird/dove
  } else if (birdId === "coco" || birdId === "mint") {
    torso.scale.set(1.06, 1.04, 0.98); // cute round plump silhouette
  } else if (birdId === "blaze" || birdId === "shadow") {
    torso.scale.set(1.2, 0.94, 0.9); // athletic forward stance
  } else {
    torso.scale.set(1.14, 0.96, 0.92);
  }
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);

  // Chest / belly patch
  const chest = new THREE.Mesh(
    new THREE.SphereGeometry(0.44, 20, 16),
    chestMat
  );
  chest.scale.set(1.02, 0.82, 0.84);
  chest.position.set(0.11, -0.14, 0);
  group.add(chest);

  // 2. Beak (distinct geometry per bird personality)
  if (birdId === "coco" || birdId === "ruby") {
    const upper = new THREE.Mesh(
      new THREE.ConeGeometry(0.155, 0.4, 14),
      beakMat
    );
    upper.rotation.z = -Math.PI / 2 - 0.12;
    upper.position.set(0.7, 0.05, 0);
    upper.castShadow = true;
    const lower = new THREE.Mesh(
      new THREE.ConeGeometry(0.105, 0.24, 12),
      beakMat
    );
    lower.rotation.z = -Math.PI / 2 + 0.16;
    lower.position.set(0.64, -0.05, 0);
    group.add(upper, lower);
  } else {
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(
        birdId === "pearl" ? 0.13 : 0.165,
        birdId === "pearl" ? 0.44 : 0.39,
        14
      ),
      beakMat
    );
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.72, 0.01, 0);
    beak.castShadow = true;
    group.add(beak);
  }

  // 3. Expressive Eyes (larger on Sunny & Coco, sculpted brows on Shadow & Blaze)
  const eyeRadius =
    birdId === "sunny" || birdId === "coco"
      ? 0.175
      : birdId === "shadow"
      ? 0.15
      : 0.155;

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(eyeRadius, 16, 14),
      eyeWhiteMat
    );
    eye.position.set(0.32, 0.16, side * 0.35);
    group.add(eye);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(eyeRadius * 0.56, 12, 10),
      pupilMat
    );
    pupil.position.set(0.32 + eyeRadius * 0.56, 0.17, side * (0.35 + eyeRadius * 0.36));
    group.add(pupil);

    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(eyeRadius * 0.2, 8, 8),
      eyeWhiteMat
    );
    glint.position.set(
      0.32 + eyeRadius * 0.72,
      0.17 + eyeRadius * 0.3,
      side * (0.35 + eyeRadius * 0.52)
    );
    group.add(glint);

    // Signature eyebrows for Shadow & Blaze
    if (birdId === "shadow" || birdId === "blaze") {
      const brow = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.042, 0.2, 6, 10),
        birdId === "shadow" ? accentMat : wingMat
      );
      brow.position.set(0.36, 0.33, side * 0.36);
      brow.rotation.set(side * 0.12, 0.25 * side, birdId === "shadow" ? -0.35 : -0.22);
      group.add(brow);
    }

    // Rosy cheek puffs on Mint & Sunny
    if (birdId === "mint" || birdId === "sunny") {
      const cheek = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 10, 8),
        createSatinMaterial(0xf59ea4, { roughness: 0.5 })
      );
      cheek.scale.set(0.9, 0.65, 0.5);
      cheek.position.set(0.36, -0.02, side * 0.42);
      group.add(cheek);
    }
  }

  // 4. Signature Crown / Head Details (every bird uniquely recognizable!)
  switch (birdId) {
    case "sunny": {
      // Cheerful triple-tuft golden crest
      for (const [ox, oy, rz, h] of [
        [0.08, 0.57, 0.25, 0.28],
        [-0.04, 0.55, 0.52, 0.24],
        [0.18, 0.53, 0.02, 0.2],
      ]) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.085, h, 10), accentMat);
        tuft.position.set(ox, oy, 0);
        tuft.rotation.z = rz;
        group.add(tuft);
      }
      break;
    }
    case "sky": {
      // Smooth aerodynamic crown feather ridge
      const ridge = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.09, 0.36, 8, 12),
        accentMat
      );
      ridge.position.set(-0.04, 0.49, 0);
      ridge.rotation.z = 1.32;
      group.add(ridge);
      break;
    }
    case "ruby": {
      // Bold swept-back triple plumes
      for (const [oz, oy, rz, len] of [
        [0, 0.58, 0.72, 0.4],
        [-0.12, 0.54, 0.88, 0.32],
        [0.12, 0.54, 0.88, 0.32],
      ]) {
        const plume = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.068, len, 6, 10),
          wingMat
        );
        plume.position.set(-0.1, oy, oz);
        plume.rotation.z = rz;
        group.add(plume);
      }
      break;
    }
    case "mint": {
      // Single charming curled leaf-like decorative feather
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.032, 0.22, 8),
        wingMat
      );
      stem.position.set(0.04, 0.58, 0);
      stem.rotation.z = 0.2;
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 10),
        accentMat
      );
      leaf.scale.set(1.4, 0.35, 0.7);
      leaf.position.set(-0.06, 0.7, 0);
      leaf.rotation.z = 0.42;
      group.add(stem, leaf);
      break;
    }
    case "coco": {
      // Cozy owl-like twin ear tufts
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.25, 10), wingMat);
        ear.position.set(0.05, 0.52, side * 0.26);
        ear.rotation.set(side * 0.35, 0, 0.2);
        group.add(ear);
      }
      break;
    }
    case "frost": {
      // Crystalline ice-fin crown
      for (const [ox, oy, rz, s] of [
        [0.06, 0.6, 0.12, 1.0],
        [-0.08, 0.56, 0.42, 0.85],
        [-0.2, 0.48, 0.72, 0.72],
      ]) {
        const fin = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.14 * s, 0),
          accentMat
        );
        fin.scale.set(0.65, 1.45, 0.4);
        fin.position.set(ox, oy, 0);
        fin.rotation.z = rz;
        group.add(fin);
      }
      break;
    }
    case "blaze": {
      // Energetic flame-shaped spiky crown
      for (const [ox, oy, rz, h] of [
        [0.12, 0.56, -0.08, 0.28],
        [-0.02, 0.62, 0.22, 0.36],
        [-0.16, 0.55, 0.55, 0.28],
      ]) {
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, h, 8), accentMat);
        flame.position.set(ox, oy, 0);
        flame.rotation.z = rz;
        group.add(flame);
      }
      break;
    }
    case "violet": {
      // Twin whimsical curled ornamental plumes with lavender tips
      for (const side of [-1, 1]) {
        const stalk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.032, 0.28, 8),
          wingMat
        );
        stalk.position.set(0.02, 0.6, side * 0.14);
        stalk.rotation.set(side * 0.32, 0, 0.3);
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.075, 10, 8),
          accentMat
        );
        orb.position.set(-0.04, 0.73, side * 0.21);
        group.add(stalk, orb);
      }
      break;
    }
    case "pearl": {
      // Graceful arched single pearl-tipped plume
      const arc = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.045, 0.28, 6, 10),
        wingMat
      );
      arc.position.set(-0.04, 0.58, 0);
      arc.rotation.z = 0.65;
      const pearlGem = new THREE.Mesh(
        new THREE.SphereGeometry(0.078, 12, 10),
        createMetallicMaterial(0xe6c77e, { roughness: 0.2, metalness: 0.6 })
      );
      pearlGem.position.set(-0.16, 0.67, 0);
      group.add(arc, pearlGem);
      break;
    }
    case "shadow": {
      // Sleek dark twin swept-back stealth horns/feathers
      for (const side of [-1, 1]) {
        const feather = new THREE.Mesh(
          new THREE.ConeGeometry(0.08, 0.32, 8),
          wingMat
        );
        feather.position.set(-0.12, 0.52, side * 0.18);
        feather.rotation.set(side * 0.22, 0, 0.82);
        group.add(feather);
      }
      break;
    }
  }

  // 5. Articulated Animated Wings (layered feathers & distinct shapes per character)
  const buildWing = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(-0.04, 0.04, side * 0.43);

    const primary = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 14),
      wingMat
    );
    if (birdId === "pearl" || birdId === "sky") {
      primary.scale.set(1.38, 0.24, 0.92); // long graceful wings
    } else if (birdId === "blaze" || birdId === "shadow") {
      primary.scale.set(1.26, 0.22, 0.82); // sleek angular wings
    } else {
      primary.scale.set(1.12, 0.28, 0.85);
    }
    primary.position.set(-0.06, 0, side * 0.17);
    primary.castShadow = true;
    pivot.add(primary);

    // Secondary wing tip accent feather
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 10),
      accentMat
    );
    tip.scale.set(1.2, 0.22, 0.72);
    tip.position.set(-0.2, -0.02, side * 0.24);
    pivot.add(tip);

    return pivot;
  };

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);
  group.add(leftWing, rightWing);

  // 6. Articulated Tail Fan (distinct shapes per character)
  const tail = new THREE.Group();
  tail.position.set(-0.56, 0.02, 0);
  const tailAngles =
    birdId === "ruby" || birdId === "violet"
      ? [-0.34, -0.11, 0.11, 0.34]
      : [-0.22, 0, 0.22];
  for (const angle of tailAngles) {
    const feather = new THREE.Mesh(
      birdId === "frost"
        ? new THREE.OctahedronGeometry(0.15, 0)
        : new THREE.BoxGeometry(0.36, 0.055, 0.16),
      birdId === "blaze" || birdId === "frost" ? accentMat : wingMat
    );
    if (birdId === "frost") {
      feather.scale.set(1.5, 0.35, 0.7);
    }
    feather.position.set(-0.15, angle * 0.15, angle * 0.38);
    feather.rotation.set(0, angle, 0.16);
    feather.castShadow = true;
    tail.add(feather);
  }
  group.add(tail);

  // 7. Cute Small Sculpted Feet (tucked cleanly beneath body)
  const feet = new THREE.Group();
  feet.position.set(0.02, -0.48, 0);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.14, 8),
      feetMat
    );
    leg.position.set(0, 0, side * 0.14);
    const foot = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      feetMat
    );
    foot.scale.set(1.4, 0.45, 0.9);
    foot.position.set(0.05, -0.07, side * 0.14);
    feet.add(leg, foot);
  }
  group.add(feet);

  const setOpacity = (opacity: number) => {
    const transparent = opacity < 0.99;
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m.transparent = transparent;
          m.opacity = opacity;
        }
      }
    });
  };

  return { id: birdId, group, leftWing, rightWing, tail, feet, setOpacity };
}
