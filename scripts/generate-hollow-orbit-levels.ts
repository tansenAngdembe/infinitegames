/**
 * Generates all 40 data-driven Hollow Orbit campaign levels (8 worlds x 5 levels),
 * validates every level against `levelsFileSchema` (Zod) AND proves every single
 * level is completable via the deterministic bot solver (`verifyLevelCompletable`).
 * Writes `src/lib/hollowOrbit/levels/levels.json`.
 */
import fs from "node:fs";
import path from "node:path";
import {
  createPrng,
  levelsFileSchema,
  verifyLevelCompletable,
  WORLDS,
  type HazardPatchKind,
  type LevelDef,
  type LowGravZoneDef,
  type RockDef,
  type SeedDef,
  type SurfacePatchDef,
  type WindZoneDef,
} from "../src/lib/hollowOrbit/core";

const LEVEL_NAMES: Record<string, readonly string[]> = {
  jungle: [
    "First Flip",
    "Sunlit Canopy",
    "Vine Crossing",
    "Twin Boughs",
    "Heart of the Jungle",
  ],
  ruins: [
    "Mossy Arch",
    "Drifting Obelisk",
    "Thorn Courtyard",
    "Sunken Aqueduct",
    "Sanctum Finale",
  ],
  ice: [
    "Glacial Rim",
    "Polar Drift",
    "Thin Ice",
    "Aurora Jetstream",
    "Subzero Crown",
  ],
  desert: [
    "Golden Mirage",
    "Wandering Star",
    "Sirocco Pass",
    "Solar Eclipse",
    "Dune Crucible",
  ],
  "neon-city": [
    "Skyline Spin",
    "Metro Orbit",
    "Hologram Drift",
    "Midnight Rotor",
    "Neon Overdrive",
  ],
  "crystal-caverns": [
    "Quartz Echo",
    "Feather Arc",
    "Prism Drift",
    "Amethyst Rift",
    "Crystal Sovereign",
  ],
  storm: [
    "Thunder Rim",
    "Crosswind Run",
    "Eye of the Squall",
    "Lightning Alley",
    "Tempest Finale",
  ],
  "core-forge": [
    "Ember Ring",
    "Molten Slag",
    "Closing Anvil",
    "Furnace Chain",
    "The Hollow Core",
  ],
};

function buildLevel(worldIdx: number, levelNum: number): LevelDef {
  const world = WORLDS[worldIdx - 1]!;
  const isFinale = levelNum === 5;
  const seed = worldIdx * 10000 + levelNum * 733 + 19;
  const rng = createPrng(seed);

  const shellRadius = Number((18 + worldIdx * 0.65 + (isFinale ? 1.5 : 0)).toFixed(2));
  const startAngle = -Math.PI / 2; // Bottom of inner shell
  const exitOffset = rng.range(-0.35, 0.35);
  const exitAngle = Number((Math.PI / 2 + exitOffset).toFixed(3)); // Opposite overhead shell

  // World-specific mechanics
  const shellSpinSpeed =
    world.id === "neon-city"
      ? Number(((0.14 + levelNum * 0.03) * (levelNum % 2 === 0 ? -1 : 1)).toFixed(3))
      : world.id === "core-forge" && isFinale
        ? 0.1
        : 0;

  const surfaceFriction = world.id === "ice" ? 0.32 : world.id === "desert" ? 0.78 : 1.0;

  // Central Sun (drifts in Desert & Core Forge)
  const sunRadius = Number((2.0 + (isFinale ? 0.35 : 0)).toFixed(2));
  const heatRadius = Number((sunRadius + 1.15 + worldIdx * 0.08).toFixed(2));
  const sunMoving = world.id === "desert" || (world.id === "core-forge" && levelNum >= 3);
  const sun = {
    baseX: Number((worldIdx === 1 && levelNum === 1 ? 0 : rng.range(-0.8, 0.8)).toFixed(2)),
    baseY: Number((worldIdx === 1 && levelNum === 1 ? 0 : rng.range(-0.6, 0.6)).toFixed(2)),
    radius: sunRadius,
    heatRadius,
    orbitAmpX: sunMoving ? Number((2.0 + levelNum * 0.35).toFixed(2)) : 0,
    orbitAmpY: sunMoving ? Number((1.4 + levelNum * 0.25).toFixed(2)) : 0,
    orbitSpeed: sunMoving ? Number((0.55 + levelNum * 0.1).toFixed(2)) : 0,
  };

  // Drifting Rocks (none in 1-1, scales up from Ruins onward)
  const rockCount =
    worldIdx === 1 ? (levelNum <= 2 ? 0 : 1) : Math.min(5, Math.floor((worldIdx + levelNum) * 0.45));
  const rocks: RockDef[] = [];
  for (let i = 0; i < rockCount; i++) {
    const orbitR = Number(rng.range(heatRadius + 2.8, shellRadius - 4.2).toFixed(2));
    const speedBase = worldIdx === 1 ? 0 : 0.28 + worldIdx * 0.05;
    rocks.push({
      id: `rk-${worldIdx}-${levelNum}-${i + 1}`,
      orbitR,
      angle: Number(((i * Math.PI * 2) / Math.max(1, rockCount) + rng.range(0, 0.6)).toFixed(3)),
      angularSpeed: Number((speedBase * (i % 2 === 0 ? 1 : -1)).toFixed(3)),
      radius: Number(rng.range(0.85, 1.35).toFixed(2)),
    });
  }

  // Wind Zones (Ice & Storm)
  const windZones: WindZoneDef[] = [];
  if (world.id === "ice" || world.id === "storm") {
    const count = world.id === "storm" ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const ang = i === 0 ? 0.2 : Math.PI - 0.2;
      const dist = shellRadius * 0.46;
      windZones.push({
        id: `wz-${worldIdx}-${levelNum}-${i + 1}`,
        x: Number((Math.cos(ang) * dist).toFixed(2)),
        y: Number((Math.sin(ang) * dist).toFixed(2)),
        radius: 4.8,
        fx: Number(((world.id === "storm" ? 6.5 : 4.2) * (i % 2 === 0 ? 1 : -1)).toFixed(2)),
        fy: Number(rng.range(-1.8, 1.8).toFixed(2)),
        gustHz: world.id === "storm" ? Number((0.45 + levelNum * 0.08).toFixed(2)) : 0,
      });
    }
  }

  // Low-Gravity Zones (Crystal Caverns & Core Forge finale)
  const lowGravZones: LowGravZoneDef[] = [];
  if (world.id === "crystal-caverns" || (world.id === "core-forge" && isFinale)) {
    lowGravZones.push({
      id: `lg-${worldIdx}-${levelNum}-1`,
      x: Number(rng.range(-3.5, 3.5).toFixed(2)),
      y: Number(rng.range(2.5, 5.5).toFixed(2)),
      radius: 6.2,
      gravityScale: 0.46,
    });
  }

  // Surface Patches: unsafe hazards placed safely away from startAngle & exitAngle
  const hazardKind: HazardPatchKind =
    world.id === "ice"
      ? "thin-ice"
      : world.id === "ruins" || world.id === "jungle"
        ? "thorns"
        : "lava";

  const patches: SurfacePatchDef[] = [];
  // Always place a glowing safe landing pad near Exit in Ruins & Core Forge
  if (world.id === "ruins" || world.id === "core-forge") {
    patches.push({
      id: `pt-safe-${worldIdx}-${levelNum}`,
      angle: exitAngle,
      halfSpan: world.id === "core-forge" ? 0.34 : 0.42,
      kind: "safe",
      shrinkRate: world.id === "core-forge" ? Number((0.025 + levelNum * 0.006).toFixed(3)) : 0,
    });
  }

  // Side hazard patches (never overlapping startAngle = -PI/2 or exitAngle ≈ +PI/2)
  const hazardAngles =
    worldIdx === 1 && levelNum === 1
      ? []
      : worldIdx <= 2
        ? [0, Math.PI]
        : [-0.25, 0.4, Math.PI - 0.35];
  hazardAngles.forEach((ang, idx) => {
    patches.push({
      id: `pt-hz-${worldIdx}-${levelNum}-${idx + 1}`,
      angle: Number(ang.toFixed(3)),
      halfSpan: Number((0.2 + (isFinale ? 0.06 : 0)).toFixed(3)),
      kind: hazardKind,
    });
  });

  // 3 Collectible Seeds (optional for 1 star, all 3 needed for 2 & 3 stars)
  const seeds: SeedDef[] = [
    {
      id: `sd-${worldIdx}-${levelNum}-1`,
      r: Number((shellRadius - 1.35).toFixed(2)),
      angle: Number((startAngle + 0.48).toFixed(3)),
    },
    {
      id: `sd-${worldIdx}-${levelNum}-2`,
      r: Number((shellRadius * 0.56).toFixed(2)),
      angle: Number((0.18 + rng.range(-0.25, 0.25)).toFixed(3)),
    },
    {
      id: `sd-${worldIdx}-${levelNum}-3`,
      r: Number((shellRadius - 1.35).toFixed(2)),
      angle: Number((exitAngle - 0.42).toFixed(3)),
    },
  ];

  const name = LEVEL_NAMES[world.id]![levelNum - 1] ?? `Sector ${worldIdx}-${levelNum}`;
  return {
    id: `${worldIdx}-${levelNum}`,
    worldIndex: worldIdx,
    levelNumber: levelNum,
    world: world.id,
    name,
    subtitle: isFinale
      ? `${world.name} Finale · ${world.mechanic}`
      : `${world.name} · ${world.mechanic}`,
    isFinale,
    seed,
    shellRadius,
    shellSpinSpeed,
    surfaceFriction,
    sun,
    startAngle: Number(startAngle.toFixed(3)),
    exitAngle,
    requiredSeeds: 0, // Exit unlocked by default; collecting all 3 seeds grants 2 & 3 stars!
    rocks,
    windZones,
    lowGravZones,
    patches,
    seeds,
    parFlips: isFinale ? 4 : 3,
    parTimeSec: Math.round(16 + worldIdx * 1.6 + (isFinale ? 5 : 0)),
  };
}

function main() {
  const levels: LevelDef[] = [];
  for (let w = 1; w <= 8; w++) {
    for (let l = 1; l <= 5; l++) {
      const lvl = buildLevel(w, l);
      const report = verifyLevelCompletable(lvl);
      if (!report.solvable) {
        throw new Error(`Generated level ${lvl.id} (${lvl.name}) is NOT solvable!`);
      }
      levels.push(lvl);
    }
  }

  // Strict Zod validation of all 40 levels
  levelsFileSchema.parse(levels);

  const outPath = path.resolve(
    process.cwd(),
    "src/lib/hollowOrbit/levels/levels.json"
  );
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(levels, null, 2) + "\n", "utf8");
  console.log(`Generated & solver-verified all ${levels.length}/40 Hollow Orbit levels -> ${outPath}`);
}

main();
