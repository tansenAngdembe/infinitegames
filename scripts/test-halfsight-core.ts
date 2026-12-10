/**
 * Unit test suite for Halfsight shared core engine:
 * 1. Mulberry32 PRNG determinism & Daily UTC seed determinism
 * 2. Level generator determinism (same seed => byte-identical level)
 * 3. 500 random seeds are ALL verified solvable & medium generation < 50 ms
 * 4. Pure deterministic hazard timing (spikes, lasers, sweepers, moving walls)
 * 5. Scoring, star rating, and Daily share string formatting
 * 6. Physics wall blocking, hidden hazard kills, rope constraints & server anti-cheat validation
 * 7. Tutorial (3 levels) and 12-level Campaign all verified solvable
 */
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import {
  applyCoopRopeConstraints,
  buildDailyShareString,
  calculateSoloScore,
  CAMPAIGN_ENTRIES,
  checkHazardCollision,
  createInitialDynamicState,
  createMulberry32,
  createPlayerSim,
  DEFAULT_ROPE_CONFIG,
  evaluateLaserBeam,
  evaluateMovingWallPos,
  evaluateSpikePlate,
  evaluateSweeper,
  generateLevel,
  generateLevelDressing,
  getCampaignLevel,
  getDailySeedInfo,
  PLAYER_RADIUS,
  selectBiomeForLevel,
  stepPlayerPhysics,
  TUTORIAL_LEVELS,
  validateServerMovement,
  verifyLevelSolvable,
} from "../src/lib/halfsight/core";

function testPrngAndDaily() {
  const a = createMulberry32(424242);
  const b = createMulberry32(424242);
  for (let i = 0; i < 100; i++) {
    assert.equal(a.next(), b.next());
  }
  const d1 = getDailySeedInfo(new Date("2026-12-10T01:00:00Z"));
  const d2 = getDailySeedInfo(new Date("2026-12-10T23:59:59Z"));
  assert.equal(d1.dateKey, "2026-12-10");
  assert.equal(d1.seed, d2.seed);
  console.log("[PASS 01] Mulberry32 PRNG & Daily UTC seed determinism verified");
}

function testGeneratorDeterminismAnd500Seeds() {
  const l1 = generateLevel(98765, "medium");
  const l2 = generateLevel(98765, "medium");
  assert.deepEqual(l1, l2, "Same seed must produce identical LevelDef");

  // Benchmark medium level generation (average & max < 50ms)
  const benchStart = performance.now();
  const benchCount = 50;
  for (let i = 0; i < benchCount; i++) {
    const lvl = generateLevel(50000 + i, "medium");
    assert.equal(verifyLevelSolvable(lvl), true);
  }
  const avgMs = (performance.now() - benchStart) / benchCount;
  assert.ok(avgMs < 50, `Medium level generation took ${avgMs.toFixed(2)}ms (limit: 50ms)`);

  // Verify 500 random seeds across small, medium, large tiers are ALL solvable
  const tiers = ["small", "medium", "large"] as const;
  for (let i = 0; i < 500; i++) {
    const seed = (100000 + i * 2654435761) >>> 0;
    const tier = tiers[i % tiers.length]!;
    const lvl = generateLevel(seed, tier);
    assert.equal(
      verifyLevelSolvable(lvl),
      true,
      `Seed ${seed} (${tier}) failed solvability verification`
    );
  }
  console.log(
    `[PASS 02] Determinism & 500/500 random seeds solvable (avg medium gen: ${avgMs.toFixed(2)}ms < 50ms)`
  );
}

function testDeterministicHazards() {
  const lvl = generateLevel(202605, "medium");
  const spike = lvl.hazards.find((h) => h.kind === "spike");
  const laser = lvl.hazards.find((h) => h.kind === "laser");
  const sweeper = lvl.hazards.find((h) => h.kind === "sweeper");
  assert.ok(spike && laser && sweeper, "Medium level should contain spike, laser, sweeper");

  assert.deepEqual(evaluateSpikePlate(spike, 12.345), evaluateSpikePlate(spike, 12.345));
  assert.deepEqual(evaluateLaserBeam(laser, 12.345), evaluateLaserBeam(laser, 12.345));
  assert.deepEqual(evaluateSweeper(sweeper, 12.345), evaluateSweeper(sweeper, 12.345));

  if (lvl.movingWalls.length > 0) {
    const mw = lvl.movingWalls[0]!;
    assert.deepEqual(evaluateMovingWallPos(mw, 5.5), evaluateMovingWallPos(mw, 5.5));
  }
  console.log("[PASS 03] Pure deterministic hazard & moving-wall timing verified");
}

function testScoringAndShare() {
  const lvl = getCampaignLevel(1);
  const s3 = calculateSoloScore(lvl, 20, 0, 2);
  assert.equal(s3.stars, 3);
  const s1 = calculateSoloScore(lvl, 200, 8, 25);
  assert.equal(s1.stars, 1);
  assert.ok(s1.totalScore > s3.totalScore);

  const share = buildDailyShareString("2026-12-10", 102, 3, 2);
  assert.equal(share, "Halfsight 2026-12-10 | 01:42 | 3 deaths | ★★☆");
  console.log("[PASS 04] Scoring, star ratings & Daily share string verified");
}

function testPhysicsAndServerValidation() {
  const lvl = TUTORIAL_LEVELS[0]!;
  const dyn = createInitialDynamicState(lvl);
  const sim = createPlayerSim(lvl.start.x, lvl.start.z);

  // Pushing straight into north perimeter wall must be blocked (never escape bounds)
  for (let i = 0; i < 90; i++) {
    stepPlayerPhysics(
      lvl,
      dyn,
      sim,
      { moveX: 0, moveZ: 1, sprint: true, jumpPressed: false, yaw: 0 },
      i / 60
    );
  }
  const halfD = (lvl.rows * lvl.tileSize) * 0.5;
  assert.ok(sim.z > -halfD + lvl.tileSize * 0.5, "Wall collider must block player");

  // Hidden hazard still kills when active
  const tut2 = TUTORIAL_LEVELS[1]!;
  const dyn2 = createInitialDynamicState(tut2);
  const spike = tut2.hazards.find((h) => h.kind === "spike")!;
  // Find a time when spike is active
  let activeT = 0;
  for (let t = 0; t < spike.period; t += 0.05) {
    if (evaluateSpikePlate(spike, t).active) {
      activeT = t;
      break;
    }
  }
  const hit = checkHazardCollision(tut2, dyn2, spike.x, 0, spike.z, PLAYER_RADIUS, activeT);
  assert.equal(hit?.id, spike.id, "Active spike must kill regardless of lens");

  // Co-op rope constraint pulls stretched players closer without exploding
  const ropePlayers = [
    { x: lvl.start.x, z: lvl.start.z, vx: 0, vz: 0, alive: true },
    { x: lvl.start.x + 12, z: lvl.start.z, vx: 0, vz: 0, alive: true },
  ];
  const initialDist = Math.hypot(
    ropePlayers[1]!.x - ropePlayers[0]!.x,
    ropePlayers[1]!.z - ropePlayers[0]!.z
  );
  for (let i = 0; i < 10; i++) {
    applyCoopRopeConstraints(lvl, dyn, ropePlayers, DEFAULT_ROPE_CONFIG, 0, 1 / 60);
  }
  const finalDist = Math.hypot(
    ropePlayers[1]!.x - ropePlayers[0]!.x,
    ropePlayers[1]!.z - ropePlayers[0]!.z
  );
  assert.ok(finalDist < initialDist && Number.isFinite(finalDist), "Rope must smoothly reduce excess distance");

  // Server movement validator rejects teleporting across walls
  const cheat = validateServerMovement(
    lvl,
    dyn,
    { x: lvl.start.x, y: 0, z: lvl.start.z },
    { x: lvl.exit.x, y: 0, z: lvl.exit.z },
    0.05,
    0
  );
  assert.equal(cheat.corrected, true, "Server must reject teleportation");
  console.log("[PASS 05] Physics wall blocking, hazard lethality, rope constraint & anti-cheat verified");
}

function testTutorialAndCampaign() {
  assert.equal(TUTORIAL_LEVELS.length, 3);
  for (const t of TUTORIAL_LEVELS) {
    assert.equal(verifyLevelSolvable(t), true, `Tutorial ${t.id} must be solvable`);
  }
  assert.equal(CAMPAIGN_ENTRIES.length, 12);
  for (let i = 1; i <= 12; i++) {
    const lvl = getCampaignLevel(i);
    assert.equal(verifyLevelSolvable(lvl), true, `Campaign level ${i} must be solvable`);
  }
  console.log("[PASS 06] All 3 Tutorial levels & 12 Campaign levels verified solvable");
}

function testBiomesAndDressingDeterminism() {
  const lvl = generateLevel(314159, "medium");
  const b1 = selectBiomeForLevel(lvl);
  const b2 = selectBiomeForLevel(lvl);
  assert.deepEqual(b1, b2, "Biome selection must be deterministic for a seed");

  const d1 = generateLevelDressing(lvl);
  const d2 = generateLevelDressing(lvl);
  assert.deepEqual(d1, d2, "Modular environment dressing must be identical across clients");
  assert.ok(d1.lamps.length > 0, "Dressing should place overhead corridor lamps");
  assert.ok(
    d1.decals.some((d) => d.kind === "warning"),
    "Dressing should place Oracle warning decals under hazards"
  );
  console.log(
    `[PASS 07] Deterministic biome (${b1.name}) & modular dressing (${d1.lamps.length} lamps, ${d1.pipes.length} pipes, ${d1.decals.length} decals) verified`
  );
}

testPrngAndDaily();
testGeneratorDeterminismAnd500Seeds();
testDeterministicHazards();
testScoringAndShare();
testPhysicsAndServerValidation();
testTutorialAndCampaign();
testBiomesAndDressingDeterminism();
console.log("\nALL 7 HALFSIGHT CORE UNIT TEST SUITES PASSED!");
