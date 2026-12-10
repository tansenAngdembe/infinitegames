/**
 * Shared types for Halfsight (client + Node.js server).
 * Zero React or Three.js dependencies.
 */

export type LensType = "architect" | "oracle" | "omniscient";

export type HalfsightMode = "solo" | "daily" | "tutorial" | "endless" | "coop" | "versus";

export type DifficultyTier = "small" | "medium" | "large";

export type PlayerRole = "solo" | "architect" | "oracle" | "guide" | "runner";

export type PingKind = "go" | "wait" | "danger" | "wall" | "look" | "safe";

export type HazardKind =
  | "spike"
  | "laser"
  | "collapsing"
  | "sweeper"
  | "pit";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface GridCell {
  gx: number;
  gz: number;
}

/** Axis-aligned static wall or pillar (visible in Architect lens; always solid). */
export interface WallDef {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  kind: "wall" | "pillar" | "door";
  /** Optional linked pressure plate ID (for doors). */
  plateId?: string;
}

/** Deterministic oscillating wall (visible in Architect lens; always solid). */
export interface MovingWallDef {
  id: string;
  origin: Vec3;
  axis: "x" | "z";
  amplitude: number;
  period: number;
  phase: number;
  w: number;
  h: number;
  d: number;
}

/** Floor/room hazard (visible in Oracle lens; always lethal when active). */
export interface HazardDef {
  id: string;
  kind: HazardKind;
  gx: number;
  gz: number;
  /** World center X, Z on floor (y = 0). */
  x: number;
  z: number;
  /** Footprint half-extents or radius in world units. */
  halfW: number;
  halfD: number;
  /** Cycle period in seconds (for spikes, lasers, sweepers). */
  period: number;
  /** Initial phase offset in seconds. */
  phase: number;
  /** Active duty cycle fraction [0, 1] for spikes. */
  duty: number;
  /** Sweeper/laser orientation or rail axis. */
  axis?: "x" | "z";
  /** Rail travel amplitude for sweepers or beam length for lasers. */
  span?: number;
}

export interface CheckpointDef {
  id: string;
  index: number;
  x: number;
  z: number;
  radius: number;
}

export interface CrateDef {
  id: string;
  x: number;
  z: number;
  size: number;
}

export interface PressurePlateDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  doorId: string;
}

export interface LevelDef {
  id: string;
  name: string;
  seed: number;
  tier: DifficultyTier;
  /** Grid width/depth in tiles. */
  cols: number;
  rows: number;
  /** World size of one grid tile (meters). */
  tileSize: number;
  /** Row-major 0 = floor, 1 = wall. */
  grid: number[];
  start: Vec3;
  exit: Vec3;
  walls: WallDef[];
  movingWalls: MovingWallDef[];
  hazards: HazardDef[];
  checkpoints: CheckpointDef[];
  crates: CrateDef[];
  plates: PressurePlateDef[];
  /** Tutorial or level subtitle hint. */
  subtitle?: string;
  /** Optional lens lock (used by tutorial levels 1 & 2). */
  lockedLens?: "architect" | "oracle";
  /** Par time (seconds) for 3-star rating. */
  parTimeSec: number;
  /** Maximum deaths allowed for 3-star rating. */
  parDeaths: number;
  /** Par flicker swaps for 3-star rating. */
  parSwaps: number;
}

/** Dynamic per-level world state (collapsing tiles, crates, open doors). */
export interface CollapsingTileState {
  id: string;
  /** -1 = intact, >= 0 = seconds since stepped on. */
  triggeredAt: number;
  broken: boolean;
}

export interface CrateState {
  id: string;
  x: number;
  z: number;
}

export interface WorldDynamicState {
  collapsing: Record<string, CollapsingTileState>;
  crates: Record<string, CrateState>;
  openDoors: Record<string, boolean>;
}

export interface PlayerSimState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
}

export interface PlayerInputState {
  moveX: number; // -1..1 (right/left relative to camera yaw)
  moveZ: number; // -1..1 (forward/backward relative to camera yaw)
  sprint: boolean;
  jumpPressed: boolean;
  yaw: number;
}

export interface WorldPing {
  id: string;
  playerId: string;
  playerName: string;
  role: PlayerRole;
  kind: PingKind;
  x: number;
  y: number;
  z: number;
  createdAt: number;
  expiresAt: number;
  /** In Versus mode, server marks if Guide's ping contradicted actual tile truth. */
  isLie?: boolean;
}

export interface ScoreBreakdown {
  timeSec: number;
  deaths: number;
  swapsUsed: number;
  totalScore: number;
  stars: 1 | 2 | 3;
}
