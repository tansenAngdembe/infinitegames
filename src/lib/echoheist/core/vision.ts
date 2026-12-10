import { CELL_FLOOR, type VaultGrid, type Vec2 } from "./types";

export function worldToGrid(
  x: number,
  y: number,
  tileSize: number
): { gx: number; gy: number } {
  return {
    gx: Math.floor(x / tileSize),
    gy: Math.floor(y / tileSize),
  };
}

export function gridToWorldCenter(
  gx: number,
  gy: number,
  tileSize: number
): Vec2 {
  return {
    x: (gx + 0.5) * tileSize,
    y: (gy + 0.5) * tileSize,
  };
}

export function getCellAt(vault: VaultGrid, gx: number, gy: number): number {
  if (gx < 0 || gy < 0 || gx >= vault.width || gy >= vault.height) {
    return 1;
  }
  return vault.cells[gy * vault.width + gx];
}

export function isWallTile(vault: VaultGrid, gx: number, gy: number): boolean {
  return getCellAt(vault, gx, gy) !== CELL_FLOOR;
}

export interface RayHit {
  x: number;
  y: number;
  distance: number;
  hitWall: boolean;
}

/**
 * Exact 2D Amanatides-Woo grid DDA raycast against vault walls.
 * Both solid walls (1) and thin cover walls (2) block vision rays.
 */
export function castVisionRay(
  vault: VaultGrid,
  originX: number,
  originY: number,
  angle: number,
  maxDistance: number
): RayHit {
  const ts = vault.tileSize;
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);

  let mapX = Math.floor(originX / ts);
  let mapY = Math.floor(originY / ts);

  if (isWallTile(vault, mapX, mapY)) {
    return { x: originX, y: originY, distance: 0, hitWall: true };
  }

  const deltaDistX =
    Math.abs(dirX) < 1e-8 ? 1e30 : Math.abs(ts / dirX);
  const deltaDistY =
    Math.abs(dirY) < 1e-8 ? 1e30 : Math.abs(ts / dirY);

  let stepX = 1;
  let sideDistX = 0;
  if (dirX < 0) {
    stepX = -1;
    sideDistX = ((originX - mapX * ts) / ts) * deltaDistX;
  } else {
    stepX = 1;
    sideDistX = (((mapX + 1) * ts - originX) / ts) * deltaDistX;
  }

  let stepY = 1;
  let sideDistY = 0;
  if (dirY < 0) {
    stepY = -1;
    sideDistY = ((originY - mapY * ts) / ts) * deltaDistY;
  } else {
    stepY = 1;
    sideDistY = (((mapY + 1) * ts - originY) / ts) * deltaDistY;
  }

  let dist = 0;
  for (let iter = 0; iter < 64; iter++) {
    if (sideDistX < sideDistY) {
      dist = sideDistX;
      sideDistX += deltaDistX;
      mapX += stepX;
    } else {
      dist = sideDistY;
      sideDistY += deltaDistY;
      mapY += stepY;
    }

    if (dist >= maxDistance) {
      return {
        x: originX + dirX * maxDistance,
        y: originY + dirY * maxDistance,
        distance: maxDistance,
        hitWall: false,
      };
    }

    if (isWallTile(vault, mapX, mapY)) {
      return {
        x: originX + dirX * dist,
        y: originY + dirY * dist,
        distance: dist,
        hitWall: true,
      };
    }
  }

  return {
    x: originX + dirX * maxDistance,
    y: originY + dirY * maxDistance,
    distance: maxDistance,
    hitWall: false,
  };
}

/** True iff the straight segment from A to B is unobstructed by walls */
export function hasLineOfSight(
  vault: VaultGrid,
  ax: number,
  ay: number,
  bx: number,
  by: number
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.01) return true;
  const angle = Math.atan2(dy, dx);
  const hit = castVisionRay(vault, ax, ay, angle, dist);
  return !hit.hitWall || hit.distance >= dist - 0.05;
}

/** Normalizes angle difference to [-PI, PI] */
export function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** Checks if target lies inside an Echo's vision cone with clear line of sight */
export function isTargetInVisionCone(
  vault: VaultGrid,
  originX: number,
  originY: number,
  facing: number,
  halfAngle: number,
  range: number,
  targetX: number,
  targetY: number,
  targetRadius = 0.28
): boolean {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist > range + targetRadius) return false;
  if (dist < 0.001) return true;

  const angleToTarget = Math.atan2(dy, dx);
  const diff = Math.abs(shortestAngleDiff(facing, angleToTarget));
  // Slight angular forgiveness for target body radius
  const angularPadding = Math.min(0.18, Math.atan2(targetRadius * 0.55, Math.max(0.3, dist)));
  if (diff > halfAngle + angularPadding) return false;

  return hasLineOfSight(vault, originX, originY, targetX, targetY);
}

/**
 * Fills a pre-allocated Float32Array (length >= (rayCount + 2) * 2) with
 * local-space [dx, dy] offsets for a wall-clipped vision cone triangle fan.
 * Zero heap allocations per frame when `outBuffer` is supplied!
 */
export function computeVisionConeVertices(
  vault: VaultGrid,
  originX: number,
  originY: number,
  facing: number,
  halfAngle: number,
  range: number,
  rayCount: number,
  outBuffer?: Float32Array
): Float32Array {
  const count = Math.max(4, rayCount);
  const buf = outBuffer ?? new Float32Array((count + 2) * 2);
  buf[0] = 0;
  buf[1] = 0;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const angle = facing - halfAngle + t * halfAngle * 2;
    const hit = castVisionRay(vault, originX, originY, angle, range);
    buf[(i + 1) * 2] = hit.x - originX;
    buf[(i + 1) * 2 + 1] = hit.y - originY;
  }
  return buf;
}
