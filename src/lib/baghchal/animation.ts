export type GoatAnimState = "IDLE" | "WALKING" | "CAPTURED" | "VICTORY";

export type TigerAnimState =
  | "IDLE"
  | "WALKING"
  | "ANTICIPATION"
  | "JUMP_CAPTURE"
  | "LANDING"
  | "FEEDING"
  | "VICTORY";

export const GOAT_WALK_BASE_SEC = 0.48;
export const GOAT_WALK_DIAG_SEC = 0.58;

export const TIGER_WALK_BASE_SEC = 0.52;
export const TIGER_WALK_DIAG_SEC = 0.64;

export const CAPTURE_ANTICIPATION_END = 0.24;
export const CAPTURE_JUMP_END = 0.68;
export const CAPTURE_IMPACT_TIME = 0.46; // Mid-leap over the captured Goat intersection
export const CAPTURE_LANDING_END = 0.84;
export const CAPTURE_TOTAL_SEC = 1.36; // Includes 0.52s brief non-graphic FEEDING stage

export const GOAT_CAPTURED_FADE_END = 0.78;

export interface PieceMoveCommand {
  moveId: number;
  type: "walk" | "capture";
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  overX?: number;
  overZ?: number;
}

export function shortestAngleDiff(from: number, to: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function smoothstep01(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export interface TigerFramePose {
  state: TigerAnimState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  leapPitch: number;
  phaseProgress: number;
  justImpacted: boolean;
}

/**
 * Deterministic delta-time state machine for Bengal Tiger pieces.
 * Guarantees:
 * - Normal moves (orthogonal OR diagonal) ALWAYS use WALKING with y = 0 (never jumping).
 * - Capture moves follow IDLE -> ANTICIPATION -> JUMP_CAPTURE -> LANDING -> FEEDING -> IDLE.
 * - Duplicate moveIds never re-trigger an already played capture or walk.
 * - An active capture sequence cannot be interrupted mid-flight by queued visual noise;
 *   if a new authoritative move arrives later, the prior final coordinates are snapped cleanly first.
 */
export class TigerAnimationMachine {
  public state: TigerAnimState = "IDLE";
  public x: number;
  public y = 0;
  public z: number;
  public yaw: number;
  public targetYaw: number;

  private lastMoveId = -1;
  private activeCmd: PieceMoveCommand | null = null;
  private queuedCmd: PieceMoveCommand | null = null;
  private elapsed = 0;
  private duration = 0;
  private impactFired = false;

  constructor(initialX: number, initialZ: number) {
    this.x = initialX;
    this.z = initialZ;
    const defaultYaw = initialZ < 0 ? 0 : Math.PI;
    this.yaw = defaultYaw;
    this.targetYaw = defaultYaw;
  }

  public isBusyCapture(): boolean {
    return (
      this.state === "ANTICIPATION" ||
      this.state === "JUMP_CAPTURE" ||
      this.state === "LANDING" ||
      this.state === "FEEDING"
    );
  }

  public snapTo(x: number, z: number): void {
    this.activeCmd = null;
    this.queuedCmd = null;
    this.state = "IDLE";
    this.x = x;
    this.y = 0;
    this.z = z;
    this.elapsed = 0;
    this.impactFired = false;
  }

  public enqueueCommand(cmd: PieceMoveCommand): void {
    if (cmd.moveId <= this.lastMoveId) return;

    // Do not interrupt an in-progress capture sequence; queue cleanly until finished
    if (this.isBusyCapture()) {
      this.queuedCmd = cmd;
      return;
    }

    this.startCommand(cmd);
  }

  private startCommand(cmd: PieceMoveCommand): void {
    // Finish any prior walk cleanly to the exact origin of the new move
    this.x = cmd.fromX;
    this.y = 0;
    this.z = cmd.fromZ;
    this.lastMoveId = cmd.moveId;
    this.activeCmd = cmd;
    this.elapsed = 0;
    this.impactFired = false;

    const dx = cmd.toX - cmd.fromX;
    const dz = cmd.toZ - cmd.fromZ;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.001) {
      this.targetYaw = Math.atan2(dx, dz);
    }

    if (cmd.type === "capture") {
      this.state = "ANTICIPATION";
      this.duration = CAPTURE_TOTAL_SEC;
    } else {
      this.state = "WALKING";
      this.duration = dist > 1.5 ? TIGER_WALK_DIAG_SEC : TIGER_WALK_BASE_SEC;
    }
  }

  public step(dtRaw: number, isVictory = false): TigerFramePose {
    const dt = Math.max(0, Math.min(dtRaw, 0.08));
    let justImpacted = false;
    let leapPitch = 0;
    let phaseProgress = 0;

    // Smoothly turn toward target heading
    this.yaw += shortestAngleDiff(this.yaw, this.targetYaw) * (1 - Math.exp(-16 * dt));

    if (this.activeCmd) {
      this.elapsed += dt;
      const cmd = this.activeCmd;

      if (cmd.type === "walk") {
        const u = Math.min(1, this.elapsed / Math.max(0.01, this.duration));
        const eased = smoothstep01(u);
        this.x = cmd.fromX + (cmd.toX - cmd.fromX) * eased;
        this.z = cmd.fromZ + (cmd.toZ - cmd.fromZ) * eased;
        this.y = 0; // Strictly grounded walk — zero jump!
        this.state = "WALKING";
        phaseProgress = u;

        if (u >= 1) {
          this.x = cmd.toX;
          this.z = cmd.toZ;
          this.y = 0;
          this.activeCmd = null;
          this.state = isVictory ? "VICTORY" : "IDLE";
          phaseProgress = 0;
        }
      } else {
        // 4-Stage Capture Sequence
        const t = this.elapsed;

        if (!this.impactFired && t >= CAPTURE_IMPACT_TIME) {
          this.impactFired = true;
          justImpacted = true;
        }

        if (t < CAPTURE_ANTICIPATION_END) {
          this.state = "ANTICIPATION";
          this.x = cmd.fromX;
          this.z = cmd.fromZ;
          this.y = 0;
          phaseProgress = t / CAPTURE_ANTICIPATION_END;
        } else if (t < CAPTURE_JUMP_END) {
          this.state = "JUMP_CAPTURE";
          const jumpSpan = CAPTURE_JUMP_END - CAPTURE_ANTICIPATION_END;
          const u = Math.min(1, (t - CAPTURE_ANTICIPATION_END) / jumpSpan);
          this.x = cmd.fromX + (cmd.toX - cmd.fromX) * u;
          this.z = cmd.fromZ + (cmd.toZ - cmd.fromZ) * u;
          this.y = Math.sin(u * Math.PI) * 0.68;
          // Nose tilts UP (-x rot) on launch and DOWN (+x rot) on pounce descent
          leapPitch = -Math.cos(u * Math.PI) * 0.36;
          phaseProgress = u;
        } else if (t < CAPTURE_LANDING_END) {
          this.state = "LANDING";
          this.x = cmd.toX;
          this.z = cmd.toZ;
          this.y = 0;
          phaseProgress =
            (t - CAPTURE_JUMP_END) / (CAPTURE_LANDING_END - CAPTURE_JUMP_END);
        } else if (t < CAPTURE_TOTAL_SEC) {
          this.state = "FEEDING";
          this.x = cmd.toX;
          this.z = cmd.toZ;
          this.y = 0;
          phaseProgress =
            (t - CAPTURE_LANDING_END) / (CAPTURE_TOTAL_SEC - CAPTURE_LANDING_END);
        } else {
          this.x = cmd.toX;
          this.z = cmd.toZ;
          this.y = 0;
          this.activeCmd = null;
          this.state = isVictory ? "VICTORY" : "IDLE";
          phaseProgress = 0;
        }
      }
    } else {
      this.y = 0;
      this.state = isVictory ? "VICTORY" : "IDLE";
    }

    // Start next queued command once capture sequence completes
    if (!this.activeCmd && this.queuedCmd) {
      const nextCmd = this.queuedCmd;
      this.queuedCmd = null;
      this.startCommand(nextCmd);
    }

    return {
      state: this.state,
      x: this.x,
      y: this.y,
      z: this.z,
      yaw: this.yaw,
      leapPitch,
      phaseProgress,
      justImpacted,
    };
  }
}

export interface GoatFramePose {
  state: GoatAnimState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tumbleRoll: number;
  phaseProgress: number;
  disposed: boolean;
}

/**
 * Deterministic delta-time state machine for Himalayan Goat pieces.
 * Guarantees:
 * - Normal moves ALWAYS use WALKING with y = 0 (never teleporting or jumping).
 * - Captured Goats wait until the Tiger's mid-leap impact (t = 0.46s), play a brief
 *   non-graphic fall/fade animation (0.46s -> 0.78s), and set disposed = true permanently.
 */
export class GoatAnimationMachine {
  public state: GoatAnimState = "IDLE";
  public x: number;
  public y = 0;
  public z: number;
  public yaw = 0;
  public targetYaw = 0;
  public disposed = false;

  private lastMoveId = -1;
  private spawnScale = 0.08;
  private activeWalk: PieceMoveCommand | null = null;
  private walkElapsed = 0;
  private walkDuration = GOAT_WALK_BASE_SEC;

  private capturedTriggered = false;
  private captureElapsed = 0;

  constructor(initialX: number, initialZ: number, skipSpawnPop = false) {
    this.x = initialX;
    this.z = initialZ;
    if (skipSpawnPop) this.spawnScale = 1;
  }

  public snapTo(x: number, z: number): void {
    if (this.capturedTriggered) return;
    this.activeWalk = null;
    this.state = "IDLE";
    this.x = x;
    this.y = 0;
    this.z = z;
    this.spawnScale = 1;
  }

  public enqueueWalk(cmd: PieceMoveCommand): void {
    if (this.capturedTriggered || cmd.moveId <= this.lastMoveId) return;
    this.lastMoveId = cmd.moveId;
    this.x = cmd.fromX;
    this.y = 0;
    this.z = cmd.fromZ;
    this.activeWalk = cmd;
    this.walkElapsed = 0;

    const dx = cmd.toX - cmd.fromX;
    const dz = cmd.toZ - cmd.fromZ;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.001) {
      this.targetYaw = Math.atan2(dx, dz);
    }
    this.walkDuration = dist > 1.5 ? GOAT_WALK_DIAG_SEC : GOAT_WALK_BASE_SEC;
    this.state = "WALKING";
  }

  public triggerCaptured(): void {
    if (this.capturedTriggered) return;
    this.capturedTriggered = true;
    this.activeWalk = null;
    this.captureElapsed = 0;
    this.state = "CAPTURED";
  }

  public step(dtRaw: number, isVictory = false): GoatFramePose {
    const dt = Math.max(0, Math.min(dtRaw, 0.08));

    if (this.disposed) {
      return {
        state: "CAPTURED",
        x: this.x,
        y: this.y,
        z: this.z,
        yaw: this.yaw,
        scale: 0,
        tumbleRoll: 0,
        phaseProgress: 1,
        disposed: true,
      };
    }

    if (this.spawnScale < 1) {
      this.spawnScale = Math.min(1, this.spawnScale + dt * 5.5);
    }

    this.yaw += shortestAngleDiff(this.yaw, this.targetYaw) * (1 - Math.exp(-15 * dt));

    if (this.capturedTriggered) {
      this.state = "CAPTURED";
      this.captureElapsed += dt;

      if (this.captureElapsed < CAPTURE_IMPACT_TIME) {
        // Waiting as Tiger crouches & leaps toward this Goat
        return {
          state: "CAPTURED",
          x: this.x,
          y: 0,
          z: this.z,
          yaw: this.yaw,
          scale: this.spawnScale,
          tumbleRoll: 0,
          phaseProgress: 0,
          disposed: false,
        };
      }

      const fallSpan = GOAT_CAPTURED_FADE_END - CAPTURE_IMPACT_TIME;
      const u = Math.min(1, (this.captureElapsed - CAPTURE_IMPACT_TIME) / fallSpan);
      const scale = Math.max(0, 1 - u * u);
      const tumbleRoll = u * 1.15;
      const sinkY = -u * 0.14;

      if (u >= 1) {
        this.disposed = true;
      }

      return {
        state: "CAPTURED",
        x: this.x,
        y: sinkY,
        z: this.z,
        yaw: this.yaw,
        scale,
        tumbleRoll,
        phaseProgress: u,
        disposed: this.disposed,
      };
    }

    if (this.activeWalk) {
      this.walkElapsed += dt;
      const u = Math.min(1, this.walkElapsed / Math.max(0.01, this.walkDuration));
      const eased = smoothstep01(u);
      this.x = this.activeWalk.fromX + (this.activeWalk.toX - this.activeWalk.fromX) * eased;
      this.z = this.activeWalk.fromZ + (this.activeWalk.toZ - this.activeWalk.fromZ) * eased;
      this.y = 0; // Strictly grounded walk — never jumps or teleports!
      this.state = "WALKING";

      if (u >= 1) {
        this.x = this.activeWalk.toX;
        this.z = this.activeWalk.toZ;
        this.activeWalk = null;
        this.state = isVictory ? "VICTORY" : "IDLE";
      }

      return {
        state: this.state,
        x: this.x,
        y: 0,
        z: this.z,
        yaw: this.yaw,
        scale: this.spawnScale,
        tumbleRoll: 0,
        phaseProgress: u,
        disposed: false,
      };
    }

    this.state = isVictory ? "VICTORY" : "IDLE";
    return {
      state: this.state,
      x: this.x,
      y: 0,
      z: this.z,
      yaw: this.yaw,
      scale: this.spawnScale,
      tumbleRoll: 0,
      phaseProgress: 0,
      disposed: false,
    };
  }
}
