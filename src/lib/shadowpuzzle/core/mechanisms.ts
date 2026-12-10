/**
 * Evaluates effective world transforms for every puzzle object in a level,
 * including gear-linked rotations and slide-linked translations, and projects
 * the synchronized shadow + collision grid.
 */
import { deltaDeg, normalizeDeg, objectWorldMatrix, type Mat4 } from "./math";
import {
  buildWalkableGrid,
  CELL,
  COLS,
  computeShadowMask,
  prepareObject,
  rasterizeRects,
  ROWS,
  type PreparedObject,
  type WalkableGrid,
} from "./shadowGrid";
import type {
  CollisionWorld,
  LevelDef,
  LevelObjectDef,
  PoseMap,
  Vec3,
} from "./types";

export interface ResolvedObjectTransform {
  def: LevelObjectDef;
  position: Vec3;
  yaw: number;
  roll: number;
  tilt: number;
  scale: Vec3;
  matrix: Mat4;
}

export function createInitialPoses(level: LevelDef): PoseMap {
  const poses: PoseMap = {};
  for (const obj of level.objects) {
    poses[obj.id] = { yaw: obj.yaw, roll: obj.roll };
  }
  return poses;
}

/**
 * Resolves all object world transforms deterministically:
 * - Free objects use their user pose from `poses[id]`
 * - Gear-linked objects derive roll delta from their source object's roll delta
 * - Slide-linked objects translate along `slide.axis` based on their source object's roll delta
 */
export function resolveLevelTransforms(
  level: LevelDef,
  poses: PoseMap
): ResolvedObjectTransform[] {
  const byId = new Map<string, LevelObjectDef>();
  for (const obj of level.objects) byId.set(obj.id, obj);

  return level.objects.map((def) => {
    const basePose = poses[def.id] ?? { yaw: def.yaw, roll: def.roll };
    const yaw = basePose.yaw;
    let roll = basePose.roll;
    let px = def.position[0];
    let py = def.position[1];
    const pz = def.position[2];

    if (def.gear) {
      const srcDef = byId.get(def.gear.source);
      const srcPose = poses[def.gear.source];
      if (srcDef && srcPose) {
        const dRoll = deltaDeg(srcDef.roll, srcPose.roll);
        roll = normalizeDeg(def.roll + dRoll * def.gear.ratio);
      }
    }

    if (def.slide) {
      const srcDef = byId.get(def.slide.source);
      const srcPose = poses[def.slide.source];
      if (srcDef && srcPose) {
        const dRoll = deltaDeg(srcDef.roll, srcPose.roll);
        const rawOffset = dRoll * def.slide.perDeg;
        const clamped = Math.max(
          def.slide.min,
          Math.min(def.slide.max, rawOffset)
        );
        px += def.slide.axis[0] * clamped;
        py += def.slide.axis[1] * clamped;
      }
    }

    const scale: Vec3 = def.scale ?? [1, 1, 1];
    const tilt = def.tilt ?? 0;
    const matrix = objectWorldMatrix([px, py, pz], yaw, roll, tilt, scale);

    return {
      def,
      position: [px, py, pz],
      yaw,
      roll,
      tilt,
      scale,
      matrix,
    };
  });
}

export interface EvaluatedLevelShadow {
  transforms: ResolvedObjectTransform[];
  prepared: PreparedObject[];
  staticMask: Uint8Array;
  grid: WalkableGrid;
  world: CollisionWorld;
}

export function evaluateLevelShadow(
  level: LevelDef,
  poses: PoseMap,
  overrideLight?: Vec3
): EvaluatedLevelShadow {
  const transforms = resolveLevelTransforms(level, poses);
  const prepared = transforms.map((t) =>
    prepareObject(t.def.kind, t.matrix, t.scale)
  );
  const staticMask = rasterizeRects(level.platforms);
  const activeLight = overrideLight ?? level.light;
  const shadow = computeShadowMask(activeLight, prepared);
  const grid = buildWalkableGrid(shadow, staticMask);
  const world: CollisionWorld = {
    solid: grid.walkable,
    cols: COLS,
    rows: ROWS,
    cell: CELL,
  };
  return { transforms, prepared, staticMask, grid, world };
}
