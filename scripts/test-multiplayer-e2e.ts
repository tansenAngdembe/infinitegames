/**
 * Comprehensive Live Multi-Client Socket.IO End-to-End Test Suite.
 * Covers ALL Section 4A (Unique Bird Selection) and Section 4B (Multiplayer)
 * requirements against the real compiled persistent Node.js server.
 */

import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { BIRD_IDS, type BirdId } from "../src/lib/multiplayer/birds";
import type {
  ClientToServerEvents,
  MatchFinishedPayload,
  PublicRoomState,
  ServerToClientEvents,
} from "../src/lib/multiplayer/protocol";

type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const TEST_PORT = 4099;
const SERVER_URL = `http://127.0.0.1:${TEST_PORT}`;

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function onceEvent<E extends keyof ServerToClientEvents>(
  socket: TestSocket,
  event: E,
  timeoutMs = 8000
): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler as never);
      reject(new Error(`Timeout waiting for event "${String(event)}"`));
    }, timeoutMs);
    const handler = (payload: Parameters<ServerToClientEvents[E]>[0]) => {
      clearTimeout(timer);
      resolve(payload);
    };
    socket.once(event, handler as never);
  });
}

function waitForRoomCondition(
  socket: TestSocket,
  predicate: (room: PublicRoomState) => boolean,
  timeoutMs = 8000
): Promise<PublicRoomState> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off("room:updated", handler);
      reject(new Error("Timeout waiting for room:updated condition"));
    }, timeoutMs);
    const handler = ({ room }: { room: PublicRoomState }) => {
      if (predicate(room)) {
        clearTimeout(timer);
        socket.off("room:updated", handler);
        resolve(room);
      }
    };
    socket.on("room:updated", handler);
  });
}

async function createClient(): Promise<TestSocket> {
  const socket: TestSocket = io(SERVER_URL, {
    transports: ["websocket"],
    reconnection: false,
    timeout: 5000,
  });
  await new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("Socket connect timeout")), 5000);
    socket.once("connect", () => {
      clearTimeout(t);
      resolve();
    });
    socket.once("connect_error", (err) => {
      clearTimeout(t);
      reject(err);
    });
  });
  return socket;
}

async function waitForHealth(): Promise<void> {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${SERVER_URL}/health`);
      if (res.ok) {
        const json = (await res.json()) as { status: string };
        if (json.status === "ok") return;
      }
    } catch {
      // retry
    }
    await wait(150);
  }
  throw new Error("Server /health did not become ready");
}

function assertAllUniqueBirds(room: PublicRoomState): void {
  const ids = room.players.map((p) => p.birdId);
  assert.equal(
    new Set(ids).size,
    ids.length,
    `Duplicate birds detected in room ${room.roomCode}: ${ids.join(", ")}`
  );
}

async function initPlayer(
  socket: TestSocket,
  nickname: string,
  birdId: BirdId
) {
  const p = onceEvent(socket, "player:initialized");
  socket.emit("player:initialize", { nickname, birdId });
  return p;
}

async function main() {
  const serverProc: ChildProcess = spawn(
    process.execPath,
    ["dist-server/server/src/index.js"],
    {
      env: {
        ...process.env,
        MP_SERVER_PORT: String(TEST_PORT),
        MP_SERVER_HOST: "127.0.0.1",
        ALLOWED_ORIGINS: "*",
        MP_COUNTDOWN_SECONDS: "1",
        MP_MATCHMAKING_PARTIAL_WAIT_MS: "900",
        MP_RECONNECT_GRACE_MS: "1200",
        MP_RECOVERY_INVULN_MS: "250",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  const openSockets: TestSocket[] = [];
  const connect = async () => {
    const s = await createClient();
    openSockets.push(s);
    return s;
  };

  let passedCount = 0;
  const pass = (label: string) => {
    passedCount += 1;
    console.log(`[PASS ${String(passedCount).padStart(2, "0")}] ${label}`);
  };

  try {
    await waitForHealth();
    pass("Server /health endpoint reachable & healthy");

    // =========================================================================
    // SECTION A: UNIQUE BIRD SELECTION TESTS (14 checks)
    // =========================================================================
    const p1 = await connect();
    const p2 = await connect();
    const p3 = await connect();
    const p4 = await connect();
    const p5 = await connect();

    const p1Init = await initPlayer(p1, "  Ālex_1  ", "sunny");
    assert.equal(p1Init.nickname, "Ālex_1");
    assert.equal(p1Init.birdId, "sunny");
    assert.ok(p1Init.sessionToken.length >= 32);

    // Verify all 10 birds can be selected in lobby before room creation
    for (const bid of BIRD_IDS) {
      const profP = onceEvent(p1, "player:profile-updated");
      p1.emit("player:update-profile", { birdId: bid });
      assert.equal((await profP).birdId, bid);
    }
    pass("A0. All 10 birds selectable & nickname sanitization validated");

    // A1: P1 creates private room with Sunny; P2 joins preferring Sunny -> auto-assigned another bird, sees Sunny unavailable
    const createdP = onceEvent(p1, "room:created");
    p1.emit("room:create", { nickname: "Alice", birdId: "sunny" });
    const { room: roomA } = await createdP;
    assert.equal(roomA.birdSelections.sunny?.playerId, p1Init.playerId);
    assert.equal(roomA.birdSelections.sunny?.nickname, "Alice");
    assert.equal(
      JSON.stringify(roomA).includes(p1Init.sessionToken),
      false,
      "Session token must never leak in public room payload"
    );

    const p2Init = await initPlayer(p2, "Bob", "sunny");
    const p2JoinP = onceEvent(p2, "room:player-joined");
    p2.emit("room:join", {
      roomCode: roomA.roomCode,
      nickname: "Bob",
      birdId: "sunny",
    });
    const p2Joined = await p2JoinP;
    assert.equal(p2Joined.reassignedFromBirdId, "sunny");
    assert.notEqual(p2Joined.player.birdId, "sunny");
    assert.equal(p2Joined.room.birdSelections.sunny?.playerId, p1Init.playerId);
    assertAllUniqueBirds(p2Joined.room);
    pass("A1. Player 1 selects Sunny; Player 2 sees Sunny unavailable & gets auto-assigned a free bird on join");

    // A2: Player 2 explicitly tries to select Sunny -> rejected with BIRD_TAKEN
    const birdTakenErrP = onceEvent(p2, "room:error");
    p2.emit("player:update-profile", { birdId: "sunny" });
    const birdTakenErr = await birdTakenErrP;
    assert.equal(birdTakenErr.code, "BIRD_TAKEN");
    assert.ok(birdTakenErr.message.includes("Alice"));
    pass("A2. Player 2 cannot select Sunny (server rejects with BIRD_TAKEN)");

    // A3: Player 2 selects Sky successfully (first switch to mint if auto-assigned sky, then sky)
    if (p2Joined.player.birdId === "sky") {
      const tmpP = onceEvent(p2, "player:profile-updated");
      p2.emit("player:update-profile", { birdId: "mint" });
      await tmpP;
    }
    const p2SkyProfP = onceEvent(p2, "player:profile-updated");
    const p1SeesSkyP = waitForRoomCondition(
      p1,
      (r) => r.birdSelections.sky?.playerId === p2Init.playerId
    );
    p2.emit("player:update-profile", { birdId: "sky" });
    const [p2SkyProf, roomAfterSky] = await Promise.all([p2SkyProfP, p1SeesSkyP]);
    assert.equal(p2SkyProf.birdId, "sky");
    assert.equal(roomAfterSky.birdSelections.sky?.nickname, "Bob");
    pass("A3. Player 2 selects Sky successfully and Player 1 sees live update");

    // A4 & A5: Player 1 changes Sunny -> Ruby; Sunny becomes available again
    const p1RubyP = onceEvent(p1, "player:profile-updated");
    const p2SeesRubyP = waitForRoomCondition(
      p2,
      (r) =>
        r.birdSelections.ruby?.playerId === p1Init.playerId &&
        r.birdSelections.sunny === undefined
    );
    p1.emit("player:update-profile", { birdId: "ruby" });
    await Promise.all([p1RubyP, p2SeesRubyP]);
    pass("A4-A5. Player 1 changes Sunny -> Ruby; Sunny immediately becomes available again");

    // A6: Player 2 can now select Sunny (and Sky becomes free)
    const p2SunnyP = onceEvent(p2, "player:profile-updated");
    const p1SeesP2SunnyP = waitForRoomCondition(
      p1,
      (r) =>
        r.birdSelections.sunny?.playerId === p2Init.playerId &&
        r.birdSelections.sky === undefined
    );
    p2.emit("player:update-profile", { birdId: "sunny" });
    await Promise.all([p2SunnyP, p1SeesP2SunnyP]);
    pass("A6. Player 2 selects newly freed Sunny successfully & releases Sky");

    // A7-A9: Simultaneous duplicate selection race (P2 & P3 request "blaze" in same tick)
    const p3Init = await initPlayer(p3, "Cara", "mint");
    const p3JoinP = onceEvent(p3, "room:player-joined");
    p3.emit("room:join", {
      roomCode: roomA.roomCode,
      nickname: "Cara",
      birdId: "mint",
    });
    await p3JoinP;

    const raceOutcome = (sock: TestSocket) =>
      new Promise<{ ok: boolean; code?: string; birdId?: BirdId }>((resolve) => {
        const onOk = (p: { birdId: BirdId }) => {
          sock.off("room:error", onErr);
          resolve({ ok: true, birdId: p.birdId });
        };
        const onErr = (e: { code: string }) => {
          sock.off("player:profile-updated", onOk);
          resolve({ ok: false, code: e.code });
        };
        sock.once("player:profile-updated", onOk);
        sock.once("room:error", onErr);
      });

    const raceP2 = raceOutcome(p2);
    const raceP3 = raceOutcome(p3);
    p2.emit("player:update-profile", { birdId: "blaze" });
    p3.emit("player:update-profile", { birdId: "blaze" });
    const [res2, res3] = await Promise.all([raceP2, raceP3]);

    const winners = [res2, res3].filter((r) => r.ok);
    const losers = [res2, res3].filter((r) => !r.ok);
    assert.equal(winners.length, 1, "Exactly one player must win simultaneous race");
    assert.equal(losers.length, 1, "Exactly one player must be rejected");
    assert.equal(winners[0].birdId, "blaze");
    assert.equal(losers[0].code, "BIRD_TAKEN");
    pass("A7-A9. Simultaneous bird selection race: exactly 1 succeeds, duplicate rejected (BIRD_TAKEN)");

    // Identify who currently owns blaze vs mint/sunny
    const blazeOwnerSocket = res2.ok ? p2 : p3;
    const blazeOwnerInit = res2.ok ? p2Init : p3Init;
    const otherSocket = res2.ok ? p3 : p2;

    // A10 & A11: Disconnected player retains bird during grace window; reconnect restores it
    const discEvP = onceEvent(p1, "game:player-disconnected");
    blazeOwnerSocket.disconnect();
    const discEv = await discEvP;
    assert.equal(discEv.playerId, blazeOwnerInit.playerId);

    // Other player tries to steal "blaze" during grace period -> MUST BE REJECTED!
    const stealErrP = onceEvent(otherSocket, "room:error");
    otherSocket.emit("player:update-profile", { birdId: "blaze" });
    assert.equal((await stealErrP).code, "BIRD_TAKEN");
    pass("A10. Temporarily disconnected player retains bird reservation during grace period");

    // Reconnect within grace window -> restores exact reserved bird ("blaze")
    const reconnectedSock = await connect();
    const reconInitP = onceEvent(reconnectedSock, "player:initialized");
    const reconBroadcastP = onceEvent(p1, "game:player-reconnected");
    reconnectedSock.emit("player:reconnect", {
      sessionToken: blazeOwnerInit.sessionToken,
    });
    const [reconInit, reconBroadcast] = await Promise.all([
      reconInitP,
      reconBroadcastP,
    ]);
    assert.equal(reconInit.playerId, blazeOwnerInit.playerId);
    assert.equal(reconInit.birdId, "blaze");
    assert.equal(reconInit.activeRoomCode, roomA.roomCode);
    assert.equal(reconBroadcast.playerId, blazeOwnerInit.playerId);
    pass("A11. Reconnection within grace period restores exact reserved bird (blaze)");

    // A12: Permanently disconnected player (past grace window) releases bird so another player can claim it
    const permLeftP = onceEvent(p1, "room:player-left", 5000);
    reconnectedSock.disconnect();
    const permLeft = await permLeftP;
    assert.equal(permLeft.playerId, blazeOwnerInit.playerId);
    assert.equal(permLeft.room?.birdSelections.blaze, undefined);

    const claimFreedP = onceEvent(otherSocket, "player:profile-updated");
    otherSocket.emit("player:update-profile", { birdId: "blaze" });
    assert.equal((await claimFreedP).birdId, "blaze");
    pass("A12. Permanently disconnected player releases bird after grace window; another player claims it");

    // A13: Same bird ("ruby") can be selected simultaneously in TWO DIFFERENT rooms
    const r2Host = await connect();
    await initPlayer(r2Host, "Room2Host", "ruby");
    const room2P = onceEvent(r2Host, "room:created");
    r2Host.emit("room:create", { nickname: "Room2Host", birdId: "ruby" });
    const { room: roomB } = await room2P;
    assert.notEqual(roomB.roomCode, roomA.roomCode);
    assert.equal(roomB.birdSelections.ruby?.nickname, "Room2Host");
    // Cleanup roomB by leaving (also verifies B15 room cleanup when last player leaves!)
    r2Host.emit("room:leave");
    await wait(120);
    const joinCleanedP = onceEvent(p5, "room:error");
    p5.emit("room:join", {
      roomCode: roomB.roomCode,
      nickname: "LateJoiner",
      birdId: "pearl",
    });
    assert.equal((await joinCleanedP).code, "ROOM_NOT_FOUND");
    pass("A13 & B15. Independent rooms can both use Ruby; empty room cleans up immediately on all-leave");

    // A14: Fill roomA to 4 players & verify 5th player rejected with ROOM_FULL
    const p3New = await connect();
    await initPlayer(p3New, "Dave", "frost");
    const daveJoinP = onceEvent(p3New, "room:player-joined");
    p3New.emit("room:join", {
      roomCode: roomA.roomCode,
      nickname: "Dave",
      birdId: "frost",
    });
    await daveJoinP;

    await initPlayer(p4, "Elena", "shadow");
    const elenaJoinP = onceEvent(p4, "room:player-joined");
    p4.emit("room:join", {
      roomCode: roomA.roomCode,
      nickname: "Elena",
      birdId: "shadow",
    });
    const elenaJoined = await elenaJoinP;
    assert.equal(elenaJoined.room.players.length, 4);
    assertAllUniqueBirds(elenaJoined.room);

    const fifthErrP = onceEvent(p5, "room:error");
    p5.emit("room:join", {
      roomCode: roomA.roomCode,
      nickname: "FifthPlayer",
      birdId: "pearl",
    });
    assert.equal((await fifthErrP).code, "ROOM_FULL");
    pass("A14. 4-player room fills cleanly with 4 unique birds; 5th player rejected (ROOM_FULL)");

    // =========================================================================
    // SECTION B: MULTIPLAYER LEVELS, ENVIRONMENTS, FIRE MODE & 3-LIFE TESTS
    // =========================================================================

    // Host updates room to Level 4 + Fire Flame Mode; guest sees live sync; non-host rejected!
    const nonHostErrP = onceEvent(p4, "room:error");
    p4.emit("room:update-settings", { level: 5, gameMode: "fire" });
    assert.equal((await nonHostErrP).code, "NOT_HOST");

    const syncedSettingsP = waitForRoomCondition(
      p4,
      (r) => r.level === 4 && r.gameMode === "fire"
    );
    p1.emit("room:update-settings", { level: 4, gameMode: "fire" });
    const roomBeforeStart = await syncedSettingsP;
    const match1EnvironmentId = roomBeforeStart.environmentId;
    assert.ok(match1EnvironmentId.length > 0);
    pass("B-Settings. Host sets Level 4 + Fire Flame Mode; non-host rejected (NOT_HOST); all players see synchronized settings & shared country environment");

    // B6-B11: Start 4P match, verify countdown, shared obstacles, 3 lives, hit->hit->elim, nicknames & rankings
    const cd4P = onceEvent(p1, "game:countdown");
    const s1P = onceEvent(p1, "game:started");
    const s4P = onceEvent(p4, "game:started");
    p1.emit("room:start");

    assert.equal((await cd4P).secondsLeft, 1);
    const [s1, s4] = await Promise.all([s1P, s4P]);
    assert.equal(s1.matchId, s4.matchId);
    assert.equal(s1.seed, s4.seed);
    assert.equal(s1.initialState.level, 4);
    assert.equal(s1.initialState.gameMode, "fire");
    assert.equal(s1.initialState.environmentId, match1EnvironmentId);
    assert.equal(s4.initialState.environmentId, match1EnvironmentId);
    assert.deepEqual(s1.initialState.obstacles, s4.initialState.obstacles);
    assert.equal(s1.initialState.players.length, 4);
    assert.ok(
      s1.initialState.players.every((pl) => pl.lives === 3 && pl.maxLives === 3),
      "Every player must start with exactly 3 lives"
    );
    assert.equal(
      new Set(s1.initialState.players.map((pl) => pl.birdId)).size,
      4,
      "All 4 players in match must have unique birds"
    );

    // Mid-match profile change AND settings change must both be BLOCKED!
    const lockedErrP = onceEvent(p4, "room:error");
    p4.emit("player:update-profile", { birdId: "coco" });
    assert.equal((await lockedErrP).code, "PROFILE_LOCKED");

    const settingsLockP = onceEvent(p1, "room:error");
    p1.emit("room:update-settings", { level: 1 });
    assert.equal((await settingsLockP).code, "SETTINGS_LOCKED");

    // Track 3-life progression for Elena (p4): must receive 2 hits (3->2, 2->1) BEFORE elimination (1->0)!
    const p4Hits: number[] = [];
    const onHitTracker = (ev: { nickname: string; livesRemaining: number }) => {
      if (ev.nickname === "Elena") {
        p4Hits.push(ev.livesRemaining);
      }
    };
    p4.on("game:player-hit", onHitTracker);

    // B13 & B14: Mid-match disconnect & reconnect within grace period!
    const p4SessionRes = p1Init.sessionToken;
    const midDiscP = onceEvent(p4, "game:player-disconnected");
    p1.disconnect();
    const midDisc = await midDiscP;
    assert.equal(midDisc.playerId, p1Init.playerId);

    const p1MidRecon = await connect();
    const midReconEvP = onceEvent(p4, "game:player-reconnected");
    const midReconSnapP = onceEvent(p1MidRecon, "game:state");
    p1MidRecon.emit("player:reconnect", { sessionToken: p4SessionRes });
    const [midReconEv, midReconSnap] = await Promise.all([
      midReconEvP,
      midReconSnapP,
    ]);
    assert.equal(midReconEv.playerId, p1Init.playerId);
    assert.equal(midReconSnap.players.length, 4);
    assert.equal(
      midReconSnap.environmentId,
      match1EnvironmentId,
      "Environment must NEVER change mid-match"
    );

    // Send validated flap & await natural 3-life match completion
    p4.emit("game:flap", { seq: 1, clientTime: Date.now() });
    const fin4: MatchFinishedPayload = await onceEvent(p4, "match:finished", 12000);
    p4.off("game:player-hit", onHitTracker);

    assert.deepEqual(
      p4Hits,
      [2, 1],
      `Player must lose lives 3->2->1 before elimination (observed: ${p4Hits.join(",")})`
    );
    assert.equal(fin4.leaderboard.length, 4);
    assert.equal(fin4.level, 4);
    assert.equal(fin4.gameMode, "fire");
    assert.equal(fin4.environmentId, match1EnvironmentId);
    assert.ok(fin4.winnerIds.length >= 1);
    pass("B6-B11, B13-B14 & 3-Lives. 4P match locks settings, syncs shared country/level/fire mode, enforces 3->2->1->0 lives with recovery, mid-match reconnect & rankings");

    // Rematch -> waiting MUST pick a new country environment avoiding immediate repetition!
    const rematchRoomP = waitForRoomCondition(p4, (r) => r.status === "waiting");
    p4.emit("match:rematch");
    const afterRematchRoom = await rematchRoomP;
    assert.notEqual(
      afterRematchRoom.environmentId,
      match1EnvironmentId,
      "Rematch must select a new country environment avoiding immediate repeat"
    );
    pass(`B-RematchEnv. Rematch selected fresh country environment (${match1EnvironmentId} -> ${afterRematchRoom.environmentId})`);

    const leftLobbyP = onceEvent(p4, "room:player-left");
    p3New.emit("room:leave");
    const leftLobby = await leftLobbyP;
    assert.equal(leftLobby.room?.players.length, 3);
    assert.equal(leftLobby.room?.birdSelections.frost, undefined);
    pass("B12. Player leaving in lobby cleanly releases their bird and updates room to 3P");

    // Start 3P match (whoever is current host)
    const currentHostId = leftLobby.room!.hostPlayerId;
    const active3 = [
      { id: p1Init.playerId, sock: p1MidRecon },
      { id: otherSocket === p2 ? p2Init.playerId : p3Init.playerId, sock: otherSocket },
      { id: leftLobby.room!.players.find((pl) => pl.nickname === "Elena")!.playerId, sock: p4 },
    ];
    const host3Sock = active3.find((x) => x.id === currentHostId)!.sock;

    const start3P = onceEvent(host3Sock, "game:started");
    host3Sock.emit("room:start");
    const started3 = await start3P;
    assert.equal(started3.initialState.players.length, 3);
    const fin3 = await onceEvent(host3Sock, "match:finished", 12000);
    assert.equal(fin3.leaderboard.length, 3);
    pass("B5. 3-player match starts, synchronizes 3 unique birds, and completes cleanly");

    // B3 & B4: Random matchmaking + cancel + 2P auto-start + Independent Lives & Spectating!
    const m1 = await connect();
    const m2 = await connect();

    const q1P = onceEvent(m1, "matchmaking:searching");
    m1.emit("matchmaking:join", {
      nickname: "QueueAlpha",
      birdId: "violet",
      level: 3,
      gameMode: "classic",
    });
    assert.equal((await q1P).queuedCount, 1);

    m1.emit("matchmaking:cancel");
    await wait(120);

    const q1AgainP = onceEvent(m1, "matchmaking:searching");
    m1.emit("matchmaking:join", {
      nickname: "QueueAlpha",
      birdId: "violet",
      level: 3,
      gameMode: "classic",
    });
    assert.equal((await q1AgainP).queuedCount, 1);

    const matched1P = onceEvent(m1, "matchmaking:matched", 6000);
    const matched2P = onceEvent(m2, "matchmaking:matched", 6000);
    const started2MP = onceEvent(m1, "game:started", 8000);
    m2.emit("matchmaking:join", { nickname: "QueueBeta", birdId: "violet" });

    const [matched1, matched2] = await Promise.all([matched1P, matched2P]);
    assert.equal(matched1.room.roomCode, matched2.room.roomCode);
    assert.equal(matched1.room.level, 3);
    assert.equal(matched1.room.gameMode, "classic");
    assert.equal(matched1.room.environmentId, matched2.room.environmentId);
    assert.equal(matched1.room.players.length, 2);
    assertAllUniqueBirds(matched1.room);

    const started2M = await started2MP;
    assert.equal(started2M.initialState.players.length, 2);

    // Keep QueueAlpha (m1) flying cleanly while QueueBeta (m2) falls to 0 lives -> proves life independence & spectating!
    let m1Seq = 1;
    const flapTimer = setInterval(() => {
      m1.emit("game:flap", { seq: m1Seq++, clientTime: Date.now() });
    }, 340);

    const betaElimP = new Promise<{ nickname: string; finalScore: number }>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timeout waiting for QueueBeta elimination")), 10000);
      const handler = (ev: { nickname: string; finalScore: number }) => {
        if (ev.nickname === "QueueBeta") {
          clearTimeout(timer);
          m2.off("game:player-eliminated", handler);
          resolve(ev);
        }
      };
      m2.on("game:player-eliminated", handler);
    });

    const betaElim = await betaElimP;
    assert.equal(betaElim.nickname, "QueueBeta");

    // Verify eliminated QueueBeta receives live spectator snapshot where QueueAlpha is still alive with lives > 0
    const specSnap = await onceEvent(m2, "game:state", 3000);
    const alphaState = specSnap.players.find((p) => p.nickname === "QueueAlpha");
    const betaState = specSnap.players.find((p) => p.nickname === "QueueBeta");
    assert.ok(alphaState && alphaState.alive && alphaState.lives > 0, "QueueAlpha lives must remain unaffected by QueueBeta hits");
    assert.ok(betaState && !betaState.alive && betaState.lives === 0, "QueueBeta must be eliminated at 0 lives while spectating");

    clearInterval(flapTimer);
    const fin2M = await onceEvent(m1, "match:finished", 12000);
    assert.equal(fin2M.leaderboard.length, 2);
    assert.equal(fin2M.leaderboard[0].nickname, "QueueAlpha", "Longer-surviving QueueAlpha should rank #1");
    pass("B3-B4 & Independent-Lives. Matchmaking cancel, unique birds, independent per-player lives, spectating & final #1 ranking verified");

    console.log(
      `\nALL ${passedCount} MULTIPLAYER & UNIQUE-BIRD E2E TEST GROUPS PASSED!`
    );
  } finally {
    for (const s of openSockets) {
      s.disconnect();
    }
    serverProc.kill("SIGTERM");
    await wait(250);
  }
}

main().catch((err) => {
  console.error("E2E TEST FAILED:", err);
  process.exit(1);
});
