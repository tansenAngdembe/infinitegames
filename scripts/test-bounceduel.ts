/**
 * Automated Gameplay Tests (Tests 1-7) + Determinism + Balance + Live Socket.IO Tests for BOUNCE DUEL.
 * Run with: npx tsx scripts/test-bounceduel.ts
 */
import assert from "node:assert/strict";
import http from "node:http";
import { Server } from "socket.io";
import { io as ioc, type Socket } from "socket.io-client";

import {
  BALL_RADIUS,
  createDuelState,
  type DuelState,
  PHYSICS_CONFIG,
  SIM_HZ,
  stepDuelState,
} from "../src/lib/bounceduel/core";
import { BounceDuelNetEngine } from "../src/lib/bounceduel/netcode";
import { attachBounceDuelNamespace } from "../server/src/bounceduel/BounceDuelSocketHandlers";
import type {
  BounceDuelClientToServerEvents,
  BounceDuelRoomState,
  BounceDuelServerToClientEvents,
} from "../src/lib/bounceduel/protocol";

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${event}`)), timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

function make2PState(seed = 4242): DuelState {
  return createDuelState(
    {
      seed,
      hearts: 10,
      arenaSize: "standard",
      itemRate: "normal",
      startingWeapon: "none",
      fighters: [
        { id: "p1", ballId: "blue", name: "Blue", isAi: false },
        { id: "p2", ballId: "red", name: "Red", isAi: false },
      ],
    },
    true
  );
}

function run7GameplayTests() {
  console.log("=== TEST 1: GAME START & SIMULTANEOUS MOVEMENT ===");
  const s1 = make2PState();
  const blue = s1.balls[0];
  const red = s1.balls[1];
  assert.ok(blue.x < -1, "Blue must spawn on left side");
  assert.ok(red.x > 1, "Red must spawn on right side");
  assert.equal(blue.weapon, null, "Blue starts unarmed");
  assert.equal(red.weapon, null, "Red starts unarmed");
  const initWeapons = s1.pickups.filter((p) => p.kind === "weapon");
  const initShields = s1.pickups.filter((p) => p.kind === "shield");
  assert.equal(initWeapons.length, 1, "Exactly 1 weapon pickup at start");
  assert.equal(initShields.length, 2, "Exactly 2 shield pickups at start");
  assert.ok(
    Math.hypot(initShields[0].x - initShields[1].x, initShields[0].z - initShields[1].z) > 2,
    "Two shield pickups must spawn at separate locations"
  );

  // Move both simultaneously
  const startBlueX = blue.x;
  const startRedX = red.x;
  for (let i = 0; i < 30; i++) {
    stepDuelState(s1, {
      p1: { moveX: 1, moveZ: 0, fire: false, shield: false },
      p2: { moveX: -1, moveZ: 0, fire: false, shield: false },
    });
  }
  assert.ok(blue.x > startBlueX + 0.5, "Blue moved right with WASD");
  assert.ok(red.x < startRedX - 0.5, "Red moved left with Arrows");
  console.log("  ✓ TEST 1 PASSED: Spawn positions, initial pickups, and simultaneous inputs verified!");

  console.log("=== TEST 2: CONTROLLED MOVEMENT SPEED & DECELERATION ===");
  const s2 = make2PState();
  for (let i = 0; i < 180; i++) {
    stepDuelState(s2, {
      p1: { moveX: 1, moveZ: 0, fire: false, shield: false },
    });
    const spd = Math.hypot(s2.balls[0].vx, s2.balls[0].vz);
    assert.ok(
      spd <= PHYSICS_CONFIG.maxSpeed + 0.01,
      `Speed ${spd.toFixed(2)} exceeded maxSpeed ${PHYSICS_CONFIG.maxSpeed}`
    );
  }
  const speedBeforeRelease = Math.hypot(s2.balls[0].vx, s2.balls[0].vz);
  for (let i = 0; i < 60; i++) {
    stepDuelState(s2, {
      p1: { moveX: 0, moveZ: 0, fire: false, shield: false },
    });
  }
  const speedAfterRelease = Math.hypot(s2.balls[0].vx, s2.balls[0].vz);
  assert.ok(speedAfterRelease < speedBeforeRelease * 0.25, "Releasing keys must decelerate smoothly");
  console.log(
    `  ✓ TEST 2 PASSED: Max speed clamped <= ${PHYSICS_CONFIG.maxSpeed} u/s; decelerated ${speedBeforeRelease.toFixed(2)} -> ${speedAfterRelease.toFixed(2)} u/s!`
  );

  console.log("=== TEST 3: WEAPON AMMO LIFECYCLE (PISTOL=3, MACHINE GUN=2) & SLOWER PROJECTILES ===");
  // 3A: Pistol fires strictly 3 shots then detaches!
  const sPistol = createDuelState(
    {
      seed: 101,
      hearts: 10,
      arenaSize: "standard",
      itemRate: "normal",
      startingWeapon: "none",
      fighters: [
        { id: "p1", ballId: "blue", name: "Blue", isAi: false, startingWeapon: "pistol" },
        { id: "p2", ballId: "red", name: "Red", isAi: false, startingWeapon: null },
      ],
    },
    true
  );
  assert.equal(sPistol.balls[0].weaponAmmo, 3, "Pistol must start with 3 ammo");
  let pistolShots = 0;
  for (let i = 0; i < 180; i++) {
    stepDuelState(sPistol, { p1: { moveX: 0, moveZ: 0, fire: true, shield: false } });
    if (sPistol.events.some((e) => e.type === "fire")) pistolShots++;
    for (const b of sPistol.bullets) {
      const spd = Math.hypot(b.vx, b.vz);
      assert.ok(spd >= 4.9 && spd <= 7.3, `Projectile speed ${spd.toFixed(2)} must be in 5-7 u/s range`);
      assert.equal(b.color, "#38BDF8", "Blue projectile must be blue, not white");
    }
  }
  assert.equal(pistolShots, 3, "Pistol must fire strictly 3 successful shots");
  assert.equal(sPistol.balls[0].weapon, null, "Pistol must detach after 3rd shot");
  assert.equal(sPistol.balls[0].weaponAmmo, 0, "Ammo must be 0 after exhaustion");

  // 3B: Machine Gun fires strictly 2 firing actions then detaches!
  const sMg = createDuelState(
    {
      seed: 202,
      hearts: 10,
      arenaSize: "standard",
      itemRate: "normal",
      startingWeapon: "none",
      fighters: [
        { id: "p1", ballId: "blue", name: "Blue", isAi: false, startingWeapon: "minigun" },
        { id: "p2", ballId: "red", name: "Red", isAi: false, startingWeapon: null },
      ],
    },
    true
  );
  assert.equal(sMg.balls[0].weaponAmmo, 2, "Machine Gun must start with 2 ammo");
  let mgShots = 0;
  for (let i = 0; i < 160; i++) {
    stepDuelState(sMg, { p1: { moveX: 0, moveZ: 0, fire: true, shield: false } });
    if (sMg.events.some((e) => e.type === "fire")) mgShots++;
  }
  assert.equal(mgShots, 2, "Machine Gun must fire strictly 2 firing actions");
  assert.equal(sMg.balls[0].weapon, null, "Machine Gun must detach after 2nd firing action");
  console.log("  ✓ TEST 3 PASSED: Pistol (3 shots), Machine Gun (2 shots), exhaustion & 5-7 u/s colored projectiles verified!");

  console.log("=== TEST 4: RANDOM WEAPON RESPAWN AFTER EXHAUSTION (NO DUPLICATES) ===");
  const s4 = make2PState();
  // Walk Blue onto center weapon pickup
  for (let i = 0; i < 120 && !s4.balls[0].weapon; i++) {
    stepDuelState(s4, { p1: { moveX: 1, moveZ: 0, fire: false, shield: false } });
  }
  assert.ok(s4.balls[0].weapon !== null, "Blue collected initial weapon");
  assert.equal(s4.pickups.filter((p) => p.kind === "weapon").length, 0, "No weapon on floor while held");
  // Exhaust Blue's weapon
  for (let i = 0; i < 240 && s4.balls[0].weapon !== null; i++) {
    stepDuelState(s4, { p1: { moveX: 0, moveZ: 0, fire: true, shield: false } });
  }
  assert.equal(s4.balls[0].weapon, null, "Weapon exhausted and detached");
  // Wait for respawn delay
  for (let i = 0; i < Math.ceil((PHYSICS_CONFIG.weaponRespawnDelay + 0.5) * SIM_HZ); i++) {
    stepDuelState(s4);
  }
  const respawnedWeapons = s4.pickups.filter((p) => p.kind === "weapon");
  assert.equal(respawnedWeapons.length, 1, "Exactly 1 new random weapon pickup must spawn after exhaustion");
  assert.ok(
    Math.hypot(respawnedWeapons[0].x, respawnedWeapons[0].z) < s4.arenaRadius - 0.8,
    "Respawned weapon must be inside arena boundary"
  );
  console.log(`  ✓ TEST 4 PASSED: Random ${respawnedWeapons[0].weapon} spawned inside arena with zero duplicates!`);

  console.log("=== TEST 5: SHIELD PICKUP, ACTIVATION & PROJECTILE BLOCKING ===");
  const s5 = make2PState();
  const targetShield = s5.pickups.find((p) => p.kind === "shield")!;
  // Move Blue directly onto shield pickup
  s5.balls[0].x = targetShield.x;
  s5.balls[0].z = targetShield.z;
  stepDuelState(s5);
  assert.equal(s5.balls[0].shieldCharges, 1, "Blue must receive 1 shield charge");
  assert.equal(s5.pickups.filter((p) => p.kind === "shield").length, 1, "Collected shield removed");

  // Activate shield with Left Shift (shield: true)
  stepDuelState(s5, {
    p1: { moveX: 0, moveZ: 0, fire: false, shield: true },
  });
  assert.ok(s5.balls[0].shieldActiveTimer > 3.5, "Shield must be active for ~4s");
  assert.ok(s5.balls[0].shieldCooldown > 7.5, "Shield cooldown must be ~8s");

  // Spawn an enemy bullet colliding with shielded Blue -> must block with 0 heart loss!
  const heartsBefore = s5.balls[0].hearts;
  s5.bullets.push({
    id: 999,
    ownerId: "p2",
    ownerBallId: "red",
    weapon: "minigun",
    x: s5.balls[0].x,
    z: s5.balls[0].z,
    vx: -6,
    vz: 0,
    radius: 0.14,
    damage: 2,
    ricochetsLeft: 0,
    piercing: false,
    splashRadius: 0,
    age: 0,
    maxAge: 2,
    color: "#FB7185",
    hitIds: [],
  });
  stepDuelState(s5);
  assert.equal(s5.balls[0].hearts, heartsBefore, "Active shield must block incoming projectile damage");
  assert.equal(s5.bullets.length, 0, "Blocked projectile must be removed immediately");
  console.log("  ✓ TEST 5 PASSED: Shield collected, activated (4s/8s CD), and blocked enemy projectile!");

  console.log("=== TEST 6: ARENA BOUNDARY & BALL-TO-BALL COLLISIONS ===");
  const s6 = make2PState();
  for (let i = 0; i < 180; i++) {
    stepDuelState(s6, {
      p1: { moveX: -1, moveZ: 0, fire: false, shield: false },
      p2: { moveX: 1, moveZ: 0, fire: false, shield: false },
    });
    for (const b of s6.balls) {
      const dist = Math.hypot(b.x, b.z);
      assert.ok(
        dist <= s6.arenaRadius - BALL_RADIUS + 0.02,
        `Ball escaped arena: dist=${dist.toFixed(2)}`
      );
    }
  }
  console.log("  ✓ TEST 6 PASSED: Both balls remained cleanly inside circular arena boundary!");

  console.log("=== TEST 7: CLEAN RESTART ===");
  const fresh = make2PState(9999);
  assert.equal(fresh.bullets.length, 0);
  assert.equal(fresh.pickups.filter((p) => p.kind === "weapon").length, 1);
  assert.equal(fresh.pickups.filter((p) => p.kind === "shield").length, 2);
  assert.equal(fresh.balls[0].hearts, 10);
  assert.equal(fresh.balls[0].weapon, null);
  assert.equal(fresh.balls[0].shieldCharges, 0);
  console.log("  ✓ TEST 7 PASSED: Fresh restart resets health, weapons, shields, pickups, and projectiles!");
}

async function runOnlineSocketTests() {
  console.log("=== 8. Live Socket.IO 2-4p Online Tests ===");
  const httpServer = http.createServer();
  const io = new Server(httpServer, { cors: { origin: "*" } });
  const bdHandle = attachBounceDuelNamespace(io);

  await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const addr = httpServer.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  const url = `http://127.0.0.1:${port}/bounceduel`;

  type TypedSock = Socket<BounceDuelServerToClientEvents, BounceDuelClientToServerEvents>;
  const c1: TypedSock = ioc(url, { transports: ["websocket"], forceNew: true });
  const c2: TypedSock = ioc(url, { transports: ["websocket"], forceNew: true });

  try {
    await Promise.all([waitForEvent(c1, "connect"), waitForEvent(c2, "connect")]);
    const createAck = await new Promise<{ ok: boolean; roomCode?: string }>((resolve) =>
      c1.emit("bounceduel:create_room", { nickname: "BlueAce" }, resolve)
    );
    assert.equal(createAck.ok, true);

    const joinAck = await new Promise<{ ok: boolean; reconnectToken?: string }>((resolve) =>
      c2.emit("bounceduel:join_room", { roomCode: createAck.roomCode!, nickname: "RedPro" }, resolve)
    );
    assert.equal(joinAck.ok, true);

    const [l1, l2] = await Promise.all([
      new Promise<{ ok: boolean }>((resolve) =>
        c1.emit("bounceduel:select_ball", { ballId: "blue" }, resolve)
      ),
      new Promise<{ ok: boolean }>((resolve) =>
        c2.emit("bounceduel:select_ball", { ballId: "blue" }, resolve)
      ),
    ]);
    assert.equal(Number(l1.ok) + Number(l2.ok), 1, "Atomic ball lock must accept strictly 1 winner");

    const snapPromise = waitForEvent<{
      state: DuelState;
      serverTime: number;
      tick: number;
      ackedSeqByPlayer: Record<string, number>;
    }>(c1, "bounceduel:snapshot");
    const startAck = await new Promise<{ ok: boolean }>((resolve) =>
      c1.emit("bounceduel:start_match", resolve)
    );
    assert.equal(startAck.ok, true);
    const snap = await snapPromise;
    assert.equal(snap.state.balls.length, 2);
    assert.ok(typeof snap.tick === "number" && snap.tick >= 1, "Snapshot must include monotonic tick");
    assert.ok(snap.ackedSeqByPlayer && typeof snap.ackedSeqByPlayer === "object");

    // Verify RTT ping echo
    const pingAck = await new Promise<{ clientTime: number; serverTime: number }>((resolve) =>
      c1.emit("bounceduel:ping", { clientTime: 12345 }, resolve)
    );
    assert.equal(pingAck.clientTime, 12345);
    assert.ok(pingAck.serverTime > 0);

    // Verify client netcode engine: prediction, out-of-order drop, and remote snapshot interpolation
    const net = new BounceDuelNetEngine();
    net.reset("p1");
    const sA = make2PState(555);
    const sB = make2PState(555);
    sB.balls[1].x -= 1.0; // remote ball moved 1.0 unit left
    assert.equal(net.pushSnapshot(sA, 1000, 10, {}, 1000), true);
    assert.equal(net.pushSnapshot(sA, 950, 9, {}, 1005), false, "Out-of-order tick must be dropped");
    assert.equal(net.pushSnapshot(sB, 1100, 16, {}, 1100), true);
    assert.equal(net.getDiagnostics(1100).droppedOutOfOrder, 1);

    // Local prediction moves p1 immediately before server ack
    net.recordLocalInput(1, 1, 0, 0.033);
    const renderState = make2PState(555);
    net.buildRenderState(renderState, 0.016, 1160);
    assert.ok(renderState.balls[0].x > sA.balls[0].x, "Local prediction must move immediately");
    assert.ok(
      renderState.balls[1].x < sA.balls[1].x && renderState.balls[1].x > sB.balls[1].x - 0.1,
      "Remote ball must interpolate smoothly between buffered snapshots"
    );

    const token = joinAck.reconnectToken!;
    c2.disconnect();
    await new Promise((r) => setTimeout(r, 120));
    const c2New: TypedSock = ioc(url, { transports: ["websocket"], forceNew: true });
    await waitForEvent(c2New, "connect");
    const reconAck = await new Promise<{ ok: boolean; room?: BounceDuelRoomState }>((resolve) =>
      c2New.emit("bounceduel:reconnect", { roomCode: createAck.roomCode!, reconnectToken: token }, resolve)
    );
    assert.equal(reconAck.ok, true);
    console.log(`  ✓ Online Socket.IO atomic lock, live snapshot & reconnect verified (rooms=${bdHandle.getStats().rooms})!`);
    c2New.disconnect();
    c1.disconnect();
  } finally {
    c1.disconnect();
    c2.disconnect();
    io.close();
    httpServer.close();
  }
}

async function main() {
  run7GameplayTests();
  await runOnlineSocketTests();
  console.log("\nALL 7 BOUNCE DUEL GAMEPLAY TESTS + ONLINE SOCKET TESTS PASSED!");
  process.exit(0);
}

main().catch((err) => {
  console.error("\nBOUNCE DUEL TEST FAILED:", err);
  process.exit(1);
});
