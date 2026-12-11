/**
 * Registry of all 8 Hollow Orbit worlds: visual themes, unlock star gates,
 * unique mechanics, audio drone pitch, and SEO descriptions/tips.
 */
import type { WorldId } from "./types";

export interface WorldTheme {
  id: WorldId;
  index: number; // 1..8
  name: string;
  tagline: string;
  mechanic: string;
  unlockStars: number;
  shellColor: string;
  shellOuterRock: string;
  accentColor: string;
  sunColor: string;
  fogColor: string;
  particleColor: string;
  particleStyle:
    | "fireflies"
    | "mist"
    | "snow"
    | "dust"
    | "rain"
    | "crystals"
    | "lightning"
    | "embers";
  surfaceType: "grass" | "stone" | "ice" | "sand" | "metal";
  droneFreqHz: number;
  description: string;
  tips: string[];
}

export const WORLDS: readonly WorldTheme[] = [
  {
    id: "jungle",
    index: 1,
    name: "Emerald Canopy",
    tagline: "Lush inner-shell jungle under a calm golden sun",
    mechanic: "Core gravity flips, still sun & gentle introductory arcs",
    unlockStars: 0,
    shellColor: "#245C3E",
    shellOuterRock: "#3B312B",
    accentColor: "#34D399",
    sunColor: "#FFD166",
    fogColor: "#14302A",
    particleColor: "#BEF264",
    particleStyle: "fireflies",
    surfaceType: "grass",
    droneFreqHz: 65.4,
    description:
      "Your journey begins inside Emerald Canopy, a verdant hollow world carpeted with towering trees and firefly-lit villages curving overhead.",
    tips: [
      "Watch the dotted arc preview before pressing Space to flip.",
      "Steer lightly with A/D mid-air to curve around the sun's heat halo.",
      "Land cleanly on the green marker to earn a Perfect Landing combo.",
    ],
  },
  {
    id: "ruins",
    index: 2,
    name: "Sunken Ruins",
    tagline: "Ancient stone aqueducts & drifting monoliths",
    mechanic: "Moving core rocks, thorn patches & checkpoint landings",
    unlockStars: 6,
    shellColor: "#4E5563",
    shellOuterRock: "#2D2F38",
    accentColor: "#60A5FA",
    sunColor: "#FDBA74",
    fogColor: "#1B2230",
    particleColor: "#CBD5E1",
    particleStyle: "mist",
    surfaceType: "stone",
    droneFreqHz: 73.4,
    description:
      "Crumbling stone arches and mossy monoliths orbit the core of Sunken Ruins. Time your flips between moving boulders and overgrown thorn beds.",
    tips: [
      "Observe rock orbital rhythms for two seconds before launching.",
      "Every safe landing automatically updates your checkpoint.",
      "Use short hops around the inner rim to line up clean cross-core flips.",
    ],
  },
  {
    id: "ice",
    index: 3,
    name: "Frost Vault",
    tagline: "Aurora ribbons, glacial rivers & core wind currents",
    mechanic: "Slippery ice landings, thin-ice patches & wind streams",
    unlockStars: 14,
    shellColor: "#4E7FA3",
    shellOuterRock: "#1E3044",
    accentColor: "#38BDF8",
    sunColor: "#BAE6FD",
    fogColor: "#0F2438",
    particleColor: "#E0F2FE",
    particleStyle: "snow",
    surfaceType: "ice",
    droneFreqHz: 82.4,
    description:
      "Inside Frost Vault, shimmering aurora ribbons drift around a pale blue sun while howling core currents bend every mid-air trajectory.",
    tips: [
      "Counter-steer early against glowing wind streams.",
      "Ice carries momentum after landing—tap opposite steer to brake.",
      "Avoid cracked thin-ice patches marked with hazard chevrons.",
    ],
  },
  {
    id: "desert",
    index: 4,
    name: "Solar Dune",
    tagline: "Shifting golden dunes & a wandering miniature sun",
    mechanic: "Moving sun heat zone & sweeping sandstorm haze",
    unlockStars: 24,
    shellColor: "#9E6B3B",
    shellOuterRock: "#4A2E1B",
    accentColor: "#FBBF24",
    sunColor: "#FF9F1C",
    fogColor: "#362010",
    particleColor: "#FDE68A",
    particleStyle: "dust",
    surfaceType: "sand",
    droneFreqHz: 61.7,
    description:
      "Solar Dune's central star drifts on an elliptical track, sweeping its scorching heat zone across the sky as golden dust devils swirl below.",
    tips: [
      "Flip when the wandering sun moves away from your chord line.",
      "Listen for the heat-sizzle warning cue and steer wide immediately.",
      "Collect high-altitude seeds when the sun is on the opposite side.",
    ],
  },
  {
    id: "neon-city",
    index: 5,
    name: "Neon Ring",
    tagline: "Cyberpunk skyline wrapping a slowly spinning shell",
    mechanic: "Rotating inner shell requiring timed anticipation flips",
    unlockStars: 36,
    shellColor: "#1E2240",
    shellOuterRock: "#111326",
    accentColor: "#E879F9",
    sunColor: "#22D3EE",
    fogColor: "#12102B",
    particleColor: "#38BDF8",
    particleStyle: "rain",
    surfaceType: "metal",
    droneFreqHz: 55.0,
    description:
      "Rain-slicked skyscrapers line the spinning interior of Neon Ring. Because the entire shell rotates while you float, you must lead your landings.",
    tips: [
      "Aim slightly ahead of the Exit Gate—it turns while you cross the core.",
      "Trust the live arc landing marker; it accounts for shell rotation.",
      "Time flips from safe rooftop pads to chain 3-star par runs.",
    ],
  },
  {
    id: "crystal-caverns",
    index: 6,
    name: "Prism Hollow",
    tagline: "Luminous quartz spires & floaty low-gravity pockets",
    mechanic: "Low-gravity core zones & long graceful curving arcs",
    unlockStars: 48,
    shellColor: "#3B2866",
    shellOuterRock: "#1B1233",
    accentColor: "#A78BFA",
    sunColor: "#F0ABFC",
    fogColor: "#1B1136",
    particleColor: "#DDD6FE",
    particleStyle: "crystals",
    surfaceType: "stone",
    droneFreqHz: 87.3,
    description:
      "Giant translucent crystals refract the violet core star inside Prism Hollow, creating buoyant low-gravity bubbles that stretch every jump.",
    tips: [
      "Use low-gravity zones to bend sharply around core hazards.",
      "Gentle steering goes much further inside violet gravity bubbles.",
      "Plan multi-seed sweeps in a single floaty arc to beat par flips.",
    ],
  },
  {
    id: "storm",
    index: 7,
    name: "Tempest Sphere",
    tagline: "Crackling storm clouds, lightning flashes & rapid gusts",
    mechanic: "Pulsing storm gusts & high-speed rock gauntlets",
    unlockStars: 62,
    shellColor: "#273647",
    shellOuterRock: "#121A24",
    accentColor: "#38BDF8",
    sunColor: "#E2E8F0",
    fogColor: "#0E1722",
    particleColor: "#93C5FD",
    particleStyle: "lightning",
    surfaceType: "stone",
    droneFreqHz: 58.3,
    description:
      "Electric gusts surge rhythmically through Tempest Sphere's hollow sky, rewarding sharp timing and decisive mid-air corrections.",
    tips: [
      "Watch wind stream particles—launch right as a gust eases.",
      "Chain checkpoints instead of forcing risky single-flip skips.",
      "Keep reduced-motion on if you prefer steady lighting during storms.",
    ],
  },
  {
    id: "core-forge",
    index: 8,
    name: "Core Forge",
    tagline: "Molten foundry at the heart of the galaxy",
    mechanic: "Shrinking safe patches, molten hazards & chained flips",
    unlockStars: 76,
    shellColor: "#4A1E1B",
    shellOuterRock: "#210B0A",
    accentColor: "#FB923C",
    sunColor: "#FF5722",
    fogColor: "#240B08",
    particleColor: "#FDBA74",
    particleStyle: "embers",
    surfaceType: "metal",
    droneFreqHz: 49.0,
    description:
      "The ultimate crucible. Core Forge combines a fierce molten sun, drifting slag boulders, and shrinking safe pads that demand crisp chained flips.",
    tips: [
      "Move decisively—safe landing pads slowly narrow over time.",
      "Commit to chained flips before a pad closes beneath your boots.",
      "Use Assist Mode in Settings if you want an extended arc preview.",
    ],
  },
];

export const WORLDS_BY_ID: Record<WorldId, WorldTheme> = WORLDS.reduce(
  (acc, w) => {
    acc[w.id] = w;
    return acc;
  },
  {} as Record<WorldId, WorldTheme>
);

export function getWorldById(id: string): WorldTheme | undefined {
  return WORLDS.find((w) => w.id === id);
}
