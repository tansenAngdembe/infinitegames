/**
 * Shadow Puzzle 3D — pure core types (no React / no Three.js).
 * World units: the gameplay wall is the plane z = 0 spanning
 * x ∈ [0, WALL_W], y ∈ [0, WALL_H]. +z points from the wall toward the camera.
 */

export type Vec3 = [number, number, number];

export type PrimitiveKind = "box" | "sphere" | "cylinder";

export type MaterialId =
  | "wood"
  | "woodDark"
  | "woodLight"
  | "fabric"
  | "ceramicTeal"
  | "gold"
  | "glossBlue"
  | "stone"
  | "stoneDark"
  | "marble"
  | "bark"
  | "moss"
  | "mushroomRed"
  | "mushroomStem"
  | "spotWhite"
  | "iron"
  | "steel"
  | "shieldRed"
  | "leather"
  | "bookRed"
  | "bookBlue"
  | "bookGreen"
  | "bookPurple"
  | "paper"
  | "brass"
  | "glowCyan"
  | "candleWax"
  | "flame";

/**
 * Unit shapes in primitive-local space:
 * - box: [-0.5, 0.5]^3
 * - sphere: radius 0.5 (non-uniform size → ellipsoid)
 * - cylinder: radius 0.5 around local Y, y ∈ [-0.5, 0.5]
 * `size` scales the unit shape; `rot` is an XYZ Euler (radians, Three.js order).
 */
export interface Primitive {
  kind: PrimitiveKind;
  pos: Vec3;
  rot: Vec3;
  size: Vec3;
  material: MaterialId;
  /** Decorative details set this false: they never cast a shadow nor collide. */
  castShadow?: boolean;
}

export type ObjectKind =
  | "plank"
  | "board"
  | "beam"
  | "chair"
  | "teapot"
  | "cube"
  | "table"
  | "books"
  | "slab"
  | "pillar"
  | "statue"
  | "obelisk"
  | "log"
  | "mushroom"
  | "branch"
  | "stump"
  | "shield"
  | "sword"
  | "bench"
  | "chandelier"
  | "bookRow"
  | "ladder"
  | "globe"
  | "openBook";

export type ControlMode = "dial" | "yaw" | "both" | "fixed";

export type ThemeId =
  | "attic"
  | "temple"
  | "forest"
  | "castle"
  | "library"
  | "workshop"
  | "royal"
  | "nightmare"
  | "sanctum";

export interface LanternState {
  x: number;
  y: number;
  z: number;
  aimX: number;
  aimY: number;
  intensity: number; // 0.6..1.5 multiplier
}

export interface LanternConstraints {
  movable: boolean;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  canAim?: boolean;
}

export type FallingHazardKind = "crate" | "book" | "stone" | "stool" | "urn";

export interface HazardSpawnerDef {
  id: string;
  kind: FallingHazardKind;
  x: number;
  spawnY: number;
  intervalSec: number;
  initialDelaySec: number;
  warningSec: number;
  fallSpeed: number;
  radius: number;
}

export interface ObjectPose {
  /** Degrees around the world vertical axis (Y). */
  yaw: number;
  /** Degrees around the axis pointing at the wall (Z). Positive = counter-clockwise. */
  roll: number;
}

export type PoseMap = Record<string, ObjectPose>;

export interface GearLink {
  /** Source object id whose rotation drives this object. */
  source: string;
  /** Target roll delta = ratio × source roll delta (from initial poses). */
  ratio: number;
}

export interface SlideLink {
  source: string;
  /** Unit direction in wall plane (x, y). */
  axis: [number, number];
  /** World units moved per degree of source roll delta. */
  perDeg: number;
  min: number;
  max: number;
}

export interface LevelObjectDef {
  id: string;
  kind: ObjectKind;
  label: string;
  position: Vec3;
  scale?: Vec3;
  /** Static pitch tilt in degrees around X (purely presentational depth cue). */
  tilt?: number;
  yaw: number;
  roll: number;
  control: ControlMode;
  /** Snap step in degrees (default 15). */
  stepDeg?: number;
  gear?: GearLink;
  slide?: SlideLink;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LevelDef {
  id: string;
  index: number;
  name: string;
  theme: ThemeId;
  tier: "tutorial" | "multi" | "mechanism" | "master";
  lanternSeconds: number;
  light: Vec3;
  start: { x: number; y: number };
  exit: { x: number; y: number };
  platforms: Rect[];
  objects: LevelObjectDef[];
  checkpoints: Array<{ x: number; y: number }>;
  moveLimits: { excellent: number; good: number; max?: number };
  /** Fraction of lantern energy that must remain for 3★ / 2★. */
  energyStars: { three: number; two: number };
  fallPenaltySeconds: number;
  lanternConfig?: LanternConstraints;
  hazards?: HazardSpawnerDef[];
  hints: string[];
  tutorial?: string;
}

export interface CharacterState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  coyote: number;
  jumpBuffer: number;
  jumpCutApplied: boolean;
  facing: 1 | -1;
  airTime: number;
}

export interface CharacterInput {
  move: number;
  jumpPressed: boolean;
  jumpHeld: boolean;
}

export interface CollisionWorld {
  solid: Uint8Array;
  cols: number;
  rows: number;
  cell: number;
}
