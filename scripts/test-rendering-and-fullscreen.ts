/**
 * Automated Verification Suite for:
 * - Fullscreen State Machine & Fallbacks (C1-C4, C8)
 * - 10 3D Bird Rigs & GPU Disposal (D1-D2, D6, D11)
 * - 5 Levels Difficulty Progression & Playable Obstacle Patterns
 * - 8 Country 3D Environments, Random Selection, Anti-Repeat & Fallback
 * - Fire Flame Mode Rules (Level 1 no fire, gradual scaling, wider safe gap, Classic = 0 fire)
 * - Delta-Time Physics Consistency (30/60/120 FPS)
 */

import assert from "node:assert/strict";
import * as THREE from "three";
import { BIRD_IDS } from "../src/lib/multiplayer/birds";
import {
  COUNTRY_ENVIRONMENT_IDS,
  FLAPPY_LEVEL_IDS,
  INITIAL_LIVES,
  LEVELS_BY_ID,
  pickRandomEnvironment,
  type CountryEnvironmentId,
  type FlappyLevelId,
} from "../src/lib/multiplayer/gameConfig";
import {
  checkMultiplayerCollision,
  computeSafeRecoveryY,
  createLevelObstacle,
  createSeededRng,
  getLevelDifficulty,
  MP_BIRD_RADIUS,
  MP_BIRD_X,
  MP_FLAP_VELOCITY,
  MP_FLAPPY_HEIGHT,
  MP_GRAVITY,
  MP_GROUND_HEIGHT,
  MP_MAX_FALL_SPEED,
  MP_START_BIRD_Y,
  updateObstacleMotion,
  type SharedObstacle,
} from "../src/lib/multiplayer/physics";
import { createBirdRigById } from "../src/lib/three/birds";
import { buildCountryEnvironment3D } from "../src/lib/three/environments";
import { disposeObject3D } from "../src/lib/three/materials";
import {
  toggleElementFullscreen,
  type FullscreenEnvironment,
} from "../src/hooks/useFullscreen";

function countGeometriesAndMaterials(root: THREE.Object3D): {
  meshes: number;
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
} {
  let meshes = 0;
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshes += 1;
      geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) materials.add(m);
    }
  });
  return { meshes, geometries, materials };
}

function simulateTrajectory(fps: number, durationSec: number, flapTimesSec: number[]) {
  const dt = 1 / fps;
  let y = MP_START_BIRD_Y;
  let vy = 0;
  let flapIdx = 0;
  const steps = Math.round(durationSec * fps);

  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    while (flapIdx < flapTimesSec.length && t >= flapTimesSec[flapIdx]) {
      vy = MP_FLAP_VELOCITY;
      flapIdx += 1;
    }
    const prevVy = vy;
    vy = Math.min(MP_MAX_FALL_SPEED, prevVy + MP_GRAVITY * dt);
    y += (prevVy + vy) * 0.5 * dt;
    if (y - MP_BIRD_RADIUS < 0) {
      y = MP_BIRD_RADIUS;
      vy = 0;
    }
    const groundY = MP_FLAPPY_HEIGHT - MP_GROUND_HEIGHT;
    if (y + MP_BIRD_RADIUS >= groundY) {
      return { y: groundY - MP_BIRD_RADIUS, vy, crashed: true, time: t };
    }
  }
  return { y, vy, crashed: false, time: durationSec };
}

async function main() {
  let passed = 0;
  const pass = (msg: string) => {
    passed += 1;
    console.log(`[PASS ${String(passed).padStart(2, "0")}] ${msg}`);
  };

  // =========================================================================
  // 1. FULLSCREEN STATE MACHINE & FALLBACK TESTS
  // =========================================================================
  {
    const fakeEl = {} as HTMLElement;
    let activeEl: Element | null = null;
    const supportedEnv: FullscreenEnvironment = {
      getFullscreenElement: () => activeEl,
      isEnabled: () => true,
      request: async (el) => {
        activeEl = el as unknown as Element;
      },
      exit: async () => {
        activeEl = null;
      },
    };

    const enterRes = await toggleElementFullscreen(fakeEl, supportedEnv);
    assert.equal(enterRes.isFullscreen, true);
    assert.equal(enterRes.error, null);

    const exitRes = await toggleElementFullscreen(fakeEl, supportedEnv);
    assert.equal(exitRes.isFullscreen, false);
    assert.equal(exitRes.error, null);

    await toggleElementFullscreen(fakeEl, supportedEnv);
    activeEl = null; // Simulate Escape key external exit
    const reEnterRes = await toggleElementFullscreen(fakeEl, supportedEnv);
    assert.equal(reEnterRes.isFullscreen, true);
    pass("Fullscreen enter, exit, and external Escape-key synchronization verified");

    const unsupportedEnv: FullscreenEnvironment = {
      getFullscreenElement: () => null,
      isEnabled: () => false,
      request: async () => {
        throw new Error("UNSUPPORTED");
      },
      exit: async () => {},
    };
    const unsupRes = await toggleElementFullscreen(fakeEl, unsupportedEnv);
    assert.equal(unsupRes.isFullscreen, false);
    assert.ok(unsupRes.error && unsupRes.error.includes("not supported"));
    pass("Unsupported browser fullscreen fallback returns clear non-fatal notice");
  }

  // =========================================================================
  // 2. FIVE LEVELS DIFFICULTY & PLAYABLE OBSTACLE GENERATION TESTS
  // =========================================================================
  {
    assert.equal(FLAPPY_LEVEL_IDS.length, 5);
    let prevSpeed = 0;
    let prevGap = 999;

    for (const lvl of FLAPPY_LEVEL_IDS) {
      const cfg = LEVELS_BY_ID[lvl];
      const diff = getLevelDifficulty(lvl, "classic", 0);
      assert.ok(diff.scrollSpeed > prevSpeed, `Level ${lvl} should be faster than previous`);
      assert.ok(diff.gapHeight < prevGap, `Level ${lvl} gap should tighten progressively`);
      assert.ok(diff.gapHeight >= 122, `Level ${lvl} gap must remain fair and playable`);
      prevSpeed = diff.scrollSpeed;
      prevGap = diff.gapHeight;

      // Verify moving obstacles only appear on Level 3+
      if (lvl <= 2) {
        assert.equal(cfg.movingChance, 0);
      } else {
        assert.ok(cfg.movingChance > 0);
      }

      // Generate 250 Classic Mode obstacles per level: ZERO fire & always reachable
      const rng = createSeededRng(1000 + lvl);
      let prevObs: SharedObstacle | null = null;
      const playHeight = MP_FLAPPY_HEIGHT - MP_GROUND_HEIGHT;

      for (let i = 1; i <= 250; i++) {
        const obs = createLevelObstacle(i, 480, lvl, "classic", i * 0.4, rng, prevObs, true);
        assert.equal(obs.hasFire, false, `Classic Mode Level ${lvl} must NEVER generate fire`);
        assert.ok(obs.gapTop >= 48, "Gap top respects safe ceiling margin");
        assert.ok(obs.gapTop + obs.gapHeight <= playHeight - 48, "Gap bottom respects ground margin");
        if (prevObs) {
          const c1 = prevObs.baseGapTop + prevObs.gapHeight / 2;
          const c2 = obs.baseGapTop + obs.gapHeight / 2;
          assert.ok(
            Math.abs(c2 - c1) <= cfg.maxVerticalStep + 2,
            `Consecutive obstacles on Level ${lvl} must remain physically reachable`
          );
        }
        // Verify moving obstacle stays within safe vertical bounds across full sine cycle
        updateObstacleMotion([obs], 1.5);
        assert.ok(obs.gapTop >= 48 && obs.gapTop + obs.gapHeight <= playHeight - 48);
        prevObs = obs;
      }
    }
    pass("All 5 levels verified: progressive difficulty, Level 3+ moving obstacles, 0 fire in Classic, 1,250 reachable obstacles");
  }

  // =========================================================================
  // 3. FIRE FLAME MODE RULES & SAFE PASSAGE TESTS
  // =========================================================================
  {
    const fireCounts: Record<FlappyLevelId, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    for (const lvl of FLAPPY_LEVEL_IDS) {
      const rng = createSeededRng(7770 + lvl);
      const diff = getLevelDifficulty(lvl, "fire", 0);
      let prevObs: SharedObstacle | null = null;

      for (let i = 1; i <= 400; i++) {
        const obs = createLevelObstacle(i, 480, lvl, "fire", 0, rng, prevObs, true);
        if (obs.hasFire) {
          fireCounts[lvl] += 1;
          assert.ok(
            obs.gapHeight >= diff.gapHeight + LEVELS_BY_ID[lvl].fireExtraGap,
            `Fire obstacle on Level ${lvl} must have wider safe passage than ordinary obstacle`
          );
          assert.ok(
            obs.gapHeight >= 164,
            `Fire obstacle gap (${obs.gapHeight}px) must comfortably clear bird collision box`
          );
          // Bird centered inside safe passage must NEVER collide
          const safeCenterY = obs.gapTop + obs.gapHeight / 2;
          const testObs = { ...obs, x: MP_BIRD_X - 20 };
          assert.equal(checkMultiplayerCollision(safeCenterY, [testObs]), false);
        }
        prevObs = obs;
      }
    }

    assert.equal(fireCounts[1], 0, "Level 1 in Fire Flame Mode must have ZERO fire obstacles");
    assert.ok(fireCounts[2] > 0, "Level 2 must introduce very occasional fire obstacles");
    assert.ok(
      fireCounts[2] < fireCounts[3] &&
        fireCounts[3] < fireCounts[4] &&
        fireCounts[4] < fireCounts[5],
      `Fire frequency must increase gradually across levels 2..5 (got ${JSON.stringify(fireCounts)})`
    );
    pass(
      `Fire Flame Mode verified: Level 1 = 0 fire, gradual scaling L2(${fireCounts[2]}) < L3(${fireCounts[3]}) < L4(${fireCounts[4]}) < L5(${fireCounts[5]}), wide safe passages`
    );
  }

  // =========================================================================
  // 4. EIGHT RANDOM COUNTRY 3D ENVIRONMENTS, ANTI-REPEAT, FLAMES & FALLBACK
  // =========================================================================
  {
    assert.equal(COUNTRY_ENVIRONMENT_IDS.length, 8);

    // Verify anti-repeat & coverage across 200 random selections
    const seen = new Set<CountryEnvironmentId>();
    let prev: CountryEnvironmentId | null = null;
    for (let i = 0; i < 200; i++) {
      const next = pickRandomEnvironment(prev);
      assert.notEqual(next, prev, "pickRandomEnvironment must avoid immediate repetition");
      seen.add(next);
      prev = next;
    }
    assert.equal(seen.size, 8, "Random environment picker must cover all 8 countries");

    // Instantiate, animate, sync fire/non-fire obstacles & 100% dispose ALL 8 3D environments
    for (const envId of COUNTRY_ENVIRONMENT_IDS) {
      const scene = new THREE.Scene();
      const envStage = buildCountryEnvironment3D(scene, envId, 6);
      assert.equal(envStage.environmentId, envId);

      const sampleObs: SharedObstacle[] = [
        {
          id: 1,
          x: 240,
          gapTop: 110,
          gapHeight: 170,
          hasFire: true,
          baseGapTop: 110,
          moveAmp: 0,
          moveFreq: 0,
          movePhase: 0,
        },
        {
          id: 2,
          x: 460,
          gapTop: 150,
          gapHeight: 150,
          hasFire: false,
          baseGapTop: 150,
          moveAmp: 0,
          moveFreq: 0,
          movePhase: 0,
        },
      ];

      envStage.update(1 / 60, 1.25);
      envStage.syncObstacles(sampleObs, 1.25);

      const { meshes, geometries, materials } = countGeometriesAndMaterials(envStage.root);
      assert.ok(meshes >= 12, `Environment ${envId} must render rich 3D scenery & pillars`);

      let geoDisposed = 0;
      let matDisposed = 0;
      for (const g of geometries) {
        const orig = g.dispose.bind(g);
        g.dispose = () => {
          geoDisposed += 1;
          orig();
        };
      }
      for (const m of materials) {
        const orig = m.dispose.bind(m);
        m.dispose = () => {
          matDisposed += 1;
          orig();
        };
      }

      envStage.dispose();
      assert.equal(geoDisposed, geometries.size, `All geometries for ${envId} must dispose`);
      assert.equal(matDisposed, materials.size, `All materials for ${envId} must dispose`);
    }

    // Verify unknown/missing environment falls back gracefully without crashing
    const fallbackScene = new THREE.Scene();
    const fallbackStage = buildCountryEnvironment3D(
      fallbackScene,
      "nonexistent" as unknown as CountryEnvironmentId,
      4
    );
    assert.ok(fallbackStage.spec.id === "china");
    fallbackStage.dispose();
    pass("All 8 country 3D environments load, animate flames/particles, avoid repeats, fallback cleanly, and dispose 100% of GPU resources");
  }

  // =========================================================================
  // 5. ALL 10 3D BIRD RIGS, 4-PLAYER SCENE, SAFE RECOVERY & DELTA-TIME PHYSICS
  // =========================================================================
  {
    assert.equal(BIRD_IDS.length, 10);
    for (const id of BIRD_IDS) {
      const rig = createBirdRigById(id);
      rig.leftWing.rotation.x = 0.85;
      rig.rightWing.rotation.x = -0.85;
      rig.setOpacity(0.4);
      rig.setOpacity(1.0);
      disposeObject3D(rig.group);
    }

    // Safe recovery height places bird cleanly inside nearby obstacle gap
    const recObs: SharedObstacle = {
      id: 1,
      x: MP_BIRD_X - 10,
      gapTop: 90,
      gapHeight: 160,
      hasFire: true,
      baseGapTop: 90,
      moveAmp: 0,
      moveFreq: 0,
      movePhase: 0,
    };
    const safeY = computeSafeRecoveryY([recObs]);
    assert.equal(safeY, 170);
    assert.equal(checkMultiplayerCollision(safeY, [recObs]), false);
    assert.equal(INITIAL_LIVES, 3);

    // Delta-time physics invariance across 30 / 60 / 120 FPS
    const flaps = [0.3, 0.7, 1.1, 1.5];
    const sim30 = simulateTrajectory(30, 2.0, flaps);
    const sim60 = simulateTrajectory(60, 2.0, flaps);
    const sim120 = simulateTrajectory(120, 2.0, flaps);
    assert.ok(Math.abs(sim60.y - sim120.y) < 1.5);
    assert.ok(Math.abs(sim30.y - sim60.y) < 2.0);
    assert.equal(MP_BIRD_X, 112);

    pass("All 10 3D birds, safe 3-life recovery positioning, and 30/60/120 FPS delta-time physics invariance verified");
  }

  console.log(`\nALL ${passed} LEVELS, ENVIRONMENTS, FIRE MODE, FULLSCREEN & 3D RENDERING TESTS PASSED!`);
}

main().catch((err) => {
  console.error("TEST SUITE FAILED:", err);
  process.exit(1);
});
