import { SeededPRNG } from "./prng";
import {
  decodeReplay,
  quantizedToUnitVector,
  quantizeInput,
  ReplayRecorder,
  unpackInput,
} from "./replay";
import {
  calculateRoundTimeBonus,
  calculateScoreBreakdown,
  LOOT_POINTS,
  NO_POWERUP_ROUND_BONUS,
  selectCatchHintKey,
} from "./scoring";
import {
  CELL_FLOOR,
  CELL_THIN_WALL,
  ECHO_PALETTE,
  FIXED_DT,
  FIXED_HZ,
  MAX_ACTIVE_ECHOES,
  type ActorPose,
  type CatchReplayFrame,
  type EchoState,
  type GameMode,
  type LootState,
  type MostDangerousEchoStat,
  type PlayerState,
  type PowerUpPickupState,
  type PowerUpType,
  type QuantizedInput,
  type RawInput,
  type ReplayRecording,
  type SimulationEvent,
  type SimulationState,
  type VaultGrid,
} from "./types";
import {
  computeDistanceMap,
  generateTutorialVault,
  generateVault,
} from "./vaultGenerator";
import {
  getCellAt,
  gridToWorldCenter,
  hasLineOfSight,
  isTargetInVisionCone,
  isWallTile,
  shortestAngleDiff,
} from "./vision";

export const PLAYER_RADIUS = 0.34;
export const RUN_SPEED = 5.2; // world units / sec
export const SNEAK_SPEED = 2.65;
export const ECHO_VISION_RANGE = 6.2;
export const ECHO_VISION_HALF_ANGLE = (34 * Math.PI) / 180; // 68 deg total cone
export const ECHO_TOUCH_RADIUS = 0.62;
export const LOOT_PICKUP_RADIUS = 0.72;
export const POWERUP_PICKUP_RADIUS = 0.72;
export const EXIT_TRIGGER_RADIUS = 0.78;
export const SPAWN_GRACE_TICKS = 90; // 1.5s so Echoes separating from spawn never instant-catch
export const SMOKE_DURATION_TICKS = 3 * FIXED_HZ; // 3 seconds
export const DECOY_DURATION_TICKS = 4 * FIXED_HZ; // 4 seconds
export const PHASE_DASH_TICKS = 14;
export const COMBO_WINDOW_TICKS = 4 * FIXED_HZ;
const MAX_TRAIL_POINTS = 36;
const CATCH_REPLAY_BUFFER_SIZE = 150; // 2.5 seconds at 60 Hz

export interface StoredEchoRecord {
  echoNumber: number;
  bornRound: number;
  colorIndex: number;
  recording: ReplayRecording;
  originVault: VaultGrid;
  dangerScore: number;
}

interface InternalEchoRuntime {
  state: EchoState;
  decodedCodes: number[];
  originVault: VaultGrid;
  /** Pre-simulated exact poses for ticks 0..totalTicks-1 for clean ping-pong patrol */
  poses: ActorPose[];
}

/**
 * Resolves circle-vs-grid-tile sliding collision deterministically.
 * Shared identically by both Player and Echo movement so replays match bit-for-bit.
 */
export function resolveGridCollision(
  vault: VaultGrid,
  x: number,
  y: number,
  radius: number
): { x: number; y: number } {
  const ts = vault.tileSize;
  let rx = x;
  let ry = y;

  const minGx = Math.floor((rx - radius) / ts) - 1;
  const maxGx = Math.floor((rx + radius) / ts) + 1;
  const minGy = Math.floor((ry - radius) / ts) - 1;
  const maxGy = Math.floor((ry + radius) / ts) + 1;

  for (let gy = minGy; gy <= maxGy; gy++) {
    for (let gx = minGx; gx <= maxGx; gx++) {
      if (!isWallTile(vault, gx, gy)) continue;
      const boxMinX = gx * ts;
      const boxMaxX = (gx + 1) * ts;
      const boxMinY = gy * ts;
      const boxMaxY = (gy + 1) * ts;

      const closestX = Math.max(boxMinX, Math.min(rx, boxMaxX));
      const closestY = Math.max(boxMinY, Math.min(ry, boxMaxY));
      const dx = rx - closestX;
      const dy = ry - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-6) {
          const push = radius - dist;
          rx += (dx / dist) * push;
          ry += (dy / dist) * push;
        } else {
          // Deep overlap fallback: push along shallowest axis
          const penLeft = Math.abs(rx - boxMinX);
          const penRight = Math.abs(boxMaxX - rx);
          const penTop = Math.abs(ry - boxMinY);
          const penBottom = Math.abs(boxMaxY - ry);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) rx = boxMinX - radius;
          else if (minPen === penRight) rx = boxMaxX + radius;
          else if (minPen === penTop) ry = boxMinY - radius;
          else ry = boxMaxY + radius;
        }
      }
    }
  }

  return { x: rx, y: ry };
}

/**
 * Pure deterministic single-tick movement integrator shared identically by the
 * live Player and every replaying Echo.
 */
export function stepActorMovement(
  vault: VaultGrid,
  pose: ActorPose,
  input: QuantizedInput
): { next: ActorPose; vx: number; vy: number; speed: number; turnDelta: number } {
  const vec = quantizedToUnitVector(input);
  const maxSpeed = input.sneak ? SNEAK_SPEED : RUN_SPEED;
  const vx = vec.x * maxSpeed;
  const vy = vec.y * maxSpeed;

  const targetX = pose.x + vx * FIXED_DT;
  const targetY = pose.y + vy * FIXED_DT;
  const resolved = resolveGridCollision(vault, targetX, targetY, PLAYER_RADIUS);

  const actualVx = (resolved.x - pose.x) / FIXED_DT;
  const actualVy = (resolved.y - pose.y) / FIXED_DT;
  const speed = Math.hypot(actualVx, actualVy);

  let facing = pose.facing;
  let turnDelta = 0;
  if (vec.magnitude > 0.01) {
    const desired = Math.atan2(vec.y, vec.x);
    const diff = shortestAngleDiff(pose.facing, desired);
    turnDelta = diff;
    facing = pose.facing + diff * 0.28;
  }

  return {
    next: {
      x: resolved.x,
      y: resolved.y,
      facing,
      sneaking: input.sneak,
    },
    vx: actualVx,
    vy: actualVy,
    speed,
    turnDelta,
  };
}

/**
 * Deterministically reconstructs an Echo's exact pose trajectory from its
 * RLE-encoded ReplayRecording by running it through the exact same
 * `stepActorMovement` integrator.
 */
export function simulateReplayTrajectory(
  vault: VaultGrid,
  recording: ReplayRecording
): ActorPose[] {
  const codes = decodeReplay(recording);
  let pose: ActorPose = {
    x: recording.startX,
    y: recording.startY,
    facing: 0,
    sneaking: false,
  };
  const poses: ActorPose[] = [{ ...pose }];

  for (let i = 0; i < codes.length; i++) {
    const input = unpackInput(codes[i]);
    const stepped = stepActorMovement(vault, pose, input);
    pose = stepped.next;
    poses.push({ ...pose });
  }
  return poses;
}

/**
 * Evaluates whether Phase Step can dash through at most one thin interior cover wall
 * (`CELL_THIN_WALL`) and land safely on open floor on the far side.
 */
function computePhaseStepTarget(
  vault: VaultGrid,
  px: number,
  py: number,
  facing: number
): {
  endX: number;
  endY: number;
  wallX: number | null;
  wallY: number | null;
} | null {
  const ts = vault.tileSize;
  const dirX = Math.cos(facing);
  const dirY = Math.sin(facing);

  // Sample along dash ray up to 2.4 tiles
  const maxDashDist = ts * 2.35;
  const steps = 28;
  let crossedThinWall = false;
  let wallTileKey: string | null = null;
  let wallWorldX: number | null = null;
  let wallWorldY: number | null = null;
  let bestFloor: { x: number; y: number } | null = null;

  for (let s = 3; s <= steps; s++) {
    const d = (s / steps) * maxDashDist;
    const tx = px + dirX * d;
    const ty = py + dirY * d;
    const gx = Math.floor(tx / ts);
    const gy = Math.floor(ty / ts);
    const cell = getCellAt(vault, gx, gy);

    if (cell === 1) {
      // Solid outer wall stops Phase Step immediately
      break;
    }

    if (cell === CELL_THIN_WALL) {
      const key = `${gx},${gy}`;
      if (wallTileKey && wallTileKey !== key) {
        // Cannot pass through 2 consecutive walls
        break;
      }
      wallTileKey = key;
      crossedThinWall = true;
      wallWorldX = (gx + 0.5) * ts;
      wallWorldY = (gy + 0.5) * ts;
      continue;
    }

    if (cell === CELL_FLOOR) {
      const resolved = resolveGridCollision(vault, tx, ty, PLAYER_RADIUS);
      bestFloor = resolved;
      if (crossedThinWall && d >= ts * 1.45) {
        // Landed cleanly past the thin wall
        return {
          endX: resolved.x,
          endY: resolved.y,
          wallX: wallWorldX,
          wallY: wallWorldY,
        };
      }
    }
  }

  if (bestFloor) {
    return {
      endX: bestFloor.x,
      endY: bestFloor.y,
      wallX: crossedThinWall ? wallWorldX : null,
      wallY: crossedThinWall ? wallWorldY : null,
    };
  }
  return null;
}

/**
 * Generates fresh loot & power-up spawns on an existing vault shell when
 * keeping the same room layout across rounds in a difficulty tier.
 */
function respawnVaultItemsForRound(
  baseVault: VaultGrid,
  baseSeed: number,
  round: number
): VaultGrid {
  const rng = new SeededPRNG((baseSeed + Math.imul(round, 31337)) >>> 0);
  const dist = computeDistanceMap(
    baseVault.cells,
    baseVault.width,
    baseVault.height,
    baseVault.startTile
  );
  const candidates: Array<{ x: number; y: number }> = [];
  for (let y = 1; y < baseVault.height - 1; y++) {
    for (let x = 1; x < baseVault.width - 1; x++) {
      if (baseVault.cells[y * baseVault.width + x] !== CELL_FLOOR) continue;
      if (dist[y * baseVault.width + x] < 2) continue;
      if (x === baseVault.startTile.x && y === baseVault.startTile.y) continue;
      if (x === baseVault.exitTile.x && y === baseVault.exitTile.y) continue;
      candidates.push({ x, y });
    }
  }
  rng.shuffle(candidates);

  const lootCount = Math.min(7, 2 + round);
  const lootSpawns: Array<{ x: number; y: number }> = [];
  for (const c of candidates) {
    if (lootSpawns.length >= lootCount) break;
    if (lootSpawns.every((e) => Math.hypot(e.x - c.x, e.y - c.y) >= 2.1)) {
      lootSpawns.push(c);
    }
  }
  for (const c of candidates) {
    if (lootSpawns.length >= lootCount) break;
    if (!lootSpawns.some((e) => e.x === c.x && e.y === c.y)) {
      lootSpawns.push(c);
    }
  }

  const powerCandidate = candidates.find(
    (c) => !lootSpawns.some((l) => l.x === c.x && l.y === c.y)
  );
  const types: PowerUpType[] = ["smoke", "decoy", "phase"];
  const powerUpType = types[(round - 1) % types.length];

  return {
    ...baseVault,
    round,
    lootSpawns,
    powerUpSpawn: powerCandidate
      ? { pos: powerCandidate, type: powerUpType }
      : null,
  };
}

/**
 * Pure, deterministic 60 Hz simulation engine for Echo Heist.
 * Zero React or Three.js dependencies.
 */
export class EchoHeistSimulation {
  private baseSeed: number;
  private mode: GameMode;
  private round = 1;
  private vault: VaultGrid;
  private tierBaseVault: VaultGrid;
  private currentTier = 0;

  private player: PlayerState;
  private echoRecords: StoredEchoRecord[] = [];
  private echoRuntimes: InternalEchoRuntime[] = [];
  private nextEchoNumber = 1;

  private loot: LootState[] = [];
  private powerUpPickup: PowerUpPickupState | null = null;
  private smoke: { x: number; y: number; ticksRemaining: number; maxTicks: number } | null = null;
  private decoy: { x: number; y: number; facing: number; ticksRemaining: number; maxTicks: number } | null = null;

  private tick = 0;
  private roundTimerTicks = 0;
  private roundParTicks = 28 * FIXED_HZ;
  private exitUnlocked = false;
  private status: "playing" | "caught" | "round_cleared" = "playing";

  private totalLootCollected = 0;
  private roundsSurvived = 0;
  private accumulatedTimeBonus = 0;
  private accumulatedNoPowerUpBonus = 0;
  private comboCount = 0;
  private comboTimerTicks = 0;
  private dangerProximity = 0;
  private dangerAngle = 0;
  private catchAnalysis: SimulationState["catchAnalysis"] = null;

  private recorder = new ReplayRecorder();
  private catchReplayRing: CatchReplayFrame[] = [];
  private practiceInvincible = false;

  constructor(options: {
    seed: number;
    mode: GameMode;
    practiceInvincible?: boolean;
  }) {
    this.baseSeed = options.seed >>> 0;
    this.mode = options.mode;
    this.practiceInvincible = Boolean(options.practiceInvincible);

    this.tierBaseVault =
      this.mode === "tutorial"
        ? generateTutorialVault(this.baseSeed)
        : generateVault(this.baseSeed, 1);
    this.vault = this.tierBaseVault;
    this.player = this.createInitialPlayer(this.vault);
    this.setupRoundEntities();
  }

  private getTierForRound(round: number): number {
    if (this.mode === "tutorial") return 0;
    if (round <= 3) return 0; // Rounds 1-3 share Tier 0 (11x9) so Echoes patrol exact same walls
    if (round <= 6) return 1; // Rounds 4-6 share Tier 1 (13x11)
    return 2; // Rounds 7+ share Tier 2 (15x11)
  }

  private createInitialPlayer(vault: VaultGrid): PlayerState {
    const start = gridToWorldCenter(
      vault.startTile.x,
      vault.startTile.y,
      vault.tileSize
    );
    return {
      x: start.x,
      y: start.y,
      prevX: start.x,
      prevY: start.y,
      vx: 0,
      vy: 0,
      facing: 0,
      prevFacing: 0,
      sneaking: false,
      speed: 0,
      alive: true,
      victory: false,
      heldPowerUp: null,
      usedPowerUpThisRound: false,
      phaseTicks: 0,
      phaseStartX: start.x,
      phaseStartY: start.y,
      phaseEndX: start.x,
      phaseEndY: start.y,
      phaseWallX: null,
      phaseWallY: null,
      startSquash: 0,
      stopSquash: 0,
      turnLean: 0,
      stepAccumulator: 0,
    };
  }

  private setupRoundEntities(): void {
    this.tick = 0;
    this.roundTimerTicks = 0;
    this.exitUnlocked = false;
    this.status = "playing";
    this.smoke = null;
    this.decoy = null;
    this.comboCount = 0;
    this.comboTimerTicks = 0;
    this.dangerProximity = 0;
    this.catchAnalysis = null;
    this.recorder = new ReplayRecorder();
    this.catchReplayRing = [];

    this.player = this.createInitialPlayer(this.vault);

    this.loot = this.vault.lootSpawns.map((tile, index) => {
      const world = gridToWorldCenter(tile.x, tile.y, this.vault.tileSize);
      return {
        id: index + 1,
        x: world.x,
        y: world.y,
        collected: false,
        collectedAtTick: -1,
        value: LOOT_POINTS,
      };
    });

    if (this.vault.powerUpSpawn) {
      const pw = gridToWorldCenter(
        this.vault.powerUpSpawn.pos.x,
        this.vault.powerUpSpawn.pos.y,
        this.vault.tileSize
      );
      this.powerUpPickup = {
        type: this.vault.powerUpSpawn.type,
        x: pw.x,
        y: pw.y,
        collected: false,
      };
    } else {
      this.powerUpPickup = null;
    }

    this.roundParTicks = (18 + this.loot.length * 4) * FIXED_HZ;

    // Build active Echo runtimes (max 6, oldest faded out)
    const activeRecords = this.echoRecords.slice(-MAX_ACTIVE_ECHOES);
    this.echoRuntimes = activeRecords.map((rec) => {
      const decodedCodes = decodeReplay(rec.recording);
      const poses = simulateReplayTrajectory(rec.originVault, rec.recording);
      const initial = poses[0] ?? {
        x: rec.recording.startX,
        y: rec.recording.startY,
        facing: 0,
        sneaking: false,
      };
      const profile = ECHO_PALETTE[rec.colorIndex % ECHO_PALETTE.length];
      return {
        decodedCodes,
        originVault: rec.originVault,
        poses,
        state: {
          id: `echo_${rec.echoNumber}`,
          echoNumber: rec.echoNumber,
          bornRound: rec.bornRound,
          colorIndex: rec.colorIndex,
          profile,
          x: initial.x,
          y: initial.y,
          prevX: initial.x,
          prevY: initial.y,
          facing: initial.facing,
          prevFacing: initial.facing,
          sneaking: initial.sneaking,
          speed: 0,
          tickCursor: 0,
          replayDirection: 1,
          recordedPath: poses,
          visionRange: ECHO_VISION_RANGE,
          visionHalfAngle: ECHO_VISION_HALF_ANGLE,
          alertLevel: 0,
          alerted: false,
          blinded: false,
          distracted: false,
          dangerScore: rec.dangerScore,
          closestDist: 999,
          trail: [{ x: initial.x, y: initial.y }],
        },
      };
    });
  }

  /**
   * Advances to the next round, turning the previous run into a new patrolling Echo.
   * Caps active Echoes at 6 (oldest fades out).
   */
  advanceToNextRound(previousReplay: ReplayRecording): void {
    const newRecord: StoredEchoRecord = {
      echoNumber: this.nextEchoNumber,
      bornRound: this.round,
      colorIndex: (this.nextEchoNumber - 1) % ECHO_PALETTE.length,
      recording: previousReplay,
      originVault: this.vault,
      dangerScore: 0,
    };
    this.nextEchoNumber += 1;
    this.echoRecords.push(newRecord);
    if (this.echoRecords.length > MAX_ACTIVE_ECHOES) {
      this.echoRecords = this.echoRecords.slice(-MAX_ACTIVE_ECHOES);
    }

    this.round += 1;
    const nextTier = this.getTierForRound(this.round);
    if (this.mode === "tutorial") {
      // Keep exact same tutorial vault so player meets their own Echo directly
      this.vault = { ...this.tierBaseVault, round: this.round };
    } else if (nextTier !== this.currentTier) {
      this.currentTier = nextTier;
      this.tierBaseVault = generateVault(this.baseSeed, this.round);
      this.vault = this.tierBaseVault;
      // Clear echoes whose coordinates came from an incompatible smaller grid if needed
      // Wait: keep active echoes clamped to current floor so player still faces past selves!
    } else {
      this.vault = respawnVaultItemsForRound(
        this.tierBaseVault,
        this.baseSeed,
        this.round
      );
    }

    this.setupRoundEntities();
  }

  /** Allows tutorial or practice mode to grant a specific power-up directly */
  grantPowerUp(type: PowerUpType): void {
    this.player.heldPowerUp = type;
  }

  /** Fixed 60 Hz simulation step. Returns authoritative events emitted this tick. */
  step(rawInput: RawInput): SimulationEvent[] {
    const events: SimulationEvent[] = [];
    if (this.status !== "playing") {
      return events;
    }

    const input = quantizeInput(rawInput);
    this.recorder.push(input);
    this.tick += 1;
    this.roundTimerTicks += 1;

    if (this.comboTimerTicks > 0) {
      this.comboTimerTicks -= 1;
      if (this.comboTimerTicks === 0) {
        this.comboCount = 0;
      }
    }

    // 1. Update active Smoke & Decoy timers
    if (this.smoke) {
      this.smoke.ticksRemaining -= 1;
      if (this.smoke.ticksRemaining <= 0) {
        this.smoke = null;
      }
    }
    if (this.decoy) {
      this.decoy.ticksRemaining -= 1;
      if (this.decoy.ticksRemaining <= 0) {
        this.decoy = null;
      }
    }

    // 2. Save previous positions for smooth 60->144 Hz render interpolation
    this.player.prevX = this.player.x;
    this.player.prevY = this.player.y;
    this.player.prevFacing = this.player.facing;
    this.player.startSquash = Math.max(0, this.player.startSquash - FIXED_DT * 4.5);
    this.player.stopSquash = Math.max(0, this.player.stopSquash - FIXED_DT * 4.5);

    // 3. Handle Power-Up trigger
    if (input.usePowerUp && this.player.heldPowerUp && this.player.phaseTicks === 0) {
      const type = this.player.heldPowerUp;
      if (type === "smoke") {
        this.player.heldPowerUp = null;
        this.player.usedPowerUpThisRound = true;
        this.smoke = {
          x: this.player.x,
          y: this.player.y,
          ticksRemaining: SMOKE_DURATION_TICKS,
          maxTicks: SMOKE_DURATION_TICKS,
        };
        events.push({
          type: "powerup_used",
          powerUp: "smoke",
          x: this.player.x,
          y: this.player.y,
        });
      } else if (type === "decoy") {
        this.player.heldPowerUp = null;
        this.player.usedPowerUpThisRound = true;
        this.decoy = {
          x: this.player.x,
          y: this.player.y,
          facing: this.player.facing,
          ticksRemaining: DECOY_DURATION_TICKS,
          maxTicks: DECOY_DURATION_TICKS,
        };
        events.push({
          type: "powerup_used",
          powerUp: "decoy",
          x: this.player.x,
          y: this.player.y,
        });
      } else if (type === "phase") {
        const dash = computePhaseStepTarget(
          this.vault,
          this.player.x,
          this.player.y,
          this.player.facing
        );
        if (dash) {
          this.player.heldPowerUp = null;
          this.player.usedPowerUpThisRound = true;
          this.player.phaseTicks = PHASE_DASH_TICKS;
          this.player.phaseStartX = this.player.x;
          this.player.phaseStartY = this.player.y;
          this.player.phaseEndX = dash.endX;
          this.player.phaseEndY = dash.endY;
          this.player.phaseWallX = dash.wallX;
          this.player.phaseWallY = dash.wallY;
          events.push({
            type: "powerup_used",
            powerUp: "phase",
            x: this.player.x,
            y: this.player.y,
            endX: dash.endX,
            endY: dash.endY,
            wallX: dash.wallX ?? undefined,
            wallY: dash.wallY ?? undefined,
          });
        } else {
          events.push({
            type: "phase_blocked",
            x: this.player.x,
            y: this.player.y,
          });
        }
      }
    }

    // 4. Advance Player Movement (or Phase Step Dash)
    const wasMoving = this.player.speed > 0.35;
    if (this.player.phaseTicks > 0) {
      this.player.phaseTicks -= 1;
      const progress = 1 - this.player.phaseTicks / PHASE_DASH_TICKS;
      const eased = 1 - (1 - progress) * (1 - progress);
      this.player.x =
        this.player.phaseStartX +
        (this.player.phaseEndX - this.player.phaseStartX) * eased;
      this.player.y =
        this.player.phaseStartY +
        (this.player.phaseEndY - this.player.phaseStartY) * eased;
      this.player.speed = RUN_SPEED * 2.1;
      this.player.vx = (this.player.x - this.player.prevX) / FIXED_DT;
      this.player.vy = (this.player.y - this.player.prevY) / FIXED_DT;
    } else {
      const stepped = stepActorMovement(
        this.vault,
        {
          x: this.player.x,
          y: this.player.y,
          facing: this.player.facing,
          sneaking: this.player.sneaking,
        },
        input
      );
      this.player.x = stepped.next.x;
      this.player.y = stepped.next.y;
      this.player.facing = stepped.next.facing;
      this.player.sneaking = stepped.next.sneaking;
      this.player.vx = stepped.vx;
      this.player.vy = stepped.vy;
      this.player.speed = stepped.speed;
      this.player.turnLean =
        this.player.turnLean * 0.8 +
        Math.max(-0.4, Math.min(0.4, stepped.turnDelta * 1.4)) * 0.2;

      const isMoving = this.player.speed > 0.35;
      if (!wasMoving && isMoving) {
        this.player.startSquash = 1;
      } else if (wasMoving && !isMoving) {
        this.player.stopSquash = 1;
      }

      if (isMoving) {
        const strideLen = this.player.sneaking ? 1.15 : 1.55;
        this.player.stepAccumulator += this.player.speed * FIXED_DT;
        if (this.player.stepAccumulator >= strideLen) {
          this.player.stepAccumulator -= strideLen;
          events.push({
            type: "footstep",
            sneaking: this.player.sneaking,
            x: this.player.x,
            y: this.player.y,
          });
        }
      }
    }

    // 5. Advance all Echoes deterministically along their recorded runs
    let maxDanger = 0;
    let nearestDangerAngle = this.dangerAngle;
    let caughtBy: { echo: EchoState; reason: "vision" | "touch" } | null = null;

    const blindedNow = this.smoke !== null;
    const graceActive = this.tick <= SPAWN_GRACE_TICKS;

    for (let i = 0; i < this.echoRuntimes.length; i++) {
      const rt = this.echoRuntimes[i];
      const echo = rt.state;
      echo.prevX = echo.x;
      echo.prevY = echo.y;
      echo.prevFacing = echo.facing;
      echo.blinded = blindedNow;

      const maxIdx = Math.max(0, rt.poses.length - 1);
      if (maxIdx > 0) {
        let nextCursor = echo.tickCursor + echo.replayDirection;
        if (nextCursor > maxIdx) {
          echo.replayDirection = -1;
          nextCursor = Math.max(0, maxIdx - 1);
        } else if (nextCursor < 0) {
          echo.replayDirection = 1;
          nextCursor = Math.min(maxIdx, 1);
        }
        echo.tickCursor = nextCursor;
        const pose = rt.poses[nextCursor];
        echo.x = pose.x;
        echo.y = pose.y;
        echo.sneaking = pose.sneaking;
        echo.speed =
          Math.hypot(echo.x - echo.prevX, echo.y - echo.prevY) / FIXED_DT;

        // If ping-ponging in reverse, face direction of travel
        let desiredFacing =
          echo.replayDirection === 1
            ? pose.facing
            : echo.speed > 0.2
              ? Math.atan2(echo.y - echo.prevY, echo.x - echo.prevX)
              : pose.facing + Math.PI;

        // Decoy attracts Echo vision cones for 4 seconds!
        echo.distracted = false;
        if (this.decoy && !blindedNow) {
          const dDist = Math.hypot(
            this.decoy.x - echo.x,
            this.decoy.y - echo.y
          );
          if (
            dDist <= echo.visionRange * 1.45 &&
            hasLineOfSight(this.vault, echo.x, echo.y, this.decoy.x, this.decoy.y)
          ) {
            echo.distracted = true;
            desiredFacing = Math.atan2(
              this.decoy.y - echo.y,
              this.decoy.x - echo.x
            );
          }
        }

        const fDiff = shortestAngleDiff(echo.facing, desiredFacing);
        echo.facing =
          echo.replayDirection === 1 && !echo.distracted
            ? pose.facing
            : echo.facing + fDiff * 0.2;
      }

      // Append trail sample every 3 ticks
      if (this.tick % 3 === 0) {
        echo.trail.push({ x: echo.x, y: echo.y });
        if (echo.trail.length > MAX_TRAIL_POINTS) {
          echo.trail.shift();
        }
      }

      // Proximity & Vision Detection
      const distToPlayer = Math.hypot(
        this.player.x - echo.x,
        this.player.y - echo.y
      );
      if (distToPlayer < echo.closestDist) {
        echo.closestDist = distToPlayer;
      }

      const proximityFactor = Math.max(
        0,
        Math.min(1, 1 - (distToPlayer - 1.0) / (echo.visionRange * 1.15))
      );
      if (proximityFactor > maxDanger) {
        maxDanger = proximityFactor;
        nearestDangerAngle = Math.atan2(
          echo.y - this.player.y,
          echo.x - this.player.x
        );
      }

      // Accumulate Most Dangerous Echo metric
      if (proximityFactor > 0.25) {
        echo.dangerScore += proximityFactor * 0.35;
      }

      const inCone =
        !blindedNow &&
        !graceActive &&
        this.player.phaseTicks === 0 &&
        isTargetInVisionCone(
          this.vault,
          echo.x,
          echo.y,
          echo.facing,
          echo.visionHalfAngle,
          echo.visionRange,
          this.player.x,
          this.player.y,
          PLAYER_RADIUS * 0.78
        );

      const touched =
        !graceActive &&
        this.player.phaseTicks === 0 &&
        distToPlayer <= (blindedNow ? ECHO_TOUCH_RADIUS * 0.65 : ECHO_TOUCH_RADIUS);

      if (inCone || touched) {
        const wasAlerted = echo.alerted;
        echo.alerted = true;
        echo.alertLevel = 1;
        echo.dangerScore += 40;
        if (!wasAlerted) {
          events.push({
            type: "echo_alert",
            echoId: echo.id,
            x: echo.x,
            y: echo.y,
          });
        }
        if (!this.practiceInvincible && !caughtBy) {
          caughtBy = { echo, reason: touched ? "touch" : "vision" };
        }
      } else {
        echo.alerted = false;
        echo.alertLevel = Math.max(0, echo.alertLevel - FIXED_DT * 2.5);
      }

      // Sync danger score back to stored record
      const record = this.echoRecords.find(
        (r) => r.echoNumber === echo.echoNumber
      );
      if (record) {
        record.dangerScore = echo.dangerScore;
      }
    }

    this.dangerProximity = maxDanger;
    this.dangerAngle = nearestDangerAngle;

    // Record catch replay ring frame (every 2 ticks -> ~75 frames = 2.5s)
    if (this.tick % 2 === 0 || caughtBy) {
      this.catchReplayRing.push({
        playerX: this.player.x,
        playerY: this.player.y,
        playerFacing: this.player.facing,
        echoes: this.echoRuntimes.map((rt) => ({
          id: rt.state.id,
          colorHex: rt.state.profile.hex,
          x: rt.state.x,
          y: rt.state.y,
          facing: rt.state.facing,
          alerted: rt.state.alerted,
        })),
      });
      if (this.catchReplayRing.length > CATCH_REPLAY_BUFFER_SIZE) {
        this.catchReplayRing.shift();
      }
    }

    // 6. Catch resolution
    if (caughtBy) {
      this.player.alive = false;
      this.status = "caught";
      const hintKey = selectCatchHintKey({
        vault: this.vault,
        playerX: this.player.x,
        playerY: this.player.y,
        playerSneaking: this.player.sneaking,
        heldPowerUp: this.player.heldPowerUp,
        catcher: caughtBy.echo,
        reason: caughtBy.reason,
      });
      const analysis = {
        echoId: caughtBy.echo.id,
        echoNumber: caughtBy.echo.echoNumber,
        echoBornRound: caughtBy.echo.bornRound,
        echoColorId: caughtBy.echo.profile.id,
        reason: caughtBy.reason,
        catchX: this.player.x,
        catchY: this.player.y,
        echoX: caughtBy.echo.x,
        echoY: caughtBy.echo.y,
        hintKey,
        replayFrames: [...this.catchReplayRing],
      };
      this.catchAnalysis = analysis;
      events.push({ type: "player_caught", analysis });
      return events;
    }

    // 7. Loot collection
    let remainingLoot = 0;
    for (let i = 0; i < this.loot.length; i++) {
      const item = this.loot[i];
      if (item.collected) continue;
      const d = Math.hypot(this.player.x - item.x, this.player.y - item.y);
      if (d <= LOOT_PICKUP_RADIUS) {
        item.collected = true;
        item.collectedAtTick = this.tick;
        this.totalLootCollected += 1;
        this.comboCount =
          this.comboTimerTicks > 0 ? this.comboCount + 1 : 1;
        this.comboTimerTicks = COMBO_WINDOW_TICKS;

        const leftAfter = this.loot.filter((l) => !l.collected).length;
        events.push({
          type: "loot_collected",
          lootId: item.id,
          x: item.x,
          y: item.y,
          value: item.value,
          comboCount: this.comboCount,
          remainingLoot: leftAfter,
        });
      } else {
        remainingLoot += 1;
      }
    }

    if (remainingLoot === 0 && !this.exitUnlocked) {
      this.exitUnlocked = true;
      const exitW = gridToWorldCenter(
        this.vault.exitTile.x,
        this.vault.exitTile.y,
        this.vault.tileSize
      );
      events.push({ type: "exit_unlocked", x: exitW.x, y: exitW.y });
    }

    // 8. Power-up pickup
    if (this.powerUpPickup && !this.powerUpPickup.collected) {
      const pd = Math.hypot(
        this.player.x - this.powerUpPickup.x,
        this.player.y - this.powerUpPickup.y
      );
      if (pd <= POWERUP_PICKUP_RADIUS) {
        this.powerUpPickup.collected = true;
        this.player.heldPowerUp = this.powerUpPickup.type;
        events.push({
          type: "powerup_collected",
          powerUp: this.powerUpPickup.type,
          x: this.powerUpPickup.x,
          y: this.powerUpPickup.y,
        });
      }
    }

    // 9. Exit Portal Victory check
    if (this.exitUnlocked) {
      const exitW = gridToWorldCenter(
        this.vault.exitTile.x,
        this.vault.exitTile.y,
        this.vault.tileSize
      );
      const ed = Math.hypot(this.player.x - exitW.x, this.player.y - exitW.y);
      if (ed <= EXIT_TRIGGER_RADIUS) {
        this.status = "round_cleared";
        this.player.victory = true;
        this.roundsSurvived += 1;
        const roundTimeBonus = calculateRoundTimeBonus(
          this.roundTimerTicks,
          this.roundParTicks
        );
        const noPowerUpBonus = this.player.usedPowerUpThisRound
          ? 0
          : NO_POWERUP_ROUND_BONUS;
        this.accumulatedTimeBonus += roundTimeBonus;
        this.accumulatedNoPowerUpBonus += noPowerUpBonus;

        const breakdown = this.getScoreBreakdown();
        const startW = gridToWorldCenter(
          this.vault.startTile.x,
          this.vault.startTile.y,
          this.vault.tileSize
        );
        const recordedReplay = this.recorder.finish({
          seed: this.vault.seed,
          round: this.round,
          startX: startW.x,
          startY: startW.y,
        });

        events.push({
          type: "round_cleared",
          round: this.round,
          roundTimeSec: this.roundTimerTicks / FIXED_HZ,
          breakdown,
          recordedReplay,
        });
      }
    }

    return events;
  }

  getScoreBreakdown() {
    return calculateScoreBreakdown({
      totalLootCollected: this.totalLootCollected,
      roundsSurvived: this.roundsSurvived,
      accumulatedTimeBonus: this.accumulatedTimeBonus,
      accumulatedNoPowerUpBonus: this.accumulatedNoPowerUpBonus,
    });
  }

  getMostDangerousEcho(): MostDangerousEchoStat | null {
    if (this.echoRecords.length === 0) return null;
    let best = this.echoRecords[0];
    for (let i = 1; i < this.echoRecords.length; i++) {
      if (this.echoRecords[i].dangerScore > best.dangerScore) {
        best = this.echoRecords[i];
      }
    }
    const profile = ECHO_PALETTE[best.colorIndex % ECHO_PALETTE.length];
    return {
      echoNumber: best.echoNumber,
      bornRound: best.bornRound,
      colorId: profile.id,
      colorName: profile.name,
      dangerScore: Math.round(best.dangerScore),
    };
  }

  getState(): SimulationState {
    return {
      mode: this.mode,
      round: this.round,
      tick: this.tick,
      vault: this.vault,
      player: this.player,
      echoes: this.echoRuntimes.map((r) => r.state),
      loot: this.loot,
      powerUpPickup: this.powerUpPickup,
      smoke: this.smoke,
      decoy: this.decoy,
      exitUnlocked: this.exitUnlocked,
      roundTimerTicks: this.roundTimerTicks,
      roundParTicks: this.roundParTicks,
      status: this.status,
      totalLootCollected: this.totalLootCollected,
      roundsSurvived: this.roundsSurvived,
      accumulatedTimeBonus: this.accumulatedTimeBonus,
      accumulatedNoPowerUpBonus: this.accumulatedNoPowerUpBonus,
      score: this.getScoreBreakdown(),
      comboCount: this.comboCount,
      comboTimerTicks: this.comboTimerTicks,
      dangerProximity: this.dangerProximity,
      dangerAngle: this.dangerAngle,
      catchAnalysis: this.catchAnalysis,
      mostDangerousEcho: this.getMostDangerousEcho(),
    };
  }
}
