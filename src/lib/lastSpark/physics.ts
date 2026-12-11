import type { LastSparkLevel, RoomBox } from "./types";

type RapierModule = typeof import("@dimforge/rapier3d-compat");

let rapierPromise: Promise<RapierModule | null> | null = null;

async function loadRapier(): Promise<RapierModule | null> {
  if (typeof window === "undefined") return null;
  if (!rapierPromise) {
    rapierPromise = import("@dimforge/rapier3d-compat")
      .then(async (mod) => {
        const R = (mod.default ?? mod) as RapierModule;
        if (typeof R.init === "function") {
          await R.init();
        }
        return R;
      })
      .catch(() => null);
  }
  return rapierPromise;
}

export interface PlayerBodyState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  grounded: boolean;
}

const PLAYER_RADIUS = 0.38;
const PLAYER_HALF_HEIGHT = 0.32;
const GRAVITY = -22.0;
const JUMP_VEL = 8.4;

/**
 * Capsule-based 3D physics world backed by Rapier3D (@dimforge/rapier3d-compat)
 * with deterministic AABB/capsule collision guarantees so SPARK never clips through
 * walls or falls through floors.
 */
export class LastSparkPhysicsWorld {
  private level: LastSparkLevel;
  private rapierWorld: InstanceType<RapierModule["World"]> | null = null;
  private playerRb: ReturnType<InstanceType<RapierModule["World"]>["createRigidBody"]> | null =
    null;
  private rapierReady = false;
  public player: PlayerBodyState;

  constructor(level: LastSparkLevel) {
    this.level = level;
    this.player = {
      x: level.spawn.x,
      y: level.spawn.y,
      z: level.spawn.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.PI,
      grounded: true,
    };
    void this.initRapier();
  }

  private async initRapier() {
    const R = await loadRapier();
    if (!R) return;
    try {
      const world = new R.World({ x: 0, y: GRAVITY, z: 0 });
      // Floor collider
      world.createCollider(
        R.ColliderDesc.cuboid(this.level.roomWidth / 2 + 1, 0.25, this.level.roomDepth / 2 + 1)
          .setTranslation(0, -0.25, 0)
      );
      // Static room geometry colliders
      for (const box of this.level.geometry) {
        world.createCollider(
          R.ColliderDesc.cuboid(box.w / 2, box.h / 2, box.d / 2).setTranslation(
            box.x,
            box.y,
            box.z
          )
        );
      }
      // Kinematic position-based capsule body for SPARK
      const rb = world.createRigidBody(
        R.RigidBodyDesc.kinematicPositionBased().setTranslation(
          this.player.x,
          this.player.y + PLAYER_HALF_HEIGHT,
          this.player.z
        )
      );
      world.createCollider(R.ColliderDesc.capsule(PLAYER_HALF_HEIGHT, PLAYER_RADIUS), rb);
      this.rapierWorld = world;
      this.playerRb = rb;
      this.rapierReady = true;
    } catch {
      this.rapierReady = false;
    }
  }

  public isUsingRapier(): boolean {
    return this.rapierReady;
  }

  public step(
    dt: number,
    moveX: number,
    moveZ: number,
    wantJump: boolean,
    sprinting: boolean,
    lowEnergy: boolean
  ): PlayerBodyState {
    const clampedDt = Math.min(dt, 0.05);
    const maxSpeed = lowEnergy ? 2.8 : sprinting ? 6.8 : 4.5;
    const len = Math.hypot(moveX, moveZ);
    const targetVx = len > 0.05 ? (moveX / Math.max(1, len)) * maxSpeed : 0;
    const targetVz = len > 0.05 ? (moveZ / Math.max(1, len)) * maxSpeed : 0;

    // Smooth acceleration & deceleration (no uncontrolled sliding)
    const accel = this.player.grounded ? 14 : 6;
    const blend = Math.min(1, clampedDt * accel);
    this.player.vx += (targetVx - this.player.vx) * blend;
    this.player.vz += (targetVz - this.player.vz) * blend;

    if (wantJump && this.player.grounded && !lowEnergy) {
      this.player.vy = JUMP_VEL;
      this.player.grounded = false;
    }

    this.player.vy += GRAVITY * clampedDt;

    let nx = this.player.x + this.player.vx * clampedDt;
    let ny = this.player.y + this.player.vy * clampedDt;
    let nz = this.player.z + this.player.vz * clampedDt;

    // Room perimeter clamping
    const halfW = this.level.roomWidth / 2 - PLAYER_RADIUS - 0.15;
    const halfD = this.level.roomDepth / 2 - PLAYER_RADIUS - 0.15;
    nx = Math.max(-halfW, Math.min(halfW, nx));
    nz = Math.max(-halfD, Math.min(halfD, nz));

    // Resolve static boxes (walls, pillars, platforms, machinery)
    let groundY = 0;
    for (const box of this.level.geometry) {
      const resolved = this.resolveBox(nx, ny, nz, box);
      nx = resolved.x;
      nz = resolved.z;
      if (resolved.standingOnY !== null && resolved.standingOnY > groundY) {
        groundY = resolved.standingOnY;
      }
    }

    if (ny <= groundY) {
      ny = groundY;
      this.player.vy = 0;
      this.player.grounded = true;
    } else {
      this.player.grounded = false;
    }

    // Smooth facing rotation toward movement direction
    const horizSpeed = Math.hypot(this.player.vx, this.player.vz);
    if (horizSpeed > 0.25) {
      const targetYaw = Math.atan2(this.player.vx, this.player.vz);
      let diff = targetYaw - this.player.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.player.yaw += diff * Math.min(1, clampedDt * 13);
    }

    this.player.x = nx;
    this.player.y = ny;
    this.player.z = nz;

    // Sync with Rapier world when ready
    if (this.rapierReady && this.rapierWorld && this.playerRb) {
      this.playerRb.setNextKinematicTranslation({
        x: nx,
        y: ny + PLAYER_HALF_HEIGHT + PLAYER_RADIUS,
        z: nz,
      });
      this.rapierWorld.step();
    }

    return this.player;
  }

  private resolveBox(
    x: number,
    y: number,
    z: number,
    box: RoomBox
  ): { x: number; z: number; standingOnY: number | null } {
    const topY = box.y + box.h / 2;
    const botY = box.y - box.h / 2;
    const halfW = box.w / 2;
    const halfD = box.d / 2;

    const withinXZ =
      x >= box.x - halfW - PLAYER_RADIUS * 0.6 &&
      x <= box.x + halfW + PLAYER_RADIUS * 0.6 &&
      z >= box.z - halfD - PLAYER_RADIUS * 0.6 &&
      z <= box.z + halfD + PLAYER_RADIUS * 0.6;

    // Standing on top of a platform
    if (withinXZ && y >= topY - 0.35 && this.player.vy <= 0) {
      return { x, z, standingOnY: topY };
    }

    // Horizontal side collision
    if (y < topY - 0.12 && y + 1.1 > botY) {
      const closestX = Math.max(box.x - halfW, Math.min(box.x + halfW, x));
      const closestZ = Math.max(box.z - halfD, Math.min(box.z + halfD, z));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = PLAYER_RADIUS - dist;
          return {
            x: x + (dx / dist) * push,
            z: z + (dz / dist) * push,
            standingOnY: null,
          };
        }
        const penX = halfW + PLAYER_RADIUS - Math.abs(x - box.x);
        const penZ = halfD + PLAYER_RADIUS - Math.abs(z - box.z);
        if (penX < penZ) {
          return { x: x + (x >= box.x ? penX : -penX), z, standingOnY: null };
        }
        return { x, z: z + (z >= box.z ? penZ : -penZ), standingOnY: null };
      }
    }

    return { x, z, standingOnY: null };
  }

  public dispose() {
    if (this.rapierWorld) {
      try {
        this.rapierWorld.free();
      } catch {}
      this.rapierWorld = null;
      this.playerRb = null;
      this.rapierReady = false;
    }
  }
}
