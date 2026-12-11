export type ChibiAnimMode =
  | "Idle"
  | "ShyIdle"
  | "Run"
  | "Hit_Laser"
  | "Hit_Blade"
  | "PickUp_Key"
  | "Victory";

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

export const DEFAULT_CHIBI_CONFIG: ChibiCharacterConfig = {
  name: "Kuro-Neko Runner",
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
};
