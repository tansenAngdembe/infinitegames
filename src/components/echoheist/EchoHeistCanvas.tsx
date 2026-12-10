"use client";

import {
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Vignette,
} from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import * as THREE from "three";
import {
  FIXED_DT,
  FIXED_HZ,
  formatTimerSeconds,
  getComboLabelKey,
  gridToWorldCenter,
  type EchoState,
  type LootState,
  type PowerUpType,
  type VaultGrid,
} from "@/lib/echoheist/core";
import { echoHeistAudio } from "@/lib/echoheist/audio";
import { t, type I18nKey } from "@/lib/echoheist/i18n";
import { useEchoHeistStore, type HudSnapshot } from "@/lib/echoheist/store";
import { EchoCharacter } from "./EchoCharacter";
import type { EchoRuntimeRef, FloatingPopup } from "./runtime";
import { ThiefCharacter } from "./ThiefCharacter";
import { VaultEnvironment } from "./VaultEnvironment";
import { VaultItemsAndEffects } from "./VaultItemsAndEffects";

interface SceneContentProps {
  runtimeRef: MutableRefObject<EchoRuntimeRef>;
  vault: VaultGrid;
  echoList: EchoState[];
  lootSlots: LootState[];
  powerUpType: PowerUpType | null;
  popups: FloatingPopup[];
  onVaultChanged: (
    nextVault: VaultGrid,
    nextEchoes: EchoState[],
    nextLoot: LootState[],
    nextPowerUp: PowerUpType | null
  ) => void;
  onAddPopup: (x: number, z: number, text: string, color: string) => void;
}

function pollMergedInput(rt: EchoRuntimeRef): void {
  const keys = rt.keys;
  let mx = 0;
  let my = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;

  // Merge mobile virtual joystick
  if (Math.hypot(rt.mobileMoveX, rt.mobileMoveY) > 0.08) {
    mx = rt.mobileMoveX;
    my = rt.mobileMoveY;
  }

  let sneak =
    keys.has("ShiftLeft") || keys.has("ShiftRight") || rt.mobileSneak;
  let usePowerUp = rt.queuedPowerUpPress;

  // Gamepad API support (Standard Gamepad Mapping)
  if (typeof navigator !== "undefined" && navigator.getGamepads) {
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad) continue;
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (Math.hypot(ax, ay) > 0.18) {
        mx = ax;
        my = ay;
      }
      if (pad.buttons[4]?.pressed || pad.buttons[6]?.pressed) {
        sneak = true;
      }
      if (pad.buttons[0]?.pressed || pad.buttons[2]?.pressed) {
        usePowerUp = true;
      }
      break;
    }
  }

  rt.queuedPowerUpPress = false;
  rt.liveInput.moveX = mx;
  rt.liveInput.moveY = my;
  rt.liveInput.sneak = sneak;
  rt.liveInput.usePowerUp = usePowerUp;
}

function buildHudSnapshot(rt: EchoRuntimeRef): HudSnapshot {
  const s = rt.sim.getState();
  const lootCollected = s.loot.filter((l) => l.collected).length;
  const remainingPar = s.roundParTicks - s.roundTimerTicks;
  return {
    round: s.round,
    lootCollected,
    lootTotal: s.loot.length,
    exitUnlocked: s.exitUnlocked,
    heldPowerUp: s.player.heldPowerUp,
    smokeRemainingSec: s.smoke ? s.smoke.ticksRemaining / FIXED_HZ : 0,
    decoyRemainingSec: s.decoy ? s.decoy.ticksRemaining / FIXED_HZ : 0,
    timerText: formatTimerSeconds(s.roundTimerTicks),
    timerUnderPressure: remainingPar < 6 * FIXED_HZ,
    score: s.score,
    echoCount: s.echoes.length,
    sneaking: s.player.sneaking,
    dangerProximity: s.dangerProximity,
    dangerAngle: s.dangerAngle,
    mostDangerousEcho: s.mostDangerousEcho,
  };
}

function EchoHeistScene({
  runtimeRef,
  vault,
  echoList,
  lootSlots,
  powerUpType,
  popups,
  onVaultChanged,
  onAddPopup,
}: SceneContentProps) {
  const mode = useEchoHeistStore((s) => s.mode);
  const settings = useEchoHeistStore((s) => s.saveData.settings);
  const showEchoPaths = useEchoHeistStore((s) => s.showEchoPaths);
  const tutorialStep = useEchoHeistStore((s) => s.tutorialStep);
  const autoReducedQuality = useEchoHeistStore((s) => s.autoReducedQuality);

  const lowQuality =
    settings.quality === "low" ||
    (settings.quality === "auto" && autoReducedQuality);

  const camTargetRef = useRef(new THREE.Vector3());
  const camDesiredPosRef = useRef(new THREE.Vector3());
  const chromaticOffset = useMemo(() => new THREE.Vector2(0, 0), []);
  const hudSyncTimerRef = useRef(0);
  const tutorialHideCounterRef = useRef(0);
  const tutorialStep3TimerRef = useRef(0);

  useFrame((frameState, rawDelta) => {
    const camera = frameState.camera;
    const camTarget = camTargetRef.current;
    const camDesiredPos = camDesiredPosRef.current;
    const rt = runtimeRef.current;
    const dt = Math.min(0.05, Math.max(0.0001, rawDelta));
    rt.elapsed += dt;

    // 1. Adaptive FPS Quality Monitor (auto-lowers bloom & particles if FPS < 45)
    const instFps = 1 / Math.max(0.0001, rawDelta);
    rt.fpsSamples.push(instFps);
    if (rt.fpsSamples.length > 30) rt.fpsSamples.shift();
    rt.fpsCheckTimer += Math.min(0.25, Math.max(0.0001, rawDelta));
    if (rt.fpsCheckTimer >= 1.0 && rt.fpsSamples.length >= 5) {
      rt.fpsCheckTimer = 0;
      const avg =
        rt.fpsSamples.reduce((a, b) => a + b, 0) / rt.fpsSamples.length;
      const st = useEchoHeistStore.getState();
      if (avg < 45 && !st.autoReducedQuality) {
        st.setAutoReducedQuality(true, avg);
      } else if (avg > 56 && st.autoReducedQuality) {
        st.setAutoReducedQuality(false, avg);
      }
    }

    // Decay transient VFX timers
    rt.cameraShake = Math.max(0, rt.cameraShake - dt * 2.8);
    rt.chromaticCatchPulse = Math.max(0, rt.chromaticCatchPulse - dt * 1.4);
    rt.winFlashPulse = Math.max(0, rt.winFlashPulse - dt * 2.0);
    chromaticOffset.set(
      rt.chromaticCatchPulse * 0.0045,
      rt.chromaticCatchPulse * 0.0028
    );

    const store = useEchoHeistStore.getState();

    // 2. Handle "Meet your echo" round-intro reveal countdown
    if (store.screen === "round_intro") {
      rt.echoBirthRevealTime = Math.max(0, rt.echoBirthRevealTime - dt);
      if (rt.echoBirthRevealTime <= 0) {
        store.setScreen("playing");
      }
    }

    // 3. Handle Round Win celebration delay -> advance to next round + spawn Echo
    if (store.screen === "round_win") {
      rt.roundWinDelay = Math.max(0, rt.roundWinDelay - dt);
      if (rt.roundWinDelay <= 0 && rt.pendingNextRoundReplay) {
        const replay = rt.pendingNextRoundReplay;
        rt.pendingNextRoundReplay = null;
        rt.sim.advanceToNextRound(replay);
        const nextState = rt.sim.getState();
        onVaultChanged(
          nextState.vault,
          nextState.echoes,
          nextState.loot,
          nextState.powerUpPickup?.type ?? null
        );
        rt.echoBirthMaxTime = settings.reducedMotion ? 0.8 : 1.9;
        rt.echoBirthRevealTime = rt.echoBirthMaxTime;
        echoHeistAudio.playEchoBorn();
        if (settings.audioCaptions) {
          store.showCaption(t("caption.echoBorn"));
        }
        // Spawn materialization burst at start tile
        const startW = gridToWorldCenter(
          nextState.vault.startTile.x,
          nextState.vault.startTile.y,
          nextState.vault.tileSize
        );
        const newestEcho = nextState.echoes[nextState.echoes.length - 1];
        rt.enqueueParticles({
          x: startW.x,
          y: startW.y,
          color: newestEcho?.profile.emissiveHex ?? "#C084FC",
          count: 28,
          speed: 3.6,
          spreadY: 3.2,
          size: 0.09,
          life: 0.75,
        });

        // In Tutorial: entering Round 2 advances to Step 3 ("Meet Your First Echo")
        if (store.mode === "tutorial") {
          store.setTutorialStep(3);
          tutorialStep3TimerRef.current = 0;
        }
        store.setScreen("round_intro");
      }
    }

    // 4. Hit-stop slow motion on catch (~400ms freeze before Game Over screen)
    const isHitStop = rt.hitStopRemaining > 0;
    if (isHitStop) {
      rt.hitStopRemaining = Math.max(0, rt.hitStopRemaining - dt);
      echoHeistAudio.setSlowMotionMuffle(true);
      if (rt.hitStopRemaining <= 0) {
        echoHeistAudio.setSlowMotionMuffle(false);
        const s = rt.sim.getState();
        if (s.catchAnalysis) {
          store.handleCatch(s.catchAnalysis, buildHudSnapshot(rt));
        }
      }
    } else {
      const slowActive = store.mode === "practice" && store.slowMoEnabled;
      echoHeistAudio.setSlowMotionMuffle(slowActive);
    }

    // 5. Fixed 60 Hz Simulation Step with Time-Scale & Interpolation Alpha
    if (store.screen === "playing" && !isHitStop) {
      const timeScale =
        store.mode === "practice" && store.slowMoEnabled ? 0.5 : 1.0;
      rt.accumulator += dt * timeScale;
      const maxSteps = 5;
      let steps = 0;

      while (rt.accumulator >= FIXED_DT && steps < maxSteps) {
        rt.accumulator -= FIXED_DT;
        steps += 1;
        pollMergedInput(rt);
        const events = rt.sim.step(rt.liveInput);

        for (let i = 0; i < events.length; i++) {
          const ev = events[i];
          switch (ev.type) {
            case "footstep":
              echoHeistAudio.playFootstep(ev.sneaking);
              break;
            case "loot_collected":
              rt.lastStuckProgressTime = rt.elapsed;
              store.setStuckHint(null);
              echoHeistAudio.playLootChime(ev.comboCount);
              if (settings.audioCaptions) store.showCaption(t("caption.loot"));
              store.triggerCombo(getComboLabelKey(ev.comboCount) as I18nKey);
              onAddPopup(ev.x, ev.y, `+${ev.value}`, "#FBBF24");
              rt.enqueueParticles({
                x: ev.x,
                y: ev.y,
                color: "#FBBF24",
                count: 20,
                speed: 3.4,
                spreadY: 3.2,
                size: 0.08,
                life: 0.55,
              });
              // Tutorial Step 1 -> Step 2 on grabbing first gem
              if (store.mode === "tutorial" && store.tutorialStep === 1) {
                store.setTutorialStep(2);
              }
              break;
            case "exit_unlocked":
              rt.lastStuckProgressTime = rt.elapsed;
              echoHeistAudio.playExitUnlocked();
              if (settings.audioCaptions) store.showCaption(t("caption.exit"));
              rt.enqueueParticles({
                x: ev.x,
                y: ev.y,
                color: "#22C55E",
                count: 24,
                speed: 3.0,
                spreadY: 4.0,
                size: 0.085,
                life: 0.7,
              });
              break;
            case "powerup_collected":
              echoHeistAudio.playPowerUpPickup();
              if (settings.audioCaptions) store.showCaption(t("caption.powerup"));
              onAddPopup(ev.x, ev.y, ev.powerUp.toUpperCase(), "#38BDF8");
              rt.enqueueParticles({
                x: ev.x,
                y: ev.y,
                color: "#38BDF8",
                count: 16,
                speed: 2.8,
                size: 0.075,
                life: 0.5,
              });
              break;
            case "powerup_used":
              echoHeistAudio.playPowerUpUse(ev.powerUp);
              if (settings.audioCaptions) {
                store.showCaption(
                  t(
                    ev.powerUp === "smoke"
                      ? "caption.smoke"
                      : ev.powerUp === "decoy"
                        ? "caption.decoy"
                        : "caption.phase"
                  )
                );
              }
              if (ev.powerUp === "smoke") {
                rt.enqueueParticles({
                  x: ev.x,
                  y: ev.y,
                  color: "#CBD5E1",
                  count: 28,
                  speed: 4.0,
                  spreadY: 2.4,
                  size: 0.11,
                  life: 0.75,
                });
                // Tutorial Step 5 completes!
                if (store.mode === "tutorial" && store.tutorialStep === 5) {
                  store.completeTutorial();
                }
              } else if (ev.powerUp === "phase") {
                rt.phaseVfx = {
                  active: true,
                  startX: ev.x,
                  startZ: ev.y,
                  endX: ev.endX ?? ev.x,
                  endZ: ev.endY ?? ev.y,
                  wallX: ev.wallX ?? null,
                  wallZ: ev.wallY ?? null,
                  age: 0,
                  maxAge: 0.45,
                };
                rt.enqueueParticles({
                  x: ev.endX ?? ev.x,
                  y: ev.endY ?? ev.y,
                  color: "#22D3EE",
                  count: 22,
                  speed: 3.8,
                  size: 0.08,
                  life: 0.5,
                });
              } else {
                rt.enqueueParticles({
                  x: ev.x,
                  y: ev.y,
                  color: "#38BDF8",
                  count: 18,
                  speed: 2.6,
                  size: 0.075,
                  life: 0.55,
                });
              }
              break;
            case "echo_alert":
              echoHeistAudio.playSpottingSting();
              if (settings.audioCaptions) store.showCaption(t("caption.alert"));
              break;
            case "player_caught":
              echoHeistAudio.playCatchImpact();
              if (settings.audioCaptions) store.showCaption(t("caption.caught"));
              rt.cameraShake = settings.reducedMotion ? 0 : 1.0;
              rt.chromaticCatchPulse = settings.reducedMotion ? 0 : 1.0;
              rt.hitStopRemaining = settings.reducedMotion ? 0.08 : 0.42;
              rt.enqueueParticles({
                x: ev.analysis.catchX,
                y: ev.analysis.catchY,
                color: "#EF4444",
                count: 34,
                speed: 4.5,
                spreadY: 3.6,
                size: 0.1,
                life: 0.7,
              });
              break;
            case "round_cleared":
              rt.lastStuckProgressTime = rt.elapsed;
              rt.winFlashPulse = 1.0;
              rt.pendingNextRoundReplay = ev.recordedReplay;
              rt.roundWinDelay = settings.reducedMotion ? 0.9 : 1.65;
              echoHeistAudio.playRoundVictory();
              if (settings.audioCaptions) store.showCaption(t("caption.victory"));
              store.handleRoundCleared(ev.breakdown, buildHudSnapshot(rt));
              break;
            default:
              break;
          }
        }
      }

      rt.alpha = Math.max(0, Math.min(1, rt.accumulator / FIXED_DT));

      // Interactive Tutorial Steps 3 -> 4 -> 5 progression
      if (store.mode === "tutorial") {
        const s = rt.sim.getState();
        if (store.tutorialStep === 3) {
          tutorialStep3TimerRef.current += dt;
          if (tutorialStep3TimerRef.current >= 2.2 || s.player.speed > 0.5) {
            store.setTutorialStep(4);
            tutorialHideCounterRef.current = 0;
          }
        } else if (store.tutorialStep === 4) {
          // Player hides safely behind the central cover pillar (x near tile 3..5)
          const coverW = gridToWorldCenter(3, 3, s.vault.tileSize);
          const distToCover = Math.hypot(
            s.player.x - coverW.x,
            s.player.y - coverW.y
          );
          if (distToCover < 2.6 && s.echoes.every((e) => !e.alerted)) {
            tutorialHideCounterRef.current += dt;
            if (tutorialHideCounterRef.current >= 1.1) {
              // Ensure player has Smoke Bomb ready for Step 5!
              if (!s.player.heldPowerUp) {
                rt.sim.grantPowerUp("smoke");
              }
              store.setTutorialStep(5);
            }
          }
        }
      }

      // Contextual stuck hint after 15 seconds with no loot/exit progress
      if (
        store.mode !== "tutorial" &&
        rt.elapsed - rt.lastStuckProgressTime > 15
      ) {
        const s = rt.sim.getState();
        if (!store.stuckHintKey) {
          store.setStuckHint(
            s.exitUnlocked
              ? "stuck.reachExit"
              : s.echoes.length > 0
                ? "stuck.useCover"
                : "stuck.collectLoot"
          );
        }
      }
    }

    // 6. Throttled HUD update (~12 Hz, zero 60 FPS React thrashing!)
    hudSyncTimerRef.current += dt;
    if (hudSyncTimerRef.current >= 0.085) {
      hudSyncTimerRef.current = 0;
      store.updateHud(buildHudSnapshot(rt));
    }

    // 7. Camera Rig: ~55 deg top-down damped follow + look-ahead + running FOV widen
    //    + fixed full-map toggle + cinematic Echo Birth push-in + Win swoop + Catch shake
    const s = rt.sim.getState();
    const p = s.player;
    const worldCenterX = (s.vault.width * s.vault.tileSize) * 0.5;
    const worldCenterZ = (s.vault.height * s.vault.tileSize) * 0.5;

    const px = p.prevX + (p.x - p.prevX) * rt.alpha;
    const pz = p.prevY + (p.y - p.prevY) * rt.alpha;

    const persp = camera as THREE.PerspectiveCamera;
    let targetFov = 45;

    if (store.screen === "round_intro" && s.echoes.length > 0 && !settings.reducedMotion) {
      // Cinematic push-in on newly born Echo ("Meet your echo")
      const newest = s.echoes[s.echoes.length - 1];
      camTarget.set(newest.x, 0.4, newest.y);
      camDesiredPos.set(newest.x, 9.2, newest.y + 6.4);
      targetFov = 40;
    } else if (store.screen === "round_win" && !settings.reducedMotion) {
      // Victory camera swoop around exit portal
      const exitW = gridToWorldCenter(
        s.vault.exitTile.x,
        s.vault.exitTile.y,
        s.vault.tileSize
      );
      const orbit = rt.elapsed * 0.9;
      camTarget.set(exitW.x, 0.5, exitW.y);
      camDesiredPos.set(
        exitW.x + Math.sin(orbit) * 6.5,
        8.6,
        exitW.y + Math.cos(orbit) * 6.5
      );
      targetFov = 42;
    } else if (settings.fixedMapCamera || store.screen === "menu") {
      // Fixed Full-Map overview camera
      const span = Math.max(s.vault.width, s.vault.height) * s.vault.tileSize;
      camTarget.set(worldCenterX, 0, worldCenterZ);
      camDesiredPos.set(worldCenterX, span * 0.92, worldCenterZ + span * 0.56);
      targetFov = 46;
    } else {
      // Angled ~55-degree damped follow with subtle velocity look-ahead
      const lookAhead = settings.reducedMotion ? 0 : 0.24;
      const tx = px + p.vx * lookAhead;
      const tz = pz + p.vy * lookAhead;
      camTarget.set(tx, 0.2, tz);
      // ~55 deg pitch: height ~ 12.6, Z offset ~ 8.8 (atan2(12.6, 8.8) ≈ 55°)
      camDesiredPos.set(tx, 12.6, tz + 8.8);
      // Gentle FOV widen while running
      targetFov =
        !settings.reducedMotion && p.speed > 3.2 && !p.sneaking ? 48.5 : 44.5;
    }

    // Apply subtle screen shake on catch
    if (rt.cameraShake > 0.01 && !settings.reducedMotion) {
      const mag = rt.cameraShake * 0.42;
      camDesiredPos.x += Math.sin(rt.elapsed * 65) * mag;
      camDesiredPos.z += Math.cos(rt.elapsed * 58) * mag;
    }

    const damp = 1 - Math.exp(-dt * 6.5);
    camera.position.lerp(camDesiredPos, damp);
    camera.lookAt(camTarget);

    if (persp.isPerspectiveCamera) {
      const nextFov = persp.fov + (targetFov - persp.fov) * damp;
      if (Math.abs(nextFov - persp.fov) > 0.01) {
        persp.fov = nextFov;
        persp.updateProjectionMatrix();
      }
    }
  });

  return (
    <>
      <color attach="background" args={["#060B18"]} />
      <fog attach="fog" args={["#060B18", 22, 46]} />

      {/* Crisp Neo-Noir Studio Lighting (No real-time shadow maps for 60 FPS mobile!) */}
      <ambientLight intensity={0.62} color="#B8D4FF" />
      <directionalLight position={[14, 24, 16]} intensity={1.15} color="#E0F2FE" />
      <directionalLight position={[-12, 14, -10]} intensity={0.48} color="#818CF8" />

      <VaultEnvironment
        vault={vault}
        runtimeRef={runtimeRef}
        lowQuality={lowQuality}
        reducedMotion={settings.reducedMotion}
      />

      <ThiefCharacter runtimeRef={runtimeRef} />

      {echoList.map((echo, idx) => (
        <EchoCharacter
          key={echo.id}
          echoIndex={idx}
          initialEcho={echo}
          runtimeRef={runtimeRef}
          colorBlindMode={settings.colorBlindMode}
          showPathOverlay={
            (mode === "practice" && showEchoPaths) || mode === "tutorial"
          }
          lowQuality={lowQuality}
          isNewestEcho={idx === echoList.length - 1}
        />
      ))}

      <VaultItemsAndEffects
        runtimeRef={runtimeRef}
        lootSlots={lootSlots}
        powerUpType={powerUpType}
        popups={popups}
        lowQuality={lowQuality}
        tutorialMode={mode === "tutorial"}
        tutorialStep={tutorialStep}
      />

      {/* Selective Post-Processing: Bloom + Vignette + Catch-Only Chromatic Aberration */}
      {!lowQuality && (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={0.72}
            luminanceThreshold={0.78}
            luminanceSmoothing={0.28}
            mipmapBlur
          />
          <Vignette eskil={false} offset={0.28} darkness={0.62} />
          <ChromaticAberration
            blendFunction={BlendFunction.NORMAL}
            offset={chromaticOffset}
            radialModulation={false}
            modulationOffset={0.15}
          />
        </EffectComposer>
      )}
    </>
  );
}

interface EchoHeistCanvasProps {
  runtimeRef: MutableRefObject<EchoRuntimeRef>;
  vault: VaultGrid;
  echoList: EchoState[];
  lootSlots: LootState[];
  powerUpType: PowerUpType | null;
  onVaultChanged: (
    nextVault: VaultGrid,
    nextEchoes: EchoState[],
    nextLoot: LootState[],
    nextPowerUp: PowerUpType | null
  ) => void;
}

export function EchoHeistCanvas({
  runtimeRef,
  vault,
  echoList,
  lootSlots,
  powerUpType,
  onVaultChanged,
}: EchoHeistCanvasProps) {
  const settings = useEchoHeistStore((s) => s.saveData.settings);
  const autoReducedQuality = useEchoHeistStore((s) => s.autoReducedQuality);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const popupIdRef = useRef(1);

  const handleAddPopup = (x: number, z: number, text: string, color: string) => {
    const id = popupIdRef.current++;
    setPopups((prev) => [
      ...prev.slice(-4),
      { id, x, z, text, color, age: 0, maxAge: 0.9 },
    ]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
    }, 900);
  };

  // DPR clamp 1.5 - 2 (drops to 1 when low quality or auto-scaled)
  const dpr: [number, number] =
    settings.quality === "low" ||
    (settings.quality === "auto" && autoReducedQuality)
      ? [1, 1.25]
      : [1, 1.75];

  return (
    <div className="h-full w-full touch-none select-none">
      <Canvas
        dpr={dpr}
        camera={{ fov: 45, near: 0.5, far: 120, position: [12, 16, 20] }}
        gl={{
          antialias: settings.quality !== "low",
          powerPreference: "high-performance",
          alpha: false,
        }}
        onPointerDown={() => echoHeistAudio.unlock()}
      >
        <EchoHeistScene
          runtimeRef={runtimeRef}
          vault={vault}
          echoList={echoList}
          lootSlots={lootSlots}
          powerUpType={powerUpType}
          popups={popups}
          onVaultChanged={onVaultChanged}
          onAddPopup={handleAddPopup}
        />
      </Canvas>
    </div>
  );
}
