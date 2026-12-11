/**
 * Pure framework-free domain types for Hollow Orbit.
 * Zero React or Three.js dependencies.
 */

export type WorldId =
  | "jungle"
  | "ruins"
  | "ice"
  | "desert"
  | "neon-city"
  | "crystal-caverns"
  | "storm"
  | "core-forge";

export type HollowOrbitMode =
  | "campaign"
  | "daily"
  | "endless"
  | "time-trial";

export type HazardPatchKind = "lava" | "thorns" | "thin-ice";

export type LandingQuality = "perfect" | "normal" | "stumble" | "fail";

export type FailReason =
  | "sun-heat"
  | "rock-hit"
  | "hazard-patch"
  | "hard-landing";

export interface SunConfig {
  /** Base offset from planet center (0,0). */
  baseX: number;
  baseY: number;
  /** Visual radius of the core sun. */
  radius: number;
  /** Lethal heat-zone radius around sun center. */
  heatRadius: number;
  /** Optional orbital drift for World 4+ moving sun. */
  orbitAmpX: number;
  orbitAmpY: number;
  orbitSpeed: number;
}

export interface RockDef {
  id: string;
  /** Orbit radius inside the hollow core (0 < orbitR < shellRadius - 3). */
  orbitR: number;
  /** Initial angle (radians). */
  angle: number;
  /** Angular drift speed (rad/sec, 0 = stationary). */
  angularSpeed: number;
  /** Collision radius. */
  radius: number;
}

export interface WindZoneDef {
  id: string;
  x: number;
  y: number;
  radius: number;
  /** Force acceleration vector (m/s^2). */
  fx: number;
  fy: number;
  /** Optional gust pulse frequency (Hz, 0 = steady). */
  gustHz: number;
}

export interface LowGravZoneDef {
  id: string;
  x: number;
  y: number;
  radius: number;
  /** Gravity multiplier (e.g. 0.45 for floaty crystal arcs). */
  gravityScale: number;
}

export interface SurfacePatchDef {
  id: string;
  /** Center angle along inner shell (radians). */
  angle: number;
  /** Angular half-width (radians). */
  halfSpan: number;
  kind: HazardPatchKind | "safe";
  /** For World 8 Core Forge shrinking safe patches (rad/s shrink rate). */
  shrinkRate?: number;
}

export interface SeedDef {
  id: string;
  /** Radial distance from center (near shell = shellRadius - 1.2, or floating in core). */
  r: number;
  angle: number;
}

export interface LevelDef {
  id: string; // e.g. "1-1" .. "8-5"
  worldIndex: number; // 1..8
  levelNumber: number; // 1..5
  world: WorldId;
  name: string;
  subtitle: string;
  isFinale: boolean;
  seed: number;
  shellRadius: number;
  /** Rotating shell angular speed (rad/s, World 5 Neon City). */
  shellSpinSpeed: number;
  /** Surface friction multiplier (lower on Ice). */
  surfaceFriction: number;
  sun: SunConfig;
  startAngle: number;
  exitAngle: number;
  /** Number of seeds required to unlock exit (0 = always unlocked). */
  requiredSeeds: number;
  rocks: RockDef[];
  windZones: WindZoneDef[];
  lowGravZones: LowGravZoneDef[];
  patches: SurfacePatchDef[];
  seeds: SeedDef[];
  parFlips: number;
  parTimeSec: number;
}

export interface ExplorerSimState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** True when standing on the inner shell surface. */
  grounded: boolean;
  /** True when gravity is actively flipped inward across the core. */
  flipped: boolean;
  /** Surface angle (radians) of current or last grounded contact. */
  surfaceAngle: number;
  /** Facing direction along the inner shell (+1 CCW, -1 CW). */
  facing: 1 | -1;
  /** Coyote time remaining after leaving surface (s). */
  coyoteTimer: number;
  /** Input buffer remaining for queued flip press (s). */
  flipBufferTimer: number;
  /** Stumble recovery timer (s). */
  stumbleTimer: number;
  /** Sun heat exposure warning 0..1 (for sizzle audio & flinch anim). */
  heatProximity: number;
  /** Last safe landing checkpoint angle. */
  checkpointAngle: number;
  /** Active stats for the current run. */
  elapsedSec: number;
  flipsUsed: number;
  perfectLandings: number;
  comboCount: number;
  collectedSeedIds: string[];
  status: "playing" | "won" | "failed";
  failReason: FailReason | null;
  lastLandingQuality: LandingQuality | null;
}

export interface FrameInput {
  steer: -1 | 0 | 1;
  flipPressed: boolean;
}

export interface SimStepEvents {
  flipped: boolean;
  landed: LandingQuality | null;
  collectedSeeds: string[];
  failed: FailReason | null;
  won: boolean;
  nearMiss: boolean;
}

export interface ArcPreviewPoint {
  x: number;
  y: number;
}

export interface ArcPreviewResult {
  points: ArcPreviewPoint[];
  landingPoint: { x: number; y: number; angle: number } | null;
  landingSafe: boolean;
}

/** Compressed run-length encoded ghost tape for Time Trial replays. */
export interface GhostSpan {
  steer: -1 | 0 | 1;
  flip: 0 | 1;
  ticks: number;
}

export interface GhostRecording {
  levelId: string;
  timeSec: number;
  flips: number;
  spans: GhostSpan[];
}

export interface StarResult {
  stars: 1 | 2 | 3;
  reachedExit: boolean;
  allSeeds: boolean;
  withinPar: boolean;
  timeSec: number;
  flipsUsed: number;
  seedsCollected: number;
  totalSeeds: number;
  perfectLandings: number;
  score: number;
}
