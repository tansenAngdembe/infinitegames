import * as THREE from "three";
import { createMetallicMaterial, createSatinMaterial } from "./materials";

/**
 * Shared PlayGrid 3D Character & Prop Asset Library.
 * Original, cohesive stylized proportions: soft rounded forms, expressive faces,
 * consistent satin-ceramic & natural materials across all 3D arcade games.
 */

// ---------------------------------------------------------------------------
// 1. SNAKE CHARACTER HEAD & FRUIT PROPS
// ---------------------------------------------------------------------------
export interface SnakeHeadRig {
  group: THREE.Group;
  tongue: THREE.Group;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
}

export function createSnakeHeadRig(): SnakeHeadRig {
  const group = new THREE.Group();

  const headMat = createSatinMaterial(0x1f6b47, {
    roughness: 0.3,
    clearcoat: 0.35,
  });
  const snoutMat = createSatinMaterial(0x287d54, { roughness: 0.32 });
  const cheekMat = createSatinMaterial(0x7cc79b, { roughness: 0.45 });
  const eyeWhiteMat = createSatinMaterial(0xffffff, {
    roughness: 0.15,
    clearcoat: 0.7,
  });
  const pupilMat = createSatinMaterial(0x181c24, {
    roughness: 0.1,
    clearcoat: 0.8,
  });
  const tongueMat = createSatinMaterial(0xd94b5a, { roughness: 0.35 });

  // Sculpted rounded head (facing +Z in local space)
  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.47, 22, 18),
    headMat
  );
  cranium.scale.set(1.06, 0.86, 1.18);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  group.add(cranium);

  // Rounded nose bridge
  const snout = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 18, 14),
    snoutMat
  );
  snout.scale.set(1.05, 0.72, 1.0);
  snout.position.set(0, -0.05, 0.36);
  snout.castShadow = true;
  group.add(snout);

  // Subtle cute cheek accents
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      cheekMat
    );
    cheek.scale.set(1, 0.7, 0.8);
    cheek.position.set(side * 0.33, -0.08, 0.25);
    group.add(cheek);
  }

  // Expressive Eyes with specular catchlights
  const buildEye = (side: number) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.25, 0.22, 0.24);

    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 16, 14),
      eyeWhiteMat
    );
    sclera.castShadow = true;
    eyeGroup.add(sclera);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 14, 12),
      pupilMat
    );
    pupil.position.set(side * 0.02, 0.02, 0.105);
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      eyeWhiteMat
    );
    glint.position.set(side * 0.04, 0.06, 0.148);
    eyeGroup.add(glint);

    return eyeGroup;
  };

  const leftEye = buildEye(-1);
  const rightEye = buildEye(1);
  group.add(leftEye, rightEye);

  // Articulated flickering forked tongue
  const tongue = new THREE.Group();
  tongue.position.set(0, -0.1, 0.54);

  const stem = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.025, 0.24),
    tongueMat
  );
  stem.position.z = 0.12;
  tongue.add(stem);

  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.024, 0.13),
      tongueMat
    );
    tip.position.set(side * 0.045, 0, 0.26);
    tip.rotation.y = side * 0.45;
    tongue.add(tip);
  }
  group.add(tongue);

  return { group, tongue, leftEye, rightEye };
}

export function createAppleMesh(isGolden = false): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = isGolden
    ? createSatinMaterial(0xe5a432, {
        roughness: 0.2,
        metalness: 0.35,
        clearcoat: 0.75,
        emissive: 0x9e670e,
        emissiveIntensity: 0.22,
      })
    : createSatinMaterial(0xd94343, {
        roughness: 0.22,
        clearcoat: 0.65,
      });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 18), bodyMat);
  body.scale.set(1.06, 0.94, 1.06);
  body.position.y = 0.38;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Woody stem
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.045, 0.22, 10),
    createSatinMaterial(0x6b4b32, { roughness: 0.75, clearcoat: 0 })
  );
  stem.position.set(0.02, 0.76, 0);
  stem.rotation.z = -0.22;
  stem.castShadow = true;
  group.add(stem);

  // Glossy leaf
  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 12, 10),
    createSatinMaterial(isGolden ? 0x52b788 : 0x3b8c5a, {
      roughness: 0.35,
      clearcoat: 0.25,
    })
  );
  leaf.scale.set(1.25, 0.28, 0.65);
  leaf.position.set(0.16, 0.78, 0.03);
  leaf.rotation.set(0.2, 0.3, 0.32);
  leaf.castShadow = true;
  group.add(leaf);

  // Optional orbital ring for golden bonus fruit
  if (isGolden) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.028, 10, 28),
      createMetallicMaterial(0xf5c85b, { roughness: 0.22, metalness: 0.75 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.36;
    group.add(ring);
  }

  return group;
}

// ---------------------------------------------------------------------------
// 2. TIC TAC TOE PHYSICAL 3D PIECES
// ---------------------------------------------------------------------------
export function createTicTacToeX(): THREE.Group {
  const group = new THREE.Group();
  const mat = createSatinMaterial(0x466387, {
    roughness: 0.28,
    metalness: 0.08,
    clearcoat: 0.45,
  });

  const barGeo = new THREE.CapsuleGeometry(0.16, 0.92, 8, 16);

  const bar1 = new THREE.Mesh(barGeo, mat);
  bar1.rotation.set(Math.PI / 2, 0, Math.PI / 4);
  bar1.position.y = 0.22;
  bar1.castShadow = true;
  bar1.receiveShadow = true;

  const bar2 = new THREE.Mesh(barGeo, mat);
  bar2.rotation.set(Math.PI / 2, 0, -Math.PI / 4);
  bar2.position.y = 0.22;
  bar2.castShadow = true;
  bar2.receiveShadow = true;

  group.add(bar1, bar2);
  return group;
}

export function createTicTacToeO(): THREE.Group {
  const group = new THREE.Group();
  const mat = createSatinMaterial(0xd17f34, {
    roughness: 0.26,
    metalness: 0.06,
    clearcoat: 0.48,
  });

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.155, 16, 32),
    mat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.22;
  ring.castShadow = true;
  ring.receiveShadow = true;

  group.add(ring);
  return group;
}

// ---------------------------------------------------------------------------
// 3. ROCK PAPER SCISSORS — ARTICULATED 3D STYLIZED HANDS
// ---------------------------------------------------------------------------
export type HandPose = "rock" | "paper" | "scissors";

export interface StylizedHandRig {
  group: THREE.Group;
  setPose: (pose: HandPose) => void;
}

export function createStylizedHandRig(cuffColor: number): StylizedHandRig {
  const group = new THREE.Group();

  // Tactile warm ivory-porcelain gloved hand aesthetic (premium toy/arcade style)
  const handMat = createSatinMaterial(0xf2e4d4, {
    roughness: 0.34,
    clearcoat: 0.28,
  });
  const accentMat = createSatinMaterial(cuffColor, {
    roughness: 0.3,
    clearcoat: 0.35,
  });
  const trimMat = createMetallicMaterial(0xe2e8f0, {
    roughness: 0.25,
    metalness: 0.65,
  });

  // Wrist sleeve cuff
  const cuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.52, 0.55, 22),
    accentMat
  );
  cuff.position.set(0, -0.95, 0);
  cuff.castShadow = true;
  cuff.receiveShadow = true;
  group.add(cuff);

  const cuffRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.47, 0.055, 10, 24),
    trimMat
  );
  cuffRing.rotation.x = Math.PI / 2;
  cuffRing.position.set(0, -0.68, 0);
  group.add(cuffRing);

  // Sculpted rounded palm
  const palm = new THREE.Mesh(
    new THREE.SphereGeometry(0.64, 24, 20),
    handMat
  );
  palm.scale.set(1.06, 1.04, 0.58);
  palm.position.set(0, -0.1, 0);
  palm.castShadow = true;
  palm.receiveShadow = true;
  group.add(palm);

  // Build 4 articulated fingers (index, middle, ring, pinky)
  interface FingerJoint {
    base: THREE.Group;
    mid: THREE.Group;
    baseZ: number;
    spreadZ: number;
  }

  const fingerSpecs = [
    { x: -0.4, y: 0.42, len1: 0.42, len2: 0.34, r: 0.135, spreadZ: 0.16 },
    { x: -0.13, y: 0.48, len1: 0.48, len2: 0.38, r: 0.14, spreadZ: 0.05 },
    { x: 0.14, y: 0.45, len1: 0.44, len2: 0.35, r: 0.135, spreadZ: -0.06 },
    { x: 0.39, y: 0.35, len1: 0.34, len2: 0.28, r: 0.12, spreadZ: -0.18 },
  ];

  const fingers: FingerJoint[] = fingerSpecs.map((spec) => {
    const base = new THREE.Group();
    base.position.set(spec.x, spec.y, 0.02);

    const seg1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(spec.r, spec.len1, 8, 14),
      handMat
    );
    seg1.position.y = spec.len1 / 2 + spec.r * 0.4;
    seg1.castShadow = true;
    base.add(seg1);

    const mid = new THREE.Group();
    mid.position.set(0, spec.len1 + spec.r * 0.65, 0);

    const seg2 = new THREE.Mesh(
      new THREE.CapsuleGeometry(spec.r * 0.92, spec.len2, 8, 14),
      handMat
    );
    seg2.position.y = spec.len2 / 2;
    seg2.castShadow = true;
    mid.add(seg2);

    base.add(mid);
    group.add(base);

    return { base, mid, baseZ: 0, spreadZ: spec.spreadZ };
  });

  // Articulated thumb
  const thumbBase = new THREE.Group();
  thumbBase.position.set(-0.56, -0.1, 0.16);
  const thumbSeg1 = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.15, 0.36, 8, 14),
    handMat
  );
  thumbSeg1.position.y = 0.22;
  thumbSeg1.castShadow = true;
  thumbBase.add(thumbSeg1);

  const thumbTip = new THREE.Group();
  thumbTip.position.set(0, 0.44, 0);
  const thumbSeg2 = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.135, 0.26, 8, 14),
    handMat
  );
  thumbSeg2.position.y = 0.16;
  thumbSeg2.castShadow = true;
  thumbTip.add(thumbSeg2);
  thumbBase.add(thumbTip);
  group.add(thumbBase);

  const setPose = (pose: HandPose) => {
    if (pose === "rock") {
      // Closed sturdy fist
      fingers.forEach((f) => {
        f.base.rotation.set(1.48, 0, 0);
        f.mid.rotation.set(1.38, 0, 0);
      });
      thumbBase.rotation.set(0.65, 0.35, -0.95);
      thumbTip.rotation.set(0.55, 0, -0.35);
    } else if (pose === "paper") {
      // Open flat splayed hand
      fingers.forEach((f) => {
        f.base.rotation.set(0.06, 0, f.spreadZ);
        f.mid.rotation.set(0.04, 0, 0);
      });
      thumbBase.rotation.set(0.05, 0.1, 0.72);
      thumbTip.rotation.set(0.05, 0, 0.08);
    } else {
      // Scissors: index & middle extended in crisp V; ring & pinky curled
      fingers[0].base.rotation.set(0.05, 0, 0.26);
      fingers[0].mid.rotation.set(0.04, 0, 0);
      fingers[1].base.rotation.set(0.05, 0, -0.2);
      fingers[1].mid.rotation.set(0.04, 0, 0);

      fingers[2].base.rotation.set(1.52, 0, 0);
      fingers[2].mid.rotation.set(1.38, 0, 0);
      fingers[3].base.rotation.set(1.52, 0, 0);
      fingers[3].mid.rotation.set(1.38, 0, 0);

      thumbBase.rotation.set(0.62, 0.35, -0.82);
      thumbTip.rotation.set(0.5, 0, -0.2);
    }
  };

  setPose("rock");
  return { group, setPose };
}

// ---------------------------------------------------------------------------
// 4. SKY HOPPER — ORIGINAL STYLIZED 3D SONGBIRD CHARACTER
// ---------------------------------------------------------------------------
export interface SkyBirdRig {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  tail: THREE.Group;
}

export function createSkyBirdRig(): SkyBirdRig {
  const group = new THREE.Group();

  const bodyMat = createSatinMaterial(0xe39434, {
    roughness: 0.32,
    clearcoat: 0.3,
  });
  const bellyMat = createSatinMaterial(0xfbf0d9, {
    roughness: 0.45,
    clearcoat: 0.15,
  });
  const wingMat = createSatinMaterial(0xc4731e, {
    roughness: 0.34,
    clearcoat: 0.28,
  });
  const beakMat = createSatinMaterial(0xd9513f, {
    roughness: 0.28,
    clearcoat: 0.42,
  });
  const eyeWhiteMat = createSatinMaterial(0xffffff, {
    roughness: 0.12,
    clearcoat: 0.75,
  });
  const pupilMat = createSatinMaterial(0x1b2029, {
    roughness: 0.08,
    clearcoat: 0.85,
  });

  // Plump rounded bird body (facing +X)
  const torso = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 24, 20),
    bodyMat
  );
  torso.scale.set(1.16, 0.96, 0.92);
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);

  // Warm cream belly patch
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 20, 16),
    bellyMat
  );
  belly.scale.set(1.02, 0.82, 0.86);
  belly.position.set(0.08, -0.14, 0);
  group.add(belly);

  // Cute crest feathers on top of head
  const crest1 = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.28, 10),
    wingMat
  );
  crest1.position.set(0.04, 0.56, 0);
  crest1.rotation.z = 0.35;
  group.add(crest1);

  const crest2 = new THREE.Mesh(
    new THREE.ConeGeometry(0.08, 0.22, 10),
    bodyMat
  );
  crest2.position.set(-0.08, 0.52, 0);
  crest2.rotation.z = 0.55;
  group.add(crest2);

  // Sculpted beak (upper + lower)
  const beakTop = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.42, 14),
    beakMat
  );
  beakTop.rotation.z = -Math.PI / 2;
  beakTop.position.set(0.72, 0.02, 0);
  beakTop.castShadow = true;
  group.add(beakTop);

  // Expressive side eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 16, 14),
      eyeWhiteMat
    );
    eye.position.set(0.32, 0.16, side * 0.36);
    group.add(eye);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 10),
      pupilMat
    );
    pupil.position.set(0.41, 0.17, side * 0.42);
    group.add(pupil);

    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.03, 8, 8),
      eyeWhiteMat
    );
    glint.position.set(0.44, 0.22, side * 0.46);
    group.add(glint);
  }

  // Articulated flapping wings
  const buildWing = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(-0.04, 0.04, side * 0.44);

    const wing = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 14),
      wingMat
    );
    wing.scale.set(1.15, 0.26, 0.85);
    wing.position.set(-0.05, 0, side * 0.16);
    wing.castShadow = true;
    pivot.add(wing);

    return pivot;
  };

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);
  group.add(leftWing, rightWing);

  // Fanned tail feathers
  const tail = new THREE.Group();
  tail.position.set(-0.56, 0.02, 0);
  for (const angle of [-0.22, 0, 0.22]) {
    const feather = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.06, 0.18),
      wingMat
    );
    feather.position.set(-0.14, angle * 0.18, angle * 0.42);
    feather.rotation.set(0, angle, 0.16);
    feather.castShadow = true;
    tail.add(feather);
  }
  group.add(tail);

  return { group, leftWing, rightWing, tail };
}
