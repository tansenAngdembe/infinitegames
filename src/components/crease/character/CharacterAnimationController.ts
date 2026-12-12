import * as THREE from "three";

export type ConsoleCharacterAnimState =
  | "idle"
  | "walk"
  | "run"
  | "jump"
  | "land"
  | "interact"
  | "carried"
  | "victory";

export interface ConsoleRigRefs {
  bodyGroup: THREE.Group | null;
  faceEyesGroup: THREE.Group | null;
  mouthGroup: THREE.Group | null;
  leftArmGroup: THREE.Group | null;
  rightArmGroup: THREE.Group | null;
  leftLegGroup: THREE.Group | null;
  rightLegGroup: THREE.Group | null;
  shadowMesh: THREE.Mesh | null;
}

export interface AnimationControllerState {
  phase: number;
  idleTimer: number;
  landTimer: number;
  prevAnim: ConsoleCharacterAnimState;
}

export function createAnimationControllerState(): AnimationControllerState {
  return {
    phase: 0,
    idleTimer: 0,
    landTimer: 0,
    prevAnim: "idle",
  };
}

/**
 * Smooth, frame-rate independent procedural animation controller for the
 * 3D handheld-console robot. Blends all 8 animation states with zero snapping:
 * idle, walk, run, jump, land, interact, carried, victory.
 */
export function updateConsoleCharacterAnimation(
  refs: ConsoleRigRefs,
  ctrl: AnimationControllerState,
  anim: ConsoleCharacterAnimState,
  elapsedTime: number,
  delta: number,
  reducedMotion: boolean
): void {
  const dt = Math.min(delta, 0.05);
  const blend = reducedMotion ? 1 : 1 - Math.exp(-14 * dt);

  // Detect landing transition automatically when leaving jump/carried -> idle/walk
  if ((ctrl.prevAnim === "jump" || ctrl.prevAnim === "carried") && (anim === "idle" || anim === "land")) {
    ctrl.landTimer = 0.24;
  }
  ctrl.prevAnim = anim;

  if (ctrl.landTimer > 0) {
    ctrl.landTimer = Math.max(0, ctrl.landTimer - dt);
  }

  if (anim === "idle") {
    ctrl.idleTimer += dt;
  } else {
    ctrl.idleTimer = 0;
  }

  const effectiveAnim: ConsoleCharacterAnimState =
    anim === "idle" && ctrl.landTimer > 0 ? "land" : anim;

  // Target pose values (local rig coordinates; feet rest cleanly at y = 0)
  let bodyY = 0;
  let bodyRotX = 0;
  let bodyRotY = 0;
  let bodyRotZ = 0;
  let bodyScaleX = 1;
  let bodyScaleY = 1;
  let bodyScaleZ = 1;

  let lArmX = 0;
  let rArmX = 0;
  let lArmZ = 0.14;
  let rArmZ = -0.14;

  let lLegX = 0;
  let rLegX = 0;
  let lLegY = 0;
  let rLegY = 0;

  let mouthScaleY = 1;
  let mouthScaleX = 1;

  if (effectiveAnim === "idle") {
    const breath = reducedMotion ? 0 : Math.sin(elapsedTime * 2.5);
    bodyY = breath * 0.014;
    bodyRotZ = reducedMotion ? 0 : Math.sin(elapsedTime * 1.35) * 0.032;
    bodyRotY = reducedMotion ? 0 : Math.sin(elapsedTime * 0.9) * 0.06;
    lArmZ = 0.14 + (reducedMotion ? 0 : Math.sin(elapsedTime * 2.2) * 0.04);
    rArmZ = -0.14 - (reducedMotion ? 0 : Math.sin(elapsedTime * 2.2 + 0.6) * 0.04);
    lArmX = reducedMotion ? 0 : Math.sin(elapsedTime * 1.8) * 0.05;
    rArmX = reducedMotion ? 0 : -Math.sin(elapsedTime * 1.8) * 0.05;

    // Playful curious wave if idle for > 12s
    if (!reducedMotion && ctrl.idleTimer > 12 && ctrl.idleTimer % 8 < 2.2) {
      rArmZ = -0.95 + Math.sin(elapsedTime * 10) * 0.22;
      rArmX = -0.4;
      bodyRotZ = -0.06;
      mouthScaleY = 1.25;
    }
  } else if (effectiveAnim === "walk") {
    ctrl.phase += dt * 13.5;
    const s = Math.sin(ctrl.phase);
    const c = Math.cos(ctrl.phase);
    // Double-frequency subtle bounce synchronized to footfalls (no floating/sliding)
    bodyY = Math.abs(c) * 0.032;
    bodyRotX = 0.06;
    bodyRotZ = s * 0.055;
    lLegX = s * 0.58;
    rLegX = -s * 0.58;
    lLegY = Math.max(0, -c) * 0.035;
    rLegY = Math.max(0, c) * 0.035;
    lArmX = -s * 0.55;
    rArmX = s * 0.55;
    lArmZ = 0.18;
    rArmZ = -0.18;
  } else if (effectiveAnim === "run") {
    ctrl.phase += dt * 19.0;
    const s = Math.sin(ctrl.phase);
    const c = Math.cos(ctrl.phase);
    bodyY = Math.abs(c) * 0.052;
    bodyRotX = 0.16; // Energetic forward lean
    bodyRotZ = s * 0.075;
    lLegX = s * 0.85;
    rLegX = -s * 0.85;
    lLegY = Math.max(0, -c) * 0.055;
    rLegY = Math.max(0, c) * 0.055;
    lArmX = -s * 0.92;
    rArmX = s * 0.92;
    lArmZ = 0.24;
    rArmZ = -0.24;
    mouthScaleX = 1.12;
  } else if (effectiveAnim === "jump") {
    bodyY = 0.24;
    bodyRotX = -0.1;
    bodyScaleX = 0.94;
    bodyScaleY = 1.08;
    bodyScaleZ = 0.94;
    lArmZ = 0.72;
    rArmZ = -0.72;
    lArmX = -0.45;
    rArmX = -0.45;
    lLegX = 0.32;
    rLegX = -0.22;
    lLegY = 0.04;
    rLegY = 0.04;
    mouthScaleY = 1.3;
  } else if (effectiveAnim === "land") {
    const k = Math.sin((ctrl.landTimer / 0.24) * Math.PI);
    bodyY = -0.025 * k;
    bodyScaleX = 1 + 0.12 * k;
    bodyScaleY = 1 - 0.14 * k;
    bodyScaleZ = 1 + 0.12 * k;
    lArmZ = 0.26 * k + 0.14;
    rArmZ = -0.26 * k - 0.14;
  } else if (effectiveAnim === "interact") {
    const pulse = Math.sin(elapsedTime * 14);
    bodyY = 0.02;
    bodyRotX = 0.12;
    rArmX = -1.25 + pulse * 0.18;
    rArmZ = -0.2;
    lArmX = -0.35;
    lArmZ = 0.22;
    mouthScaleY = 1.2;
  } else if (effectiveAnim === "carried") {
    // Anchored firmly to the folding sheet while cheering/balancing
    bodyY = 0.02;
    bodyRotZ = reducedMotion ? 0 : Math.sin(elapsedTime * 14) * 0.08;
    lArmZ = 0.95;
    rArmZ = -0.95;
    lArmX = -0.6;
    rArmX = -0.6;
    mouthScaleY = 1.35;
  } else if (effectiveAnim === "victory") {
    const hop = Math.abs(Math.sin(elapsedTime * 7.2));
    bodyY = hop * 0.2;
    bodyRotY = Math.sin(elapsedTime * 3.6) * 0.24;
    bodyScaleX = 1 - hop * 0.05;
    bodyScaleY = 1 + hop * 0.07;
    bodyScaleZ = 1 - hop * 0.05;
    lArmZ = 1.05 + Math.sin(elapsedTime * 12) * 0.15;
    rArmZ = -1.05 - Math.sin(elapsedTime * 12) * 0.15;
    lArmX = -0.8;
    rArmX = -0.8;
    lLegX = hop * 0.25;
    rLegX = -hop * 0.25;
    mouthScaleX = 1.2;
    mouthScaleY = 1.35;
  }

  // Periodic friendly blink every 3.6 seconds
  const blinkCycle = elapsedTime % 3.6;
  const blinkScaleY =
    blinkCycle > 3.44
      ? Math.max(0.08, Math.abs(Math.cos(((blinkCycle - 3.44) / 0.16) * Math.PI)))
      : 1;

  if (refs.faceEyesGroup) {
    refs.faceEyesGroup.scale.y = blinkScaleY;
  }
  if (refs.mouthGroup) {
    refs.mouthGroup.scale.x = THREE.MathUtils.lerp(refs.mouthGroup.scale.x, mouthScaleX, blend);
    refs.mouthGroup.scale.y = THREE.MathUtils.lerp(refs.mouthGroup.scale.y, mouthScaleY, blend);
  }

  if (refs.bodyGroup) {
    refs.bodyGroup.position.y = THREE.MathUtils.lerp(refs.bodyGroup.position.y, bodyY, blend);
    refs.bodyGroup.rotation.x = THREE.MathUtils.lerp(refs.bodyGroup.rotation.x, bodyRotX, blend);
    refs.bodyGroup.rotation.y = THREE.MathUtils.lerp(refs.bodyGroup.rotation.y, bodyRotY, blend);
    refs.bodyGroup.rotation.z = THREE.MathUtils.lerp(refs.bodyGroup.rotation.z, bodyRotZ, blend);
    refs.bodyGroup.scale.x = THREE.MathUtils.lerp(refs.bodyGroup.scale.x, bodyScaleX, blend);
    refs.bodyGroup.scale.y = THREE.MathUtils.lerp(refs.bodyGroup.scale.y, bodyScaleY, blend);
    refs.bodyGroup.scale.z = THREE.MathUtils.lerp(refs.bodyGroup.scale.z, bodyScaleZ, blend);
  }

  if (refs.leftArmGroup) {
    refs.leftArmGroup.rotation.x = THREE.MathUtils.lerp(refs.leftArmGroup.rotation.x, lArmX, blend);
    refs.leftArmGroup.rotation.z = THREE.MathUtils.lerp(refs.leftArmGroup.rotation.z, lArmZ, blend);
  }
  if (refs.rightArmGroup) {
    refs.rightArmGroup.rotation.x = THREE.MathUtils.lerp(refs.rightArmGroup.rotation.x, rArmX, blend);
    refs.rightArmGroup.rotation.z = THREE.MathUtils.lerp(refs.rightArmGroup.rotation.z, rArmZ, blend);
  }
  if (refs.leftLegGroup) {
    refs.leftLegGroup.rotation.x = THREE.MathUtils.lerp(refs.leftLegGroup.rotation.x, lLegX, blend);
    refs.leftLegGroup.position.y = THREE.MathUtils.lerp(
      refs.leftLegGroup.position.y,
      0.24 + lLegY,
      blend
    );
  }
  if (refs.rightLegGroup) {
    refs.rightLegGroup.rotation.x = THREE.MathUtils.lerp(refs.rightLegGroup.rotation.x, rLegX, blend);
    refs.rightLegGroup.position.y = THREE.MathUtils.lerp(
      refs.rightLegGroup.position.y,
      0.24 + rLegY,
      blend
    );
  }

  // Contact shadow subtly shrinks & softens as character lifts off ground
  if (refs.shadowMesh) {
    const heightLift = Math.max(0, bodyY);
    const s = Math.max(0.55, 1 - heightLift * 1.25);
    refs.shadowMesh.scale.set(s, s, 1);
    const mat = refs.shadowMesh.material as THREE.MeshBasicMaterial;
    mat.opacity = Math.max(0.12, 0.34 - heightLift * 0.6);
  }
}
