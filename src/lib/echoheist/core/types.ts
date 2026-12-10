export type GameMode = "endless" | "daily" | "practice" | "tutorial";

export type PowerUpType = "smoke" | "decoy" | "phase";

export type EchoColorId = "purple" | "orange" | "pink" | "lime" | "blue" | "red";

export type EchoShape =
  | "diamond"
  | "chevron"
  | "ring"
  | "hex"
  | "triangle"
  | "star";

export interface EchoVisualProfile {
  id: EchoColorId;
  name: string;
  hex: string;
  emissiveHex: string;
  shape: EchoShape;
}

export const ECHO_PALETTE: readonly EchoVisualProfile[] = [
  {
    id: "purple",
    name: "Violet",
    hex: "#A855F7",
    emissiveHex: "#C084FC",
    shape: "diamond",
  },
  {
    id: "orange",
    name: "Amber",
    hex: "#F97316",
    emissiveHex: "#FB923C",
    shape: "chevron",
  },
  {
    id: "pink",
    name: "Magenta",
    hex: "#EC4899",
    emissiveHex: "#F472B6",
    shape: "ring",
  },
  {
    id: "lime",
    name: "Acid",
    hex: "#84CC16",
    emissiveHex: "#A3E635",
    shape: "hex",
  },
  {
    id: "blue",
    name: "Cobalt",
    hex: "#3B82F6",
    emissiveHex: "#60A5FA",
    shape: "triangle",
  },
  {
    id: "red",
    name: "Crimson",
    hex: "#EF4444",
    emissiveHex: "#F87171",
    shape: "star",
  },
] as const;

export const FIXED_HZ = 60;
export const FIXED_DT = 1 / FIXED_HZ;
export const MAX_ACTIVE_ECHOES = 6;
export const TILE_SIZE = 2.0;

/** Cell grid codes */
export const CELL_FLOOR = 0;
export const CELL_WALL = 1; // Solid outer/structural wall (impassable)
export const CELL_THIN_WALL = 2; // Cover wall (blocks vision; Phase Step can pass through)

export interface Vec2 {
  x: number;
  y: number;
}

export interface RawInput {
  moveX: number; // -1..1
  moveY: number; // -1..1
  sneak: boolean;
  usePowerUp: boolean;
}

/** Deterministic integer-quantized input for 100% bit-identical replay */
export interface QuantizedInput {
  ix: number; // -7..7
  iy: number; // -7..7
  sneak: boolean;
  usePowerUp: boolean;
}

export interface ReplaySegment {
  code: number;
  count: number;
}

export interface ReplayRecording {
  version: 1;
  seed: number;
  round: number;
  startX: number;
  startY: number;
  totalTicks: number;
  segments: ReplaySegment[];
}

export interface VaultGrid {
  seed: number;
  round: number;
  width: number;
  height: number;
  tileSize: number;
  cells: Uint8Array;
  startTile: Vec2;
  exitTile: Vec2;
  lootSpawns: Vec2[];
  powerUpSpawn: { pos: Vec2; type: PowerUpType } | null;
  themeId: VaultThemeId;
}

export type VaultThemeId = "obsidian" | "cobalt" | "crimson-wire";

export interface ActorPose {
  x: number;
  y: number;
  facing: number;
  sneaking: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  facing: number;
  prevFacing: number;
  sneaking: boolean;
  speed: number;
  alive: boolean;
  victory: boolean;
  heldPowerUp: PowerUpType | null;
  usedPowerUpThisRound: boolean;
  phaseTicks: number;
  phaseStartX: number;
  phaseStartY: number;
  phaseEndX: number;
  phaseEndY: number;
  phaseWallX: number | null;
  phaseWallY: number | null;
  /** Animation helper pulses (0..1 decaying) */
  startSquash: number;
  stopSquash: number;
  turnLean: number;
  stepAccumulator: number;
}

export interface EchoState {
  id: string;
  echoNumber: number;
  bornRound: number;
  colorIndex: number;
  profile: EchoVisualProfile;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  facing: number;
  prevFacing: number;
  sneaking: boolean;
  speed: number;
  tickCursor: number;
  replayDirection: 1 | -1;
  /** Recorded path samples (world coordinates) for trail & practice overlay */
  recordedPath: ActorPose[];
  visionRange: number;
  visionHalfAngle: number;
  alertLevel: number; // 0..1
  alerted: boolean;
  blinded: boolean;
  distracted: boolean;
  /** Danger score accumulated during session */
  dangerScore: number;
  closestDist: number;
  /** Recent trail ring buffer for visual tail */
  trail: Vec2[];
}

export interface LootState {
  id: number;
  x: number;
  y: number;
  collected: boolean;
  collectedAtTick: number;
  value: number;
}

export interface PowerUpPickupState {
  type: PowerUpType;
  x: number;
  y: number;
  collected: boolean;
}

export interface ActiveDecoyState {
  x: number;
  y: number;
  facing: number;
  ticksRemaining: number;
  maxTicks: number;
}

export interface ActiveSmokeState {
  x: number;
  y: number;
  ticksRemaining: number;
  maxTicks: number;
}

export interface ScoreBreakdown {
  lootScore: number;
  roundsScore: number;
  timeBonus: number;
  noPowerUpBonus: number;
  totalScore: number;
}

export interface CatchAnalysis {
  echoId: string;
  echoNumber: number;
  echoBornRound: number;
  echoColorId: EchoColorId;
  reason: "vision" | "touch";
  catchX: number;
  catchY: number;
  echoX: number;
  echoY: number;
  hintKey:
    | "hint.wall_east"
    | "hint.wall_west"
    | "hint.wall_north"
    | "hint.wall_south"
    | "hint.use_sneak"
    | "hint.use_smoke"
    | "hint.use_decoy"
    | "hint.use_phase"
    | "hint.keep_distance";
  replayFrames: CatchReplayFrame[];
}

export interface CatchReplayFrame {
  playerX: number;
  playerY: number;
  playerFacing: number;
  echoes: Array<{
    id: string;
    colorHex: string;
    x: number;
    y: number;
    facing: number;
    alerted: boolean;
  }>;
}

export type SimulationEvent =
  | {
      type: "loot_collected";
      lootId: number;
      x: number;
      y: number;
      value: number;
      comboCount: number;
      remainingLoot: number;
    }
  | { type: "exit_unlocked"; x: number; y: number }
  | { type: "powerup_collected"; powerUp: PowerUpType; x: number; y: number }
  | {
      type: "powerup_used";
      powerUp: PowerUpType;
      x: number;
      y: number;
      endX?: number;
      endY?: number;
      wallX?: number;
      wallY?: number;
    }
  | { type: "echo_alert"; echoId: string; x: number; y: number }
  | {
      type: "player_caught";
      analysis: CatchAnalysis;
    }
  | {
      type: "round_cleared";
      round: number;
      roundTimeSec: number;
      breakdown: ScoreBreakdown;
      recordedReplay: ReplayRecording;
    }
  | { type: "footstep"; sneaking: boolean; x: number; y: number }
  | { type: "phase_blocked"; x: number; y: number };

export interface MostDangerousEchoStat {
  echoNumber: number;
  bornRound: number;
  colorId: EchoColorId;
  colorName: string;
  dangerScore: number;
}

export interface SimulationState {
  mode: GameMode;
  round: number;
  tick: number;
  vault: VaultGrid;
  player: PlayerState;
  echoes: EchoState[];
  loot: LootState[];
  powerUpPickup: PowerUpPickupState | null;
  smoke: ActiveSmokeState | null;
  decoy: ActiveDecoyState | null;
  exitUnlocked: boolean;
  roundTimerTicks: number;
  roundParTicks: number;
  status: "playing" | "caught" | "round_cleared";
  totalLootCollected: number;
  roundsSurvived: number;
  accumulatedTimeBonus: number;
  accumulatedNoPowerUpBonus: number;
  score: ScoreBreakdown;
  comboCount: number;
  comboTimerTicks: number;
  dangerProximity: number; // 0..1
  dangerAngle: number; // radians from player toward nearest dangerous echo
  catchAnalysis: CatchAnalysis | null;
  mostDangerousEcho: MostDangerousEchoStat | null;
}
