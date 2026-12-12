/**
 * Comprehensive Automated Unit + Live Multi-Client Socket.IO E2E Test Suite
 * for Tic Tac Toe Real-Time Multiplayer (/ttt namespace).
 *
 * Covers ALL Section 20 test groups:
 * - Generic N×N Engine Unit Tests (3×3, 4×4, 5×5: horizontal, vertical, main diag, reverse diag, draw)
 * - Private Room tests
 * - Matchmaking tests
 * - Gameplay tests (turns, invalid moves, 3×3 / 4×4 / 5×5, Single / Bo3 / Bo5, draws)
 * - Rematch tests (request, decline, mutual accept, reset, alternating X/O starter, unanswered safeguard)
 * - Reconnection tests (disconnect pause, valid token restore, invalid token rejection, abandonment timeout)
 * - Security tests (forged playerId/board/score, unauthorized access, invalid cell, replay round, rate limiting)
 */

import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { TicTacToeEngine } from "../server/src/ttt/TicTacToeEngine";
import type {
  TttBoardSize,
  TttCell,
  TttClientToServerEvents,
  TttPublicRoomState,
  TttServerToClientEvents,
} from "../src/lib/ttt-multiplayer/protocol";

type TestTttSocket = Socket<TttServerToClientEvents, TttClientToServerEvents>;

const TEST_PORT = 4097;
const SERVER_URL = `http://127.0.0.1:${TEST_PORT}`;

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function onceEvent<E extends keyof TttServerToClientEvents>(
  socket: TestTttSocket,
  event: E,
  timeoutMs = 7000
): Promise<Parameters<TttServerToClientEvents[E]>[0]> {
  const callerStack = new Error().stack;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler as never);
      const err = new Error(`Timeout waiting for event "${String(event)}"`);
      if (callerStack) err.stack = `${err.message}\n${callerStack}`;
      reject(err);
    }, timeoutMs);
    const handler = (payload: Parameters<TttServerToClientEvents[E]>[0]) => {
      clearTimeout(timer);
      resolve(payload);
    };
    socket.once(event, handler as never);
  });
}

function waitForRoom(
  socket: TestTttSocket,
  predicate: (room: TttPublicRoomState) => boolean,
  timeoutMs = 7000
): Promise<TttPublicRoomState> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off("room:updated", handler);
      reject(new Error("Timeout waiting for room:updated condition"));
    }, timeoutMs);
    const handler = ({ room }: { room: TttPublicRoomState }) => {
      if (predicate(room)) {
        clearTimeout(timer);
        socket.off("room:updated", handler);
        resolve(room);
      }
    };
    socket.on("room:updated", handler);
  });
}

async function createTttClient(): Promise<TestTttSocket> {
  const socket: TestTttSocket = io(`${SERVER_URL}/ttt`, {
    transports: ["websocket"],
    reconnection: false,
    timeout: 5000,
  });
  await new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("TTT connect timeout")), 5000);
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
        const json = (await res.json()) as { status: string; ttt?: unknown };
        if (json.status === "ok" && json.ttt) return;
      }
    } catch {
      // retry
    }
    await wait(150);
  }
  throw new Error("Server /health with TTT stats did not become ready");
}

function runEngineUnitTests(): void {
  const engine = new TicTacToeEngine();

  for (const size of [3, 4, 5] as TttBoardSize[]) {
    // 1. Horizontal win (middle row)
    const hBoard = engine.createEmptyBoard(size);
    const midRow = Math.floor(size / 2);
    for (let c = 0; c < size; c++) hBoard[midRow * size + c] = "X";
    const hEval = engine.evaluateBoard(hBoard, size);
    assert.equal(hEval.winner, "X", `Horizontal win failed for ${size}x${size}`);
    assert.equal(hEval.winningCells.length, size);

    // 2. Vertical win (last col)
    const vBoard = engine.createEmptyBoard(size);
    for (let r = 0; r < size; r++) vBoard[r * size + (size - 1)] = "O";
    const vEval = engine.evaluateBoard(vBoard, size);
    assert.equal(vEval.winner, "O", `Vertical win failed for ${size}x${size}`);
    assert.equal(vEval.winningCells.length, size);

    // 3. Main diagonal win
    const d1Board = engine.createEmptyBoard(size);
    for (let i = 0; i < size; i++) d1Board[i * size + i] = "X";
    const d1Eval = engine.evaluateBoard(d1Board, size);
    assert.equal(d1Eval.winner, "X", `Main diagonal win failed for ${size}x${size}`);
    assert.equal(d1Eval.winningCells.length, size);

    // 4. Reverse diagonal win
    const d2Board = engine.createEmptyBoard(size);
    for (let i = 0; i < size; i++) d2Board[i * size + (size - 1 - i)] = "O";
    const d2Eval = engine.evaluateBoard(d2Board, size);
    assert.equal(
      d2Eval.winner,
      "O",
      `Reverse diagonal win failed for ${size}x${size}`
    );
    assert.equal(d2Eval.winningCells.length, size);
  }

  // 5. Draw board (3x3)
  const draw3: TttCell[] = ["X", "O", "X", "X", "O", "O", "O", "X", "X"];
  const drawEval = engine.evaluateBoard(draw3, 3);
  assert.equal(drawEval.winner, "draw");
  assert.deepEqual(drawEval.winningCells, []);
}

async function playStep(
  mover: TestTttSocket,
  watcher: TestTttSocket,
  roundId: string,
  cellIndex: number,
  expectedMoveSeq: number
) {
  const targetSeq = expectedMoveSeq + 1;
  return new Promise<
    Parameters<TttServerToClientEvents["match:board-updated"]>[0]
  >((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(
        new Error(
          `Timeout waiting for match:board-updated (cell=${cellIndex}, targetSeq=${targetSeq})`
        )
      );
    }, 7000);

    const onBoard = (
      payload: Parameters<TttServerToClientEvents["match:board-updated"]>[0]
    ) => {
      if (payload.roundId === roundId && payload.moveSeq === targetSeq) {
        cleanup();
        resolve(payload);
      }
    };

    const onError = (err: { code: string; message: string }) => {
      cleanup();
      reject(
        new Error(
          `Unexpected match:error on playStep(cell=${cellIndex}, seq=${expectedMoveSeq}): ${err.code} - ${err.message}`
        )
      );
    };

    const cleanup = () => {
      clearTimeout(timer);
      watcher.off("match:board-updated", onBoard);
      mover.off("match:error", onError);
    };

    watcher.on("match:board-updated", onBoard);
    mover.on("match:error", onError);
    mover.emit("match:make-move", { roundId, cellIndex, expectedMoveSeq });
  });
}

async function main() {
  let passed = 0;
  const pass = (label: string) => {
    passed += 1;
    console.log(`[PASS ${String(passed).padStart(2, "0")}] ${label}`);
  };

  // =========================================================================
  // 1. ENGINE UNIT TESTS (3×3, 4×4, 5×5)
  // =========================================================================
  runEngineUnitTests();
  pass("Generic TicTacToeEngine verified for 3×3, 4×4, and 5×5 (horizontal, vertical, main diag, reverse diag & draw)");

  const serverProc: ChildProcess = spawn(
    process.execPath,
    ["dist-server/server/src/index.js"],
    {
      env: {
        ...process.env,
        MP_SERVER_PORT: String(TEST_PORT),
        MP_SERVER_HOST: "127.0.0.1",
        ALLOWED_ORIGINS: "*",
        MP_TTT_COUNTDOWN_SECONDS: "1",
        MP_TTT_ROUND_DELAY_MS: "120",
        MP_RECONNECT_GRACE_MS: "900",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  const sockets: TestTttSocket[] = [];
  const connect = async () => {
    const s = await createTttClient();
    sockets.push(s);
    return s;
  };

  try {
    await waitForHealth();
    pass("Server /health reachable & reports live TTT stats");

    // =========================================================================
    // 2. PRIVATE ROOM TESTS
    // =========================================================================
    const p1 = await connect();
    const p2 = await connect();
    const p3 = await connect();

    const reg1P = onceEvent(p1, "player:registered");
    p1.emit("player:register", { nickname: "  Ālice  " });
    const reg1 = await reg1P;
    assert.equal(reg1.nickname, "Ālice");
    assert.ok(reg1.sessionToken.length >= 32);

    const reg2P = onceEvent(p2, "player:registered");
    p2.emit("player:register", { nickname: "Bob" });
    const reg2 = await reg2P;

    const createdP = onceEvent(p1, "room:created");
    p1.emit("room:create", { nickname: "Alice", boardSize: 3, format: "bo3" });
    const { room: room1 } = await createdP;
    assert.equal(room1.roomCode.length, 6);
    assert.equal(room1.boardSize, 3);
    assert.equal(room1.format, "bo3");
    assert.equal(room1.players[0].symbol, "X");
    assert.equal(
      JSON.stringify(room1).includes(reg1.sessionToken),
      false,
      "Session token must never leak in public room state"
    );

    // Invalid code rejected
    const badCodeP = onceEvent(p2, "room:error");
    p2.emit("room:join", { roomCode: "BAD999", nickname: "Bob" });
    assert.equal((await badCodeP).code, "ROOM_NOT_FOUND");

    // Valid join -> assigned Player O
    const j1P = onceEvent(p1, "room:joined");
    const j2P = onceEvent(p2, "room:joined");
    p2.emit("room:join", { roomCode: room1.roomCode, nickname: "Bob" });
    const [j1, j2] = await Promise.all([j1P, j2P]);
    assert.equal(j1.room.players.length, 2);
    assert.equal(
      j2.room.players.find((p) => p.playerId === reg2.playerId)?.symbol,
      "O"
    );

    // Duplicate join & 3rd player rejected
    const dupJoinP = onceEvent(p2, "room:error");
    p2.emit("room:join", { roomCode: room1.roomCode, nickname: "Bob" });
    assert.equal((await dupJoinP).code, "ALREADY_IN_ROOM");

    const thirdP = onceEvent(p3, "room:error");
    p3.emit("room:join", { roomCode: room1.roomCode, nickname: "Charlie" });
    assert.equal((await thirdP).code, "ROOM_FULL");
    pass("Private room create, unique 6-char code, X/O assignment, invalid code, duplicate join & 3rd player rejection verified");

    // =========================================================================
    // 3. GAMEPLAY, SECURITY, TURN ORDER, DRAW & BEST-OF-3 TESTS
    // =========================================================================
    const nonHostP = onceEvent(p2, "room:error");
    p2.emit("match:start");
    assert.equal((await nonHostP).code, "NOT_HOST");

    const playingR1P = waitForRoom(p1, (r) => r.status === "playing" && r.currentRound === 1);
    p1.emit("match:start");
    const r1Room = await playingR1P;
    const r1Id = r1Room.roundId!;
    assert.equal(r1Room.currentTurnSymbol, "X");

    // Joining an active match rejected
    const activeJoinP = onceEvent(p3, "room:error");
    p3.emit("room:join", { roomCode: room1.roomCode, nickname: "Charlie" });
    assert.equal((await activeJoinP).code, "MATCH_ALREADY_STARTED");

    // Wrong player (O) cannot move first!
    const wrongTurnP = onceEvent(p2, "match:error");
    p2.emit("match:make-move", { roundId: r1Id, cellIndex: 0, expectedMoveSeq: 0 });
    assert.equal((await wrongTurnP).code, "NOT_YOUR_TURN");

    // Security: forged extra fields (playerId, board, score) rejected by Zod .strict()
    const forgedP = onceEvent(p1, "match:error");
    p1.emit("match:make-move", {
      roundId: r1Id,
      cellIndex: 0,
      expectedMoveSeq: 0,
      playerId: reg2.playerId,
      board: ["X", "X", "X"],
      score: 99,
    } as unknown as { roundId: string; cellIndex: number; expectedMoveSeq: number });
    assert.equal((await forgedP).code, "INVALID_MOVE");

    // Security: out-of-bounds cell index rejected on 3x3
    const oobP = onceEvent(p1, "match:error");
    p1.emit("match:make-move", { roundId: r1Id, cellIndex: 12, expectedMoveSeq: 0 });
    assert.equal((await oobP).code, "INVALID_CELL");

    // Play Round 1 to a DRAW (X:0, O:1, X:2, O:4, X:3, O:5, X:7, O:6, X:8)
    await playStep(p1, p2, r1Id, 0, 0);

    // Duplicate/stale moveSeq & occupied cell rejected
    const staleP = onceEvent(p2, "match:error");
    p2.emit("match:make-move", { roundId: r1Id, cellIndex: 1, expectedMoveSeq: 0 });
    assert.equal((await staleP).code, "STALE_MOVE_SEQ");

    const occP = onceEvent(p2, "match:error");
    p2.emit("match:make-move", { roundId: r1Id, cellIndex: 0, expectedMoveSeq: 1 });
    assert.equal((await occP).code, "CELL_OCCUPIED");

    await playStep(p2, p1, r1Id, 1, 1);
    await playStep(p1, p2, r1Id, 2, 2);
    await playStep(p2, p1, r1Id, 4, 3);
    await playStep(p1, p2, r1Id, 3, 4);
    await playStep(p2, p1, r1Id, 5, 5);
    await playStep(p1, p2, r1Id, 7, 6);
    await playStep(p2, p1, r1Id, 6, 7);

    const drawResP = onceEvent(p1, "match:round-result");
    p1.emit("match:make-move", { roundId: r1Id, cellIndex: 8, expectedMoveSeq: 8 });
    const drawRes = await drawResP;
    assert.equal(drawRes.round.isDraw, true);
    assert.equal(drawRes.room.drawCount, 1);
    assert.equal(drawRes.room.players.every((p) => p.wins === 0), true);
    pass("Turn order, wrong-turn, occupied-cell, stale-seq, forged-payload rejection & 3×3 Draw verified");

    // Round 2: Replaying Round 1 roundId rejected; X wins diagonally (0,4,8) -> score 1-0
    const r2Room = await waitForRoom(p1, (r) => r.status === "playing" && r.currentRound === 2);
    const r2Id = r2Room.roundId!;

    const replayRoundP = onceEvent(p1, "match:error");
    p1.emit("match:make-move", { roundId: r1Id, cellIndex: 0, expectedMoveSeq: 0 });
    assert.equal((await replayRoundP).code, "INVALID_ROUND");

    await playStep(p1, p2, r2Id, 0, 0);
    await playStep(p2, p1, r2Id, 1, 1);
    await playStep(p1, p2, r2Id, 4, 2);
    await playStep(p2, p1, r2Id, 2, 3);
    const r2WinP = onceEvent(p1, "match:round-result");
    p1.emit("match:make-move", { roundId: r2Id, cellIndex: 8, expectedMoveSeq: 4 });
    const r2Win = await r2WinP;
    assert.equal(r2Win.round.winnerId, reg1.playerId);
    assert.deepEqual(r2Win.round.winningCells, [0, 4, 8]);

    // Round 3: X wins horizontally (0,1,2) -> Best of 3 finishes at 2 wins!
    const r3Room = await waitForRoom(p1, (r) => r.status === "playing" && r.currentRound === 3);
    const r3Id = r3Room.roundId!;
    await playStep(p1, p2, r3Id, 0, 0);
    await playStep(p2, p1, r3Id, 3, 1);
    await playStep(p1, p2, r3Id, 1, 2);
    await playStep(p2, p1, r3Id, 4, 3);

    const compBo3P = onceEvent(p1, "match:completed");
    p1.emit("match:make-move", { roundId: r3Id, cellIndex: 2, expectedMoveSeq: 4 });
    const compBo3 = await compBo3P;
    assert.equal(compBo3.winnerId, reg1.playerId);
    assert.equal(compBo3.reason, "wins");

    // Move after completion rejected!
    const postCompP = onceEvent(p1, "match:error");
    p1.emit("match:make-move", { roundId: r3Id, cellIndex: 5, expectedMoveSeq: 5 });
    assert.equal((await postCompP).code, "MATCH_NOT_ACTIVE");
    pass("Replay round rejection, Best-of-3 completion at 2 wins & post-completion move rejection verified");

    // =========================================================================
    // 4. REMATCH (DECLINE -> REQUEST -> ACCEPT + ALTERNATING STARTER + 4×4 SINGLE)
    // =========================================================================
    // Host switches to 4×4 Single Round before rematch
    const upd4x4P = waitForRoom(
      p2,
      (r) => r.boardSize === 4 && r.format === "single"
    );
    p1.emit("room:update-settings", { boardSize: 4, format: "single" });
    const upd4x4 = await upd4x4P;
    assert.equal(upd4x4.boardSize, 4);
    assert.equal(upd4x4.format, "single");

    // Request -> unanswered does NOT auto-start -> Decline
    const reqP = onceEvent(p2, "match:rematch-requested");
    const pendP = onceEvent(p1, "match:rematch-updated");
    p1.emit("match:rematch-request");
    const [reqEv, pendEv] = await Promise.all([reqP, pendP]);
    assert.equal(reqEv.requestedBy, reg1.playerId);
    assert.equal(pendEv.status, "pending");

    const declP = onceEvent(p1, "match:rematch-updated");
    p2.emit("match:rematch-decline");
    const decl = await declP;
    assert.equal(decl.status, "declined");
    assert.equal(decl.room.status, "completed");

    // Mutual accept -> starts fresh 4×4 match with ALTERNATED starter (Bob is now X, Alice is O!)
    const req2P = onceEvent(p2, "match:rematch-requested");
    p1.emit("match:rematch-request");
    await req2P;

    const remStartP = onceEvent(p1, "match:started");
    p2.emit("match:rematch-accept");
    const remStart = await remStartP;
    assert.equal(remStart.room.boardSize, 4);
    assert.equal(remStart.room.board.length, 16);
    assert.equal(remStart.room.players.every((p) => p.wins === 0), true);
    assert.equal(
      remStart.room.players.find((p) => p.playerId === reg2.playerId)?.symbol,
      "X",
      "Rematch must alternate starting symbol X to Bob"
    );
    assert.equal(
      remStart.room.players.find((p) => p.playerId === reg1.playerId)?.symbol,
      "O"
    );
    pass("Rematch decline, mutual accept, reset state, 4×4 board & alternating X/O starter verified");

    // =========================================================================
    // 5. DISCONNECT PAUSE & RECONNECT RESTORATION MID-TURN + 4×4 WIN
    // =========================================================================
    const r4Id = remStart.room.roundId!;
    // Bob (now X) places at 0, then Alice (O) disconnects on her turn!
    await playStep(p2, p1, r4Id, 0, 0);

    const discNotifP = onceEvent(p2, "player:disconnected");
    const pauseP = waitForRoom(p2, (r) => r.status === "paused_disconnect");
    p1.disconnect();
    const [discNotif] = await Promise.all([discNotifP, pauseP]);
    assert.equal(discNotif.playerId, reg1.playerId);

    // Security: spoofed session token rejected even with valid roomCode
    const spoof = await connect();
    const spoofErrP = onceEvent(spoof, "room:error");
    spoof.emit("player:reconnect", {
      sessionToken: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      roomCode: room1.roomCode,
    });
    assert.equal((await spoofErrP).code, "SESSION_EXPIRED");

    // Alice reconnects with valid token -> exact board (cell 0 = X) & turn (O) restored!
    const p1Recon = await connect();
    const reconNotifP = onceEvent(p2, "player:reconnected");
    const resumedP = waitForRoom(p1Recon, (r) => r.status === "playing");
    p1Recon.emit("player:reconnect", { sessionToken: reg1.sessionToken });
    const [, resumed] = await Promise.all([reconNotifP, resumedP]);
    assert.equal(resumed.board[0], "X");
    assert.equal(resumed.currentTurnSymbol, "O");
    assert.equal(resumed.moveSeq, 1);

    // Finish 4×4 Single Round: Bob (X) wins top row [0, 1, 2, 3]
    await playStep(p1Recon, p2, r4Id, 4, 1);
    await playStep(p2, p1Recon, r4Id, 1, 2);
    await playStep(p1Recon, p2, r4Id, 5, 3);
    await playStep(p2, p1Recon, r4Id, 2, 4);
    await playStep(p1Recon, p2, r4Id, 6, 5);

    const done4x4P = onceEvent(p2, "match:completed");
    p2.emit("match:make-move", { roundId: r4Id, cellIndex: 3, expectedMoveSeq: 6 });
    const done4x4 = await done4x4P;
    assert.equal(done4x4.winnerId, reg2.playerId);
    assert.deepEqual(done4x4.room.winningCells, [0, 1, 2, 3]);

    // Leave room closes cleanly
    p1Recon.emit("room:leave");
    p2.emit("room:leave");
    await wait(100);
    pass("Mid-turn disconnect pause, valid token reconnect restoring board/turn, spoof rejection & 4×4 Single Round win verified");

    // =========================================================================
    // 6. 5×5 BEST-OF-5 LIVE ROOM TEST
    // =========================================================================
    const b5a = await connect();
    const b5b = await connect();
    const b5CreateP = onceEvent(b5a, "room:created");
    b5a.emit("room:create", { nickname: "FiveX", boardSize: 5, format: "bo5" });
    const { room: room5 } = await b5CreateP;
    assert.equal(room5.boardSize, 5);
    assert.equal(room5.board.length, 25);
    assert.equal(room5.targetWins, 3);

    const b5JoinP = onceEvent(b5b, "room:joined");
    b5b.emit("room:join", { roomCode: room5.roomCode, nickname: "FiveO" });
    await b5JoinP;

    const b5StartP = waitForRoom(b5a, (r) => r.status === "playing" && r.currentRound === 1);
    b5a.emit("match:start");
    let live5 = await b5StartP;

    // Play 3 clean 5×5 rounds where X wins row 0 [0,1,2,3,4] -> Best of 5 completes at 3 wins!
    for (let round = 1; round <= 3; round++) {
      if (round > 1) {
        live5 = await waitForRoom(
          b5a,
          (r) => r.status === "playing" && r.currentRound === round
        );
      }
      const rid = live5.roundId!;
      await playStep(b5a, b5b, rid, 0, 0);
      await playStep(b5b, b5a, rid, 5, 1);
      await playStep(b5a, b5b, rid, 1, 2);
      await playStep(b5b, b5a, rid, 6, 3);
      await playStep(b5a, b5b, rid, 2, 4);
      await playStep(b5b, b5a, rid, 7, 5);
      await playStep(b5a, b5b, rid, 3, 6);
      await playStep(b5b, b5a, rid, 8, 7);

      if (round < 3) {
        const rrP = onceEvent(b5a, "match:round-result");
        b5a.emit("match:make-move", { roundId: rid, cellIndex: 4, expectedMoveSeq: 8 });
        const rr = await rrP;
        assert.deepEqual(rr.round.winningCells, [0, 1, 2, 3, 4]);
      } else {
        const comp5P = onceEvent(b5a, "match:completed");
        b5a.emit("match:make-move", { roundId: rid, cellIndex: 4, expectedMoveSeq: 8 });
        const comp5 = await comp5P;
        assert.equal(comp5.winnerNickname, "FiveX");
        assert.equal(comp5.room.roundHistory.length, 3);
      }
    }
    b5a.emit("room:leave");
    b5b.emit("room:leave");
    pass("5×5 Expert board & Best-of-5 (3 wins) end-to-end live match verified");

    // =========================================================================
    // 7. MATCHMAKING, ABANDONMENT & RATE LIMITING TESTS
    // =========================================================================
    const m1 = await connect();
    const m2 = await connect();
    const mGhost = await connect();

    // Ghost disconnects from queue -> skipped cleanly
    const gP = onceEvent(mGhost, "match:searching");
    mGhost.emit("match:find", { nickname: "GhostTTT" });
    await gP;
    mGhost.disconnect();
    await wait(80);

    // Duplicate match:find does NOT self-match; cancel works
    const s1P = onceEvent(m1, "match:searching");
    m1.emit("match:find", { nickname: "QueueOne" });
    assert.equal((await s1P).queuedCount, 1);

    const s1DupP = onceEvent(m1, "match:searching");
    m1.emit("match:find", { nickname: "QueueOne" });
    assert.equal((await s1DupP).queuedCount, 1);

    const c1P = onceEvent(m1, "match:cancelled");
    m1.emit("match:cancel-search");
    await c1P;

    // Pair 2 real players -> 3×3 Best of 3
    const f1P = onceEvent(m1, "match:found", 5000);
    const f2P = onceEvent(m2, "match:found", 5000);
    m1.emit("match:find", { nickname: "QueueOne" });
    m2.emit("match:find", { nickname: "QueueTwo" });
    const [f1, f2] = await Promise.all([f1P, f2P]);
    assert.equal(f1.room.roomCode, f2.room.roomCode);
    assert.equal(f1.room.boardSize, 3);
    assert.equal(f1.room.format, "bo3");

    // Cannot enter matchmaking while in active room
    const alreadyP = onceEvent(m1, "match:error");
    m1.emit("match:find", { nickname: "QueueOne" });
    assert.equal((await alreadyP).code, "ALREADY_IN_MATCH");

    // Abandonment grace period expiry awards win to remaining player
    await waitForRoom(m1, (r) => r.status === "playing", 5000);
    const abP = onceEvent(m1, "match:completed", 5000);
    m2.disconnect();
    const ab = await abP;
    assert.equal(ab.reason, "abandonment");
    assert.equal(ab.winnerNickname, "QueueOne");
    pass("Matchmaking FIFO (3×3 Bo3), self-match/duplicate prevention, cancel, ghost pruning & abandonment timeout verified");

    // Rate limiting test
    const flood = await connect();
    const rlP = onceEvent(flood, "match:error", 3000);
    for (let i = 0; i < 25; i++) {
      flood.emit("match:cancel-search");
    }
    assert.equal((await rlP).code, "RATE_LIMITED");
    pass("Excessive event flooding rejected with RATE_LIMITED");

    console.log(
      `\nALL ${passed} TIC TAC TOE MULTIPLAYER UNIT & E2E TEST GROUPS PASSED!`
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
  console.error("TTT MULTIPLAYER TEST FAILED:", err);
  process.exit(1);
});
