export type WeaponId =
  | "minigun"
  | "pistol"
  | "shotgun"
  | "sniper"
  | "sword"
  | "boomerang"
  | "bomb"
  | "laser"
  | "shield"
  | "magnet"
  | "boots";

export type WeaponKind = "ranged" | "melee" | "beam" | "utility";

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  kind: WeaponKind;
  shortDesc: string;
  color: string;
  accentColor: string;
  damage: number;
  cooldown: number; // seconds
  projectileSpeed: number;
  projectilesPerShot: number;
  spreadRad: number;
  recoil: number;
  ricochets: number;
  piercing?: boolean;
  splashRadius?: number;
  range?: number;
  chargeTime?: number;
  isPickupUtility?: boolean;
}

export const WEAPONS: readonly WeaponDefinition[] = [
  {
    id: "pistol",
    name: "Pulse Pistol",
    kind: "ranged",
    shortDesc: "Reliable medium-speed energy bolts with clean wall ricochets.",
    color: "#38BDF8",
    accentColor: "#E0F2FE",
    damage: 1,
    cooldown: 0.62,
    projectileSpeed: 10.2,
    projectilesPerShot: 1,
    spreadRad: 0.04,
    recoil: 1.5,
    ricochets: 2,
  },
  {
    id: "minigun",
    name: "Spin Minigun",
    kind: "ranged",
    shortDesc: "Rapid-fire rotating barrels with light spread and steady pushback.",
    color: "#F59E0B",
    accentColor: "#FEF3C7",
    damage: 1,
    cooldown: 0.28,
    projectileSpeed: 9.8,
    projectilesPerShot: 1,
    spreadRad: 0.22,
    recoil: 0.85,
    ricochets: 1,
  },
  {
    id: "shotgun",
    name: "Scatter Shotgun",
    kind: "ranged",
    shortDesc: "3-pellet close-range blast with strong knockback recoil.",
    color: "#FB7185",
    accentColor: "#FFE4E6",
    damage: 1,
    cooldown: 0.98,
    projectileSpeed: 9.2,
    projectilesPerShot: 3,
    spreadRad: 0.34,
    recoil: 3.1,
    ricochets: 1,
  },
  {
    id: "sniper",
    name: "Rail Sniper",
    kind: "ranged",
    shortDesc: "Slow charge, high-velocity piercing shot that deals 2 hearts.",
    color: "#A78BFA",
    accentColor: "#EDE9FE",
    damage: 2,
    cooldown: 1.38,
    projectileSpeed: 16.5,
    projectilesPerShot: 1,
    spreadRad: 0.01,
    recoil: 3.6,
    ricochets: 1,
    piercing: true,
  },
  {
    id: "sword",
    name: "Plasma Blade",
    kind: "melee",
    shortDesc: "Sweeping close-quarters slash that deals 2 hearts and deflects shots.",
    color: "#34D399",
    accentColor: "#D1FAE5",
    damage: 2,
    cooldown: 0.72,
    projectileSpeed: 0,
    projectilesPerShot: 0,
    spreadRad: 0,
    recoil: -2.2, // lunges forward slightly!
    ricochets: 0,
    range: 2.1,
  },
  {
    id: "boomerang",
    name: "Arc Boomerang",
    kind: "ranged",
    shortDesc: "Curving blade that arcs outward and boomerangs back through foes.",
    color: "#2DD4BF",
    accentColor: "#CCFBF1",
    damage: 1,
    cooldown: 0.88,
    projectileSpeed: 8.6,
    projectilesPerShot: 1,
    spreadRad: 0.02,
    recoil: 1.0,
    ricochets: 2,
  },
  {
    id: "bomb",
    name: "Bomb Launcher",
    kind: "ranged",
    shortDesc: "Bouncing plasma bomb that detonates in an explosive shockwave.",
    color: "#F97316",
    accentColor: "#FFEDD5",
    damage: 2,
    cooldown: 1.32,
    projectileSpeed: 7.4,
    projectilesPerShot: 1,
    spreadRad: 0.05,
    recoil: 2.6,
    ricochets: 2,
    splashRadius: 1.9,
  },
  {
    id: "laser",
    name: "Charge Laser",
    kind: "beam",
    shortDesc: "Telegraphs a dotted lock-on beam, then fires an instant 2-heart ray.",
    color: "#F43F5E",
    accentColor: "#FECDD3",
    damage: 2,
    cooldown: 1.55,
    projectileSpeed: 0,
    projectilesPerShot: 0,
    spreadRad: 0,
    recoil: 2.8,
    ricochets: 0,
    chargeTime: 0.42,
    range: 14,
  },
  {
    id: "shield",
    name: "Hex Shield",
    kind: "utility",
    shortDesc: "Glowing hexagonal barrier that blocks 1 full hit before shattering.",
    color: "#60A5FA",
    accentColor: "#DBEAFE",
    damage: 0,
    cooldown: 0,
    projectileSpeed: 0,
    projectilesPerShot: 0,
    spreadRad: 0,
    recoil: 0,
    ricochets: 0,
    isPickupUtility: true,
  },
  {
    id: "magnet",
    name: "Flux Magnet",
    kind: "utility",
    shortDesc: "Pulls nearby arena pickups toward you and bends incoming enemy shots.",
    color: "#C084FC",
    accentColor: "#F3E8FF",
    damage: 0,
    cooldown: 0,
    projectileSpeed: 0,
    projectilesPerShot: 0,
    spreadRad: 0,
    recoil: 0,
    ricochets: 0,
    isPickupUtility: true,
  },
  {
    id: "boots",
    name: "Turbo Boots",
    kind: "utility",
    shortDesc: "Supercharges bounce speed and cuts dash cooldown for 8 seconds.",
    color: "#FDE047",
    accentColor: "#FEF9C3",
    damage: 0,
    cooldown: 0,
    projectileSpeed: 0,
    projectilesPerShot: 0,
    spreadRad: 0,
    recoil: 0,
    ricochets: 0,
    isPickupUtility: true,
  },
] as const;

export const COMBAT_WEAPON_IDS: readonly WeaponId[] = WEAPONS.filter(
  (w) => !w.isPickupUtility
).map((w) => w.id);

export const ALL_WEAPON_IDS: readonly WeaponId[] = WEAPONS.map((w) => w.id);

export function getWeaponDef(id: WeaponId): WeaponDefinition {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
}
