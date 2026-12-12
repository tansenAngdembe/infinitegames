"use client";

import React from "react";
import type { BallEntity } from "@/lib/bounceduel/core";
import { SphericalCharacter3D } from "./character/SphericalCharacter3D";

interface BallCharacter3DProps {
  ball: BallEntity;
  colorblind: boolean;
  reducedMotion: boolean;
}

/**
 * Drop-in wrapper preserving BallCharacter3D while rendering the upgraded
 * 3D metallic spherical robotic character with headphones, armor, 3D face, and weapon.
 */
export function BallCharacter3D({
  ball,
  colorblind,
  reducedMotion,
}: BallCharacter3DProps) {
  return (
    <SphericalCharacter3D
      ball={ball}
      colorblind={colorblind}
      reducedMotion={reducedMotion}
    />
  );
}
