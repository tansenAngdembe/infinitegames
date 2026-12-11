export interface ChibiCharacterConfig {
  name: string;
  skinColor: string;
  blushColor: string;
  hairColor: string;
  hairHighlightColor: string;
  eyeBaseColor: string;
  eyeIrisColor: string;
  jacketColor: string;
  shirtColor: string;
  tieColor: string;
  trouserColor: string;
  shoeColor: string;
  earOuterColor: string;
  earInnerColor: string;
  bowColor: string;
  bowAccentColor: string;
}

export type LagstepCharacterId = "ember" | "frost" | "moss" | "volt" | "shade";

export type CharacterShapeIcon = "diamond" | "snowflake" | "triangle" | "bolt" | "crescent";

export type CharacterHeadgear = "cat_ears_bow" | "beanie" | "cap" | "goggles" | "hood_visor";

export type CharacterOutfitExtra = "clip_light" | "gloves_boots" | "satchel_scarf" | "lightning_emblem" | "long_coat";

export type VictoryVariation = "cheer_hop" | "spin_wave" | "salute_bounce" | "spark_jump" | "shadow_bow";

export interface CharacterDefinition {
  id: LagstepCharacterId;
  name: string;
  personality: string;
  bio: string;
  accentColor: string;
  colorblindAccent: string;
  orbColor: string;
  trailColor: string;
  shapeIcon: CharacterShapeIcon;
  headgear: CharacterHeadgear;
  outfitExtra: CharacterOutfitExtra;
  victoryVariation: VictoryVariation;
  chibi: ChibiCharacterConfig;
}

/**
 * Finalized 5-character roster for LAGSTEP.
 * To add a new character in the future, append a CharacterDefinition entry here
 * and add its ID to LagstepCharacterId — the character factory, turntable,
 * server validator, and SEO pages pick it up automatically.
 */
export const LAGSTEP_CHARACTERS: readonly CharacterDefinition[] = [
  {
    id: "ember",
    name: "Ember",
    personality: "Ember: Fast starter",
    bio: "The original Lagstep vault runner. Outfitted in a signature adventure jacket, crimson scarf, and cyan orb-link clip light, Ember thrives on split-second laser dodges.",
    accentColor: "#F97316",
    colorblindAccent: "#E69F00",
    orbColor: "#32D9F5",
    trailColor: "#32D9F5",
    shapeIcon: "diamond",
    headgear: "cat_ears_bow",
    outfitExtra: "clip_light",
    victoryVariation: "cheer_hop",
    chibi: {
      name: "Ember",
      skinColor: "#F5CBB5",
      blushColor: "#E88B7A",
      hairColor: "#5C3A2B",
      hairHighlightColor: "#754C39",
      eyeBaseColor: "#1D1311",
      eyeIrisColor: "#A84524",
      jacketColor: "#1D2220",
      shirtColor: "#ECEFF1",
      tieColor: "#121514",
      trouserColor: "#1B201E",
      shoeColor: "#141618",
      earOuterColor: "#3D261C",
      earInnerColor: "#F4F6F8",
      bowColor: "#E03842",
      bowAccentColor: "#1B1214",
    },
  },
  {
    id: "frost",
    name: "Frost",
    personality: "Frost: Cool under pressure",
    bio: "Equipped with an ice-blue insulated hoodie, knit white beanie, light-gray gloves, and silver boots, Frost reads laser cycles with glacial precision.",
    accentColor: "#38BDF8",
    colorblindAccent: "#56B4E9",
    orbColor: "#7DD3FC",
    trailColor: "#38BDF8",
    shapeIcon: "snowflake",
    headgear: "beanie",
    outfitExtra: "gloves_boots",
    victoryVariation: "spin_wave",
    chibi: {
      name: "Frost",
      skinColor: "#F6D5C6",
      blushColor: "#E5989B",
      hairColor: "#2B3D54",
      hairHighlightColor: "#486588",
      eyeBaseColor: "#0F1E30",
      eyeIrisColor: "#38BDF8",
      jacketColor: "#38BDF8",
      shirtColor: "#F1F5F9",
      tieColor: "#0284C7",
      trouserColor: "#334155",
      shoeColor: "#CBD5E1",
      earOuterColor: "#E2E8F0",
      earInnerColor: "#FFFFFF",
      bowColor: "#E2E8F0",
      bowAccentColor: "#38BDF8",
    },
  },
  {
    id: "moss",
    name: "Moss",
    personality: "Moss: Patient pathfinder",
    bio: "Sporting an olive field jacket, stitched brown cap, tan expedition satchel, and emerald scarf, Moss finds hidden shortcuts through the largest vaults.",
    accentColor: "#34D399",
    colorblindAccent: "#009E73",
    orbColor: "#34D399",
    trailColor: "#10B981",
    shapeIcon: "triangle",
    headgear: "cap",
    outfitExtra: "satchel_scarf",
    victoryVariation: "salute_bounce",
    chibi: {
      name: "Moss",
      skinColor: "#ECC1A1",
      blushColor: "#D98A6C",
      hairColor: "#4A3728",
      hairHighlightColor: "#6B523D",
      eyeBaseColor: "#1A2419",
      eyeIrisColor: "#34D399",
      jacketColor: "#4D6B47",
      shirtColor: "#E5D3B3",
      tieColor: "#166534",
      trouserColor: "#3F3A32",
      shoeColor: "#5C4033",
      earOuterColor: "#6B4C35",
      earInnerColor: "#D6C3A5",
      bowColor: "#22C55E",
      bowAccentColor: "#14532D",
    },
  },
  {
    id: "volt",
    name: "Volt",
    personality: "Volt: High-voltage daredevil",
    bio: "Dressed in a yellow-and-black racing suit with round forehead goggles and a charged lightning emblem, Volt sprints straight through razor-thin gaps.",
    accentColor: "#FACC15",
    colorblindAccent: "#F0E442",
    orbColor: "#FDE047",
    trailColor: "#FACC15",
    shapeIcon: "bolt",
    headgear: "goggles",
    outfitExtra: "lightning_emblem",
    victoryVariation: "spark_jump",
    chibi: {
      name: "Volt",
      skinColor: "#F3C6A5",
      blushColor: "#E58E73",
      hairColor: "#231F20",
      hairHighlightColor: "#433E40",
      eyeBaseColor: "#1C1917",
      eyeIrisColor: "#FACC15",
      jacketColor: "#EAB308",
      shirtColor: "#18181B",
      tieColor: "#FDE047",
      trouserColor: "#18181B",
      shoeColor: "#EAB308",
      earOuterColor: "#18181B",
      earInnerColor: "#FDE047",
      bowColor: "#FACC15",
      bowAccentColor: "#18181B",
    },
  },
  {
    id: "shade",
    name: "Shade",
    personality: "Shade: Silent tactician",
    bio: "Cloaked in a deep-purple long coat, dark hood, black gloves, and a thin glowing violet visor line, Shade slips past guard robots without a trace.",
    accentColor: "#A855F7",
    colorblindAccent: "#CC79A7",
    orbColor: "#C084FC",
    trailColor: "#A855F7",
    shapeIcon: "crescent",
    headgear: "hood_visor",
    outfitExtra: "long_coat",
    victoryVariation: "shadow_bow",
    chibi: {
      name: "Shade",
      skinColor: "#EBD0C8",
      blushColor: "#C48B9F",
      hairColor: "#271838",
      hairHighlightColor: "#4A2E6B",
      eyeBaseColor: "#170C24",
      eyeIrisColor: "#C084FC",
      jacketColor: "#4C1D95",
      shirtColor: "#1E1B2E",
      tieColor: "#A855F7",
      trouserColor: "#181326",
      shoeColor: "#14111D",
      earOuterColor: "#2E1065",
      earInnerColor: "#A855F7",
      bowColor: "#A855F7",
      bowAccentColor: "#E9D5FF",
    },
  },
] as const;

export const CHARACTER_IDS: readonly LagstepCharacterId[] = LAGSTEP_CHARACTERS.map((c) => c.id);

export function getCharacterDefinition(id: string | null | undefined): CharacterDefinition {
  return LAGSTEP_CHARACTERS.find((c) => c.id === id) ?? LAGSTEP_CHARACTERS[0];
}

export function isValidCharacterId(id: string): id is LagstepCharacterId {
  return CHARACTER_IDS.includes(id as LagstepCharacterId);
}
