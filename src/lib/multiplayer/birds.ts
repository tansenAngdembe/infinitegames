export const BIRD_IDS = [
  "sunny",
  "sky",
  "ruby",
  "mint",
  "coco",
  "frost",
  "blaze",
  "violet",
  "pearl",
  "shadow",
] as const;

export type BirdId = (typeof BIRD_IDS)[number];

export interface BirdCharacterSpec {
  id: BirdId;
  name: string;
  personality: string;
  signatureDetail: string;
  bodyHex: string;
  chestHex: string;
  wingHex: string;
  beakHex: string;
  accentHex: string;
  feetHex: string;
  swatchBg: string;
}

export const BIRD_CHARACTERS: BirdCharacterSpec[] = [
  {
    id: "sunny",
    name: "Sunny",
    personality: "Cheerful & Bright",
    signatureDetail: "Golden feather crest & tiny orange feet",
    bodyHex: "#F2C14E",
    chestHex: "#FFF4CC",
    wingHex: "#DE9E28",
    beakHex: "#E87A24",
    accentHex: "#F4A236",
    feetHex: "#E87A24",
    swatchBg: "#FDF6E2",
  },
  {
    id: "sky",
    name: "Sky",
    personality: "Calm & Friendly",
    signatureDetail: "Swept soft-blue layered wings & white chest",
    bodyHex: "#4FA8E8",
    chestHex: "#F8FBFF",
    wingHex: "#2F81C4",
    beakHex: "#E8822A",
    accentHex: "#7FC4F5",
    feetHex: "#D97A29",
    swatchBg: "#E8F4FC",
  },
  {
    id: "ruby",
    name: "Ruby",
    personality: "Energetic & Bold",
    signatureDetail: "Swept-back crimson head plumes & flared tail",
    bodyHex: "#DC3D4B",
    chestHex: "#FDF0DC",
    wingHex: "#A82433",
    beakHex: "#E85D2A",
    accentHex: "#F0646F",
    feetHex: "#D15326",
    swatchBg: "#FCEBEE",
  },
  {
    id: "mint",
    name: "Mint",
    personality: "Friendly & Fresh",
    signatureDetail: "Curled leaf-like head feather & lime wing tips",
    bodyHex: "#4CC997",
    chestHex: "#F4FBEF",
    wingHex: "#7ED366",
    beakHex: "#E89835",
    accentHex: "#9BE585",
    feetHex: "#D98A2B",
    swatchBg: "#EAF8F1",
  },
  {
    id: "coco",
    name: "Coco",
    personality: "Cute & Relaxed",
    signatureDetail: "Wide round owl-like eyes & cozy ear tufts",
    bodyHex: "#7B4F35",
    chestHex: "#EBDAC5",
    wingHex: "#5B3722",
    beakHex: "#DDA13A",
    accentHex: "#9C6B4B",
    feetHex: "#C98F32",
    swatchBg: "#F4ECE6",
  },
  {
    id: "frost",
    name: "Frost",
    personality: "Crisp & Elegant",
    signatureDetail: "Crystalline triple-fin crest & diamond tail",
    bodyHex: "#8CD3F2",
    chestHex: "#FFFFFF",
    wingHex: "#4E9FC9",
    beakHex: "#ED7E28",
    accentHex: "#C2ECFC",
    feetHex: "#E07524",
    swatchBg: "#EAF7FD",
  },
  {
    id: "blaze",
    name: "Blaze",
    personality: "Adventurous & Daring",
    signatureDetail: "Flame-tipped pointed wings & bold angled crown",
    bodyHex: "#EB7528",
    chestHex: "#FCD975",
    wingHex: "#B54514",
    beakHex: "#D94426",
    accentHex: "#F7A43B",
    feetHex: "#C44E1B",
    swatchBg: "#FDF0E6",
  },
  {
    id: "violet",
    name: "Violet",
    personality: "Playful & Whimsical",
    signatureDetail: "Twin curled ornamental plumes & heart tail",
    bodyHex: "#8657C5",
    chestHex: "#EAE0FA",
    wingHex: "#62399E",
    beakHex: "#E87A9E",
    accentHex: "#B58EE8",
    feetHex: "#D96A8F",
    swatchBg: "#F2ECFA",
  },
  {
    id: "pearl",
    name: "Pearl",
    personality: "Graceful & Refined",
    signatureDetail: "Dove-like sculpted wings & golden pearl plume",
    bodyHex: "#F4F6F9",
    chestHex: "#FAF2E4",
    wingHex: "#DCE2EC",
    beakHex: "#D9A441",
    accentHex: "#E6C77E",
    feetHex: "#CCA045",
    swatchBg: "#F5F6F8",
  },
  {
    id: "shadow",
    name: "Shadow",
    personality: "Cool & Mysterious",
    signatureDetail: "Distinctive sculpted eyebrows & deep-blue wings",
    bodyHex: "#2F3542",
    chestHex: "#475166",
    wingHex: "#22467A",
    beakHex: "#ED8026",
    accentHex: "#3E6CB0",
    feetHex: "#D97220",
    swatchBg: "#EAECEF",
  },
];

export const BIRDS_BY_ID: Record<BirdId, BirdCharacterSpec> =
  BIRD_CHARACTERS.reduce((acc, bird) => {
    acc[bird.id] = bird;
    return acc;
  }, {} as Record<BirdId, BirdCharacterSpec>);

export function isValidBirdId(value: unknown): value is BirdId {
  return typeof value === "string" && (BIRD_IDS as readonly string[]).includes(value);
}
