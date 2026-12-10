/**
 * Deterministic shadow projection + collision grid.
 *
 * For every cell centre on the wall (z = 0) we cast the segment light → cell and test it
 * analytically against every shadow-casting primitive (box / ellipsoid / cylinder) in the
 * primitive's local space. Blocked cells become shadow. Small disconnected specks are
 * filtered out, then static wall shelves are merged in to form the walkable grid.
 */
import { getObjectLocalRadius, getObjectPrimitives } from "./shapes";
import { mat4FromTRS, mat4Invert, mat4Multiply, transformPoint, type Mat4 } from "./math";
import type { ObjectKind, Rect, Vec3 } from "./types";

export const WALL_W = 16;
export const WALL_H = 10;
export const CELL = 0.25;
export const COLS = Math.round(WALL_W / CELL);
export const ROWS = Math.round(WALL_H / CELL);
export const MIN_REGION_CELLS = 6;

export interface PreparedPrim {
  inv: Mat4;
  kind: 0 | 1 | 2; // 0 box, 1 sphere, 2 cylinder
}

export interface PreparedObject {
  cx: number;
  cy: number;
  cz: number;
  radius: number;
  prims: PreparedPrim[];
}

const primLocalCache = new Map<ObjectKind, Mat4[]>();

function getPrimLocalMatrices(kind: ObjectKind): Mat4[] {
  let cached = primLocalCache.get(kind);
  if (!cached) {
    cached = getObjectPrimitives(kind).map((p) => mat4FromTRS(p.pos, p.rot, p.size));
    primLocalCache.set(kind, cached);
  }
  return cached;
}

export function prepareObject(kind: ObjectKind, world: Mat4, scale: Vec3): PreparedObject {
  const prims = getObjectPrimitives(kind);
  const locals = getPrimLocalMatrices(kind);
  const prepared: PreparedPrim[] = [];
  for (let i = 0; i < prims.length; i++) {
    if (prims[i].castShadow === false) continue;
    const m = mat4Multiply(world, locals[i]);
    const inv = mat4Invert(m);
    if (!inv) continue;
    prepared.push({
      inv,
      kind: prims[i].kind === "box" ? 0 : prims[i].kind === "sphere" ? 1 : 2,
    });
  }
  const c = transformPoint(world, 0, 0, 0);
  const maxScale = Math.max(Math.abs(scale[0]), Math.abs(scale[1]), Math.abs(scale[2]));
  return { cx: c[0], cy: c[1], cz: c[2], radius: getObjectLocalRadius(kind) * maxScale + 0.01, prims: prepared };
}

/** Clip [t0,t1] by a 1-D slab |o + t d| ≤ 0.5. Returns false if empty. */
function clipSlab(o: number, d: number, range: [number, number]): boolean {
  if (Math.abs(d) < 1e-12) {
    return o >= -0.5 && o <= 0.5;
  }
  let ta = (-0.5 - o) / d;
  let tb = (0.5 - o) / d;
  if (ta > tb) {
    const t = ta;
    ta = tb;
    tb = t;
  }
  if (ta > range[0]) range[0] = ta;
  if (tb < range[1]) range[1] = tb;
  return range[0] <= range[1];
}

const tmpRange: [number, number] = [0, 1];

/** Segment P(t) = o + t·d, t ∈ (0, 1), against a unit primitive in local space. */
function segmentHitsUnit(kind: 0 | 1 | 2, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): boolean {
  tmpRange[0] = 1e-4;
  tmpRange[1] = 1 - 1e-4;
  if (kind === 0) {
    return clipSlab(ox, dx, tmpRange) && clipSlab(oy, dy, tmpRange) && clipSlab(oz, dz, tmpRange);
  }
  if (kind === 1) {
    const a = dx * dx + dy * dy + dz * dz;
    const b = 2 * (ox * dx + oy * dy + oz * dz);
    const c = ox * ox + oy * oy + oz * oz - 0.25;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return false;
    const s = Math.sqrt(disc);
    const t1 = (-b - s) / (2 * a);
    const t2 = (-b + s) / (2 * a);
    return t2 >= tmpRange[0] && t1 <= tmpRange[1];
  }
  // Cylinder = infinite cylinder (x² + z² ≤ 0.25) ∩ slab |y| ≤ 0.5
  const a = dx * dx + dz * dz;
  const c = ox * ox + oz * oz - 0.25;
  if (a < 1e-12) {
    if (c > 0) return false;
  } else {
    const b = 2 * (ox * dx + oz * dz);
    const disc = b * b - 4 * a * c;
    if (disc < 0) return false;
    const s = Math.sqrt(disc);
    const t1 = (-b - s) / (2 * a);
    const t2 = (-b + s) / (2 * a);
    if (t1 > tmpRange[0]) tmpRange[0] = t1;
    if (t2 < tmpRange[1]) tmpRange[1] = t2;
    if (tmpRange[0] > tmpRange[1]) return false;
  }
  return clipSlab(oy, dy, tmpRange);
}

/** Does the segment light → (px, py, 0) intersect any shadow-casting primitive? */
export function isPointShadowed(light: Vec3, objects: PreparedObject[], px: number, py: number): boolean {
  const lx = light[0];
  const ly = light[1];
  const lz = light[2];
  const dx = px - lx;
  const dy = py - ly;
  const dz = -lz;
  const dd = dx * dx + dy * dy + dz * dz;

  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i];
    // Bounding-sphere rejection against the segment
    const wx = obj.cx - lx;
    const wy = obj.cy - ly;
    const wz = obj.cz - lz;
    let t = (wx * dx + wy * dy + wz * dz) / dd;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const qx = wx - dx * t;
    const qy = wy - dy * t;
    const qz = wz - dz * t;
    if (qx * qx + qy * qy + qz * qz > obj.radius * obj.radius) continue;

    for (let p = 0; p < obj.prims.length; p++) {
      const m = obj.prims[p].inv;
      const ox = m[0] * lx + m[4] * ly + m[8] * lz + m[12];
      const oy = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
      const oz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
      const ldx = m[0] * dx + m[4] * dy + m[8] * dz;
      const ldy = m[1] * dx + m[5] * dy + m[9] * dz;
      const ldz = m[2] * dx + m[6] * dy + m[10] * dz;
      if (segmentHitsUnit(obj.prims[p].kind, ox, oy, oz, ldx, ldy, ldz)) return true;
    }
  }
  return false;
}

export function computeShadowMask(
  light: Vec3,
  objects: PreparedObject[],
  out: Uint8Array = new Uint8Array(COLS * ROWS)
): Uint8Array {
  for (let r = 0; r < ROWS; r++) {
    const py = (r + 0.5) * CELL;
    for (let c = 0; c < COLS; c++) {
      out[r * COLS + c] = isPointShadowed(light, objects, (c + 0.5) * CELL, py) ? 1 : 0;
    }
  }
  return out;
}

export interface RegionInfo {
  labels: Int32Array;
  sizes: number[];
}

/** 4-connected component labelling of a binary mask. */
export function labelRegions(mask: Uint8Array): RegionInfo {
  const labels = new Int32Array(COLS * ROWS).fill(-1);
  const sizes: number[] = [];
  const stack: number[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || labels[i] !== -1) continue;
    const id = sizes.length;
    let size = 0;
    stack.push(i);
    labels[i] = id;
    while (stack.length) {
      const k = stack.pop()!;
      size++;
      const c = k % COLS;
      const r = (k / COLS) | 0;
      const nb = [c > 0 ? k - 1 : -1, c < COLS - 1 ? k + 1 : -1, r > 0 ? k - COLS : -1, r < ROWS - 1 ? k + COLS : -1];
      for (const n of nb) {
        if (n >= 0 && mask[n] && labels[n] === -1) {
          labels[n] = id;
          stack.push(n);
        }
      }
    }
    sizes.push(size);
  }
  return { labels, sizes };
}

export function rasterizeRects(rects: Rect[], out: Uint8Array = new Uint8Array(COLS * ROWS)): Uint8Array {
  out.fill(0);
  for (const rect of rects) {
    const c0 = Math.max(0, Math.floor(rect.x / CELL + 1e-6));
    const c1 = Math.min(COLS - 1, Math.ceil((rect.x + rect.w) / CELL - 1e-6) - 1);
    const r0 = Math.max(0, Math.floor(rect.y / CELL + 1e-6));
    const r1 = Math.min(ROWS - 1, Math.ceil((rect.y + rect.h) / CELL - 1e-6) - 1);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) out[r * COLS + c] = 1;
    }
  }
  return out;
}

export interface WalkableGrid {
  shadow: Uint8Array;
  walkable: Uint8Array;
  filteredCells: number;
  regionCount: number;
}

/**
 * Walkable = static shelves ∪ (shadow regions with ≥ MIN_REGION_CELLS cells).
 */
export function buildWalkableGrid(shadow: Uint8Array, staticMask: Uint8Array, out?: Uint8Array): WalkableGrid {
  const walkable = out ?? new Uint8Array(COLS * ROWS);
  const { labels, sizes } = labelRegions(shadow);
  let filtered = 0;
  let regions = 0;
  for (const s of sizes) if (s >= MIN_REGION_CELLS) regions++;
  for (let i = 0; i < walkable.length; i++) {
    const keep = shadow[i] === 1 && sizes[labels[i]] >= MIN_REGION_CELLS;
    if (shadow[i] && !keep) filtered++;
    walkable[i] = keep || staticMask[i] ? 1 : 0;
  }
  return { shadow, walkable, filteredCells: filtered, regionCount: regions };
}

/** Top-surface cells (walkable with free space directly above) for visual outlines. */
export function extractSurfaceCells(walkable: Uint8Array): number[] {
  const out: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (walkable[i] && (r === ROWS - 1 || !walkable[i + COLS])) out.push(i);
    }
  }
  return out;
}

/** Debug helper: ASCII render (top row first). */
export function gridToAscii(walkable: Uint8Array, staticMask?: Uint8Array, marks?: Array<{ x: number; y: number; ch: string }>): string {
  const lines: string[] = [];
  for (let r = ROWS - 1; r >= 0; r--) {
    let line = "";
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      let ch = walkable[i] ? (staticMask && staticMask[i] ? "=" : "#") : ".";
      if (marks) {
        for (const m of marks) {
          if (Math.floor(m.x / CELL) === c && Math.floor(m.y / CELL) === r) ch = m.ch;
        }
      }
      line += ch;
    }
    lines.push(line);
  }
  return lines.join("\n");
}
