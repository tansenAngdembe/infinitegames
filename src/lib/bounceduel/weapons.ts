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
  /** Limited ammunition per weapon pickup (exhausted weapon detaches & respawns a new random weapon) */
  maxAmmo: number;
}

export const WEAPONS: readonly WeaponDefinition[] = [
  {
    id: "pistol",
    name: "Pistol",
    kind: "ranged",
    shortDesc: "3-round precision energy pistol with reactable bolts.",
    color: "#38BDF8",
    accentColor: "#E0F2FE",
    damage: 1,
    cooldown: 0.42,
    projectileSpeed: 6.0,
    projectilesPerShot: 1,
    spreadRad: 0.03,
    recoil: 1.1,
    ricochets: 1,
    maxAmmo: 3,
  },
  {
    id: "minigun",
    name: "Machine Gun",
    kind: "ranged",
    shortDesc: "2 controlled rapid-fire bursts with glowing rotating barrels.",
    color: "#F59E0B",
    accentColor: "#FEF3C7",
    damage: 1,
    cooldown: 0.36,
    projectileSpeed: 6.2,
    projectilesPerShot: 2,
    spreadRad: 0.14,
    recoil: 1.0,
    ricochets: 1,
    maxAmmo: 2,
  },
  {
    id: "shotgun",
    name: "Scatter Shotgun",
    kind: "ranged",
    shortDesc: "3-pellet close-range blast with strong knockback recoil.",
    color: "#FB7185",
    accentColor: "#FFE4E6",
    damage: 1,
    cooldown: 0.85,
    projectileSpeed: 5.8,
    projectilesPerShot: 3,
    spreadRad: 0.32,
    recoil: 2.2,
    ricochets: 1,
    maxAmmo: 2,
  },
  {
    id: "sniper",
    name: "Rail Sniper",
    kind: "ranged",
    shortDesc: "High-impact piercing bolt that deals 2 hearts.",
    color: "#A78BFA",
    accentColor: "#EDE9FE",
    damage: 2,
    cooldown: 1.1,
    projectileSpeed: 7.0,
    projectilesPerShot: 1,
    spreadRad: 0.01,
    recoil: 2.4,
    ricochets: 1,
    piercing: true,
    maxAmmo: 2,
  },
  {
    id: "sword",
    name: "Plasma Blade",
    kind: "melee",
    shortDesc: "Sweeping close-quarters slash that deals 2 hearts.",
    color: "#34D399",
    accentColor: "#D1FAE5",
    damage: 2,
    cooldown: 0.65,
    projectileSpeed: 0,
    projectilesPerShot: 0,
    spreadRad: 0,
    recoil: -1.6,
    ricochets: 0,
    range: 2.1,
    maxAmmo: 3,
  },
  {
    id: "boomerang",
    name: "Arc Boomerang",
    kind: "ranged",
    shortDesc: "Curving blade that arcs outward and boomerangs back.",
    color: "#2DD4BF",
    accentColor: "#CCFBF1",
    damage: 1,
    cooldown: 0.78,
    projectileSpeed: 5.8,
    projectilesPerShot: 1,
    spreadRad: 0.02,
    recoil: 0.8,
    ricochets: 1,
    maxAmmo: 3,
  },
  {
    id: "bomb",
    name: "Bomb Launcher",
    kind: "ranged",
    shortDesc: "Bouncing plasma bomb that detonates in an explosive shockwave.",
    color: "#F97316",
    accentColor: "#FFEDD5",
    damage: 2,
    cooldown: 1.1,
    projectileSpeed: 5.4,
    projectilesPerShot: 1,
    spreadRad: 0.04,
    recoil: 1.8,
    ricochets: 1,
    splashRadius: 1.8,
    maxAmmo: 2,
  },
  {
    id: "laser",
    name: "Charge Laser",
    kind: "beam",
    shortDesc: "Telegraphs a dotted lock-on beam, then fires an instant 2-heart ray.",
    color: "#F43F5E",
    accentColor: "#FECDD3",
    damage: 2,
    cooldown: 1.2,
    projectileSpeed: 0,
    projectilesPerShot: 0,
    spreadRad: 0,
    recoil: 2.0,
    ricochets: 0,
    chargeTime: 0.42,
    range: 14,
    maxAmmo: 2,
  },
  {
    id: "shield",
    name: "Hex Shield",
    kind: "utility",
    shortDesc: "Glowing hexagonal barrier that blocks incoming projectiles.",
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
    maxAmmo: 1,
  },
  {
    id: "magnet",
    name: "Flux Magnet",
    kind: "utility",
    shortDesc: "Pulls nearby arena pickups toward you.",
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
    maxAmmo: 1,
  },
  {
    id: "boots",
    name: "Turbo Boots",
    kind: "utility",
    shortDesc: "Supercharges bounce speed for 8 seconds.",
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
    maxAmmo: 1,
  },
] as const;

export const COMBAT_WEAPON_IDS: readonly WeaponId[] = WEAPONS.filter(
  (w) => !w.isPickupUtility
).map((w) => w.id);

/** Primary random weapon pickup pool (Pistol 3 ammo, Machine Gun 2 ammo, plus expandable pool) */
export const WEAPON_PICKUP_POOL: readonly WeaponId[] = [
  "pistol",
  "minigun",
  "pistol",
  "minigun",
  "shotgun",
  "sniper",
];

export const ALL_WEAPON_IDS: readonly WeaponId[] = WEAPONS.map((w) => w.id);

export function getWeaponDef(id: WeaponId): WeaponDefinition {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
}
