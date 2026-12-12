export type BallId = "red" | "blue" | "green" | "yellow" | "purple" | "orange";

export type BallExpression =
  | "calm"
  | "worried"
  | "angry"
  | "smug"
  | "goofy"
  | "sleepy"
  | "cool"
  | "hurt"
  | "scared"
  | "winning"
  | "dizzy"
  | "dead";

export interface BallDefinition {
  id: BallId;
  name: string;
  title: string;
  color: string;
  emissiveColor: string;
  colorblindColor: string;
  icon: string;
  defaultExpression: BallExpression;
  accessory: "headband" | "horns" | "crown" | "propeller" | "halo" | "sunglasses";
  personality: string;
}

export const BALL_CHARACTERS: readonly BallDefinition[] = [
  {
    id: "red",
    name: "Red",
    title: "Nervous Striker",
    color: "#EF4444",
    emissiveColor: "#991B1B",
    colorblindColor: "#D55E00",
    icon: "●",
    defaultExpression: "worried",
    accessory: "headband",
    personality: "Always looks stressed—until it lands a clutch ricochet.",
  },
  {
    id: "blue",
    name: "Blue",
    title: "Fierce Brawler",
    color: "#3B82F6",
    emissiveColor: "#1E40AF",
    colorblindColor: "#0072B2",
    icon: "◆",
    defaultExpression: "angry",
    accessory: "horns",
    personality: "Locked-in brows and relentless pressure inside the ring.",
  },
  {
    id: "green",
    name: "Green",
    title: "Smug Tactician",
    color: "#22C55E",
    emissiveColor: "#166534",
    colorblindColor: "#009E73",
    icon: "▲",
    defaultExpression: "smug",
    accessory: "crown",
    personality: "Grins through every bullet storm with icy composure.",
  },
  {
    id: "yellow",
    name: "Yellow",
    title: "Chaos Gremlin",
    color: "#FACC15",
    emissiveColor: "#A16207",
    colorblindColor: "#F0E442",
    icon: "★",
    defaultExpression: "goofy",
    accessory: "propeller",
    personality: "Bouncing wildly with a spinning propeller cap and zero fear.",
  },
  {
    id: "purple",
    name: "Purple",
    title: "Sleepy Fury",
    color: "#A855F7",
    emissiveColor: "#6B21A8",
    colorblindColor: "#CC79A7",
    icon: "■",
    defaultExpression: "sleepy",
    accessory: "halo",
    personality: "Half-asleep at full health, unstoppable fury once hit.",
  },
  {
    id: "orange",
    name: "Orange",
    title: "Cool Ace",
    color: "#F97316",
    emissiveColor: "#9A3412",
    colorblindColor: "#E69F00",
    icon: "❖",
    defaultExpression: "cool",
    accessory: "sunglasses",
    personality: "Shades on, laser aimed, never flinches at explosions.",
  },
] as const;

export const BALL_IDS: readonly BallId[] = BALL_CHARACTERS.map((b) => b.id);

export function getBallDef(id: string | null | undefined): BallDefinition {
  return BALL_CHARACTERS.find((b) => b.id === id) ?? BALL_CHARACTERS[0];
}
