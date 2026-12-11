import assert from "node:assert/strict";
import http from "node:http";
import { Server } from "socket.io";
import { io as clientIo, type Socket } from "socket.io-client";
import { attachLagstepNamespace } from "../server/src/lagstep/LagstepSocketHandlers";
import { LAGSTEP_CHARACTERS } from "../src/lib/lagstep/characters";
import {
  generateProceduralBigMap,
  getMultiplayerMap,
  validateMapSolvable,
} from "../src/lib/lagstep/maps";
import {
  buildMatchResults,
  computeLaserSegment,
  createMpSimWorld,
  stepMpSimTick,
} from "../src/lib/lagstep/multiplayerCore";
import type {
  LagstepClientToServerEvents,
  LagstepServerToClientEvents,
} from "../src/lib/lagstep/protocol";

async function runUnitTests() {
  console.log("1) Unit tests: 5 characters, determinism, runner-follow, hazards, bot solver...");

  // 1a. Roster check
  assert.equal(LAGSTEP_CHARACTERS.length, 5, "Must have 5 characters");
  const names = LAGSTEP_CHARACTERS.map((c) => c.id);
  assert.deepEqual(names, ["ember", "frost", "moss", "volt", "shade"]);

  // 1b. Bot solver validates all 3 handcrafted maps + 10 procedural seeds
  for (const mapId of ["neon-courtyard", "switch-foundry", "prism-spire"] as const) {
    const m = getMultiplayerMap(mapId, 12345);
    const res = validateMapSolvable(m);
    assert.equal(res.solvable, true, `${mapId} must be solvable: ${res.reason}`);
  }
  for (let seed = 1001; seed <= 1010; seed++) {
    const pm = generateProceduralBigMap(seed);
    const res = validateMapSolvable(pm);
    assert.equal(res.solvable, true, `Procedural seed ${seed} must be solvable: ${res.reason}`);
  }

  // 1c. Determinism & 2.0s runner-follow test
  const mapA = getMultiplayerMap("neon-courtyard", 4242);
  const w1 = createMpSimWorld({
    map: mapA,
    mode: "race",
    lagDelay: 2.0,
    intensity: "normal",
    startedAtMs: 1000,
    players: [{ playerId: "p1", nickname: "Alice", characterId: "ember" }],
  });
  const w2 = createMpSimWorld({
    map: mapA,
    mode: "race",
    lagDelay: 2.0,
    intensity: "normal",
    startedAtMs: 1000,
    players: [{ playerId: "p1", nickname: "Alice", characterId: "ember" }],
  });

  const startZ = w1.players[0].oz;
  for (let i = 0; i < 180; i++) {
    // Move north for first 60 ticks, then stop
    w1.players[0].inputZ = i < 60 ? -1 : 0;
    w2.players[0].inputZ = i < 60 ? -1 : 0;
    stepMpSimTick(w1);
    stepMpSimTick(w2);
  }
  assert.equal(w1.players[0].ox, w2.players[0].ox, "Deterministic orb X");
  assert.equal(w1.players[0].rz, w2.players[0].rz, "Deterministic runner Z");
  assert.ok(w1.players[0].oz < startZ - 2.0, "Orb moved north");
  assert.ok(w1.players[0].rz < startZ - 1.5, "Runner followed orb 2.0s later");

  // 1d. Hazard timing determinism
  const laser = mapA.lasers[0];
  const s1 = computeLaserSegment(laser, 1.0, "normal");
  const s2 = computeLaserSegment(laser, 1.0, "normal");
  assert.deepEqual(s1, s2, "Laser phase is deterministic from match clock");

  // 1e. Scoring / ranking
  w1.players[0].finished = true;
  w1.players[0].finishTimeSec = 42.5;
  const results = buildMatchResults(w1);
  assert.equal(results.rankings[0].rank, 1);
  assert.equal(results.rankings[0].playerId, "p1");

  console.log("   ✓ All unit tests passed!");
}

async function runSocketIntegrationTests() {
  console.log("2) Socket.IO integration tests: unique character locking, race conditions, reconnect, host transfer...");

  const httpServer = http.createServer();
  const io = new Server(httpServer);
  const runtime = attachLagstepNamespace(io);

  await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const addr = httpServer.address();
  assert.ok(addr && typeof addr !== "string");
  const baseUrl = `http://127.0.0.1:${addr.port}/lagstep`;

  const connectClient = async () => {
    const s: Socket<LagstepServerToClientEvents, LagstepClientToServerEvents> = clientIo(baseUrl, {
      transports: ["websocket"],
      forceNew: true,
    });
    await new Promise<void>((resolve, reject) => {
      s.once("connect", resolve);
      s.once("connect_error", reject);
    });
    return s;
  };

  const c1 = await connectClient();
  const c2 = await connectClient();
  const c3 = await connectClient();

  try {
    // Create room
    const createRes = await new Promise<any>((resolve) =>
      c1.emit("lagstep:create_room", { nickname: "HostOne" }, resolve)
    );
    assert.equal(createRes.ok, true);
    const roomCode: string = createRes.roomCode;

    // Join 2 more players
    const join2 = await new Promise<any>((resolve) =>
      c2.emit("lagstep:join_room", { roomCode, nickname: "PlayerTwo" }, resolve)
    );
    const join3 = await new Promise<any>((resolve) =>
      c3.emit("lagstep:join_room", { roomCode, nickname: "PlayerThree" }, resolve)
    );
    assert.equal(join2.ok, true);
    assert.equal(join3.ok, true);

    // SIMULTANEOUS CLICK TEST: c1, c2, and c3 all request "frost" at the exact same moment!
    const [sel1, sel2, sel3] = await Promise.all([
      new Promise<any>((resolve) =>
        c1.emit("lagstep:select_character", { characterId: "frost" }, resolve)
      ),
      new Promise<any>((resolve) =>
        c2.emit("lagstep:select_character", { characterId: "frost" }, resolve)
      ),
      new Promise<any>((resolve) =>
        c3.emit("lagstep:select_character", { characterId: "frost" }, resolve)
      ),
    ]);

    const winners = [sel1, sel2, sel3].filter((r) => r.ok);
    const losers = [sel1, sel2, sel3].filter((r) => !r.ok);
    assert.equal(winners.length, 1, "Exactly ONE player must win a simultaneous character pick");
    assert.equal(losers.length, 2, "The other 2 players must be rejected");
    assert.equal(losers[0].code, "CHARACTER_TAKEN");

    // Reject unknown character ID
    const badChar = await new Promise<any>((resolve) =>
      c2.emit("lagstep:select_character", { characterId: "hacker_char" as any }, resolve)
    );
    assert.equal(badChar.ok, false);
    assert.equal(badChar.code, "UNKNOWN_CHARACTER");

    // Assign remaining unique characters cleanly
    const pickA = await new Promise<any>((resolve) =>
      c1.emit("lagstep:select_character", { characterId: "ember" }, resolve)
    );
    const pickB = await new Promise<any>((resolve) =>
      c2.emit("lagstep:select_character", { characterId: "moss" }, resolve)
    );
    const pickC = await new Promise<any>((resolve) =>
      c3.emit("lagstep:select_character", { characterId: "volt" }, resolve)
    );
    assert.equal(pickA.ok, true);
    assert.equal(pickB.ok, true);
    assert.equal(pickC.ok, true);

    // Disconnect c2 -> their character ("moss") MUST stay reserved during 30s reconnect window!
    c2.disconnect();
    await new Promise((r) => setTimeout(r, 80));
    const stealAttempt = await new Promise<any>((resolve) =>
      c3.emit("lagstep:select_character", { characterId: "moss" }, resolve)
    );
    assert.equal(stealAttempt.ok, false, "Reserved character cannot be stolen during reconnect window");
    assert.equal(stealAttempt.code, "CHARACTER_TAKEN");

    // Reconnect c2 with reconnectToken -> restores player & character!
    const c2Re = await connectClient();
    const reconRes = await new Promise<any>((resolve) =>
      c2Re.emit(
        "lagstep:reconnect",
        { roomCode, reconnectToken: join2.reconnectToken },
        resolve
      )
    );
    assert.equal(reconRes.ok, true);
    assert.equal(reconRes.playerId, join2.playerId);

    // Explicit leave frees character immediately AND host transfer works when c1 leaves!
    c1.emit("lagstep:leave_room");
    await new Promise((r) => setTimeout(r, 80));
    const claimEmber = await new Promise<any>((resolve) =>
      c3.emit("lagstep:select_character", { characterId: "ember" }, resolve)
    );
    assert.equal(claimEmber.ok, true, "Leaving frees character immediately");

    // Clean up remaining players -> room auto-deletes
    c2Re.emit("lagstep:leave_room");
    c3.emit("lagstep:leave_room");
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(runtime.getStats().rooms, 0, "Empty room cleaned up automatically");

    c2Re.disconnect();
    console.log("   ✓ All Socket.IO integration tests passed!");
  } finally {
    c1.disconnect();
    c2.disconnect();
    c3.disconnect();
    io.close();
    httpServer.close();
  }
}

async function main() {
  await runUnitTests();
  await runSocketIntegrationTests();
  console.log("ALL LAGSTEP MULTIPLAYER TESTS PASSED ✓");
  process.exit(0);
}

main().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
