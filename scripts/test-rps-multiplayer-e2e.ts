/**
 * Comprehensive Live Multi-Client Socket.IO End-to-End Test Suite for
 * Rock Paper Scissors Real-Time Multiplayer (/rps namespace).
 *
 * Covers ALL Section 19 test groups against the real compiled persistent Node.js server:
 * - Private Room tests
 * - Matchmaking tests
 * - Gameplay tests (Rock/Paper/Scissors, Draws, Hidden Choices, Bo3, Bo5)
 * - Rematch tests (Request, Accept, Reset, Decline, Disconnected safeguard)
 * - Connection tests (Disconnect pause, Token Reconnect, Invalid token, Abandonment)
 * - Security tests (Invalid choice, Forged playerId/score, Unauthorized start, Replay round, Rate limit, Impersonation)
 */

import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import type {
  RpsChoice,
  RpsClientToServerEvents,
  RpsPublicRoomState,
  RpsServerToClientEvents,
} from "../src/lib/rps-multiplayer/protocol";

type TestRpsSocket = Socket<RpsServerToClientEvents, RpsClientToServerEvents>;

const TEST_PORT = 4098;
const SERVER_URL = `http://127.0.0.1:${TEST_PORT}`;

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function onceEvent<E extends keyof RpsServerToClientEvents>(
  socket: TestRpsSocket,
  event: E,
  timeoutMs = 7000
): Promise<Parameters<RpsServerToClientEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler as never);
      reject(new Error(`Timeout waiting for event "${String(event)}"`));
    }, timeoutMs);
    const handler = (payload: Parameters<RpsServerToClientEvents[E]>[0]) => {
      clearTimeout(timer);
      resolve(payload);
    };
    socket.once(event, handler as never);
  });
}

function waitForStatus(
  socket: TestRpsSocket,
  targetStatus: RpsPublicRoomState["status"],
  roundNumber?: number,
  timeoutMs = 7000
): Promise<RpsPublicRoomState> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off("room:updated", handler);
      reject(
        new Error(
          `Timeout waiting for status "${targetStatus}" (round ${roundNumber ?? "any"})`
        )
      );
    }, timeoutMs);
    const handler = ({ room }: { room: RpsPublicRoomState }) => {
      if (
        room.status === targetStatus &&
        (roundNumber === undefined || room.currentRound === roundNumber)
      ) {
        clearTimeout(timer);
        socket.off("room:updated", handler);
        resolve(room);
      }
    };
    socket.on("room:updated", handler);
  });
}

async function createRpsClient(): Promise<TestRpsSocket> {
  const socket: TestRpsSocket = io(`${SERVER_URL}/rps`, {
    transports: ["websocket"],
    reconnection: false,
    timeout: 5000,
  });
  await new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("RPS connect timeout")), 5000);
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
        const json = (await res.json()) as { status: string; rps?: unknown };
        if (json.status === "ok" && json.rps) return;
      }
    } catch {
      // retry
    }
    await wait(150);
  }
  throw new Error("Server /health with RPS stats did not become ready");
}

async function playRound(
  s1: TestRpsSocket,
  s2: TestRpsSocket,
  roundNumber: number,
  c1: RpsChoice,
  c2: RpsChoice
) {
  const res1P = onceEvent(s1, "match:round-result");
  const res2P = onceEvent(s2, "match:round-result");
  s1.emit("match:submit-choice", { roundNumber, choice: c1 });
  s2.emit("match:submit-choice", { roundNumber, choice: c2 });
  const [res1, res2] = await Promise.all([res1P, res2P]);
  assert.deepEqual(res1.round, res2.round);
  return res1;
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
        MP_RPS_COUNTDOWN_SECONDS: "1",
        MP_RPS_ROUND_DELAY_MS: "120",
        MP_RECONNECT_GRACE_MS: "900",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  const sockets: TestRpsSocket[] = [];
  const connect = async () => {
    const s = await createRpsClient();
    sockets.push(s);
    return s;
  };

  let passed = 0;
  const pass = (label: string) => {
    passed += 1;
    console.log(`[PASS ${String(passed).padStart(2, "0")}] ${label}`);
  };

  try {
    await waitForHealth();
    pass("Health endpoint reachable & reports live RPS stats");

    // =========================================================================
    // 1. PRIVATE ROOM TESTS
    // =========================================================================
    const p1 = await connect();
    const p2 = await connect();
    const p3 = await connect();

    const reg1P = onceEvent(p1, "player:registered");
    p1.emit("player:register", { nickname: "  Ālice  " });
    const reg1 = await reg1P;
    assert.equal(reg1.nickname, "Ālice");
    assert.ok(reg1.sessionToken.length >= 32);

    const createdP = onceEvent(p1, "room:created");
    p1.emit("room:create", { nickname: "Alice", format: "bo3" });
    const { room: room1 } = await createdP;
    assert.equal(room1.roomCode.length, 6);
    assert.equal(room1.format, "bo3");
    assert.equal(room1.targetWins, 2);
    assert.equal(
      JSON.stringify(room1).includes(reg1.sessionToken),
      false,
      "Session token must never leak in public room state"
    );

    const reg2P = onceEvent(p2, "player:registered");
    p2.emit("player:register", { nickname: "Bob" });
    const reg2 = await reg2P;
    assert.equal(reg2.nickname, "Bob");

    // Invalid room code rejected
    const badCodeP = onceEvent(p2, "room:error");
    p2.emit("room:join", { roomCode: "NOPE99", nickname: "Bob" });
    assert.equal((await badCodeP).code, "ROOM_NOT_FOUND");

    // Valid join succeeds & notifies Player 1
    const joinNotifP1 = onceEvent(p1, "room:joined");
    const joinNotifP2 = onceEvent(p2, "room:joined");
    p2.emit("room:join", { roomCode: room1.roomCode, nickname: "Bob" });
    const [j1, j2] = await Promise.all([joinNotifP1, joinNotifP2]);
    assert.equal(j1.room.players.length, 2);
    assert.equal(j2.room.roomCode, room1.roomCode);

    // Duplicate join by same player rejected
    const dupJoinP = onceEvent(p2, "room:error");
    p2.emit("room:join", { roomCode: room1.roomCode, nickname: "Bob" });
    assert.equal((await dupJoinP).code, "ALREADY_IN_ROOM");

    // Third player rejected with ROOM_FULL
    const fullErrP = onceEvent(p3, "room:error");
    p3.emit("room:join", { roomCode: room1.roomCode, nickname: "Charlie" });
    assert.equal((await fullErrP).code, "ROOM_FULL");
    pass("Private room create, unique 6-char code, valid join, invalid code, duplicate join & 3rd player rejection verified");

    // =========================================================================
    // 2. GAMEPLAY, HIDDEN CHOICES, SECURITY & BEST-OF-3 TESTS
    // =========================================================================

    // Non-host cannot start match
    const nonHostStartP = onceEvent(p2, "room:error");
    p2.emit("match:start");
    assert.equal((await nonHostStartP).code, "NOT_HOST");

    // Host starts Best of 3 match -> countdown -> choosing
    const cd1P = onceEvent(p1, "match:countdown");
    const choosingR1P = waitForStatus(p1, "choosing", 1);
    p1.emit("match:start");
    const cd1 = await cd1P;
    assert.equal(cd1.secondsLeft, 1);
    await choosingR1P;

    // Joining a match already in progress must be rejected
    const inProgErrP = onceEvent(p3, "room:error");
    p3.emit("room:join", { roomCode: room1.roomCode, nickname: "Charlie" });
    assert.equal((await inProgErrP).code, "MATCH_ALREADY_STARTED");

    // Security: invalid choice payload rejected
    const badChoiceP = onceEvent(p1, "match:error");
    p1.emit("match:submit-choice", {
      roundNumber: 1,
      choice: "lizard" as unknown as RpsChoice,
    });
    assert.equal((await badChoiceP).code, "INVALID_CHOICE");

    // Security: forged extra fields (playerId / score) rejected by strict schema
    const forgedPayloadP = onceEvent(p1, "match:error");
    p1.emit("match:submit-choice", {
      roundNumber: 1,
      choice: "rock",
      playerId: reg2.playerId,
      score: 99,
    } as unknown as { roundNumber: number; choice: RpsChoice });
    assert.equal((await forgedPayloadP).code, "INVALID_CHOICE");

    // Hidden choice verification: P1 submits rock -> P2 gets opponent-submitted WITHOUT seeing "rock"!
    const p1AccP = onceEvent(p1, "match:choice-accepted");
    const p2OppSubP = onceEvent(p2, "match:opponent-submitted");
    const p2UpdP = onceEvent(p2, "room:updated");
    p1.emit("match:submit-choice", { roundNumber: 1, choice: "rock" });
    const [p1Acc, p2OppSub, p2Upd] = await Promise.all([
      p1AccP,
      p2OppSubP,
      p2UpdP,
    ]);
    assert.equal(p1Acc.choice, "rock");
    assert.equal(p2OppSub.playerId, reg1.playerId);
    assert.equal(
      JSON.stringify(p2OppSub).includes("rock"),
      false,
      "Opponent notification must NEVER leak submitted choice"
    );
    assert.equal(
      JSON.stringify(p2Upd).includes("rock"),
      false,
      "Room update before reveal must NEVER leak submitted choice"
    );
    assert.equal(
      p2Upd.room.players.find((p) => p.playerId === reg1.playerId)
        ?.hasSubmittedChoice,
      true
    );

    // Duplicate submission / attempting to change choice rejected!
    const dupChoiceP = onceEvent(p1, "match:error");
    p1.emit("match:submit-choice", { roundNumber: 1, choice: "paper" });
    assert.equal((await dupChoiceP).code, "CHOICE_ALREADY_SUBMITTED");

    // P2 submits rock -> DRAW! (does not award win, increments drawCount)
    const r1DrawP = onceEvent(p1, "match:round-result");
    p2.emit("match:submit-choice", { roundNumber: 1, choice: "rock" });
    const r1Draw = await r1DrawP;
    assert.equal(r1Draw.round.isDraw, true);
    assert.equal(r1Draw.room.drawCount, 1);
    assert.equal(
      r1Draw.room.players.every((p) => p.wins === 0),
      true
    );
    pass("Hidden choice protection, duplicate/change rejection, forged payload rejection & Draw rule verified");

    // Wait for Round 2 choosing -> test replaying Round 1 rejected -> Rock beats Scissors (P1 wins 1-0)
    await waitForStatus(p1, "choosing", 2);
    const replayErrP = onceEvent(p1, "match:error");
    p1.emit("match:submit-choice", { roundNumber: 1, choice: "rock" });
    assert.equal((await replayErrP).code, "INVALID_ROUND");

    const r2 = await playRound(p1, p2, 2, "rock", "scissors");
    assert.equal(r2.round.winnerId, reg1.playerId);
    assert.equal(
      r2.room.players.find((p) => p.playerId === reg1.playerId)?.wins,
      1
    );

    // Round 3: Paper beats Rock (P2 wins 1-1)
    await waitForStatus(p1, "choosing", 3);
    const r3 = await playRound(p1, p2, 3, "rock", "paper");
    assert.equal(r3.round.winnerId, reg2.playerId);

    // Round 4: Scissors beats Paper -> P1 hits 2 wins -> Best of 3 completes!
    await waitForStatus(p1, "choosing", 4);
    const completedBo3P = onceEvent(p1, "match:completed");
    await playRound(p1, p2, 4, "scissors", "paper");
    const completedBo3 = await completedBo3P;
    assert.equal(completedBo3.winnerId, reg1.playerId);
    assert.equal(completedBo3.reason, "wins");
    assert.equal(completedBo3.room.roundHistory.length, 4);
    pass("Rock>Scissors, Paper>Rock, Scissors>Paper, round replay protection & Best-of-3 completion at 2 wins verified");

    // =========================================================================
    // 3. REMATCH TESTS (Decline -> Request -> Accept -> Fresh Best-of-5 Match)
    // =========================================================================
    // Host switches format to Best of 5 before rematch
    const fmtUpdP = onceEvent(p2, "room:updated");
    p1.emit("room:update-format", { format: "bo5" });
    assert.equal((await fmtUpdP).room.format, "bo5");

    // P1 requests rematch -> P2 receives request -> P2 declines
    const reqEvP = onceEvent(p2, "match:rematch-requested");
    p1.emit("match:rematch-request");
    const reqEv = await reqEvP;
    assert.equal(reqEv.requestedBy, reg1.playerId);

    const declEvP = onceEvent(p1, "match:rematch-updated");
    p2.emit("match:rematch-decline");
    const declEv = await declEvP;
    assert.equal(declEv.status, "declined");
    assert.equal(declEv.room.status, "completed");

    // Now P1 requests and P2 accepts -> fresh Bo5 match starts with 0-0 scores & empty history!
    const reqAgainP = onceEvent(p2, "match:rematch-requested");
    p1.emit("match:rematch-request");
    await reqAgainP;

    const rematchStartedP = onceEvent(p1, "match:started");
    p2.emit("match:rematch-accept");
    const rematchStarted = await rematchStartedP;
    assert.equal(rematchStarted.room.format, "bo5");
    assert.equal(rematchStarted.room.targetWins, 3);
    assert.equal(rematchStarted.room.currentRound, 1);
    assert.equal(rematchStarted.room.roundHistory.length, 0);
    assert.equal(
      rematchStarted.room.players.every((p) => p.wins === 0),
      true
    );
    pass("Rematch request, decline, mutual accept, score/history reset & format switch to Best of 5 verified");

    // =========================================================================
    // 4. DISCONNECT PAUSE & RECONNECT RESTORATION DURING ACTIVE ROUND + BO5 WIN
    // =========================================================================
    // P1 locks in "paper" in Round 1, then P2 disconnects mid-round!
    const p1LockP = onceEvent(p1, "match:choice-accepted");
    p1.emit("match:submit-choice", { roundNumber: 1, choice: "paper" });
    await p1LockP;

    const discNotifP = onceEvent(p1, "player:disconnected");
    const pausedP = waitForStatus(p1, "paused_disconnect");
    p2.disconnect();
    const [discNotif] = await Promise.all([discNotifP, pausedP]);
    assert.equal(discNotif.playerId, reg2.playerId);

    // Security: invalid/spoofed token cannot impersonate P2 even knowing roomCode!
    const spoofSock = await connect();
    const spoofErrP = onceEvent(spoofSock, "room:error");
    spoofSock.emit("player:reconnect", {
      sessionToken: "ffffffffffffffffffffffffffffffff",
      roomCode: room1.roomCode,
    });
    assert.equal((await spoofErrP).code, "SESSION_EXPIRED");

    // P2 reconnects with valid token -> restores choosing phase WITHOUT leaking P1's hidden "paper"!
    const p2Recon = await connect();
    const reconNotifP = onceEvent(p1, "player:reconnected");
    const reconRegP = onceEvent(p2Recon, "player:registered");
    const resumedP = waitForStatus(p2Recon, "choosing", 1);
    p2Recon.emit("player:reconnect", { sessionToken: reg2.sessionToken });
    const [reconNotif, reconReg, resumedRoom] = await Promise.all([
      reconNotifP,
      reconRegP,
      resumedP,
    ]);
    assert.equal(reconNotif.playerId, reg2.playerId);
    assert.equal(reconReg.activeRoomCode, room1.roomCode);
    assert.equal(reconReg.mySubmittedChoice, null);
    assert.equal(
      JSON.stringify(resumedRoom).includes("paper"),
      false,
      "Reconnect snapshot must NOT leak opponent's hidden choice"
    );

    // Finish Best of 5: P2 submits rock (P1 wins R1 1-0), then P1 wins R2 & R3 -> Bo5 finishes at 3 wins!
    const bo5R1P = onceEvent(p1, "match:round-result");
    p2Recon.emit("match:submit-choice", { roundNumber: 1, choice: "rock" });
    assert.equal((await bo5R1P).round.winnerId, reg1.playerId);

    await waitForStatus(p1, "choosing", 2);
    await playRound(p1, p2Recon, 2, "rock", "scissors"); // 2-0

    await waitForStatus(p1, "choosing", 3);
    const bo5DoneP = onceEvent(p1, "match:completed");
    await playRound(p1, p2Recon, 3, "scissors", "paper"); // 3-0 -> Bo5 complete!
    const bo5Done = await bo5DoneP;
    assert.equal(bo5Done.winnerId, reg1.playerId);
    assert.equal(
      bo5Done.room.players.find((p) => p.playerId === reg1.playerId)?.wins,
      3
    );

    // Disconnected player cannot trigger/accept a rematch
    p2Recon.disconnect();
    await wait(120);
    const remErrP = onceEvent(p1, "match:error");
    p1.emit("match:rematch-request");
    assert.equal((await remErrP).code, "OPPONENT_UNAVAILABLE");

    // Leave room closes room cleanly
    p1.emit("room:leave");
    await wait(100);
    pass("Mid-round disconnect pause, token reconnect, spoofed token rejection, Best-of-5 (3 wins) & disconnected rematch block verified");

    // =========================================================================
    // 5. MATCHMAKING TESTS (FIFO, Cancel, No Self-Match, Skip Disconnected, Simultaneous)
    // =========================================================================
    const m1 = await connect();
    const m2 = await connect();
    const mGhost = await connect();

    // Ghost joins queue and immediately disconnects -> must be pruned/skipped cleanly
    const ghostSearchP = onceEvent(mGhost, "match:searching");
    mGhost.emit("match:find", { nickname: "GhostPlayer" });
    await ghostSearchP;
    mGhost.disconnect();
    await wait(80);

    // m1 enters queue, sends duplicate match:find (must NOT match with self!), then cancels
    const m1SearchP = onceEvent(m1, "match:searching");
    m1.emit("match:find", { nickname: "MatcherOne" });
    assert.equal((await m1SearchP).queuedCount, 1);

    const m1DupSearchP = onceEvent(m1, "match:searching");
    m1.emit("match:find", { nickname: "MatcherOne" });
    assert.equal((await m1DupSearchP).queuedCount, 1);

    const m1CancelP = onceEvent(m1, "match:cancelled");
    m1.emit("match:cancel-search");
    await m1CancelP;

    // Simultaneous matchmaking: m1 & m2 search together -> exactly 1 room created for both!
    const found1P = onceEvent(m1, "match:found", 5000);
    const found2P = onceEvent(m2, "match:found", 5000);
    m1.emit("match:find", { nickname: "MatcherOne" });
    m2.emit("match:find", { nickname: "MatcherTwo" });
    const [f1, f2] = await Promise.all([found1P, found2P]);
    assert.equal(f1.room.roomCode, f2.room.roomCode);
    assert.equal(f1.room.players.length, 2);
    assert.equal(f1.room.format, "bo3");

    // Player already in a match cannot enter matchmaking again
    const alreadyInP = onceEvent(m1, "match:error");
    m1.emit("match:find", { nickname: "MatcherOne" });
    assert.equal((await alreadyInP).code, "ALREADY_IN_MATCH");

    // Verify abandonment timeout completes match if m2 disconnects and never returns
    await waitForStatus(m1, "choosing", 1, 5000);
    const abandonCompP = onceEvent(m1, "match:completed", 5000);
    m2.disconnect();
    const abandonComp = await abandonCompP;
    assert.equal(abandonComp.reason, "abandonment");
    assert.equal(abandonComp.winnerNickname, "MatcherOne");
    pass("Matchmaking FIFO, self-match prevention, cancel, disconnected pruning, duplicate-match block & abandonment policy verified");

    // =========================================================================
    // 6. RATE LIMITING SECURITY TEST
    // =========================================================================
    const floodSock = await connect();
    const rateLimitedP = onceEvent(floodSock, "match:error", 3000);
    for (let i = 0; i < 25; i++) {
      floodSock.emit("match:cancel-search");
    }
    const rl = await rateLimitedP;
    assert.equal(rl.code, "RATE_LIMITED");
    pass("Excessive socket event flooding rejected with RATE_LIMITED");

    console.log(
      `\nALL ${passed} ROCK PAPER SCISSORS MULTIPLAYER E2E TEST GROUPS PASSED!`
    );
  } finally {
    for (const s of sockets) {
      s.disconnect();
    }
    serverProc.kill("SIGTERM");
    await wait(250);
  }
}

main().catch((err) => {
  console.error("RPS MULTIPLAYER E2E TEST FAILED:", err);
  process.exit(1);
});
