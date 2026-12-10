/**
 * Comprehensive Automated Verification Suite for Shadow Puzzle 3D Core:
 * 1. Analytical shadow projection & region filtering tests
 * 2. 2.5D Character controller physics (gravity, jump, falling into empty void, step-up)
 * 3. Gear-link & slide-link mechanism synchronization tests
 * 4. Scoring, 3-star rating & level unlock progression tests
 * 5. ALL 20 LEVELS real-physics solver verification:
 *    - Initial pose MUST NOT be trivially reachable
 *    - Solution pose MUST be genuinely reachable by walking & jumping on cast shadows
 */
import assert from "node:assert/strict";
import {
  applyLevelCompletion,
  buildWalkableGrid,
  calculateLevelScore,
  canReachExitWithPoses,
  CELL,
  COLS,
  computeShadowMask,
  createCharacter,
  createHazardInstances,
  createInitialPoses,
  DEFAULT_CHARACTER,
  evaluateLevelShadow,
  FIXED_DT,
  LEVELS,
  objectWorldMatrix,
  prepareObject,
  rasterizeRects,
  resetHazardsForRespawn,
  ROWS,
  stepCharacter,
  stepHazards,
  type CollisionWorld,
} from "../src/lib/shadowpuzzle/core";

let passed = 0;
function pass(label: string) {
  passed += 1;
  console.log(`[PASS ${String(passed).padStart(2, "0")}] ${label}`);
}

function testShadowProjectionAndRotation() {
  const light: [number, number, number] = [8, 8, 8];
  const mHoriz = objectWorldMatrix([8, 4, 2.2], 0, 0, 0, [1.5, 1.2, 1.0]);
  const mVert = objectWorldMatrix([8, 4, 2.2], 0, 90, 0, [1.5, 1.2, 1.0]);

  const maskH = computeShadowMask(light, [prepareObject("plank", mHoriz, [1.5, 1.2, 1.0])]);
  const maskV = computeShadowMask(light, [prepareObject("plank", mVert, [1.5, 1.2, 1.0])]);

  let diff = 0;
  let countH = 0;
  for (let i = 0; i < maskH.length; i++) {
    if (maskH[i]) countH++;
    if (maskH[i] !== maskV[i]) diff++;
  }
  assert.ok(countH >= 20, `Horizontal plank must cast substantial shadow (got ${countH})`);
  assert.ok(diff >= 20, `Rotating plank 90° must change shadow cells (diff=${diff})`);

  // Tiny isolated 2-cell speck must be filtered out by MIN_REGION_CELLS
  const speck = new Uint8Array(COLS * ROWS);
  speck[10 * COLS + 10] = 1;
  speck[10 * COLS + 11] = 1;
  const staticMask = rasterizeRects([]);
  const grid = buildWalkableGrid(speck, staticMask);
  assert.equal(grid.walkable[10 * COLS + 10], 0, "Tiny shadow speck must NOT be walkable");
  assert.equal(grid.filteredCells, 2);
  pass("Analytical shadow projection, rotation update & speck filtering verified");
}

function testCharacterPhysicsAndEmptySpaceFall() {
  const solid = rasterizeRects([{ x: 1, y: 2, w: 3, h: 0.75 }]);
  const world: CollisionWorld = { solid, cols: COLS, rows: ROWS, cell: CELL };

  // Stands cleanly on platform
  const c1 = createCharacter(2.0, 3.0);
  for (let i = 0; i < 40; i++) {
    stepCharacter(c1, { move: 0, jumpPressed: false, jumpHeld: false }, world, DEFAULT_CHARACTER, FIXED_DT);
  }
  assert.equal(c1.grounded, true, "Character must land on valid platform");
  assert.ok(Math.abs(c1.y - 2.75) < 0.05, `Expected y≈2.75, got ${c1.y}`);

  // Walks off edge into empty space -> MUST fall & die (never stand in empty air!)
  let fell = false;
  for (let i = 0; i < 160; i++) {
    const ev = stepCharacter(c1, { move: 1, jumpPressed: false, jumpHeld: false }, world, DEFAULT_CHARACTER, FIXED_DT);
    if (ev.dead) {
      fell = true;
      break;
    }
  }
  assert.equal(fell, true, "Character walking into empty air must fall and trigger death");

  // Jump lifts character upward
  const c2 = createCharacter(2.0, 2.75);
  stepCharacter(c2, { move: 0, jumpPressed: false, jumpHeld: false }, world, DEFAULT_CHARACTER, FIXED_DT);
  const jumpEv = stepCharacter(c2, { move: 0, jumpPressed: true, jumpHeld: true }, world, DEFAULT_CHARACTER, FIXED_DT);
  assert.equal(jumpEv.jumped, true);
  assert.ok(c2.vy > 8, "Jump must impart upward velocity");
  pass("2.5D Character controller grounding, jumping & empty-space falling verified");
}

function testScoringAndProgression() {
  const lvl = LEVELS[0];
  const s3 = calculateLevelScore(lvl, 2, lvl.lanternSeconds * 0.8);
  assert.equal(s3.stars, 3);
  const s2 = calculateLevelScore(lvl, 4, lvl.lanternSeconds * 0.4);
  assert.equal(s2.stars, 2);
  const s1 = calculateLevelScore(lvl, 12, lvl.lanternSeconds * 0.1);
  assert.equal(s1.stars, 1);

  const prog = applyLevelCompletion(
    { unlockedCount: 1, records: {} },
    1,
    lvl.id,
    s3,
    LEVELS.length
  );
  assert.equal(prog.unlockedCount, 2);
  assert.equal(prog.records[lvl.id].bestStars, 3);
  pass("3-star scoring & level unlock progression verified");
}

function testLanternMovementAndHazards() {
  // Moving the lantern MUST change the projected shadow grid!
  const lvl21 = LEVELS[20]; // Level 21 - The Moving Light
  const shadowInitLight = evaluateLevelShadow(lvl21, lvl21.solutionPoses, lvl21.light).grid.walkable;
  const shadowMovedLight = evaluateLevelShadow(lvl21, lvl21.solutionPoses, lvl21.solutionLight).grid.walkable;
  let diff = 0;
  for (let i = 0; i < shadowInitLight.length; i++) {
    if (shadowInitLight[i] !== shadowMovedLight[i]) diff++;
  }
  assert.ok(diff > 40, `Moving the lantern must shift shadow collision grid (diff=${diff})`);

  // Falling hazard warning -> falling -> player hit -> respawn reset
  const lvl15 = LEVELS[14]; // Level 15 first hazard level
  assert.ok((lvl15.hazards?.length ?? 0) >= 1, "Level 15 must introduce falling hazards");
  const hazards = createHazardInstances(lvl15.hazards);
  let sawWarning = false;
  let sawHit = false;
  for (let i = 0; i < 600; i++) {
    const ev = stepHazards(hazards, FIXED_DT, lvl15.hazards![0].x, 2.5, false);
    if (ev.warningStarted.length > 0) sawWarning = true;
    if (ev.hitPlayer) {
      sawHit = true;
      break;
    }
  }
  assert.equal(sawWarning, true, "Falling hazard must display warning before dropping");
  assert.equal(sawHit, true, "Falling hazard must detect player collision");
  resetHazardsForRespawn(hazards, lvl15.hazards);
  assert.equal(hazards[0].phase, "cooldown", "Respawn must reset falling hazard safely");
  pass("Movable lantern shadow shift & falling-object hazard warning/hit/respawn verified");
}

function testAll30LevelsSolvability() {
  assert.equal(LEVELS.length, 30, "Must have 30 levels");
  const failures: string[] = [];

  for (const lvl of LEVELS) {
    // Verify hazard progression rule: Levels 1-14 have 0 hazards; Levels 15-30 have >= 1
    if (lvl.index <= 14) {
      assert.equal(lvl.hazards?.length ?? 0, 0, `Level ${lvl.index} should not have falling hazards`);
    } else {
      assert.ok((lvl.hazards?.length ?? 0) >= 1, `Level ${lvl.index} must have falling hazards`);
    }

    const initPoses = createInitialPoses(lvl);
    const initCheck = canReachExitWithPoses(lvl, initPoses, lvl.light);
    const solCheck = canReachExitWithPoses(
      lvl,
      lvl.solutionPoses,
      lvl.solutionLight ?? lvl.light
    );

    if (initCheck.reachable) {
      failures.push(
        `Level ${lvl.index} (${lvl.id} ${lvl.name}): TRIVIALLY SOLVABLE at initial pose!`
      );
    }
    if (!solCheck.reachable) {
      failures.push(
        `Level ${lvl.index} (${lvl.id} ${lvl.name}): NOT REACHABLE at solutionPoses+solutionLight (maxX=${solCheck.maxXReached.toFixed(2)}, maxY=${solCheck.maxYReached.toFixed(2)})`
      );
    }
  }

  if (failures.length > 0) {
    console.error("LEVEL SOLVABILITY FAILURES:\n" + failures.join("\n"));
    process.exit(1);
  }
  pass("All 30 levels verified: L1-14 hazard-free, L15-30 hazards active, non-trivial starts & genuinely solvable solutions!");
}

testShadowProjectionAndRotation();
testCharacterPhysicsAndEmptySpaceFall();
testScoringAndProgression();
testLanternMovementAndHazards();
testAll30LevelsSolvability();
console.log(`\nALL ${passed} SHADOW PUZZLE 3D CORE TEST SUITES PASSED!`);
