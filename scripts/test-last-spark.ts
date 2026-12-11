import assert from "node:assert/strict";
import { ALL_COLLECTIBLES, LAST_SPARK_LEVELS, WORLD_THEMES } from "../src/lib/lastSpark/levels";
import { LastSparkPhysicsWorld } from "../src/lib/lastSpark/physics";
import { createInitialPuzzleState, isDoorUnlocked } from "../src/lib/lastSpark/puzzleLogic";
import { computeLastSparkStars } from "../src/lib/lastSpark/storage";

function main() {
  console.log("1) Checking 5 worlds, 10 handcrafted levels, and 10 collectibles...");
  assert.equal(Object.keys(WORLD_THEMES).length, 5);
  assert.equal(LAST_SPARK_LEVELS.length, 10);
  assert.equal(ALL_COLLECTIBLES.length, 10);

  for (const level of LAST_SPARK_LEVELS) {
    assert.ok(level.chargingDocks.length >= 1, `Level ${level.id} must have a charging dock`);
    assert.ok(level.energyCells.length >= 2, `Level ${level.id} must have energy cells`);
    const init = createInitialPuzzleState(level);
    assert.equal(isDoorUnlocked(level, init), false, `Level ${level.id} must start locked`);

    // Solve each level's exact puzzle(s) and verify the exit unlocks!
    if (level.mechanic === "charging_basics") {
      init.collectedCells = level.energyCells.map((c) => c.id);
      init.chargedAtDock = true;
    }
    if (level.routingNodes) {
      for (const n of level.routingNodes) init.routingRots[n.id] = n.targetRot;
    }
    if (level.crates && level.pressurePlates) {
      level.pressurePlates.forEach((p, idx) => {
        const c = level.crates![idx];
        init.cratePositions[c.id] = { x: p.x, z: p.z };
      });
    }
    if (level.powerSlots && level.portableBatteries) {
      level.powerSlots.forEach((s, idx) => {
        init.slottedBatteries[s.id] = level.portableBatteries![idx].id;
      });
    }
    if (level.lightPuzzle) {
      for (const m of level.lightPuzzle.mirrors) {
        init.mirrorAngles[m.id] = m.targetAngleDeg;
      }
    }
    if (level.sequenceOrder) {
      init.sequenceProgress = [...level.sequenceOrder];
    }
    if (level.powerBalance) {
      for (const s of level.powerBalance.systems) {
        init.powerAllocations[s.id] = s.targetPower;
      }
    }
    if (level.hasReactor) {
      init.reactorIgnited = true;
    }

    assert.equal(isDoorUnlocked(level, init), true, `Level ${level.id} (${level.mechanic}) must unlock when solved`);
  }
  console.log("   ✓ All 10 levels & 6 puzzle mechanics solved cleanly!");

  console.log("2) Checking physics movement, jumping, wall clamping & floor stability...");
  const lvl1 = LAST_SPARK_LEVELS[0];
  const phys = new LastSparkPhysicsWorld(lvl1);
  // Jump and land
  phys.step(1 / 60, 0, -1, true, false, false);
  assert.ok(phys.player.vy > 5, "Jump impulse applied");
  for (let i = 0; i < 90; i++) phys.step(1 / 60, 0, -1, false, false, false);
  assert.ok(phys.player.y >= 0, "Never falls through floor");
  assert.equal(phys.player.grounded, true, "Lands stably on ground");
  // Attempt to walk out of bounds
  for (let i = 0; i < 300; i++) phys.step(1 / 60, 1, 0, false, true, false);
  assert.ok(phys.player.x <= lvl1.roomWidth / 2, "Clamped inside room walls");
  phys.dispose();

  // Star rating check
  assert.equal(
    computeLastSparkStars({
      timeSec: 30,
      parTimeSec: 45,
      batteryPct: 80,
      collectedInLevel: 1,
      totalCollectiblesInLevel: 1,
    }),
    3
  );

  console.log("ALL LAST SPARK TESTS PASSED ✓");
}

main();
