import assert from "node:assert/strict";
import http from "node:http";
import { Server } from "socket.io";
import { io as clientIo, type Socket } from "socket.io-client";
import { attachLagstepNamespace } from "../server/src/lagstep/LagstepSocketHandlers";
import { LAGSTEP_CHARACTERS } from "../src/lib/lagstep/characters";
import {
  getMultiplayerArena,
  validateArenaSolvable,
} from "../src/lib/lagstep/maps";
import {
  applyRunnerHit,
  buildLrsResults,
  createLrsSimWorld,
  eliminateForDisconnect,
  rankLrsPlayers,
  stepLrsSimTick,
} from "../src/lib/lagstep/multiplayerCore";
import { sampleArcLengthDots } from "../src/lib/lagstep/dottedPath";
import type {
  LagstepClientToServerEvents,
  LagstepServerToClientEvents,
} from "../src/lib/lagstep/protocol";

async function runLrsUnitTests() {
  console.log("1) LRS unit tests: arenas, determinism, lives/invuln, escape/ranking, tiebreaks, trap pads...");

  assert.equal(LAGSTEP_CHARACTERS.length, 5);
  assert.deepEqual(
    LAGSTEP_CHARACTERS.map((c) => c.id),
    ["ember", "frost", "moss", "volt", "shade"]
  );

  // Bot solver validates all 3 arenas + 10 random seeds
  for (const id of ["neon-vault", "twin-blades", "trap-core"] as const) {
    const a = getMultiplayerArena(id, 9999);
    const res = validateArenaSolvable(a);
    assert.equal(res.solvable, true, `${id} solvable: ${res.reason}`);
  }
  for (let seed = 2001; seed <= 2010; seed++) {
    const a = getMultiplayerArena("random", seed);
    const res = validateArenaSolvable(a);
    assert.equal(res.solvable, true, `random seed ${seed} solvable: ${res.reason}`);
  }

  // Lives, invulnerability (no double hit), key preserved on respawn, elimination at 0 lives
  const arena = getMultiplayerArena("neon-vault", 101);
  const world = createLrsSimWorld({
    arena,
    lagDelay: 2.0,
    intensity: "normal",
    startingLives: 3,
    startedAtMs: 1000,
    players: [
      { playerId: "p1", nickname: "Ember", characterId: "ember" },
      { playerId: "p2", nickname: "Frost", characterId: "frost" },
      { playerId: "p3", nickname: "Moss", characterId: "moss" },
      { playerId: "p4", nickname: "Volt", characterId: "volt" },
    ],
  });

  // Clear spawn invuln for testing hits
  for (const p of world.players) p.invulnSec = 0;

  // p1 moves away from spawn, holds key, takes 1 laser hit -> respawnEpoch increments & trail clears cleanly
  world.players[0].ox = 3.5;
  world.players[0].oz = -2.0;
  world.players[0].rx = 3.2;
  world.players[0].rz = -1.5;
  world.players[0].hasKey = true;
  assert.equal(world.players[0].respawnEpoch, 0);
  applyRunnerHit(world.players[0], world, "Laser", "Laser was on", "Hit_Laser");
  assert.equal(world.players[0].lives, 2);
  assert.equal(world.players[0].respawnEpoch, 1, "respawnEpoch must increment on respawn");
  assert.equal(world.players[0].hasKey, true, "Key progress kept on respawn");
  assert.equal(world.players[0].invulnSec, 2.0, "2.0s invulnerability granted");
  // Verify NO trail point crosses from old hit position to spawn pad
  const cp = world.players[0].checkpointPos;
  for (const pt of world.players[0].trail) {
    assert.equal(pt.x, cp.x, "Trail X reset cleanly to spawn pad");
    assert.equal(pt.z, cp.z, "Trail Z reset cleanly to spawn pad");
  }

  // Always-dotted arc-length spacing test on a perfectly straight 3.6m line
  const straightDots = sampleArcLengthDots(
    [
      { x: 0, z: 0 },
      { x: 3.6, z: 0 },
    ],
    0.36,
    0.05,
    48
  );
  assert.ok(straightDots.length >= 9, "Straight path produces evenly spaced dots");
  for (let i = 1; i < straightDots.length; i++) {
    const gap = Math.hypot(
      straightDots[i].x - straightDots[i - 1].x,
      straightDots[i].z - straightDots[i - 1].z
    );
    assert.ok(Math.abs(gap - 0.36) < 1e-4, `Dot spacing must be uniform 0.36m, got ${gap}`);
  }

  // Immediate second hit during invuln MUST be ignored (no double hit!)
  applyRunnerHit(world.players[0], world, "Blade", "Blade hit", "Hit_Blade");
  assert.equal(world.players[0].lives, 2, "Invulnerability prevented double hit");

  // Placement & ranking test:
  // p1 escapes at tick 100 (1st)
  world.players[0].status = "escaped";
  world.players[0].escapeTick = 100;
  world.players[0].escapeTimeSec = 10;
  // p2 stays alive (2nd — survivor outranks eliminated)
  world.players[1].status = "alive";
  // p3 eliminated at tick 80 (3rd — eliminated later outranks eliminated earlier!)
  world.players[2].status = "eliminated";
  world.players[2].lives = 0;
  world.players[2].eliminatedTick = 80;
  world.players[2].eliminatedCause = "Blade";
  // p4 eliminated at tick 50 (4th)
  world.players[3].status = "eliminated";
  world.players[3].lives = 0;
  world.players[3].eliminatedTick = 50;
  world.players[3].eliminatedCause = "Laser";

  const ranked = rankLrsPlayers(world.players);
  assert.deepEqual(
    ranked.map((p) => p.playerId),
    ["p1", "p2", "p3", "p4"],
    "Ranking must be: Escaped > Alive > Eliminated (reverse order)"
  );

  // Series points (4, 2, 1, 0)
  const results = buildLrsResults({
    world,
    roundNumber: 1,
    seriesLength: 3,
    seriesTotals: {},
  });
  assert.deepEqual(
    results.rankings.map((r) => r.roundPoints),
    [4, 2, 1, 0],
    "Series points must be 4, 2, 1, 0"
  );

  // Verify corner-hugging cannot bypass full-length laser!
  const edgeWorld = createLrsSimWorld({
    arena: getMultiplayerArena("neon-vault", 101),
    lagDelay: 2.0,
    intensity: "normal",
    startingLives: 3,
    startedAtMs: 1000,
    players: [
      { playerId: "p1", nickname: "EdgeRunner", characterId: "ember" },
      { playerId: "p2", nickname: "Rival", characterId: "frost" },
    ],
  });
  edgeWorld.players[0].invulnSec = 0;
  // Place runner right at the extreme left wall edge on the laser line (z = 0.2, x = -5.05)
  edgeWorld.players[0].trail = edgeWorld.players[0].trail.map(() => ({
    x: -5.05,
    z: 0.2,
    yaw: Math.PI,
    moving: true,
  }));
  stepLrsSimTick(edgeWorld);
  assert.equal(edgeWorld.players[0].lives, 2, "Corner/edge runner MUST be hit by full-length laser");

  // Trap pad triggered by ORB
  const trapWorld = createLrsSimWorld({
    arena,
    lagDelay: 2.0,
    intensity: "normal",
    startingLives: 3,
    startedAtMs: 1000,
    players: [
      { playerId: "p1", nickname: "A", characterId: "ember" },
      { playerId: "p2", nickname: "B", characterId: "frost" },
    ],
  });
  trapWorld.players[0].ox = arena.trapPads[0].x;
  trapWorld.players[0].oz = arena.trapPads[0].z;
  stepLrsSimTick(trapWorld);
  assert.ok(trapWorld.trapPads[0].activeSec > 2.5, "Orb triggered trap pad boost");

  // Disconnect elimination triggers last-survivor match end
  eliminateForDisconnect(trapWorld, "p2");
  assert.equal(trapWorld.completed, true, "Last survivor ends match immediately");

  console.log("   ✓ All LRS unit tests passed!");
}

async function runSocketTests() {
  console.log("2) Socket.IO integration tests: atomic character locking, reconnect, host transfer, cleanup...");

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
    const createRes = await new Promise<any>((resolve) =>
      c1.emit("lagstep:create_room", { nickname: "HostOne" }, resolve)
    );
    assert.equal(createRes.ok, true);
    const roomCode: string = createRes.roomCode;

    const join2 = await new Promise<any>((resolve) =>
      c2.emit("lagstep:join_room", { roomCode, nickname: "PlayerTwo" }, resolve)
    );
    const join3 = await new Promise<any>((resolve) =>
      c3.emit("lagstep:join_room", { roomCode, nickname: "PlayerThree" }, resolve)
    );
    assert.equal(join2.ok, true);
    assert.equal(join3.ok, true);

    // Simultaneous character lock race
    const [sel1, sel2, sel3] = await Promise.all([
      new Promise<any>((resolve) =>
        c1.emit("lagstep:select_character", { characterId: "shade" }, resolve)
      ),
      new Promise<any>((resolve) =>
        c2.emit("lagstep:select_character", { characterId: "shade" }, resolve)
      ),
      new Promise<any>((resolve) =>
        c3.emit("lagstep:select_character", { characterId: "shade" }, resolve)
      ),
    ]);
    assert.equal([sel1, sel2, sel3].filter((r) => r.ok).length, 1);
    assert.equal([sel1, sel2, sel3].filter((r) => !r.ok && r.code === "CHARACTER_TAKEN").length, 2);

    // Assign distinct characters
    await new Promise((r) => c1.emit("lagstep:select_character", { characterId: "ember" }, r));
    await new Promise((r) => c2.emit("lagstep:select_character", { characterId: "frost" }, r));
    await new Promise((r) => c3.emit("lagstep:select_character", { characterId: "volt" }, r));

    // Disconnect c2 -> frost remains reserved
    c2.disconnect();
    await new Promise((r) => setTimeout(r, 70));
    const steal = await new Promise<any>((resolve) =>
      c3.emit("lagstep:select_character", { characterId: "frost" }, resolve)
    );
    assert.equal(steal.ok, false);
    assert.equal(steal.code, "CHARACTER_TAKEN");

    // Reconnect c2
    const c2Re = await connectClient();
    const recon = await new Promise<any>((resolve) =>
      c2Re.emit("lagstep:reconnect", { roomCode, reconnectToken: join2.reconnectToken }, resolve)
    );
    assert.equal(recon.ok, true);

    // Leave all -> room cleaned
    c1.emit("lagstep:leave_room");
    c2Re.emit("lagstep:leave_room");
    c3.emit("lagstep:leave_room");
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(runtime.getStats().rooms, 0);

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
  await runLrsUnitTests();
  await runSocketTests();
  console.log("ALL LAST RUNNER STANDING TESTS PASSED ✓");
  process.exit(0);
}

main().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
