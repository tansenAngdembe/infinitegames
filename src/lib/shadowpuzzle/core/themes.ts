import type { ThemeId } from "./types";

export interface ThemeVisualConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  wallColor: string;
  wallAccent: string;
  floorColor: string;
  rugColor: string;
  trimColor: string;
  ambientColor: string;
  ambientIntensity: number;
  lanternColor: string;
  lanternEmissive: string;
  doorGlow: string;
  dustColor: string;
  bgGradient: string;
  badgeColor: string;
}

export const THEMES: Record<ThemeId, ThemeVisualConfig> = {
  attic: {
    id: "attic",
    name: "Magical Attic",
    subtitle: "Warm brass lantern & floating heirlooms",
    wallColor: "#532F70",
    wallAccent: "#3E2157",
    floorColor: "#5D3824",
    rugColor: "#7A1C36",
    trimColor: "#4A2918",
    ambientColor: "#9B7CC2",
    ambientIntensity: 0.48,
    lanternColor: "#FFB347",
    lanternEmissive: "#FFCC55",
    doorGlow: "#FFBF3C",
    dustColor: "#FFE299",
    bgGradient: "from-[#2A143E] via-[#462463] to-[#241033]",
    badgeColor: "#A855F7",
  },
  temple: {
    id: "temple",
    name: "Ancient Temple",
    subtitle: "Sunlit sandstone & carved relics",
    wallColor: "#4E3A54",
    wallAccent: "#38273D",
    floorColor: "#6B5644",
    rugColor: "#8C5B2B",
    trimColor: "#544132",
    ambientColor: "#C9A57C",
    ambientIntensity: 0.46,
    lanternColor: "#FFCA5C",
    lanternEmissive: "#FFE08A",
    doorGlow: "#FFD24C",
    dustColor: "#FDE68A",
    bgGradient: "from-[#2B1F2E] via-[#4B3650] to-[#231926]",
    badgeColor: "#F59E0B",
  },
  forest: {
    id: "forest",
    name: "Enchanted Forest",
    subtitle: "Twilight canopy & glowing fungi",
    wallColor: "#1F4247",
    wallAccent: "#152E33",
    floorColor: "#2C3B29",
    rugColor: "#1E513A",
    trimColor: "#233320",
    ambientColor: "#6EE7B7",
    ambientIntensity: 0.45,
    lanternColor: "#7CFFB2",
    lanternEmissive: "#A7FFD0",
    doorGlow: "#4ADE80",
    dustColor: "#A7F3D0",
    bgGradient: "from-[#0E2427] via-[#1C3D42] to-[#0B1C1E]",
    badgeColor: "#10B981",
  },
  castle: {
    id: "castle",
    name: "Ancient Castle",
    subtitle: "Moonlit battlements & iron relics",
    wallColor: "#2C355C",
    wallAccent: "#1E2542",
    floorColor: "#33394D",
    rugColor: "#631F36",
    trimColor: "#262B3D",
    ambientColor: "#8AA5E6",
    ambientIntensity: 0.46,
    lanternColor: "#FFA952",
    lanternEmissive: "#FFD08A",
    doorGlow: "#FBBF24",
    dustColor: "#BFDBFE",
    bgGradient: "from-[#141A33] via-[#273055] to-[#11162B]",
    badgeColor: "#3B82F6",
  },
  library: {
    id: "library",
    name: "Magical Library",
    subtitle: "Arcane tomes & floating candles",
    wallColor: "#44264E",
    wallAccent: "#2F1838",
    floorColor: "#4D2C1D",
    rugColor: "#6B2148",
    trimColor: "#3A1E13",
    ambientColor: "#C09AD6",
    ambientIntensity: 0.47,
    lanternColor: "#FFC457",
    lanternEmissive: "#FFE099",
    doorGlow: "#FFCE54",
    dustColor: "#FDE68A",
    bgGradient: "from-[#24112B] via-[#40224A] to-[#1C0D22]",
    badgeColor: "#EC4899",
  },
};

export const THEME_ORDER: ThemeId[] = [
  "attic",
  "temple",
  "forest",
  "castle",
  "library",
];
