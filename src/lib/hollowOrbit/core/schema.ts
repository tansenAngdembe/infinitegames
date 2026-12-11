/**
 * Zod validation schema for Hollow Orbit JSON levels.
 */
import { z } from "zod";

export const worldIdSchema = z.enum([
  "jungle",
  "ruins",
  "ice",
  "desert",
  "neon-city",
  "crystal-caverns",
  "storm",
  "core-forge",
]);

export const sunConfigSchema = z.object({
  baseX: z.number().finite(),
  baseY: z.number().finite(),
  radius: z.number().positive().max(8),
  heatRadius: z.number().positive().max(12),
  orbitAmpX: z.number().min(0).max(8),
  orbitAmpY: z.number().min(0).max(8),
  orbitSpeed: z.number().min(0).max(4),
});

export const rockDefSchema = z.object({
  id: z.string().min(1),
  orbitR: z.number().positive(),
  angle: z.number().finite(),
  angularSpeed: z.number().finite(),
  radius: z.number().positive().max(4),
});

export const windZoneSchema = z.object({
  id: z.string().min(1),
  x: z.number().finite(),
  y: z.number().finite(),
  radius: z.number().positive(),
  fx: z.number().finite(),
  fy: z.number().finite(),
  gustHz: z.number().min(0).max(5),
});

export const lowGravZoneSchema = z.object({
  id: z.string().min(1),
  x: z.number().finite(),
  y: z.number().finite(),
  radius: z.number().positive(),
  gravityScale: z.number().min(0.2).max(1.0),
});

export const surfacePatchSchema = z.object({
  id: z.string().min(1),
  angle: z.number().finite(),
  halfSpan: z.number().positive().max(Math.PI),
  kind: z.enum(["lava", "thorns", "thin-ice", "safe"]),
  shrinkRate: z.number().min(0).max(0.1).optional(),
});

export const seedDefSchema = z.object({
  id: z.string().min(1),
  r: z.number().positive(),
  angle: z.number().finite(),
});

export const levelDefSchema = z.object({
  id: z.string().min(1),
  worldIndex: z.number().int().min(1).max(8),
  levelNumber: z.number().int().min(1).max(5),
  world: worldIdSchema,
  name: z.string().min(2),
  subtitle: z.string().min(2),
  isFinale: z.boolean(),
  seed: z.number().int().positive(),
  shellRadius: z.number().min(14).max(32),
  shellSpinSpeed: z.number().finite(),
  surfaceFriction: z.number().min(0.15).max(1.2),
  sun: sunConfigSchema,
  startAngle: z.number().finite(),
  exitAngle: z.number().finite(),
  requiredSeeds: z.number().int().min(0),
  rocks: z.array(rockDefSchema),
  windZones: z.array(windZoneSchema),
  lowGravZones: z.array(lowGravZoneSchema),
  patches: z.array(surfacePatchSchema),
  seeds: z.array(seedDefSchema),
  parFlips: z.number().int().min(1),
  parTimeSec: z.number().positive(),
});

export const levelsFileSchema = z.array(levelDefSchema).length(40);
