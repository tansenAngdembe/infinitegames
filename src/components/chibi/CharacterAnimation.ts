import type { ChibiAnimMode } from "./types";

export interface ChibiPoseFrame {
  bodyY: number;
  bodyRotX: number;
  bodyRotZ: number;
  headRotX: number;
  headRotY: number;
  headRotZ: number;
  blinkScaleY: number;
  bowRotZ: number;
  leftArmRotX: number;
  leftArmRotZ: number;
  rightArmRotX: number;
  rightArmRotZ: number;
  leftLegRotX: number;
  rightLegRotX: number;
}

/**
 * Computes smooth, collectible-figure-grade procedural animation curves
 * for both studio idle inspection and Lagstep gameplay states.
 */
export function evaluateChibiPose(t: number, mode: ChibiAnimMode): ChibiPoseFrame {
  // Natural blinking every ~3.8 seconds
  const blinkCycle = t % 3.8;
  let blinkScaleY = 1;
  if (blinkCycle > 3.62) {
    const p = (blinkCycle - 3.62) / 0.18; // 0..1
    blinkScaleY = Math.max(0.06, Math.abs(Math.cos(p * Math.PI)));
  }

  const breath = Math.sin(t * 2.2);
  const bowSway = Math.sin(t * 2.8 - 0.6) * 0.04;

  if (mode === "Run") {
    const stride = Math.sin(t * 14);
    const bounce = Math.abs(Math.cos(t * 14));
    return {
      bodyY: bounce * 0.055,
      bodyRotX: 0.1,
      bodyRotZ: stride * 0.04,
      headRotX: -0.04 + bounce * 0.03,
      headRotY: stride * 0.05,
      headRotZ: -stride * 0.04,
      blinkScaleY,
      bowRotZ: stride * 0.1,
      leftArmRotX: -stride * 0.72,
      leftArmRotZ: 0.22,
      rightArmRotX: stride * 0.72,
      rightArmRotZ: -0.22,
      leftLegRotX: stride * 0.75,
      rightLegRotX: -stride * 0.75,
    };
  }

  if (mode === "Hit_Laser") {
    const zap = Math.sin(t * 42);
    return {
      bodyY: 0.04,
      bodyRotX: -0.55,
      bodyRotZ: zap * 0.12,
      headRotX: -0.25,
      headRotY: zap * 0.1,
      headRotZ: zap * 0.14,
      blinkScaleY: 0.12,
      bowRotZ: zap * 0.22,
      leftArmRotX: -1.15,
      leftArmRotZ: 0.55,
      rightArmRotX: -1.15,
      rightArmRotZ: -0.55,
      leftLegRotX: 0.35,
      rightLegRotX: -0.25,
    };
  }

  if (mode === "Hit_Blade") {
    return {
      bodyY: 0.02,
      bodyRotX: -0.78,
      bodyRotZ: 0.18,
      headRotX: -0.2,
      headRotY: 0.15,
      headRotZ: 0.22,
      blinkScaleY: 0.12,
      bowRotZ: 0.18,
      leftArmRotX: -0.9,
      leftArmRotZ: 0.7,
      rightArmRotX: -0.4,
      rightArmRotZ: -0.65,
      leftLegRotX: 0.45,
      rightLegRotX: 0.15,
    };
  }

  if (mode === "PickUp_Key") {
    return {
      bodyY: -0.04,
      bodyRotX: 0.26,
      bodyRotZ: 0,
      headRotX: 0.14,
      headRotY: 0,
      headRotZ: -0.05,
      blinkScaleY,
      bowRotZ: 0.08,
      leftArmRotX: -0.55,
      leftArmRotZ: 0.15,
      rightArmRotX: -0.95,
      rightArmRotZ: -0.1,
      leftLegRotX: 0.08,
      rightLegRotX: -0.08,
    };
  }

  if (mode === "Victory") {
    const hop = Math.abs(Math.sin(t * 7.5));
    return {
      bodyY: hop * 0.16,
      bodyRotX: 0,
      bodyRotZ: Math.sin(t * 3.8) * 0.05,
      headRotX: -0.08,
      headRotY: Math.sin(t * 3.8) * 0.12,
      headRotZ: Math.sin(t * 3.8) * 0.08,
      blinkScaleY,
      bowRotZ: Math.sin(t * 7.5) * 0.14,
      leftArmRotX: -2.45,
      leftArmRotZ: 0.35,
      rightArmRotX: -2.45,
      rightArmRotZ: -0.35,
      leftLegRotX: hop * 0.25,
      rightLegRotX: -hop * 0.25,
    };
  }

  if (mode === "ShyIdle") {
    // Matches the exact shy collectible figurine pose in the reference image:
    // slight head tilt, right hand gently raised near collar, left arm relaxed at side
    return {
      bodyY: breath * 0.014,
      bodyRotX: 0.02,
      bodyRotZ: Math.sin(t * 1.1) * 0.015,
      headRotX: 0.04 + breath * 0.015,
      headRotY: Math.sin(t * 0.85) * 0.08,
      headRotZ: -0.06 + Math.sin(t * 1.1) * 0.025,
      blinkScaleY,
      bowRotZ: bowSway,
      leftArmRotX: 0.1 + breath * 0.03,
      leftArmRotZ: 0.34,
      rightArmRotX: -1.18 + breath * 0.04,
      rightArmRotZ: 0.42,
      leftLegRotX: 0,
      rightLegRotX: 0,
    };
  }

  // Default calm Idle
  return {
    bodyY: breath * 0.015,
    bodyRotX: 0,
    bodyRotZ: 0,
    headRotX: breath * 0.02,
    headRotY: Math.sin(t * 0.9) * 0.07,
    headRotZ: Math.sin(t * 1.2) * 0.03,
    blinkScaleY,
    bowRotZ: bowSway,
    leftArmRotX: breath * 0.04,
    leftArmRotZ: 0.24,
    rightArmRotX: -breath * 0.04,
    rightArmRotZ: -0.24,
    leftLegRotX: 0,
    rightLegRotX: 0,
  };
}
