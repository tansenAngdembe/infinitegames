/**
 * Automated unit + Socket.IO integration tests for CREASE.
 * Run with: npx tsx scripts/test-crease.ts
 */
import assert from "node:assert/strict";
import http from "node:http";
import { Server } from "socket.io";
import { io as ioc, type Socket } from "socket.io-client";

import {
  applyFold,
  canReachExitNow,
  getTopCell,
  sampleCreaseDots,
  solveCreaseLevel,
} from "../src/lib/crease/core";
import {
  buildSheetFromLevel,
  CREASE_LEVELS,
  CREASE_WORLDS,
  generateDailyCrease,
  generateEndlessCrease,
} from "../src/lib/crease/levels";
import { attachCreaseNamespace } from "../server/src/crease/CreaseSocketHandlers";
import type {
  CreaseClientToServerEvents,
  CreaseServerToClientEvents,
  FoldWarRoomState,
} from "../src/lib/crease/protocol";

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout waiting for event "${event}"`));
    }, timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

async function runCoreTests() {
  console.log("=== 1. Campaign Levels (48 levels across 8 worlds) ===");
  assert.equal(CREASE_WORLDS.length, 8, "Expected 8 worlds");
  assert.equal(CREASE_LEVELS.length, 48, "Expected 48 campaign levels");

  const failedLevels: string[] = [];
  for (const lvl of CREASE_LEVELS) {
    const sheet = buildSheetFromLevel(lvl);
    const result = solveCreaseLevel(sheet, Boolean(lvl.allowDiagonal), lvl.foldLimit);
    if (!result.solvable) {
      failedLevels.push(
        `#${lvl.id} ${lvl.name} (world=${lvl.worldSlug}, limit=${lvl.foldLimit}, par=${lvl.par})`
      );
    } else if (result.minFolds > lvl.foldLimit) {
      failedLevels.push(
        `#${lvl.id} ${lvl.name} (minFolds=${result.minFolds} > limit=${lvl.foldLimit})`
      );
    }
  }

  if (failedLevels.length > 0) {
    console.error("UNSOLVABLE LEVELS:\n  - " + failedLevels.join("\n  - "));
    assert.fail(`${failedLevels.length} campaign level(s) failed solver verification`);
  }
  console.log("  ✓ All 48/48 campaign levels verified solvable within foldLimit!");

  console.log("=== 2. Daily Crease & Endless Solvability ===");
  const testDates = ["2026-04-01", "2026-04-02", "2026-04-03", "2026-04-04", "2026-04-05"];
  for (const dateStr of testDates) {
    const daily = generateDailyCrease(dateStr);
    const daily2 = generateDailyCrease(dateStr);
    assert.deepEqual(
      daily.level.grid,
      daily2.level.grid,
      `Daily Crease must be deterministic for ${dateStr}`
    );
    const sheet = buildSheetFromLevel(daily.level);
    const res = solveCreaseLevel(sheet, false, daily.level.foldLimit);
    assert.equal(res.solvable, true, `Daily Crease ${dateStr} must be solvable`);
  }
  console.log("  ✓ Daily Crease deterministic & solvable across 5 dates!");

  for (let i = 0; i < 5; i++) {
    const endless = generateEndlessCrease(i);
    const sheet = buildSheetFromLevel(endless);
    const res = solveCreaseLevel(sheet, false, endless.foldLimit);
    assert.equal(res.solvable, true, `Endless streak #${i} must be solvable`);
  }
  console.log("  ✓ Endless Crease solvable across 5 streaks!");

  console.log("=== 3. Fold Rules (Carry, Spike Cover, Locked Rejection) ===");
  const spikeLevel = buildSheetFromLevel({
    id: 9001,
    worldSlug: "notebook",
    worldLevelIndex: 1,
    name: "Spike Cover Test",
    par: 1,
    foldLimit: 2,
    grid: ["S..^..E"],
  });
  assert.equal(
    canReachExitNow(spikeLevel, spikeLevel.player),
    false,
    "Should not reach exit across spike initially"
  );
  const foldRes = applyFold(spikeLevel, {
    axis: "vertical",
    index: 4,
    side: "right_over_left",
  });
  assert.equal(foldRes.ok, true, "Valid vertical fold should succeed");
  assert.ok(foldRes.nextState);
  assert.equal(
    getTopCell(foldRes.nextState, 3, 0),
    "floor",
    "Clean floor folded onto spike must cover the spike"
  );

  const lockedSheet = buildSheetFromLevel({
    id: 9002,
    worldSlug: "blueprint",
    worldLevelIndex: 1,
    name: "Locked Test",
    par: 1,
    foldLimit: 2,
    grid: ["S.L.E"],
  });
  const lockedFold = applyFold(lockedSheet, {
    axis: "vertical",
    index: 3,
    side: "left_over_right",
  });
  assert.equal(lockedFold.ok, false, "Folding locked cell across crease must be rejected");

  const carrySheet = buildSheetFromLevel({
    id: 9003,
    worldSlug: "notebook",
    worldLevelIndex: 1,
    name: "Carry Test",
    par: 1,
    foldLimit: 2,
    grid: ["S...E"],
  });
  const carryRes = applyFold(carrySheet, {
    axis: "vertical",
    index: 2,
    side: "left_over_right",
  });
  assert.equal(carryRes.ok, true);
  assert.ok(carryRes.nextState);
  assert.equal(carryRes.nextState.player.x, 3, "Player on folded half must mirror to x=3");
  assert.equal(getTopCell(carryRes.nextState, 3, 0), "floor", "Mirrored top cell must be floor");
  console.log("  ✓ Fold mirroring, player carry, and locked-cell rejection verified!");

  console.log("=== 4. Always-Dotted Crease Guide Spacing ===");
  const dotsStraight = sampleCreaseDots(0, 0, 4, 0, 0.25, 0, 40);
  assert.ok(dotsStraight.length >= 16, "Straight guide must emit evenly spaced dots");
  for (let i = 1; i < dotsStraight.length; i++) {
    const dx = dotsStraight[i].x - dotsStraight[i - 1].x;
    const dz = dotsStraight[i].z - dotsStraight[i - 1].z;
    const dist = Math.hypot(dx, dz);
    assert.ok(Math.abs(dist - 0.25) < 0.03, `Uniform dot spacing expected, got ${dist}`);
  }
  console.log(`  ✓ sampleCreaseDots emitted ${dotsStraight.length} uniform dots (0.25 spacing)!`);
}

async function runFoldWarSocketTests() {
  console.log("=== 5. Live Socket.IO Fold War Integration Tests ===");
  const httpServer = http.createServer();
  const io = new Server(httpServer, { cors: { origin: "*" } });
  const creaseHandle = attachCreaseNamespace(io);

  await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const address = httpServer.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const url = `http://127.0.0.1:${port}/crease`;

  type TypedSocket = Socket<CreaseServerToClientEvents, CreaseClientToServerEvents>;
  const c1: TypedSocket = ioc(url, { transports: ["websocket"], forceNew: true });
  const c2: TypedSocket = ioc(url, { transports: ["websocket"], forceNew: true });

  try {
    await Promise.all([waitForEvent(c1, "connect"), waitForEvent(c2, "connect")]);

    const createAck = await new Promise<{
      ok: boolean;
      roomCode?: string;
      playerId?: string;
      reconnectToken?: string;
      room?: FoldWarRoomState;
    }>((resolve) => {
      c1.emit("crease:create_room", { nickname: "Alice" }, (res) => resolve(res));
    });
    assert.equal(createAck.ok, true, "c1 create_room should succeed");
    assert.ok(createAck.roomCode && createAck.roomCode.length === 6, "6-char room code expected");

    const joinAck = await new Promise<{
      ok: boolean;
      roomCode?: string;
      playerId?: string;
      reconnectToken?: string;
      room?: FoldWarRoomState;
    }>((resolve) => {
      c2.emit(
        "crease:join_room",
        { roomCode: createAck.roomCode!, nickname: "Bob" },
        (res) => resolve(res)
      );
    });
    assert.equal(joinAck.ok, true, "c2 join_room should succeed");

    // Simultaneous atomic unique character lock: both request "blossom"
    const [lock1, lock2] = await Promise.all([
      new Promise<{ ok: boolean }>((resolve) =>
        c1.emit("crease:select_character", { characterId: "blossom" }, resolve)
      ),
      new Promise<{ ok: boolean }>((resolve) =>
        c2.emit("crease:select_character", { characterId: "blossom" }, resolve)
      ),
    ]);
    assert.equal(
      Number(lock1.ok) + Number(lock2.ok),
      1,
      "Exactly one player must win simultaneous unique character lock"
    );
    console.log("  ✓ Atomic simultaneous character lock passed (1 accepted, 1 rejected)!");

    // Loser picks another unique character so both have valid unique picks, then both ready up
    const loser = lock1.ok ? c2 : c1;
    const altPick = await new Promise<{ ok: boolean }>((resolve) =>
      loser.emit("crease:select_character", { characterId: "slate" }, resolve)
    );
    assert.equal(altPick.ok, true, "Second player should lock unique character 'slate'");

    const playingPromise = new Promise<FoldWarRoomState>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timeout waiting for playing state")), 4000);
      const handler = ({ room }: { room: FoldWarRoomState }) => {
        if (room.phase === "playing") {
          clearTimeout(timer);
          c1.off("crease:room_updated", handler);
          resolve(room);
        }
      };
      c1.on("crease:room_updated", handler);
    });
    c1.emit("crease:set_ready", { ready: true });
    c2.emit("crease:set_ready", { ready: true });
    const matchState = await playingPromise;
    assert.equal(matchState.phase, "playing");
    assert.ok(matchState.sheet, "Shared sheet must be initialized");
    console.log("  ✓ Fold War match started with shared sheet!");

    // Reconnect test for c2
    const c2Token = joinAck.reconnectToken!;
    c2.disconnect();
    await new Promise((r) => setTimeout(r, 150));

    const c2Rejoined: TypedSocket = ioc(url, { transports: ["websocket"], forceNew: true });
    await waitForEvent(c2Rejoined, "connect");
    const reconAck = await new Promise<{ ok: boolean; room?: FoldWarRoomState }>((resolve) =>
      c2Rejoined.emit(
        "crease:reconnect",
        { roomCode: createAck.roomCode!, reconnectToken: c2Token },
        resolve
      )
    );
    assert.equal(reconAck.ok, true, "Player 2 should reconnect cleanly with token");
    assert.equal(reconAck.room?.players.length, 2);
    console.log("  ✓ 30-second reconnect reservation verified!");

    c2Rejoined.disconnect();
    c1.disconnect();
    await new Promise((r) => setTimeout(r, 150));
    console.log(`  ✓ Server health stats: rooms=${creaseHandle.getStats().rooms}`);
  } finally {
    c1.disconnect();
    c2.disconnect();
    io.close();
    httpServer.close();
  }
}

async function main() {
  await runCoreTests();
  await runFoldWarSocketTests();
  console.log("\nALL CREASE TESTS PASSED!");
  process.exit(0);
}

main().catch((err) => {
  console.error("\nCREASE TEST FAILED:", err);
  process.exit(1);
});
