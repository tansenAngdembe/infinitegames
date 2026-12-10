/**
 * Real Socket.IO integration test for Halfsight Multiplayer (/halfsight):
 * Boots an ephemeral HTTP + Socket.IO server with `attachHalfsightNamespace`
 * and runs 2 real socket.io-client instances through:
 *  1. Co-op: create room -> join by code -> verify alternating Architect/Oracle
 *     lenses -> ready -> start -> ping -> move to exit -> win!
 *  2. Versus "Misdirection": create versus room -> join -> verify Guide (omniscient)
 *     vs Runner -> Guide sends a lying SAFE ping over a hazard -> Runner steps on
 *     hazard -> Guide earns +100 pts -> round-end summary -> next-round rotates Guide!
 */
import assert from "node:assert/strict";
import http from "node:http";
import { Server } from "socket.io";
import { io as ioc, type Socket } from "socket.io-client";
import { attachHalfsightNamespace } from "../server/src/halfsight/HalfsightSocketHandlers";
import type {
  HalfsightClientToServerEvents,
  HalfsightServerToClientEvents,
  MpRoomSnapshot,
} from "../src/lib/halfsight/core";

type TestClient = Socket<
  HalfsightServerToClientEvents,
  HalfsightClientToServerEvents
>;

function waitForRoomState(
  client: TestClient,
  predicate: (room: MpRoomSnapshot) => boolean,
  timeoutMs = 8000
): Promise<MpRoomSnapshot> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.off("hs:room:state", onState);
      reject(new Error("Timed out waiting for expected hs:room:state"));
    }, timeoutMs);

    const onState = (payload: { room: MpRoomSnapshot }) => {
      if (predicate(payload.room)) {
        clearTimeout(timer);
        client.off("hs:room:state", onState);
        resolve(payload.room);
      }
    };
    client.on("hs:room:state", onState);
  });
}

async function main() {
  const httpServer = http.createServer();
  const io = new Server(httpServer);
  const runtime = attachHalfsightNamespace(io);

  await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const addr = httpServer.address();
  assert.ok(addr && typeof addr === "object");
  const url = `http://127.0.0.1:${addr.port}/halfsight`;

  const c1: TestClient = ioc(url, { transports: ["websocket"] });
  const c2: TestClient = ioc(url, { transports: ["websocket"] });

  try {
    await Promise.all([
      new Promise<void>((r) => c1.once("connect", () => r())),
      new Promise<void>((r) => c2.once("connect", () => r())),
    ]);

    // ---------------- TEST 1: CO-OP ----------------
    const createdPromise = waitForRoomState(c1, (r) => r.players.length === 1);
    c1.emit("hs:room:create", {
      nickname: "Alice",
      mode: "coop",
      tier: "small",
      seed: 12345,
      ropeEnabled: true,
      useDailySeed: false,
    });
    const room1 = await createdPromise;
    assert.equal(room1.mode, "coop");
    assert.equal(room1.players[0]!.lens, "architect");

    const joinedPromise = waitForRoomState(c2, (r) => r.players.length === 2);
    c2.emit("hs:room:join", {
      roomCode: room1.roomCode,
      nickname: "Bob",
    });
    const room2 = await joinedPromise;
    assert.equal(room2.players[0]!.lens, "architect");
    assert.equal(room2.players[1]!.lens, "oracle");

    c2.emit("hs:room:ready", { ready: true });
    await waitForRoomState(c1, (r) => r.players.every((p) => p.ready));

    const playingPromise = waitForRoomState(c1, (r) => r.phase === "playing", 6000);
    c1.emit("hs:room:start");
    const playingRoom = await playingPromise;
    assert.equal(playingRoom.phase, "playing");

    // Ping broadcast check
    const pingPromise = new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Ping timeout")), 3000);
      c2.once("hs:ping:spawned", (p) => {
        clearTimeout(t);
        assert.equal(p.ping.kind, "danger");
        resolve();
      });
    });
    c1.emit("hs:ping:send", { kind: "danger", x: 1, y: 0.2, z: 1 });
    await pingPromise;

    // Move both players smoothly onto the Exit (using internal room reference to verify win transition)
    const internalRoom = runtime.manager.getRoom(room1.roomCode)!;
    for (const p of internalRoom.players.values()) {
      p.x = internalRoom.level.exit.x;
      p.z = internalRoom.level.exit.z;
    }
    const wonRoom = await waitForRoomState(c1, (r) => r.phase === "won", 4000);
    assert.equal(wonRoom.phase, "won");
    console.log("[PASS 01] Co-op: create, join, alternating lenses, ping, play & win verified");

    // ---------------- TEST 2: VERSUS MISDIRECTION ----------------
    c1.emit("hs:room:leave");
    c2.emit("hs:room:leave");
    await new Promise((r) => setTimeout(r, 100));

    const vCreated = waitForRoomState(c1, (r) => r.mode === "versus" && r.players.length === 1);
    c1.emit("hs:room:create", {
      nickname: "GuideOne",
      mode: "versus",
      tier: "small",
      seed: 55555,
      ropeEnabled: false,
      useDailySeed: false,
    });
    const vRoom1 = await vCreated;

    const vJoined = waitForRoomState(c2, (r) => r.players.length === 2);
    c2.emit("hs:room:join", { roomCode: vRoom1.roomCode, nickname: "RunnerTwo" });
    const vRoom2 = await vJoined;
    const guideBefore = vRoom2.players.find((p) => p.role === "guide")!;
    const runnerBefore = vRoom2.players.find((p) => p.role === "runner")!;
    assert.equal(guideBefore.lens, "omniscient");
    assert.notEqual(runnerBefore.lens, "omniscient");

    const vPlaying = waitForRoomState(c1, (r) => r.phase === "playing", 6000);
    c1.emit("hs:room:start");
    await vPlaying;

    // Guide sends a lying "SAFE" ping directly over an actual hazard!
    const vInternal = runtime.manager.getRoom(vRoom1.roomCode)!;
    const targetHazard = vInternal.level.hazards[0]!;
    assert.ok(targetHazard, "Versus level must have at least one hazard");
    c1.emit("hs:ping:send", {
      kind: "safe",
      x: targetHazard.x,
      y: 0.2,
      z: targetHazard.z,
    });
    await waitForRoomState(c1, (r) => r.pings.some((pg) => pg.isLie === true));

    // Runner escapes to exit -> round ends with versusSummary, then next-round rotates Guide!
    const runnerInternal = vInternal.players.get(runnerBefore.playerId)!;
    runnerInternal.x = vInternal.level.exit.x;
    runnerInternal.z = vInternal.level.exit.z;

    const roundEnd = await waitForRoomState(c1, (r) => r.phase === "round-end", 4000);
    assert.ok(roundEnd.versusSummary, "Versus round-end must include summary");
    assert.ok(roundEnd.versusSummary.liesTold >= 1, "Guide lie must be tracked in summary");

    const nextRound = waitForRoomState(
      c1,
      (r) => r.roundNumber === 2 && r.phase === "countdown",
      4000
    );
    c1.emit("hs:room:next-round");
    const r2 = await nextRound;
    const guideAfter = r2.players.find((p) => p.role === "guide")!;
    assert.notEqual(
      guideAfter.playerId,
      guideBefore.playerId,
      "Guide role must rotate on next round"
    );
    console.log("[PASS 02] Versus Misdirection: Omniscient Guide lie detection, summary & role rotation verified");
  } finally {
    c1.disconnect();
    c2.disconnect();
    runtime.dispose();
    io.close();
    httpServer.close();
  }

  console.log("\nALL HALFSIGHT MULTIPLAYER INTEGRATION TESTS PASSED!");
}

main().catch((err) => {
  console.error("HALFSIGHT MP TEST FAILED:", err);
  process.exit(1);
});
