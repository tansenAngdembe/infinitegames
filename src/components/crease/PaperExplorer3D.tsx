"use client";

import React from "react";
import type { CreaseCharacterDef } from "@/lib/crease/characters";
import { ConsoleCharacterModel } from "./character/ConsoleCharacterModel";
import type { ConsoleCharacterAnimState } from "./character/CharacterAnimationController";

export type PaperExplorerAnim = ConsoleCharacterAnimState;

interface PaperExplorer3DProps {
  character: CreaseCharacterDef;
  anim?: PaperExplorerAnim;
  scale?: number;
  colorblind?: boolean;
  reducedMotion?: boolean;
}

/**
 * Drop-in wrapper preserving the PaperExplorer3D export while rendering
 * the upgraded sculpted 3D handheld-console robot character.
 */
export function PaperExplorer3D({
  character,
  anim = "idle",
  scale = 1,
  colorblind = false,
  reducedMotion = false,
}: PaperExplorer3DProps) {
  return (
    <ConsoleCharacterModel
      character={character}
      anim={anim}
      scale={scale}
      colorblind={colorblind}
      reducedMotion={reducedMotion}
    />
  );
}
