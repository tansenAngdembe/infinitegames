/**
 * Automated unit tests for CREASE (Solo 3D paper-folding puzzle-platformer).
 * Run with: npx tsx scripts/test-crease.ts
 */
import assert from "node:assert/strict";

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

async function main() {
  await runCoreTests();
  console.log("\nALL CREASE TESTS PASSED!");
  process.exit(0);
}

main().catch((err) => {
  console.error("\nCREASE TEST FAILED:", err);
  process.exit(1);
});
