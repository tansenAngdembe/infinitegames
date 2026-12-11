/**
 * Loader for all 40 Zod-validated campaign JSON levels + deterministic procedural
 * generators for Daily Orbit (UTC date seed) and Endless Descent.
 */
import levelsJson from "./levels.json";
import {
  createPrng,
  getDailyOrbitInfo,
  levelsFileSchema,
  verifyLevelCompletable,
  WORLDS,
  type LevelDef,
} from "../core";

export const CAMPAIGN_LEVELS: readonly LevelDef[] = levelsFileSchema.parse(levelsJson);

export function getCampaignLevelById(id: string): LevelDef | undefined {
  return CAMPAIGN_LEVELS.find((l) => l.id === id);
}

export function getLevelsForWorld(worldIndex: number): LevelDef[] {
  return CAMPAIGN_LEVELS.filter((l) => l.worldIndex === worldIndex);
}

/**
 * Deterministically generates a completable procedural level for Daily Orbit or Endless Descent.
 */
export function generateProceduralOrbitLevel(
  seed: number,
  difficultyStep: number,
  label: string
): LevelDef {
  for (let attempt = 0; attempt < 16; attempt++) {
    const s = (seed + attempt * 97) >>> 0;
    const rng = createPrng(s);
    const world = WORLDS[(difficultyStep + attempt) % WORLDS.length]!;
    const shellRadius = Number((18.5 + Math.min(6, difficultyStep * 0.55)).toFixed(2));
    const exitAngle = Number((Math.PI / 2 + rng.range(-0.4, 0.4)).toFixed(3));
    const heatRadius = Number((3.2 + Math.min(1.1, difficultyStep * 0.08)).toFixed(2));

    const rockCount = Math.min(4, 1 + Math.floor(difficultyStep / 2));
    const rocks = Array.from({ length: rockCount }, (_, i) => ({
      id: `prk-${i + 1}`,
      orbitR: Number(rng.range(heatRadius + 2.8, shellRadius - 4.2).toFixed(2)),
      angle: Number(((i * Math.PI * 2) / rockCount + rng.range(0, 0.5)).toFixed(3)),
      angularSpeed: Number(((0.25 + difficultyStep * 0.04) * (i % 2 === 0 ? 1 : -1)).toFixed(3)),
      radius: Number(rng.range(0.9, 1.3).toFixed(2)),
    }));

    const candidate: LevelDef = {
      id: `proc-${s}`,
      worldIndex: world.index,
      levelNumber: 1,
      world: world.id,
      name: label,
      subtitle: `${world.name} · Seed #${s % 100000}`,
      isFinale: difficultyStep >= 6,
      seed: s,
      shellRadius,
      shellSpinSpeed: world.id === "neon-city" ? 0.16 : 0,
      surfaceFriction: world.id === "ice" ? 0.35 : 1.0,
      sun: {
        baseX: Number(rng.range(-0.8, 0.8).toFixed(2)),
        baseY: Number(rng.range(-0.6, 0.6).toFixed(2)),
        radius: 2.1,
        heatRadius,
        orbitAmpX: world.id === "desert" ? 2.2 : 0,
        orbitAmpY: world.id === "desert" ? 1.5 : 0,
        orbitSpeed: world.id === "desert" ? 0.6 : 0,
      },
      startAngle: -Math.PI / 2,
      exitAngle,
      requiredSeeds: 0,
      rocks,
      windZones:
        world.id === "ice" || world.id === "storm"
          ? [
              {
                id: "pwz-1",
                x: Number((shellRadius * 0.42).toFixed(2)),
                y: 1.5,
                radius: 4.8,
                fx: 4.8,
                fy: 0.6,
                gustHz: world.id === "storm" ? 0.5 : 0,
              },
            ]
          : [],
      lowGravZones:
        world.id === "crystal-caverns"
          ? [{ id: "plg-1", x: 0, y: 4.0, radius: 6.0, gravityScale: 0.48 }]
          : [],
      patches: [
        {
          id: "ppt-1",
          angle: 0,
          halfSpan: 0.22,
          kind: world.id === "ice" ? "thin-ice" : "lava",
        },
        {
          id: "ppt-2",
          angle: Math.PI,
          halfSpan: 0.22,
          kind: world.id === "ice" ? "thin-ice" : "thorns",
        },
      ],
      seeds: [
        { id: "psd-1", r: shellRadius - 1.35, angle: -Math.PI / 2 + 0.5 },
        { id: "psd-2", r: shellRadius * 0.55, angle: 0.25 },
        { id: "psd-3", r: shellRadius - 1.35, angle: exitAngle - 0.42 },
      ],
      parFlips: 3,
      parTimeSec: 22,
    };

    if (verifyLevelCompletable(candidate).solvable) {
      return candidate;
    }
  }

  return CAMPAIGN_LEVELS[0]!;
}

export function getDailyOrbitLevel(date: Date = new Date()): {
  dateKey: string;
  level: LevelDef;
} {
  const { dateKey, seed } = getDailyOrbitInfo(date);
  return {
    dateKey,
    level: generateProceduralOrbitLevel(seed, 3, `Daily Orbit · ${dateKey}`),
  };
}

export function getEndlessOrbitLevel(stage: number, baseSeed = 88000): LevelDef {
  const seed = (baseSeed + stage * 4999) >>> 0;
  return generateProceduralOrbitLevel(seed, stage, `Endless Orbit #${stage}`);
}
