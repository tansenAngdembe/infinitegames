import {
  BALL_RADIUS,
  type DuelState,
  PHYSICS_CONFIG,
} from "./core";

export interface TimestampedSnapshot {
  serverTime: number;
  receivedAt: number;
  tick: number;
  state: DuelState;
}

export interface PendingLocalInput {
  seq: number;
  dt: number;
  moveX: number;
  moveZ: number;
}

export interface NetworkDiagnostics {
  fps: number;
  pingMs: number;
  snapshotRateHz: number;
  bufferSize: number;
  serverTickRate: number;
  interpolationDelayMs: number;
  predictionCorrections: number;
  droppedOutOfOrder: number;
  stalledMs: number;
}

function shortestAngleDiff(from: number, to: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function stepLocalBallKinematics(
  pos: { x: number; z: number; vx: number; vz: number },
  moveX: number,
  moveZ: number,
  dt: number,
  arenaRadius: number
): void {
  const mLen = Math.hypot(moveX, moveZ);
  const mx = mLen > 1 ? moveX / mLen : moveX;
  const mz = mLen > 1 ? moveZ / mLen : moveZ;

  pos.vx += mx * PHYSICS_CONFIG.acceleration * dt;
  pos.vz += mz * PHYSICS_CONFIG.acceleration * dt;

  const friction = Math.pow(PHYSICS_CONFIG.groundFriction, dt * 60);
  pos.vx *= friction;
  pos.vz *= friction;

  const spd = Math.hypot(pos.vx, pos.vz);
  if (spd > PHYSICS_CONFIG.maxSpeed) {
    const s = PHYSICS_CONFIG.maxSpeed / spd;
    pos.vx *= s;
    pos.vz *= s;
  }
  if (spd < 0.02 && mLen < 0.05) {
    pos.vx = 0;
    pos.vz = 0;
  }

  pos.x += pos.vx * dt;
  pos.z += pos.vz * dt;

  // Keep inside circular arena wall cleanly
  const dist = Math.hypot(pos.x, pos.z);
  const maxDist = arenaRadius - BALL_RADIUS;
  if (dist > maxDist && dist > 0.0001) {
    const nx = pos.x / dist;
    const nz = pos.z / dist;
    pos.x = nx * maxDist;
    pos.z = nz * maxDist;
    const vn = pos.vx * nx + pos.vz * nz;
    if (vn > 0) {
      pos.vx -= (1 + PHYSICS_CONFIG.wallRestitution) * vn * nx;
      pos.vz -= (1 + PHYSICS_CONFIG.wallRestitution) * vn * nz;
    }
  }
}

/**
 * Client-side multiplayer networking engine:
 * - Drops out-of-order / stale snapshots
 * - Timestamped snapshot buffer (100-150ms adaptive interpolation delay) for silky remote balls
 * - Bounded short extrapolation (max 120ms) during temporary network delays
 * - Immediate local player prediction + sequence-acked smooth reconciliation (zero teleporting)
 * - Live FPS, RTT, snapshot rate, buffer size & prediction correction metrics
 */
export class BounceDuelNetEngine {
  private buffer: TimestampedSnapshot[] = [];
  private lastServerTick = -1;
  private serverClockOffsetMs: number | null = null;
  private interpolationDelayMs = 110;
  private readonly maxExtrapolationMs = 120;

  // Local prediction state
  private localPlayerId: string | null = null;
  private predicted = { x: 0, z: 0, vx: 0, vz: 0, initialized: false };
  private smoothErr = { x: 0, z: 0 };
  private pendingInputs: PendingLocalInput[] = [];

  // Diagnostics counters
  private pingMs = 0;
  private snapshotTimestamps: number[] = [];
  private predictionCorrections = 0;
  private droppedOutOfOrder = 0;
  private lastSnapshotReceivedAt = 0;
  private fpsSamples: number[] = [];

  public reset(localPlayerId: string | null): void {
    this.buffer = [];
    this.lastServerTick = -1;
    this.serverClockOffsetMs = null;
    this.localPlayerId = localPlayerId;
    this.predicted = { x: 0, z: 0, vx: 0, vz: 0, initialized: false };
    this.smoothErr = { x: 0, z: 0 };
    this.pendingInputs = [];
    this.snapshotTimestamps = [];
    this.predictionCorrections = 0;
    this.droppedOutOfOrder = 0;
    this.lastSnapshotReceivedAt = 0;
  }

  public setLocalPlayerId(id: string | null): void {
    this.localPlayerId = id;
  }

  public recordPing(rttMs: number): void {
    this.pingMs = Math.max(0, Math.round(rttMs));
    // Adapt interpolation delay smoothly between 95ms and 155ms based on jitter/RTT
    const targetDelay = Math.max(95, Math.min(155, 85 + rttMs * 0.45));
    this.interpolationDelayMs = Math.round(
      this.interpolationDelayMs * 0.8 + targetDelay * 0.2
    );
  }

  public pushSnapshot(
    state: DuelState,
    serverTime: number,
    tick: number,
    ackedSeqByPlayer: Record<string, number>,
    nowMs = performance.now()
  ): boolean {
    if (tick <= this.lastServerTick) {
      this.droppedOutOfOrder += 1;
      return false;
    }
    this.lastServerTick = tick;
    this.lastSnapshotReceivedAt = nowMs;

    // Track snapshot rate (Hz) over last 1s
    this.snapshotTimestamps.push(nowMs);
    while (this.snapshotTimestamps.length > 0 && nowMs - this.snapshotTimestamps[0] > 1000) {
      this.snapshotTimestamps.shift();
    }

    // Smooth clock offset sync between client performance.now() and serverTime
    const rawOffset = serverTime - nowMs;
    if (this.serverClockOffsetMs === null) {
      this.serverClockOffsetMs = rawOffset;
    } else {
      this.serverClockOffsetMs = this.serverClockOffsetMs * 0.9 + rawOffset * 0.1;
    }

    this.buffer.push({ serverTime, receivedAt: nowMs, tick, state });
    if (this.buffer.length > 20) {
      this.buffer.shift();
    }

    // Reconcile local player prediction against authoritative server state
    if (this.localPlayerId) {
      const authBall = state.balls.find((b) => b.id === this.localPlayerId);
      if (authBall) {
        const ackedSeq = ackedSeqByPlayer[this.localPlayerId] ?? -1;
        // Discard all inputs already processed by server
        this.pendingInputs = this.pendingInputs.filter((inp) => inp.seq > ackedSeq);

        if (!this.predicted.initialized || !authBall.alive || state.phase !== "fighting") {
          this.predicted = {
            x: authBall.x,
            z: authBall.z,
            vx: authBall.vx,
            vz: authBall.vz,
            initialized: true,
          };
          this.smoothErr.x = 0;
          this.smoothErr.z = 0;
        } else {
          // Replay unacknowledged inputs starting from authoritative server position
          const recon = {
            x: authBall.x,
            z: authBall.z,
            vx: authBall.vx,
            vz: authBall.vz,
          };
          for (const inp of this.pendingInputs) {
            stepLocalBallKinematics(recon, inp.moveX, inp.moveZ, inp.dt, state.arenaRadius);
          }

          const ex = recon.x - this.predicted.x;
          const ez = recon.z - this.predicted.z;
          const errDist = Math.hypot(ex, ez);

          if (errDist > 2.2) {
            // Major reset/teleport: snap directly
            this.predicted.x = recon.x;
            this.predicted.z = recon.z;
            this.predicted.vx = recon.vx;
            this.predicted.vz = recon.vz;
            this.smoothErr.x = 0;
            this.smoothErr.z = 0;
            this.predictionCorrections += 1;
          } else if (errDist > 0.03) {
            // Smooth visual offset so reconciliation never pops or teleports
            this.smoothErr.x += this.predicted.x - recon.x;
            this.smoothErr.z += this.predicted.z - recon.z;
            this.predicted.x = recon.x;
            this.predicted.z = recon.z;
            this.predicted.vx = recon.vx;
            this.predicted.vz = recon.vz;
            this.predictionCorrections += 1;
          }
        }
      }
    }

    return true;
  }

  /** Called immediately when local client sends an input packet to server */
  public recordLocalInput(seq: number, moveX: number, moveZ: number, dt: number): void {
    const latest = this.buffer[this.buffer.length - 1];
    if (!latest || latest.state.phase !== "fighting" || !this.predicted.initialized) return;

    this.pendingInputs.push({ seq, dt, moveX, moveZ });
    if (this.pendingInputs.length > 60) {
      this.pendingInputs.shift();
    }
    stepLocalBallKinematics(this.predicted, moveX, moveZ, dt, latest.state.arenaRadius);
  }

  /**
   * Produces a smooth, interpolated + locally-predicted render state for the
   * current animation frame without triggering React re-renders.
   */
  public buildRenderState(targetState: DuelState, dt: number, nowMs = performance.now()): boolean {
    if (dt > 0) {
      this.fpsSamples.push(1 / dt);
      if (this.fpsSamples.length > 30) this.fpsSamples.shift();
    }

    if (this.buffer.length === 0) return false;
    const latestSnap = this.buffer[this.buffer.length - 1];
    const latest = latestSnap.state;

    // Decay local reconciliation offset smoothly (~120ms)
    const errDecay = Math.exp(-14 * dt);
    this.smoothErr.x *= errDecay;
    this.smoothErr.z *= errDecay;
    if (Math.hypot(this.smoothErr.x, this.smoothErr.z) < 0.004) {
      this.smoothErr.x = 0;
      this.smoothErr.z = 0;
    }

    // Copy authoritative top-level scalar/event fields from latest snapshot
    targetState.tick = latest.tick;
    targetState.elapsed = latest.elapsed;
    targetState.phase = latest.phase;
    targetState.countdownLeft = latest.countdownLeft;
    targetState.arenaRadius = latest.arenaRadius;
    targetState.baseArenaRadius = latest.baseArenaRadius;
    targetState.suddenDeath = latest.suddenDeath;
    targetState.shakeIntensity = latest.shakeIntensity;
    targetState.pickups = latest.pickups;
    targetState.beams = latest.beams;
    targetState.winnerId = latest.winnerId;
    targetState.winnerBallId = latest.winnerBallId;
    targetState.winnerName = latest.winnerName;
    targetState.winnerHeartsLeft = latest.winnerHeartsLeft;

    // Determine render timestamp in server clock space
    const estServerNow =
      this.serverClockOffsetMs !== null ? nowMs + this.serverClockOffsetMs : latestSnap.serverTime;
    const renderTime = estServerNow - this.interpolationDelayMs;

    // Find bracketing snapshots A <= renderTime <= B
    let snapA = this.buffer[0];
    let snapB = latestSnap;
    let alpha = 1;
    let extrapSec = 0;

    if (renderTime <= this.buffer[0].serverTime) {
      snapA = this.buffer[0];
      snapB = this.buffer[0];
      alpha = 0;
    } else if (renderTime >= latestSnap.serverTime) {
      snapA = latestSnap;
      snapB = latestSnap;
      alpha = 0;
      extrapSec = Math.min(this.maxExtrapolationMs, renderTime - latestSnap.serverTime) / 1000;
    } else {
      for (let i = 0; i < this.buffer.length - 1; i++) {
        if (
          this.buffer[i].serverTime <= renderTime &&
          this.buffer[i + 1].serverTime >= renderTime
        ) {
          snapA = this.buffer[i];
          snapB = this.buffer[i + 1];
          const span = Math.max(1, snapB.serverTime - snapA.serverTime);
          alpha = Math.max(0, Math.min(1, (renderTime - snapA.serverTime) / span));
          break;
        }
      }
    }

    // Update balls IN-PLACE when roster matches so R3F meshes read fresh 60-144Hz positions with ZERO React re-renders!
    const rosterMatches =
      targetState.balls.length === latest.balls.length &&
      targetState.balls.every((b, idx) => b.id === latest.balls[idx].id);

    if (!rosterMatches) {
      targetState.balls = latest.balls.map((b) => ({ ...b }));
    }

    for (let i = 0; i < latest.balls.length; i++) {
      const authBall = latest.balls[i];
      const dst = targetState.balls[i];

      // Copy authoritative non-kinematic combat state strictly from server
      dst.hearts = authBall.hearts;
      dst.maxHearts = authBall.maxHearts;
      dst.weapon = authBall.weapon;
      dst.weaponAmmo = authBall.weaponAmmo;
      dst.weaponMaxAmmo = authBall.weaponMaxAmmo;
      dst.weaponCooldown = authBall.weaponCooldown;
      dst.laserCharge = authBall.laserCharge;
      dst.laserAimAngle = authBall.laserAimAngle;
      dst.swordSwingTimer = authBall.swordSwingTimer;
      dst.invulnTimer = authBall.invulnTimer;
      dst.shieldCharges = authBall.shieldCharges;
      dst.shieldActiveTimer = authBall.shieldActiveTimer;
      dst.shieldCooldown = authBall.shieldCooldown;
      dst.shieldHp = authBall.shieldHp;
      dst.magnetTimer = authBall.magnetTimer;
      dst.bootsTimer = authBall.bootsTimer;
      dst.expression = authBall.expression;
      dst.alive = authBall.alive;

      if (
        authBall.id === this.localPlayerId &&
        this.predicted.initialized &&
        authBall.alive &&
        latest.phase === "fighting"
      ) {
        dst.x = this.predicted.x + this.smoothErr.x;
        dst.z = this.predicted.z + this.smoothErr.z;
        dst.vx = this.predicted.vx;
        dst.vz = this.predicted.vz;
        dst.aimAngle = authBall.aimAngle;
        continue;
      }

      const bA = snapA.state.balls.find((b) => b.id === authBall.id) ?? authBall;
      const bB = snapB.state.balls.find((b) => b.id === authBall.id) ?? authBall;

      let ix = bA.x + (bB.x - bA.x) * alpha;
      let iz = bA.z + (bB.z - bA.z) * alpha;

      // Short bounded extrapolation on temporary packet delay
      if (extrapSec > 0 && authBall.alive && latest.phase === "fighting") {
        ix += authBall.vx * extrapSec;
        iz += authBall.vz * extrapSec;
        const d = Math.hypot(ix, iz);
        const maxD = latest.arenaRadius - BALL_RADIUS;
        if (d > maxD && d > 0.001) {
          ix = (ix / d) * maxD;
          iz = (iz / d) * maxD;
        }
      }

      dst.x = ix;
      dst.z = iz;
      dst.vx = authBall.vx;
      dst.vz = authBall.vz;
      dst.aimAngle = bA.aimAngle + shortestAngleDiff(bA.aimAngle, bB.aimAngle) * alpha;
    }

    // Smoothly interpolate / project bullets between snapshots so projectiles never stutter
    const bulletExtrap = Math.max(0, Math.min(0.08, (nowMs - latestSnap.receivedAt) / 1000));
    targetState.bullets = latest.bullets.map((b) => ({
      ...b,
      x: b.x + b.vx * bulletExtrap,
      z: b.z + b.vz * bulletExtrap,
    }));

    return true;
  }

  public getDiagnostics(nowMs = performance.now()): NetworkDiagnostics {
    const avgFps =
      this.fpsSamples.length > 0
        ? Math.round(this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length)
        : 60;
    const stalledMs =
      this.lastSnapshotReceivedAt > 0
        ? Math.max(0, Math.round(nowMs - this.lastSnapshotReceivedAt))
        : 0;

    return {
      fps: avgFps,
      pingMs: this.pingMs,
      snapshotRateHz: this.snapshotTimestamps.length,
      bufferSize: this.buffer.length,
      serverTickRate: 60,
      interpolationDelayMs: this.interpolationDelayMs,
      predictionCorrections: this.predictionCorrections,
      droppedOutOfOrder: this.droppedOutOfOrder,
      stalledMs,
    };
  }
}
