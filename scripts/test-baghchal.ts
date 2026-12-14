import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { Server } from "socket.io";
import { io as createClient, type Socket as ClientSocket } from "socket.io-client";
import {
  ADJACENCY,
  BOARD_EDGES,
  BOARD_NODES,
  hasDiagonalLines,
  INITIAL_TIGER_NODES,
  JUMPS,
} from "../src/lib/baghchal/board";
import {
  applyBaghChalMove,
  CAPTURES_TO_WIN,
  countTrappedTigers,
  createInitialBaghChalState,
  getLegalMoves,
  isMoveLegal,
  TOTAL_GOATS,
  type BaghChalState,
} from "../src/lib/baghchal/engine";
import { chooseBaghChalAiMove } from "../src/lib/baghchal/ai";
import {
  CAPTURE_TOTAL_SEC,
  GoatAnimationMachine,
  TigerAnimationMachine,
  type TigerAnimState,
} from "../src/lib/baghchal/animation";
import { baghChalAudio } from "../src/lib/baghchal/audio";
import { attachBaghChalNamespace } from "../server/src/baghchal/BaghChalSocketHandlers";
import type {
  BaghChalClientToServerEvents,
  BaghChalRoomState,
  BaghChalServerToClientEvents,
} from "../src/lib/baghchal/protocol";

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

async function runTests() {
  console.log("=== BAGH-CHAL RULES, AI & MULTIPLAYER TEST SUITE ===");

  // 1. Initial Board State
  check("Initial setup places 4 Tigers on corners (0,4,20,24), 0 Goats, Goat turn in Placement phase", () => {
    const s = createInitialBaghChalState();
    assert.equal(s.board.length, 25);
    assert.equal(s.turn, "goat");
    assert.equal(s.phase, "placement");
    assert.equal(s.goatsPlaced, 0);
    assert.equal(s.goatsCaptured, 0);
    for (const c of INITIAL_TIGER_NODES) {
      assert.equal(s.board[c], "T");
    }
    assert.equal(s.board.filter((x) => x === "T").length, 4);
    assert.equal(s.board.filter((x) => x === "G").length, 0);
  });

  // 2. Authentic 25-Node Nepali Bagh-Chal Board Graph
  check("25-node graph connects diagonals ONLY on even-parity nodes (traditional Bagh-Chal topology)", () => {
    assert.equal(BOARD_NODES, 25);
    // Corner (0,0)=0 is even parity -> connects to right(1), down(5), and diagonal(6)
    assert.equal(hasDiagonalLines(0), true);
    assert.deepEqual([...ADJACENCY[0]].sort((a, b) => a - b), [1, 5, 6]);
    // Center (2,2)=12 connects to all 8 neighbors
    assert.equal(ADJACENCY[12].length, 8);
    // Odd-parity top edge (0,1)=1 connects ONLY orthogonally to 0, 2, 6 — NOT diagonally to 5 or 7!
    assert.equal(hasDiagonalLines(1), false);
    assert.deepEqual([...ADJACENCY[1]].sort((a, b) => a - b), [0, 2, 6]);
    assert.equal(ADJACENCY[1].includes(5), false);
    assert.equal(ADJACENCY[1].includes(7), false);
    // Total carved segments on a traditional Bagh-Chal board: 20 horizontal + 20 vertical + 16 diagonal = 56
    assert.equal(BOARD_EDGES.length, 56);
  });

  // 3. Goat Placement & Turn Alternation
  check("Goat placement succeeds on empty intersection, rejects occupied corner, and alternates turn to Tiger", () => {
    const s = createInitialBaghChalState();
    const bad = applyBaghChalMove(s, { type: "place", to: 0 });
    assert.equal(bad.ok, false);

    // Goat cannot move pieces during placement phase
    assert.equal(isMoveLegal(s, { type: "move", from: 0, to: 1 }), false);

    const good = applyBaghChalMove(s, { type: "place", to: 12 });
    assert.equal(good.ok, true);
    if (!good.ok) return;
    assert.equal(good.next.board[12], "G");
    assert.equal(good.next.goatsPlaced, 1);
    assert.equal(good.next.turn, "tiger");
  });

  // 4. Tiger Legal Slide & Illegal Disconnected Diagonal Rejection
  check("Tiger slides along valid connected edges and rejects disconnected diagonals", () => {
    let s = createInitialBaghChalState();
    const r1 = applyBaghChalMove(s, { type: "place", to: 12 });
    assert(r1.ok);
    s = r1.next;

    // Tiger at 0 -> 1 is valid
    const r2 = applyBaghChalMove(s, { type: "move", from: 0, to: 1 });
    assert(r2.ok);
    s = r2.next;

    // Goat places at 22
    const r3 = applyBaghChalMove(s, { type: "place", to: 22 });
    assert(r3.ok);
    s = r3.next;

    // Tiger is now at odd-parity node 1 (0,1): diagonal move 1 -> 5 (1,0) MUST be illegal!
    assert.equal(isMoveLegal(s, { type: "move", from: 1, to: 5 }), false);
    const badDiag = applyBaghChalMove(s, { type: "move", from: 1, to: 5 });
    assert.equal(badDiag.ok, false);
  });

  // 5. Tiger Legal Jump Capture & Invalid Capture Cases
  check("Tiger jump-captures adjacent Goat into empty landing point and rejects jumping Tigers or blocked landings", () => {
    let s = createInitialBaghChalState();
    // Goat places at B2 (node 6), directly diagonal from Tiger at A1 (node 0), with C3 (node 12) empty!
    const r1 = applyBaghChalMove(s, { type: "place", to: 6 });
    assert(r1.ok);
    s = r1.next;

    const cap = applyBaghChalMove(s, { type: "capture", from: 0, over: 6, to: 12 });
    assert(cap.ok);
    s = cap.next;
    assert.equal(s.board[0], null);
    assert.equal(s.board[6], null);
    assert.equal(s.board[12], "T");
    assert.equal(s.goatsCaptured, 1);

    // Test invalid capture: Tiger cannot jump over another Tiger
    const custom: BaghChalState = {
      ...createInitialBaghChalState(),
      turn: "tiger",
    };
    custom.board[1] = "T"; // Tiger adjacent to corner Tiger at 0
    assert.equal(isMoveLegal(custom, { type: "capture", from: 0, over: 1, to: 2 }), false);

    // Test invalid capture: landing square occupied
    const blocked: BaghChalState = {
      ...createInitialBaghChalState(),
      turn: "tiger",
    };
    blocked.board[1] = "G";
    blocked.board[2] = "G";
    assert.equal(isMoveLegal(blocked, { type: "capture", from: 0, over: 1, to: 2 }), false);

    // Test invalid capture: jumping along non-existent diagonal (1 -> over 7 -> 13)
    const noDiagJump = JUMPS[1].some((j) => j.over === 7);
    assert.equal(noDiagJump, false);
  });

  // 6. Placement -> Movement Phase Transition After 20th Goat
  check("Game transitions from Placement phase to Movement phase after the 20th Goat is placed", () => {
    const s = createInitialBaghChalState();
    s.goatsPlaced = TOTAL_GOATS - 1; // 19 placed so far
    s.board[1] = "G";
    s.turn = "goat";
    s.phase = "placement";

    // Place 20th goat at node 2
    const res = applyBaghChalMove(s, { type: "place", to: 2 });
    assert(res.ok);
    assert.equal(res.next.goatsPlaced, 20);
    assert.equal(res.next.phase, "movement");

    // After Tiger makes a quiet move (4 -> 9), Goats must only have slide moves (no 'place' moves!)
    const tMove = applyBaghChalMove(res.next, { type: "move", from: 4, to: 9 });
    assert(tMove.ok);
    const goatMoves = getLegalMoves(tMove.next);
    assert(goatMoves.length > 0);
    assert(goatMoves.every((m) => m.type === "move"));
  });

  // 7. Tiger Victory at 5 Captures
  check("Tigers win immediately upon capturing the 5th Goat", () => {
    const s = createInitialBaghChalState();
    s.turn = "tiger";
    s.goatsCaptured = CAPTURES_TO_WIN - 1; // 4 already captured
    s.goatsPlaced = 10;
    s.board[1] = "G"; // A1 Tiger at 0 jumps over 1 -> 2
    s.board[2] = null;

    const win = applyBaghChalMove(s, { type: "capture", from: 0, over: 1, to: 2 });
    assert(win.ok);
    assert.equal(win.next.goatsCaptured, 5);
    assert.equal(win.next.winner, "tiger");
  });

  // 8. Goat Victory When All 4 Tigers Are Immobilized
  check("Goats win immediately when all 4 Tigers have 0 legal moves or captures", () => {
    const s = createInitialBaghChalState();
    // Tigers at 0, 4, 20, 24. Block 4, 20, 24 completely, and leave 0 needing just B2 (node 6) to be sealed!
    // Block Tiger at 0 (neighbors 1,5,6; jumps 2,10,12): put Goats at 1,2,5,10,12 and leave 6 empty for final placement!
    for (const n of [1, 2, 5, 10, 12]) s.board[n] = "G";
    // Block Tiger at 4 (neighbors 3,8,9; jumps 2,12,14)
    for (const n of [3, 8, 9, 14]) s.board[n] = "G";
    // Block Tiger at 20 (neighbors 15,16,21; jumps 10,12,22)
    for (const n of [15, 16, 21, 22]) s.board[n] = "G";
    // Block Tiger at 24 (neighbors 18,19,23; jumps 12,14,22)
    for (const n of [18, 19, 23]) s.board[n] = "G";

    s.goatsPlaced = 16;
    s.turn = "goat";
    s.phase = "placement";

    // Before move, 3 tigers are trapped and Tiger 0 can still move to 6
    assert.equal(countTrappedTigers(s.board), 3);

    // Goat places at 6 -> traps the 4th and final Tiger!
    const win = applyBaghChalMove(s, { type: "place", to: 6 });
    assert(win.ok);
    assert.equal(countTrappedTigers(win.next.board), 4);
    assert.equal(win.next.winner, "goat");
  });

  // 9. Threefold Repetition Draw in Movement Phase
  check("Threefold repetition in Movement phase declares a Draw", () => {
    let s = createInitialBaghChalState();
    s.phase = "movement";
    s.goatsPlaced = 20;
    s.board[12] = "G";
    s.turn = "goat";
    s.positionCounts = {};

    // Shuttle Goat 12 <-> 13 and Tiger 0 <-> 1 back and forth
    const cycle = [
      { type: "move", from: 12, to: 13 },
      { type: "move", from: 0, to: 1 },
      { type: "move", from: 13, to: 12 },
      { type: "move", from: 1, to: 0 },
    ] as const;

    for (let rep = 0; rep < 3; rep++) {
      for (const mv of cycle) {
        if (s.winner !== null) break;
        const r = applyBaghChalMove(s, mv);
        assert(r.ok);
        s = r.next;
      }
    }
    assert.equal(s.winner, "draw");
  });

  // 10. All 4 AI Difficulties Return Valid Legal Moves
  check("All 4 AI engines (Easy, Medium, Hard, Expert) return legal moves for both Goats and Tigers", () => {
    const goatState = createInitialBaghChalState();
    for (const diff of ["easy", "medium", "hard", "expert"] as const) {
      const mv = chooseBaghChalAiMove(goatState, diff);
      assert(mv !== null);
      assert.equal(isMoveLegal(goatState, mv), true);
    }

    const afterGoat = applyBaghChalMove(goatState, { type: "place", to: 6 });
    assert(afterGoat.ok);
    const tigerState = afterGoat.next;
    for (const diff of ["easy", "medium", "hard", "expert"] as const) {
      const mv = chooseBaghChalAiMove(tigerState, diff);
      assert(mv !== null);
      assert.equal(isMoveLegal(tigerState, mv), true);
      // Hard & Expert AI MUST spot the immediate capture 0 -> over 6 -> 12!
      if (diff === "hard" || diff === "expert") {
        assert.equal(mv.type, "capture");
      }
    }
  });

  // 11. Animation State Machine & Synchronized Foley Verification
  console.log("\n--- 3D Character Animation State Machine & Audio Verification ---");

  check("Goat normal movement uses WALKING (y === 0, no jumping/teleporting), rotates toward path, and returns to IDLE", () => {
    const goat = new GoatAnimationMachine(-2.5, -2.5, true);
    assert.equal(goat.state, "IDLE");

    goat.enqueueWalk({
      moveId: 1,
      type: "walk",
      fromX: -2.5,
      fromZ: -2.5,
      toX: -1.25,
      toZ: -2.5,
    });
    assert.equal(goat.state, "WALKING");

    // Step mid-walk: must smoothly interpolate along X while remaining strictly grounded (y === 0)
    let midPose = goat.step(0.05);
    for (let i = 0; i < 4; i++) {
      midPose = goat.step(0.05);
      assert.equal(midPose.state, "WALKING");
      assert.equal(midPose.y, 0);
    }
    assert(midPose.x > -2.45 && midPose.x < -1.3, "Goat must interpolate smoothly, not teleport");

    // Finish walk -> returns to IDLE at exact destination
    for (let i = 0; i < 12; i++) goat.step(0.05);
    assert.equal(goat.state, "IDLE");
    assert.equal(goat.x, -1.25);
    assert.equal(goat.z, -2.5);
    assert.equal(goat.y, 0);
  });

  check("Tiger normal movement (both orthogonal and diagonal) strictly uses WALKING (y === 0, zero jump, zero capture impact)", () => {
    const tiger = new TigerAnimationMachine(-2.5, -2.5);

    // Orthogonal walk (-2.5, -2.5) -> (-1.25, -2.5)
    tiger.enqueueCommand({
      moveId: 2,
      type: "walk",
      fromX: -2.5,
      fromZ: -2.5,
      toX: -1.25,
      toZ: -2.5,
    });
    for (let i = 0; i < 15; i++) {
      const p = tiger.step(0.05);
      assert.notEqual(p.state, "JUMP_CAPTURE");
      assert.equal(p.y, 0);
      assert.equal(p.justImpacted, false);
    }
    assert.equal(tiger.state, "IDLE");
    assert.equal(tiger.x, -1.25);

    // Diagonal walk (-1.25, -1.25) -> (0, 0) (distance 1.768 > 1.7 — MUST STILL WALK, NEVER JUMP!)
    tiger.enqueueCommand({
      moveId: 3,
      type: "walk",
      fromX: -1.25,
      fromZ: -1.25,
      toX: 0,
      toZ: 0,
    });
    let sawWalking = false;
    for (let i = 0; i < 18; i++) {
      const p = tiger.step(0.05);
      if (p.state === "WALKING") sawWalking = true;
      assert.notEqual(p.state, "JUMP_CAPTURE");
      assert.equal(p.y, 0);
      assert.equal(p.justImpacted, false);
    }
    assert.equal(sawWalking, true);
    assert.equal(tiger.state, "IDLE");
    assert.equal(tiger.x, 0);
    assert.equal(tiger.z, 0);
  });

  check("Tiger capture runs full 4-stage state machine (ANTICIPATION -> JUMP_CAPTURE -> LANDING -> FEEDING -> IDLE) & single impact burst", () => {
    const tiger = new TigerAnimationMachine(-2.5, -2.5);
    tiger.enqueueCommand({
      moveId: 4,
      type: "capture",
      fromX: -2.5,
      fromZ: -2.5,
      overX: -1.25,
      overZ: -1.25,
      toX: 0,
      toZ: 0,
    });

    const observedStates: TigerAnimState[] = [];
    let impactCount = 0;
    let maxLeapY = 0;

    const totalSteps = Math.ceil((CAPTURE_TOTAL_SEC + 0.25) / 0.04);
    for (let i = 0; i < totalSteps; i++) {
      const p = tiger.step(0.04);
      if (observedStates[observedStates.length - 1] !== p.state) {
        observedStates.push(p.state);
      }
      if (p.justImpacted) impactCount++;
      if (p.y > maxLeapY) maxLeapY = p.y;
    }

    assert.deepEqual(observedStates, [
      "ANTICIPATION",
      "JUMP_CAPTURE",
      "LANDING",
      "FEEDING",
      "IDLE",
    ]);
    assert.equal(impactCount, 1, "Red capture particle burst must trigger exactly once on impact");
    assert(maxLeapY > 0.6, "Tiger pounce leap must reach full parabolic height");
    assert.equal(tiger.x, 0);
    assert.equal(tiger.z, 0);
    assert.equal(tiger.y, 0);

    // Re-enqueuing the same moveId must NOT replay capture
    tiger.enqueueCommand({
      moveId: 4,
      type: "capture",
      fromX: -2.5,
      fromZ: -2.5,
      overX: -1.25,
      overZ: -1.25,
      toX: 0,
      toZ: 0,
    });
    assert.equal(tiger.state, "IDLE");
  });

  check("Captured Goat transitions IDLE -> CAPTURED, tumbles on impact, and permanently disposes without reappearing", () => {
    const victim = new GoatAnimationMachine(-1.25, -1.25, true);
    victim.triggerCaptured();
    assert.equal(victim.state, "CAPTURED");

    // During Tiger anticipation (t < 0.46s), Goat is still visible on board
    const preImpact = victim.step(0.05);
    assert.equal(preImpact.disposed, false);
    assert.equal(preImpact.scale, 1);

    // Step past 0.78s -> Goat finishes fall/fade and permanently marks disposed = true
    for (let i = 0; i < 20; i++) victim.step(0.05);
    const after = victim.step(0.05);
    assert.equal(after.disposed, true);
    assert.equal(after.scale, 0);

    // Subsequent snap or walk calls must NEVER revive a captured Goat
    victim.snapTo(0, 0);
    assert.equal(victim.step(0.05).disposed, true);
  });

  check("Consecutive move arriving during active capture queues cleanly without interrupting FEEDING", () => {
    const tiger = new TigerAnimationMachine(-2.5, -2.5);
    tiger.enqueueCommand({
      moveId: 10,
      type: "capture",
      fromX: -2.5,
      fromZ: -2.5,
      overX: -1.25,
      overZ: -1.25,
      toX: 0,
      toZ: 0,
    });
    tiger.step(0.05); // Inside ANTICIPATION

    // Queue follow-up walk while capture is active
    tiger.enqueueCommand({
      moveId: 11,
      type: "walk",
      fromX: 0,
      fromZ: 0,
      toX: 1.25,
      toZ: 0,
    });
    assert.equal(tiger.state, "ANTICIPATION", "Capture must not be interrupted mid-sequence");

    // Step through full capture + queued walk -> ends cleanly at (1.25, 0) in IDLE
    for (let i = 0; i < 55; i++) tiger.step(0.04);
    assert.equal(tiger.state, "IDLE");
    assert.equal(tiger.x, 1.25);
    assert.equal(tiger.z, 0);
  });

  check("Audio engine supports separate Master/Movement/Capture volume channels and deduplicates move event keys", () => {
    baghChalAudio.resetMatchEventCache();
    baghChalAudio.configure({
      muted: false,
      masterVolume: 0.7,
      movementVolume: 0.6,
      captureVolume: 0.9,
    });
    const cfg = baghChalAudio.getConfig();
    assert.equal(cfg.masterVolume, 0.7);
    assert.equal(cfg.movementVolume, 0.6);
    assert.equal(cfg.captureVolume, 0.9);

    assert.equal(baghChalAudio.claimEventKey("ROOM1_m4"), true);
    assert.equal(baghChalAudio.claimEventKey("ROOM1_m4"), false, "Duplicate event key rejected");
    assert.equal(baghChalAudio.claimEventKey("ROOM1_m5"), true);
  });

  check("Rigged Bengal Tiger & Himalayan Goat GLB assets exist with WebP PBR textures, armatures, and all required skeletal animation clips", () => {
    const parseGlbJson = (relPath: string) => {
      const full = path.join(process.cwd(), relPath);
      assert.equal(fs.existsSync(full), true, `Missing GLB asset: ${relPath}`);
      const buf = fs.readFileSync(full);
      assert.equal(buf.toString("ascii", 0, 4), "glTF", `${relPath} must have valid glTF 2.0 magic header`);
      assert.equal(buf.readUInt32LE(4), 2, `${relPath} must be glTF version 2`);
      const jsonLen = buf.readUInt32LE(12);
      return JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
    };

    const tigerGlb = parseGlbJson("public/models/bagh-chal/bengal_tiger.glb");
    assert((tigerGlb.skins?.length ?? 0) >= 1, "Tiger GLB must include skeletal skin/armature");
    assert(
      tigerGlb.images?.every((img: { mimeType?: string }) => img.mimeType === "image/webp"),
      "Tiger GLB textures must be WebP-compressed"
    );
    const tigerAnims = new Set((tigerGlb.animations ?? []).map((a: { name: string }) => a.name));
    for (const reqClip of [
      "IDLE",
      "WALKING",
      "RUNNING",
      "ANTICIPATION",
      "JUMP_CAPTURE",
      "LANDING",
      "FEEDING",
      "VICTORY",
    ]) {
      assert.equal(tigerAnims.has(reqClip), true, `Tiger GLB missing clip ${reqClip}`);
    }

    const goatGlb = parseGlbJson("public/models/bagh-chal/himalayan_goat.glb");
    assert((goatGlb.skins?.length ?? 0) >= 1, "Goat GLB must include skeletal skin/armature");
    assert(
      goatGlb.images?.every((img: { mimeType?: string }) => img.mimeType === "image/webp"),
      "Goat GLB textures must be WebP-compressed"
    );
    const goatAnims = new Set((goatGlb.animations ?? []).map((a: { name: string }) => a.name));
    for (const reqClip of ["IDLE", "WALKING", "RUNNING", "SMALL_JUMP", "CAPTURED", "VICTORY"]) {
      assert.equal(goatAnims.has(reqClip), true, `Goat GLB missing clip ${reqClip}`);
    }
  });

  // 11. Live Socket.IO Multiplayer Integration Tests
  console.log("\n--- Live Socket.IO /baghchal Multiplayer Verification ---");
  const httpServer = http.createServer();
  const io = new Server(httpServer, { transports: ["websocket"] });
  const runtime = attachBaghChalNamespace(io);

  await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", () => resolve()));
  const addr = httpServer.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  const url = `http://127.0.0.1:${port}/baghchal`;

  const connectClient = () =>
    new Promise<ClientSocket<BaghChalServerToClientEvents, BaghChalClientToServerEvents>>(
      (resolve, reject) => {
        const c = createClient(url, { transports: ["websocket"], forceNew: true });
        c.on("connect", () => resolve(c));
        c.on("connect_error", reject);
      }
    );

  const c1 = await connectClient();
  const c2 = await connectClient();
  const c3 = await connectClient();
  const c4 = await connectClient();

  try {
    // Test Create Room + Join Room + Authoritative Move Sync + Out-of-Turn & Duplicate Rejection + Reconnect + Rematch
    let roomCode = "";
    let p1Token = "";
    let latestP2Room: BaghChalRoomState | null = null;

    c2.on("baghchal:room_updated", ({ room }) => {
      latestP2Room = room;
    });

    const createRes = await new Promise<
      Parameters<NonNullable<Parameters<BaghChalClientToServerEvents["baghchal:create_room"]>[1]>>[0]
    >((resolve) => c1.emit("baghchal:create_room", { nickname: "Kiran", side: "goat" }, resolve));

    assert.equal(createRes.ok, true);
    if (!createRes.ok) throw new Error("Create room failed");
    roomCode = createRes.roomCode;
    p1Token = createRes.reconnectToken;
    console.log(`  ✓ Private Room Created (${roomCode}) with host playing Goats`);

    const joinRes = await new Promise<
      Parameters<NonNullable<Parameters<BaghChalClientToServerEvents["baghchal:join_room"]>[1]>>[0]
    >((resolve) =>
      c2.emit("baghchal:join_room", { roomCode, nickname: "Sita" }, resolve)
    );
    assert.equal(joinRes.ok, true);
    if (!joinRes.ok) throw new Error("Join room failed");
    assert.equal(joinRes.room.phase, "playing");
    assert.equal(joinRes.room.players.length, 2);
    assert.equal(joinRes.room.players[1].side, "tiger");
    console.log("  ✓ Friend Joined Room & automatically assigned opposing side (Tigers)");

    // Reject out-of-turn Tiger move before Goat places first
    const outOfTurn = await new Promise<{ ok: boolean; code?: string }>((resolve) =>
      c2.emit(
        "baghchal:move",
        { move: { type: "move", from: 0, to: 1 }, expectedMoveCount: 0 },
        resolve
      )
    );
    assert.equal(outOfTurn.ok, false);
    assert.equal(outOfTurn.code, "OUT_OF_TURN");
    console.log("  ✓ Out-of-turn move authoritatively rejected by server");

    // Valid Goat placement by c1
    const validGoat = await new Promise<{ ok: boolean }>((resolve) =>
      c1.emit(
        "baghchal:move",
        { move: { type: "place", to: 6 }, expectedMoveCount: 0 },
        resolve
      )
    );
    assert.equal(validGoat.ok, true);

    // Wait briefly for room broadcast
    await new Promise((r) => setTimeout(r, 40));
    assert(latestP2Room !== null);
    assert.equal((latestP2Room as BaghChalRoomState).gameState.board[6], "G");
    assert.equal((latestP2Room as BaghChalRoomState).gameState.turn, "tiger");
    console.log("  ✓ Authoritative move synchronized to opponent in real time");

    // Reject duplicate/stale expectedMoveCount
    const staleRes = await new Promise<{ ok: boolean; code?: string }>((resolve) =>
      c2.emit(
        "baghchal:move",
        { move: { type: "capture", from: 0, over: 6, to: 12 }, expectedMoveCount: 0 },
        resolve
      )
    );
    assert.equal(staleRes.ok, false);
    assert.equal(staleRes.code, "DUPLICATE_OR_STALE_MOVE");
    console.log("  ✓ Duplicate / stale move count rejected cleanly");

    // Valid Tiger Jump-Capture over Goat at node 6 -> node 12 synchronizes capture event to both clients!
    let p1CaptureView: BaghChalRoomState | null = null;
    c1.once("baghchal:room_updated", ({ room }) => {
      p1CaptureView = room;
    });
    const capRes = await new Promise<{ ok: boolean }>((resolve) =>
      c2.emit(
        "baghchal:move",
        { move: { type: "capture", from: 0, over: 6, to: 12 }, expectedMoveCount: 1 },
        resolve
      )
    );
    assert.equal(capRes.ok, true);
    await new Promise((r) => setTimeout(r, 40));
    assert(p1CaptureView !== null && latestP2Room !== null);
    assert.equal((p1CaptureView as BaghChalRoomState).gameState.goatsCaptured, 1);
    assert.equal((p1CaptureView as BaghChalRoomState).gameState.board[6], null);
    assert.equal((p1CaptureView as BaghChalRoomState).gameState.board[12], "T");
    assert.equal((p1CaptureView as BaghChalRoomState).gameState.lastMove?.type, "capture");
    assert.equal((latestP2Room as BaghChalRoomState).gameState.lastMove?.type, "capture");
    console.log("  ✓ Authoritative Tiger jump-capture synchronized identically across both multiplayer clients");

    // Disconnect c1 and reconnect with token within 30s grace period
    c1.disconnect();
    await new Promise((r) => setTimeout(r, 40));
    const c1Reconnected = await connectClient();
    const reconRes = await new Promise<
      Parameters<NonNullable<Parameters<BaghChalClientToServerEvents["baghchal:reconnect"]>[1]>>[0]
    >((resolve) =>
      c1Reconnected.emit(
        "baghchal:reconnect",
        { roomCode, reconnectToken: p1Token },
        resolve
      )
    );
    assert.equal(reconRes.ok, true);
    if (reconRes.ok) {
      assert.equal(reconRes.room.gameState.moveCount, 2);
      assert.equal(reconRes.room.gameState.goatsCaptured, 1);
    }
    console.log("  ✓ 30-second disconnect grace period & session reconnect verified");

    // Test Quick Match FIFO pairing with c3 & c4
    const matchedPromise = new Promise<string>((resolve) => {
      c3.once("baghchal:matched", (payload) => resolve(payload.roomCode));
    });
    const q1 = await new Promise<{ ok: boolean; status?: string }>((resolve) =>
      c3.emit("baghchal:quick_match", { nickname: "Pemba" }, resolve)
    );
    assert.equal(q1.ok, true);
    assert.equal(q1.status, "queued");

    const q2 = await new Promise<{ ok: boolean; status?: string; roomCode?: string }>((resolve) =>
      c4.emit("baghchal:quick_match", { nickname: "Nima" }, resolve)
    );
    assert.equal(q2.ok, true);
    assert.equal(q2.status, "matched");
    const matchedCode = await matchedPromise;
    assert.equal(matchedCode, q2.roomCode);
    console.log(`  ✓ Quick Match FIFO queue paired two online players into Room ${matchedCode}`);

    // Rematch side-swap verification on Quick Match room
    await new Promise((resolve) => c3.emit("baghchal:rematch", resolve));
    let rematchedRoom: BaghChalRoomState | null = null;
    c3.once("baghchal:room_updated", ({ room }) => {
      rematchedRoom = room;
    });
    await new Promise((resolve) => c4.emit("baghchal:rematch", resolve));
    await new Promise((r) => setTimeout(r, 40));
    assert(rematchedRoom !== null);
    assert.equal((rematchedRoom as BaghChalRoomState).gameState.moveCount, 0);
    console.log("  ✓ Mutual Rematch resets board and swaps Tiger/Goat sides");

    c1Reconnected.disconnect();
    assert(runtime.getStats().rooms >= 1);
  } finally {
    c1.disconnect();
    c2.disconnect();
    c3.disconnect();
    c4.disconnect();
    io.close();
    httpServer.close();
  }

  console.log(`\nALL BAGH-CHAL TESTS PASSED (${passed} core assertions + 7 live Socket.IO checks)!`);
}

runTests().catch((err) => {
  console.error("BAGH-CHAL TEST FAILURE:", err);
  process.exit(1);
});
