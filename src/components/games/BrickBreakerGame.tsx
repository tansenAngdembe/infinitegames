"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Heart, Pause, Play, RotateCcw } from "lucide-react";
import {
  BALL_RADIUS,
  buildLevelBricks,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  getBallSpeedForLevel,
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  PADDLE_Y,
  TOTAL_LEVELS,
  type Brick,
} from "@/lib/games/brickBreaker";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useGameAudio } from "@/hooks/useGameAudio";
import { ThreeStage, type ThreeStageContext } from "@/components/three/ThreeStage";
import { setupStudioScene } from "@/lib/three/studioLighting";
import {
  createMatteMaterial,
  createMetallicMaterial,
  createRoundedBoxGeometry,
  createSatinMaterial,
} from "@/lib/three/materials";
import { ParticleSystem3D } from "@/lib/three/particles";

type BreakerStatus =
  | "ready"
  | "playing"
  | "paused"
  | "level_clear"
  | "victory"
  | "gameover";

interface EngineState {
  paddleX: number;
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  ballStuck: boolean;
  bricks: Brick[];
  level: number;
  lives: number;
  score: number;
  status: BreakerStatus;
  bricksRevision: number;
  paddleHitPulse: number;
}

const WORLD_W = 11.2; // maps CANVAS_WIDTH=560 -> 50px per 1 world unit
const WORLD_H = 8.4; // maps CANVAS_HEIGHT=420
const PX_TO_WORLD = WORLD_W / CANVAS_WIDTH;

function pxToWorldX(px: number): number {
  return (px - CANVAS_WIDTH / 2) * PX_TO_WORLD;
}

function pxToWorldZ(py: number): number {
  return (py - CANVAS_HEIGHT / 2) * PX_TO_WORLD;
}

function createInitialEngine(
  level = 1,
  score = 0,
  lives = 3,
  revision = 1
): EngineState {
  const paddleX = (CANVAS_WIDTH - PADDLE_WIDTH) / 2;
  return {
    paddleX,
    ballX: CANVAS_WIDTH / 2,
    ballY: PADDLE_Y - BALL_RADIUS - 1,
    ballVx: 0,
    ballVy: 0,
    ballStuck: true,
    bricks: buildLevelBricks(level),
    level,
    lives,
    score,
    status: level === 1 && score === 0 ? "ready" : "playing",
    bricksRevision: revision,
    paddleHitPulse: 0,
  };
}

export function BrickBreakerGame() {
  const engineRef = useRef<EngineState>(createInitialEngine());
  const keysRef = useRef<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });
  const stageBoundsRef = useRef<HTMLDivElement | null>(null);

  const [hud, setHud] = useState(() => ({
    score: 0,
    level: 1,
    lives: 3,
    bricksLeft: buildLevelBricks(1).length,
    status: "ready" as BreakerStatus,
  }));

  const { hydrated, getBestScore, recordBestScore } = useArcadeStorage();
  const bestScore = hydrated ? getBestScore("brick-breaker") ?? 0 : 0;
  const audio = useGameAudio("brick-breaker");
  const comboRef = useRef<number>(0);
  const gameOverTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (gameOverTimerRef.current !== null) {
        window.clearTimeout(gameOverTimerRef.current);
      }
    };
  }, []);

  const syncHud = useCallback(() => {
    const e = engineRef.current;
    setHud({
      score: e.score,
      level: e.level,
      lives: e.lives,
      bricksLeft: e.bricks.filter((b) => b.hp > 0).length,
      status: e.status,
    });
    if (e.score > 0) {
      recordBestScore("brick-breaker", e.score);
    }
  }, [recordBestScore]);

  const launchBall = useCallback(() => {
    const e = engineRef.current;
    if (e.status === "ready") {
      e.status = "playing";
    }
    if (e.status === "playing" && e.ballStuck) {
      const speed = getBallSpeedForLevel(e.level);
      const angle = -Math.PI / 2 + (Math.random() * 0.5 - 0.25);
      e.ballVx = Math.cos(angle) * speed;
      e.ballVy = Math.sin(angle) * speed;
      e.ballStuck = false;
      comboRef.current = 0;
      audio.play("launch");
      syncHud();
    }
  }, [syncHud, audio]);

  const restartFullGame = useCallback(() => {
    const rev = engineRef.current.bricksRevision + 1;
    engineRef.current = createInitialEngine(1, 0, 3, rev);
    engineRef.current.status = "playing";
    launchBall();
    syncHud();
  }, [launchBall, syncHud]);

  const nextLevel = useCallback(() => {
    const e = engineRef.current;
    const next = createInitialEngine(
      e.level + 1,
      e.score,
      e.lives,
      e.bricksRevision + 1
    );
    next.status = "playing";
    engineRef.current = next;
    launchBall();
    syncHud();
  }, [launchBall, syncHud]);

  const togglePause = useCallback(() => {
    const e = engineRef.current;
    if (e.status === "playing") {
      e.status = "paused";
      syncHud();
    } else if (e.status === "paused") {
      e.status = "playing";
      syncHud();
    }
  }, [syncHud]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") {
        ev.preventDefault();
        keysRef.current.left = true;
      } else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") {
        ev.preventDefault();
        keysRef.current.right = true;
      } else if (ev.key === " ") {
        ev.preventDefault();
        const st = engineRef.current.status;
        if (st === "ready") {
          launchBall();
        } else if (st === "playing" && engineRef.current.ballStuck) {
          launchBall();
        } else if (st === "level_clear") {
          nextLevel();
        } else if (st === "gameover" || st === "victory") {
          restartFullGame();
        } else {
          togglePause();
        }
      }
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") {
        keysRef.current.left = false;
      } else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") {
        keysRef.current.right = false;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [launchBall, nextLevel, restartFullGame, togglePause]);

  // Three.js 3D Brick Breaker Arena + Integrated Physics Loop
  const setupScene = useCallback(
    (ctx: ThreeStageContext) => {
      const { scene, renderer, camera, container, profile, onFrame } = ctx;
      stageBoundsRef.current = container;

      setupStudioScene(scene, renderer, profile, {
        backgroundColor: 0xecf1f7,
        shadowBounds: 9,
        keyPosition: [5, 14, 7],
        keyIntensity: 1.5,
      });

      camera.position.set(0, 11.4, 5.4);
      camera.lookAt(0, 0, 0.2);

      // Recessed Satin Arcade Court
      const court = new THREE.Mesh(
        createRoundedBoxGeometry(WORLD_W + 0.4, 0.35, WORLD_H + 0.4, 0.25, 0.05, 5),
        createMatteMaterial(0xf7f9fc, { roughness: 0.65 })
      );
      court.position.y = -0.18;
      court.receiveShadow = true;
      scene.add(court);

      // Beveled Metallic-Slate Perimeter Walls (Left, Right, Top)
      const wallMat = createSatinMaterial(0x465d78, {
        roughness: 0.36,
        metalness: 0.2,
        clearcoat: 0.3,
      });
      const sideWallGeo = createRoundedBoxGeometry(0.32, 0.68, WORLD_H + 0.72, 0.08, 0.04, 4);
      const topWallGeo = createRoundedBoxGeometry(WORLD_W + 0.72, 0.68, 0.32, 0.08, 0.04, 4);

      const leftWall = new THREE.Mesh(sideWallGeo, wallMat);
      leftWall.position.set(-WORLD_W / 2 - 0.16, 0.24, 0);
      leftWall.castShadow = true;
      leftWall.receiveShadow = true;

      const rightWall = new THREE.Mesh(sideWallGeo, wallMat);
      rightWall.position.set(WORLD_W / 2 + 0.16, 0.24, 0);
      rightWall.castShadow = true;
      rightWall.receiveShadow = true;

      const topWall = new THREE.Mesh(topWallGeo, wallMat);
      topWall.position.set(0, 0.24, -WORLD_H / 2 + 0.34);
      topWall.castShadow = true;
      topWall.receiveShadow = true;

      scene.add(leftWall, rightWall, topWall);

      // Sculpted 3D Paddle with Metallic End-Caps
      const paddleGroup = new THREE.Group();
      const paddleW = PADDLE_WIDTH * PX_TO_WORLD;
      const paddleD = PADDLE_HEIGHT * PX_TO_WORLD * 1.45;
      const paddleBody = new THREE.Mesh(
        createRoundedBoxGeometry(paddleW, 0.34, paddleD, 0.14, 0.05, 6),
        createSatinMaterial(0x3a5270, {
          roughness: 0.26,
          metalness: 0.12,
          clearcoat: 0.55,
        })
      );
      paddleBody.castShadow = true;
      paddleBody.receiveShadow = true;
      paddleGroup.add(paddleBody);

      const bumperMat = createMetallicMaterial(0xd4883a, {
        roughness: 0.24,
        metalness: 0.65,
      });
      for (const side of [-1, 1]) {
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(paddleD * 0.45, paddleD * 0.45, 0.36, 14),
          bumperMat
        );
        cap.position.set(side * (paddleW / 2 - 0.06), 0, 0);
        cap.castShadow = true;
        paddleGroup.add(cap);
      }
      paddleGroup.position.y = 0.2;
      scene.add(paddleGroup);

      // Metallic Dimensional Ball + Soft Trail
      const ballR = BALL_RADIUS * PX_TO_WORLD * 1.15;
      const ballMesh = new THREE.Mesh(
        new THREE.SphereGeometry(ballR, 22, 18),
        createMetallicMaterial(0x283240, { roughness: 0.18, metalness: 0.72 })
      );
      ballMesh.castShadow = true;
      ballMesh.position.y = ballR + 0.03;
      scene.add(ballMesh);

      const trailMeshes: THREE.Mesh[] = [];
      const trailPositions: THREE.Vector3[] = [];
      for (let i = 0; i < 4; i++) {
        const tm = new THREE.Mesh(
          new THREE.SphereGeometry(ballR * (0.78 - i * 0.14), 10, 8),
          new THREE.MeshBasicMaterial({
            color: 0x526b8a,
            transparent: true,
            opacity: 0.26 - i * 0.05,
          })
        );
        tm.visible = false;
        scene.add(tm);
        trailMeshes.push(tm);
        trailPositions.push(new THREE.Vector3());
      }

      // Dynamic 3D Brick Group rebuilt cleanly on level change
      const bricksGroup = new THREE.Group();
      scene.add(bricksGroup);
      let brickNodes: Array<{
        mesh: THREE.Mesh;
        trim: THREE.Mesh | null;
        brick: Brick;
      }> = [];
      let builtRevision = -1;

      const rebuildBrickMeshes = (bricks: Brick[]) => {
        while (bricksGroup.children.length > 0) {
          const child = bricksGroup.children[0];
          bricksGroup.remove(child);
        }
        brickNodes = bricks.map((brick) => {
          const bw = brick.width * PX_TO_WORLD * 0.96;
          const bd = brick.height * PX_TO_WORLD * 0.96;
          const mat = createSatinMaterial(brick.color, {
            roughness: 0.26,
            metalness: brick.maxHp >= 2 ? 0.22 : 0.06,
            clearcoat: 0.6,
          });
          const mesh = new THREE.Mesh(
            createRoundedBoxGeometry(bw, 0.38, bd, 0.08, 0.04, 4),
            mat
          );
          mesh.position.set(
            pxToWorldX(brick.x + brick.width / 2),
            0.2,
            pxToWorldZ(brick.y + brick.height / 2)
          );
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          bricksGroup.add(mesh);

          let trim: THREE.Mesh | null = null;
          if (brick.maxHp >= 2) {
            trim = new THREE.Mesh(
              createRoundedBoxGeometry(bw * 0.82, 0.08, bd * 0.45, 0.03, 0.015, 3),
              createMetallicMaterial(0xe2e8f0, {
                roughness: 0.22,
                metalness: 0.8,
              })
            );
            trim.position.set(0, 0.22, 0);
            mesh.add(trim);
          }

          return { mesh, trim, brick };
        });
      };

      // Instanced Brick-Shatter & Celebration Particles
      const particles = new ParticleSystem3D(140, profile.particleScale, "cube");
      scene.add(particles.mesh);

      let trailTimer = 0;

      onFrame((dt) => {
        const e = engineRef.current;

        if (builtRevision !== e.bricksRevision) {
          builtRevision = e.bricksRevision;
          rebuildBrickMeshes(e.bricks);
        }

        // Exact original 2D physics loop preserved 1:1
        if (e.status === "playing") {
          const paddleSpeed = 430;
          if (keysRef.current.left) {
            e.paddleX = Math.max(8, e.paddleX - paddleSpeed * dt);
          }
          if (keysRef.current.right) {
            e.paddleX = Math.min(
              CANVAS_WIDTH - PADDLE_WIDTH - 8,
              e.paddleX + paddleSpeed * dt
            );
          }

          if (e.ballStuck) {
            e.ballX = e.paddleX + PADDLE_WIDTH / 2;
            e.ballY = PADDLE_Y - BALL_RADIUS - 1;
          } else {
            e.ballX += e.ballVx * dt;
            e.ballY += e.ballVy * dt;

            if (e.ballX - BALL_RADIUS <= 0) {
              e.ballX = BALL_RADIUS;
              e.ballVx = Math.abs(e.ballVx);
            } else if (e.ballX + BALL_RADIUS >= CANVAS_WIDTH) {
              e.ballX = CANVAS_WIDTH - BALL_RADIUS;
              e.ballVx = -Math.abs(e.ballVx);
            }

            if (e.ballY - BALL_RADIUS <= 34) {
              e.ballY = 34 + BALL_RADIUS;
              e.ballVy = Math.abs(e.ballVy);
            }

            // Paddle collision
            if (
              e.ballVy > 0 &&
              e.ballY + BALL_RADIUS >= PADDLE_Y &&
              e.ballY - BALL_RADIUS <= PADDLE_Y + PADDLE_HEIGHT &&
              e.ballX + BALL_RADIUS >= e.paddleX &&
              e.ballX - BALL_RADIUS <= e.paddleX + PADDLE_WIDTH
            ) {
              const hitRatio =
                (e.ballX - (e.paddleX + PADDLE_WIDTH / 2)) / (PADDLE_WIDTH / 2);
              const clamped = Math.max(-0.95, Math.min(0.95, hitRatio));
              const speed = Math.hypot(e.ballVx, e.ballVy);
              const bounceAngle = clamped * (Math.PI / 3);
              e.ballVx = Math.sin(bounceAngle) * speed;
              e.ballVy = -Math.cos(bounceAngle) * speed;
              e.ballY = PADDLE_Y - BALL_RADIUS - 0.5;
              e.paddleHitPulse = 1;
              comboRef.current = 0;
              audio.play("paddleHit");
              particles.burst({
                position: [pxToWorldX(e.ballX), 0.32, pxToWorldZ(PADDLE_Y)],
                count: 6,
                colors: [0xd4883a, 0xffffff],
                speed: 2.6,
                upwardBias: 1.8,
                size: 0.55,
                life: 0.35,
              });
            }

            // Brick collisions
            let scoreChanged = false;
            for (const brick of e.bricks) {
              if (brick.hp <= 0) continue;
              const closestX = Math.max(
                brick.x,
                Math.min(e.ballX, brick.x + brick.width)
              );
              const closestY = Math.max(
                brick.y,
                Math.min(e.ballY, brick.y + brick.height)
              );
              const dx = e.ballX - closestX;
              const dy = e.ballY - closestY;

              if (dx * dx + dy * dy <= BALL_RADIUS * BALL_RADIUS) {
                brick.hp -= 1;
                comboRef.current = Math.min(10, comboRef.current + 1);
                const comboRate = Math.min(
                  1.36,
                  0.96 + comboRef.current * 0.04
                );

                const bx = pxToWorldX(brick.x + brick.width / 2);
                const bz = pxToWorldZ(brick.y + brick.height / 2);

                if (brick.hp <= 0) {
                  e.score += brick.points;
                  scoreChanged = true;
                  if (brick.maxHp >= 2) {
                    audio.play("powerUp");
                    particles.burst({
                      position: [bx, 0.35, bz],
                      count: 20,
                      colors: [brick.color, 0xf5c85b, 0xffffff],
                      speed: 4.8,
                      upwardBias: 3.4,
                      size: 0.85,
                    });
                  } else {
                    audio.play("brickBreak", { rate: comboRate });
                    particles.burst({
                      position: [bx, 0.32, bz],
                      count: 14,
                      colors: [brick.color, 0xffffff],
                      speed: 4.0,
                      upwardBias: 2.6,
                      size: 0.72,
                    });
                  }
                } else {
                  e.score += 5;
                  scoreChanged = true;
                  audio.play("brickHit", { rate: comboRate });
                  particles.burst({
                    position: [bx, 0.38, bz],
                    count: 7,
                    colors: [0xe2e8f0, brick.color],
                    speed: 3.2,
                    upwardBias: 2.2,
                    size: 0.52,
                    life: 0.38,
                  });
                }

                const overlapLeft = e.ballX + BALL_RADIUS - brick.x;
                const overlapRight =
                  brick.x + brick.width - (e.ballX - BALL_RADIUS);
                const overlapTop = e.ballY + BALL_RADIUS - brick.y;
                const overlapBottom =
                  brick.y + brick.height - (e.ballY - BALL_RADIUS);
                const minOverlapX = Math.min(overlapLeft, overlapRight);
                const minOverlapY = Math.min(overlapTop, overlapBottom);

                if (minOverlapX < minOverlapY) {
                  e.ballVx = -e.ballVx;
                } else {
                  e.ballVy = -e.ballVy;
                }
                break;
              }
            }

            if (e.bricks.every((b) => b.hp <= 0)) {
              e.score += 100 * e.level;
              e.status = e.level >= TOTAL_LEVELS ? "victory" : "level_clear";
              audio.play("levelComplete");
              particles.burst({
                position: [0, 0.8, 0],
                count: 42,
                colors: [0x4a6fa5, 0x3e8e7e, 0xd4883a, 0xf5c85b],
                speed: 5.5,
                upwardBias: 4.0,
                life: 1.2,
              });
              syncHud();
            } else if (scoreChanged) {
              syncHud();
            }

            if (e.ballY - BALL_RADIUS > CANVAS_HEIGHT) {
              e.lives -= 1;
              comboRef.current = 0;
              audio.play("lifeLost");
              if (e.lives <= 0) {
                e.status = "gameover";
                if (gameOverTimerRef.current !== null) {
                  window.clearTimeout(gameOverTimerRef.current);
                }
                gameOverTimerRef.current = window.setTimeout(() => {
                  gameOverTimerRef.current = null;
                  audio.play("gameOver");
                }, 260);
              } else {
                e.ballStuck = true;
                e.ballX = e.paddleX + PADDLE_WIDTH / 2;
                e.ballY = PADDLE_Y - BALL_RADIUS - 1;
              }
              syncHud();
            }
          }
        }

        // Sync 3D visual positions
        e.paddleHitPulse = Math.max(0, e.paddleHitPulse - dt * 6);
        paddleGroup.position.x = pxToWorldX(e.paddleX + PADDLE_WIDTH / 2);
        paddleGroup.position.z = pxToWorldZ(PADDLE_Y + PADDLE_HEIGHT / 2);
        paddleGroup.scale.set(
          1 + e.paddleHitPulse * 0.05,
          1 - e.paddleHitPulse * 0.14,
          1 + e.paddleHitPulse * 0.08
        );

        const worldBallX = pxToWorldX(e.ballX);
        const worldBallZ = pxToWorldZ(e.ballY);
        ballMesh.position.set(worldBallX, ballR + 0.04, worldBallZ);

        // Update ball trail
        trailTimer += dt;
        if (!e.ballStuck && e.status === "playing" && trailTimer > 0.02) {
          trailTimer = 0;
          for (let i = trailPositions.length - 1; i > 0; i--) {
            trailPositions[i].copy(trailPositions[i - 1]);
          }
          trailPositions[0].copy(ballMesh.position);
        }
        trailMeshes.forEach((tm, idx) => {
          tm.visible = !e.ballStuck && e.status === "playing";
          tm.position.copy(trailPositions[idx]);
        });

        // Update brick visibility & reinforced steel cap state
        for (const node of brickNodes) {
          node.mesh.visible = node.brick.hp > 0;
          if (node.trim) {
            node.trim.visible = node.brick.hp >= 2;
          }
        }

        particles.update(dt);
      });
    },
    [syncHud, audio]
  );

  const movePaddleToClientX = (clientX: number) => {
    const el = stageBoundsRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = (clientX - rect.left) / Math.max(1, rect.width);
    const localX = ratio * CANVAS_WIDTH;
    engineRef.current.paddleX = Math.max(
      8,
      Math.min(CANVAS_WIDTH - PADDLE_WIDTH - 8, localX - PADDLE_WIDTH / 2)
    );
  };

  return (
    <div className="mx-auto max-w-xl">
      {/* Top HUD */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Score
            </p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              {hud.score}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Best
            </p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              {Math.max(bestScore, hud.score)}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Lives
            </p>
            <div className="mt-1 flex items-center gap-1">
              {[0, 1, 2].map((idx) => (
                <Heart
                  key={idx}
                  className={`h-4 w-4 ${
                    idx < hud.lives
                      ? "fill-rose-500 text-rose-500"
                      : "text-[var(--border-strong)]"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(hud.status === "playing" || hud.status === "paused") && (
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            >
              {hud.status === "paused" ? (
                <>
                  <Play className="h-4 w-4" />
                  Resume
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4" />
                  Pause
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={restartFullGame}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
          >
            <RotateCcw className="h-4 w-4" />
            Restart
          </button>
        </div>
      </div>

      {/* 3D Brick Breaker Stage */}
      <ThreeStage
        setup={setupScene}
        fov={42}
        ariaLabel="3D Brick Breaker arcade arena"
        onPointerMove={(e) => movePaddleToClientX(e.clientX)}
        onClick={() => {
          if (
            engineRef.current.status === "ready" ||
            (engineRef.current.status === "playing" &&
              engineRef.current.ballStuck)
          ) {
            launchBall();
          }
        }}
        onTouchStart={(e) => {
          if (e.touches[0]) movePaddleToClientX(e.touches[0].clientX);
          if (
            engineRef.current.status === "ready" ||
            (engineRef.current.status === "playing" &&
              engineRef.current.ballStuck)
          ) {
            launchBall();
          }
        }}
        onTouchMove={(e) => {
          if (e.touches[0]) movePaddleToClientX(e.touches[0].clientX);
        }}
        className="mx-auto aspect-[4/3] w-full cursor-pointer rounded-[12px] border border-[var(--border-strong)] bg-[#ECF1F7] shadow-sm"
      >
        {/* Subtle Stage Status Pill */}
        <div className="pointer-events-none absolute inset-x-0 top-2.5 flex items-center justify-between px-3.5 text-[11px] font-semibold">
          <span className="rounded-md bg-[var(--surface)]/90 px-2.5 py-0.5 text-[var(--text-primary)] ring-1 ring-[var(--border)]">
            Stage {hud.level} / {TOTAL_LEVELS}
          </span>
          <span className="rounded-md bg-[var(--surface)]/90 px-2.5 py-0.5 tabular-nums text-[var(--text-secondary)] ring-1 ring-[var(--border)]">
            {hud.bricksLeft} bricks left
          </span>
        </div>

        {hud.status === "ready" && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1C2430]/45 p-6 text-center backdrop-blur-[2px]">
            <div className="max-w-xs rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-md">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                3D Arcade Court
              </p>
              <h2 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
                Brick Breaker
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Glide with mouse, finger, or Arrow keys to smash all{" "}
                {TOTAL_LEVELS} glossy 3D brick stages.
              </p>
              <button
                type="button"
                onClick={launchBall}
                className="tile-3d mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                <Play className="h-4 w-4" />
                Launch Ball
              </button>
            </div>
          </div>
        )}

        {hud.status === "paused" && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1C2430]/45 p-6 text-center backdrop-blur-[2px]">
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-6 py-5 shadow-md">
              <p className="text-base font-semibold text-[var(--text-primary)]">
                Paused
              </p>
              <button
                type="button"
                onClick={togglePause}
                className="tile-3d mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                <Play className="h-4 w-4" />
                Resume
              </button>
            </div>
          </div>
        )}

        {hud.status === "level_clear" && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1C2430]/50 p-6 text-center backdrop-blur-[2px]">
            <div className="w-full max-w-xs rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-md">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Stage {hud.level} Cleared
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
                Score: {hud.score}
              </p>
              <button
                type="button"
                onClick={nextLevel}
                className="tile-3d mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                Continue to Stage {hud.level + 1}
              </button>
            </div>
          </div>
        )}

        {(hud.status === "gameover" || hud.status === "victory") && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1C2430]/55 p-6 text-center backdrop-blur-[2px]">
            <div className="w-full max-w-xs rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-md">
              <p
                className={`text-xs font-semibold uppercase tracking-wider ${
                  hud.status === "victory"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {hud.status === "victory"
                  ? "All Stages Cleared!"
                  : "Game Over"}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {hud.score} pts
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Reached Stage {hud.level} of {TOTAL_LEVELS}
              </p>
              <button
                type="button"
                onClick={restartFullGame}
                className="tile-3d mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
            </div>
          </div>
        )}
      </ThreeStage>

      <p className="mt-3 text-center text-xs text-[var(--text-muted)]">
        Move your mouse or finger across the 3D arena—or use Left/Right
        arrows—to steer the paddle. Tap or press Space to launch.
      </p>
    </div>
  );
}
