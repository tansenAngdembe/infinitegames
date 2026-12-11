/**
 * Comprehensive unit tests for Hollow Orbit pure simulation core:
 * 1. Determinism (same seed + identical inputs => byte-identical final state)
 * 2. Gravity flip & landing classification (perfect, normal, stumble, fail)
 * 3. Zod schema validation of all 40 campaign JSON levels
 * 4. Bot solver proving ALL 40/40 levels are completable
 * 5. Ghost recorder & playback round-trip fidelity
 * 6. Star scoring (1, 2, 3 stars) & share string formatting
 * 7. Daily Orbit & Endless Descent procedural level solvability
 */
import assert from "node:assert/strict";
import {
  buildShareResultText,
  calculateStarResult,
  classifyLanding,
  createInitialExplorerState,
  FIXED_DT,
  GhostPlayback,
  GhostRecorder,
  levelsFileSchema,
  stepSimulation,
  verifyLevelCompletable,
} from "../src/lib/hollowOrbit/core";
import {
  CAMPAIGN_LEVELS,
  getDailyOrbitLevel,
  getEndlessOrbitLevel,
} from "../src/lib/hollowOrbit/levels";

function testDeterminism() {
  const lvl = CAMPAIGN_LEVELS[0]!;
  const a = createInitialExplorerState(lvl);
  const b = createInitialExplorerState(lvl);

  for (let tick = 0; tick < 180; tick++) {
    const inp = {
      steer: (tick % 40 < 20 ? 1 : -1) as -1 | 0 | 1,
      flipPressed: tick === 25,
    };
    stepSimulation(lvl, a, inp, false, FIXED_DT);
    stepSimulation(lvl, b, inp, false, FIXED_DT);
  }
  assert.deepEqual(a, b, "Identical inputs must produce byte-identical simulation state");
  console.log("[PASS 01] 60 Hz deterministic simulation verified");
}

function testLandingClassification() {
  assert.equal(classifyLanding(8.5, null), "perfect");
  assert.equal(classifyLanding(14.0, null), "normal");
  assert.equal(classifyLanding(19.0, null), "stumble");
  assert.equal(classifyLanding(26.0, null), "fail");
  assert.equal(
    classifyLanding(5.0, { id: "h", angle: 0, halfSpan: 0.2, kind: "lava" }),
    "fail"
  );
  assert.equal(
    classifyLanding(15.0, { id: "s", angle: 0, halfSpan: 0.2, kind: "safe" }),
    "perfect"
  );
  console.log("[PASS 02] Landing classification (perfect/normal/stumble/fail) verified");
}

function testAll40LevelsSchemaAndSolver() {
  const parsed = levelsFileSchema.parse(CAMPAIGN_LEVELS);
  assert.equal(parsed.length, 40, "Must contain exactly 40 levels (8 worlds x 5)");

  for (const lvl of parsed) {
    const report = verifyLevelCompletable(lvl);
    assert.equal(
      report.solvable,
      true,
      `Level ${lvl.id} (${lvl.name}) failed bot solver verification!`
    );
  }
  console.log("[PASS 03] All 40/40 JSON levels passed Zod schema & bot solver verification");
}

function testGhostRoundTrip() {
  const lvl = CAMPAIGN_LEVELS[0]!;
  const rec = new GhostRecorder();
  const s1 = createInitialExplorerState(lvl);

  for (let t = 0; t < 150; t++) {
    const inp = {
      steer: (t < 40 ? 1 : t < 100 ? -1 : 0) as -1 | 0 | 1,
      flipPressed: t === 30,
    };
    rec.record(inp);
    stepSimulation(lvl, s1, inp, false, FIXED_DT);
  }

  const exported = rec.export(lvl.id, s1.elapsedSec, s1.flipsUsed);
  assert.ok(exported.spans.length < 15, "RLE ghost tape should be tightly compressed");

  const play = new GhostPlayback(exported);
  const s2 = createInitialExplorerState(lvl);
  for (let t = 0; t < 150; t++) {
    stepSimulation(lvl, s2, play.nextInput(), false, FIXED_DT);
  }
  assert.deepEqual(s1, s2, "Ghost playback must reproduce the exact run");
  console.log("[PASS 04] Ghost RLE recording & deterministic playback round-trip verified");
}

function testStarScoringAndShare() {
  const lvl = CAMPAIGN_LEVELS[0]!;
  const win3 = createInitialExplorerState(lvl);
  win3.status = "won";
  win3.elapsedSec = 9.5;
  win3.flipsUsed = 1;
  win3.collectedSeedIds = lvl.seeds.map((s) => s.id);
  const r3 = calculateStarResult(lvl, win3);
  assert.equal(r3.stars, 3);

  const win2 = { ...win3, elapsedSec: lvl.parTimeSec + 20 };
  assert.equal(calculateStarResult(lvl, win2).stars, 2);

  const win1 = { ...win3, collectedSeedIds: [] };
  assert.equal(calculateStarResult(lvl, win1).stars, 1);

  const share = buildShareResultText(lvl, r3, "https://playgrid.example/games/hollow-orbit");
  assert.ok(share.includes("Hollow Orbit, World 1-1, 3 stars, 1 flip."));
  console.log("[PASS 05] 1-3 star scoring & share result string verified");
}

function testDailyAndEndless() {
  const { dateKey, level: daily1 } = getDailyOrbitLevel(new Date("2026-12-11T05:00:00Z"));
  const { level: daily2 } = getDailyOrbitLevel(new Date("2026-12-11T22:00:00Z"));
  assert.equal(dateKey, "2026-12-11");
  assert.deepEqual(daily1, daily2, "Daily Orbit must be deterministic per UTC day");
  assert.equal(verifyLevelCompletable(daily1).solvable, true);

  for (let stage = 1; stage <= 5; stage++) {
    const endless = getEndlessOrbitLevel(stage);
    assert.equal(verifyLevelCompletable(endless).solvable, true);
  }
  console.log("[PASS 06] Daily Orbit & Endless Descent procedural levels verified solvable");
}

testDeterminism();
testLandingClassification();
testAll40LevelsSchemaAndSolver();
testGhostRoundTrip();
testStarScoringAndShare();
testDailyAndEndless();
console.log("\nALL 6 HOLLOW ORBIT CORE UNIT TEST SUITES PASSED!");
