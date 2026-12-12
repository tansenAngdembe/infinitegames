/**
 * Automated Unit Tests + 1,000-Duel AI Balance Benchmark + Live Socket.IO Tests for BOUNCE DUEL.
 * Run with: npx tsx scripts/test-bounceduel.ts
 */
import assert from "node:assert/strict";
import http from "node:http";
import { Server } from "socket.io";
import { io as ioc, type Socket } from "socket.io-client";

import {
  createDuelState,
  decodeShareDuel,
  type DuelState,
  encodeShareDuel,
  generateDuelOfTheDay,
  sampleAimDots,
  SIM_HZ,
  stepDuelState,
} from "../src/lib/bounceduel/core";
import { COMBAT_WEAPON_IDS, type WeaponId } from "../src/lib/bounceduel/weapons";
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

function runHeadlessDuel(
  seed: number,
  w1: WeaponId,
  w2: WeaponId,
  maxSeconds = 75
): DuelState {
  const s = createDuelState(
    {
      seed,
      hearts: 10,
      arenaSize: "standard",
      itemRate: "normal",
      startingWeapon: "random",
      fighters: [
        { id: "f1", ballId: "red", name: "Red", isAi: true, aiDifficulty: "hard", startingWeapon: w1 },
        { id: "f2", ballId: "blue", name: "Blue", isAi: true, aiDifficulty: "hard", startingWeapon: w2 },
      ],
    },
    true
  );
  const maxTicks = maxSeconds * SIM_HZ;
  for (let t = 0; t < maxTicks && s.phase !== "finished"; t++) {
    stepDuelState(s);
  }
  return s;
}

async function runUnitAndBalanceTests() {
  console.log("=== 1. Determinism Check ===");
  const runA = runHeadlessDuel(77777, "pistol", "shotgun");
  const runB = runHeadlessDuel(77777, "pistol", "shotgun");
  assert.equal(runA.phase, "finished", "Duel should finish");
  assert.equal(runA.winnerId, runB.winnerId, "Determinism: winner must match");
  assert.equal(runA.tick, runB.tick, "Determinism: tick count must match");
  assert.equal(runA.winnerHeartsLeft, runB.winnerHeartsLeft, "Determinism: hearts must match");
  assert.equal(runA.balls[0].x, runB.balls[0].x, "Determinism: final X must match");
  console.log(`  ✓ Identical outcome on repeated runs (winner=${runA.winnerName}, ${runA.elapsed.toFixed(1)}s)!`);

  console.log("=== 2. Duel of the Day & Share Link Round-Trip ===");
  const d1 = generateDuelOfTheDay("2026-05-12");
  const d2 = generateDuelOfTheDay("2026-05-12");
  assert.equal(d1.duelNumber, d2.duelNumber);
  assert.deepEqual(d1.config.fighters, d2.config.fighters);
  const encoded = encodeShareDuel(d1.config);
  const decoded = decodeShareDuel(encoded);
  assert.ok(decoded, "Share code must decode");
  assert.equal(decoded.seed, d1.config.seed);
  assert.equal(decoded.fighters[0].ballId, d1.config.fighters[0].ballId);
  console.log(`  ✓ Duel of the Day #${d1.duelNumber} & share code (${encoded}) verified!`);

  console.log("=== 3. Always-Dotted Aim Guide Spacing ===");
  const dots = sampleAimDots(0, 0, 6, 0, 0.3, 0, 32);
  assert.ok(dots.length >= 18, "Expected uniform dots");
  for (let i = 1; i < dots.length; i++) {
    const dist = Math.hypot(dots[i].x - dots[i - 1].x, dots[i].z - dots[i - 1].z);
    assert.ok(Math.abs(dist - 0.3) < 0.03, `Expected ~0.3 spacing, got ${dist}`);
  }
  console.log(`  ✓ sampleAimDots emitted ${dots.length} uniform dots!`);

  console.log("=== 4. 1,000-Duel AI-vs-AI Balance Benchmark ===");
  const TOTAL_DUELS = 1000;
  let finishedCount = 0;
  let totalElapsed = 0;
  let f1WinsMirrored = 0;
  let mirroredCount = 0;
  const weaponWins: Record<string, number> = {};
  const weaponPlays: Record<string, number> = {};

  for (let i = 0; i < TOTAL_DUELS; i++) {
    const w1 = COMBAT_WEAPON_IDS[i % COMBAT_WEAPON_IDS.length];
    const isMirror = i < 400;
    const w2 = isMirror
      ? w1
      : COMBAT_WEAPON_IDS[(i * 3 + 1) % COMBAT_WEAPON_IDS.length];

    const res = runHeadlessDuel(10000 + i * 17, w1, w2, 75);
    if (res.phase === "finished") {
      finishedCount++;
      totalElapsed += res.elapsed;
      if (isMirror) {
        mirroredCount++;
        if (res.winnerId === "f1") f1WinsMirrored++;
      } else {
        weaponPlays[w1] = (weaponPlays[w1] ?? 0) + 1;
        weaponPlays[w2] = (weaponPlays[w2] ?? 0) + 1;
        const winW = res.winnerId === "f1" ? w1 : w2;
        weaponWins[winW] = (weaponWins[winW] ?? 0) + 1;
      }
    }
  }

  const avgSec = totalElapsed / Math.max(1, finishedCount);
  const mirrorRate = f1WinsMirrored / Math.max(1, mirroredCount);
  console.log(
    `  ✓ Completed ${finishedCount}/${TOTAL_DUELS} duels | Avg duration: ${avgSec.toFixed(1)}s | Mirror P1 win rate: ${(mirrorRate * 100).toFixed(1)}%`
  );
  assert.ok(finishedCount >= 995, "At least 99.5% of duels must finish without stalling");
  assert.ok(avgSec >= 8 && avgSec <= 55, `Average duel duration ${avgSec.toFixed(1)}s out of target range`);
  assert.ok(
    mirrorRate >= 0.4 && mirrorRate <= 0.6,
    `Mirrored P1 win rate ${(mirrorRate * 100).toFixed(1)}% should be balanced near 50%`
  );
}

async function runOnlineSocketTests() {
  console.log("=== 5. Live Socket.IO 2-4p Online Tests ===");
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

    const createAck = await new Promise<{
      ok: boolean;
      roomCode?: string;
      reconnectToken?: string;
    }>((resolve) => c1.emit("bounceduel:create_room", { nickname: "RedAce" }, resolve));
    assert.equal(createAck.ok, true);
    assert.ok(createAck.roomCode && createAck.roomCode.length === 6);

    const joinAck = await new Promise<{
      ok: boolean;
      reconnectToken?: string;
    }>((resolve) =>
      c2.emit("bounceduel:join_room", { roomCode: createAck.roomCode!, nickname: "BluePro" }, resolve)
    );
    assert.equal(joinAck.ok, true);

    // Simultaneous atomic unique ball lock: both request "orange"
    const [l1, l2] = await Promise.all([
      new Promise<{ ok: boolean }>((resolve) =>
        c1.emit("bounceduel:select_ball", { ballId: "orange" }, resolve)
      ),
      new Promise<{ ok: boolean }>((resolve) =>
        c2.emit("bounceduel:select_ball", { ballId: "orange" }, resolve)
      ),
    ]);
    assert.equal(Number(l1.ok) + Number(l2.ok), 1, "Atomic ball lock must accept strictly 1 winner");
    console.log("  ✓ Simultaneous atomic unique ball lock passed (1 accepted, 1 rejected)!");

    // Start match and receive live snapshot
    const snapPromise = waitForEvent<{ state: DuelState }>(c1, "bounceduel:snapshot");
    const startAck = await new Promise<{ ok: boolean }>((resolve) =>
      c1.emit("bounceduel:start_match", resolve)
    );
    assert.equal(startAck.ok, true);
    const snap = await snapPromise;
    assert.equal(snap.state.balls.length, 2);
    console.log("  ✓ Live server-authoritative snapshot received by clients!");

    // Reconnect test for c2
    const token = joinAck.reconnectToken!;
    c2.disconnect();
    await new Promise((r) => setTimeout(r, 120));

    const c2New: TypedSock = ioc(url, { transports: ["websocket"], forceNew: true });
    await waitForEvent(c2New, "connect");
    const reconAck = await new Promise<{ ok: boolean; room?: BounceDuelRoomState }>((resolve) =>
      c2New.emit("bounceduel:reconnect", { roomCode: createAck.roomCode!, reconnectToken: token }, resolve)
    );
    assert.equal(reconAck.ok, true);
    assert.equal(reconAck.room?.players.length, 2);
    console.log(`  ✓ 30-second reconnect resync verified! Active rooms=${bdHandle.getStats().rooms}`);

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
  await runUnitAndBalanceTests();
  await runOnlineSocketTests();
  console.log("\nALL BOUNCE DUEL TESTS & BALANCE CHECKS PASSED!");
  process.exit(0);
}

main().catch((err) => {
  console.error("\nBOUNCE DUEL TEST FAILED:", err);
  process.exit(1);
});
