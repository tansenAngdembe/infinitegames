export type CreaseCharacterId = "ink" | "sunny" | "blossom" | "slate";

export interface CreaseCharacterDef {
  id: CreaseCharacterId;
  name: string;
  tagline: string;
  accentColor: string;
  colorblindAccent: string;
  shapeIcon: string;
  jacketColor: string;
  scarfOrAccent: string;
  trouserColor: string;
  bootColor: string;
  hairColor: string;
  skinColor: string;
  hatStyle: "none" | "rain_hood" | "hoodie" | "beanie";
}

export const CREASE_CHARACTERS: readonly CreaseCharacterDef[] = [
  {
    id: "ink",
    name: "Ink",
    tagline: "Crisp folder & classic explorer",
    accentColor: "#2563EB",
    colorblindAccent: "#0072B2",
    shapeIcon: "◆",
    jacketColor: "#2563EB",
    scarfOrAccent: "#DC2626",
    trouserColor: "#1E293B",
    bootColor: "#3B2820",
    hairColor: "#1E1B2E",
    skinColor: "#F5CBA7",
    hatStyle: "none",
  },
  {
    id: "sunny",
    name: "Sunny",
    tagline: "Bright raincoat, fearless leaps",
    accentColor: "#EAB308",
    colorblindAccent: "#E69F00",
    shapeIcon: "☀",
    jacketColor: "#FACC15",
    scarfOrAccent: "#16A34A",
    trouserColor: "#334155",
    bootColor: "#15803D",
    hairColor: "#6B4226",
    skinColor: "#F2C6A0",
    hatStyle: "rain_hood",
  },
  {
    id: "blossom",
    name: "Blossom",
    tagline: "Origami artist & agile runner",
    accentColor: "#EC4899",
    colorblindAccent: "#CC79A7",
    shapeIcon: "✿",
    jacketColor: "#F472B6",
    scarfOrAccent: "#FDE047",
    trouserColor: "#312E81",
    bootColor: "#F8FAFC",
    hairColor: "#3B1E38",
    skinColor: "#F7D4C0",
    hatStyle: "hoodie",
  },
  {
    id: "slate",
    name: "Slate",
    tagline: "Tactical blueprint architect",
    accentColor: "#F97316",
    colorblindAccent: "#D55E00",
    shapeIcon: "▲",
    jacketColor: "#475569",
    scarfOrAccent: "#F97316",
    trouserColor: "#1E293B",
    bootColor: "#0F172A",
    hairColor: "#1E293B",
    skinColor: "#EBC3A6",
    hatStyle: "beanie",
  },
] as const;

export const CREASE_CHARACTER_IDS: readonly CreaseCharacterId[] = CREASE_CHARACTERS.map(
  (c) => c.id
);

export function getCreaseCharacter(id: string | null | undefined): CreaseCharacterDef {
  return CREASE_CHARACTERS.find((c) => c.id === id) ?? CREASE_CHARACTERS[0];
}
