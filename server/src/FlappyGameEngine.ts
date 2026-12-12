import crypto from "node:crypto";
import type { BirdId } from "../../src/lib/multiplayer/birds";
import {
  INITIAL_LIVES,
  type CountryEnvironmentId,
  type FlappyGameMode,
  type FlappyLevelId,
} from "../../src/lib/multiplayer/gameConfig";
import {
  checkMultiplayerCollision,
  computeSafeRecoveryY,
  createLevelObstacle,
  createSeededRng,
  getLevelDifficulty,
  MP_BIRD_X,
  MP_FLAP_VELOCITY,
  MP_FLAPPY_WIDTH,
  MP_GRAVITY,
  MP_MAX_FALL_SPEED,
  MP_PILLAR_WIDTH,
  MP_START_BIRD_Y,
  updateObstacleMotion,
  type SharedObstacle,
} from "../../src/lib/multiplayer/physics";
import type {
  GameStateSnapshot,
  LeaderboardEntry,
  MatchFinishedPayload,
  MatchPlayerSnapshot,
} from "../../src/lib/multiplayer/protocol";
import type { ServerConfig } from "./config";
import type { RoomRecord } from "./RoomManager";

interface ActivePlayerState {
  playerId: string;
  nickname: string;
  birdId: BirdId;
  y: number;
  vy: number;
  score: number;
  lives: number;
  maxLives: number;
  invulnerableUntil: number;
  alive: boolean;
  eliminatedAt: number | null;
  connected: boolean;
  disconnectedAt: number | null;
  passedObstacleIds: Set<number>;
  lastFlapAt: number;
  lastFlapSeq: number;
}

export interface EngineCallbacks {
  onCountdown: (roomCode: string, matchId: string, secondsLeft: number) => void;
  onStarted: (
    roomCode: string,
    matchId: string,
    seed: number,
    startedAt: number,
    initialState: GameStateSnapshot
  ) => void;
  onState: (roomCode: string, snapshot: GameStateSnapshot) => void;
  onScored: (
    roomCode: string,
    matchId: string,
    playerId: string,
    score: number
  ) => void;
  onHit: (
    roomCode: string,
    matchId: string,
    playerId: string,
    nickname: string,
    livesRemaining: number,
    maxLives: number,
    recoveryMs: number
  ) => void;
  onEliminated: (
    roomCode: string,
    matchId: string,
    playerId: string,
    nickname: string,
    finalScore: number,
    rank: number,
    reason: "collision" | "disconnect_timeout"
  ) => void;
  onFinished: (roomCode: string, payload: MatchFinishedPayload) => void;
}

interface ActiveMatch {
  matchId: string;
  roomCode: string;
  level: FlappyLevelId;
  gameMode: FlappyGameMode;
  environmentId: CountryEnvironmentId;
  seed: number;
  rng: () => number;
  nextObstacleId: number;
  obstacles: SharedObstacle[];
  players: Map<string, ActivePlayerState>;
  phase: "countdown" | "playing" | "finished";
  startedAt: number;
  elapsedSeconds: number;
  countdownTimer: NodeJS.Timeout | null;
  simTimer: NodeJS.Timeout | null;
  lastTickMs: number;
  broadcastAccumulator: number;
}

export class FlappyGameEngine {
  private matches = new Map<string, ActiveMatch>(); // keyed by roomCode
  private config: ServerConfig;
  private callbacks: EngineCallbacks;

  constructor(config: ServerConfig, callbacks: EngineCallbacks) {
    this.config = config;
    this.callbacks = callbacks;
  }

  startMatch(room: RoomRecord): string {
    this.stopMatch(room.roomCode);

    const matchId = `m_${crypto.randomBytes(6).toString("hex")}`;
    const seed = crypto.randomInt(1, 2_147_483_000);
    const rng = createSeededRng(seed);

    const level = room.level;
    const gameMode = room.gameMode;
    const environmentId = room.environmentId;

    const initialDiff = getLevelDifficulty(level, gameMode, 0);
    const obs1 = createLevelObstacle(
      1,
      MP_FLAPPY_WIDTH + 90,
      level,
      gameMode,
      0,
      rng,
      null,
      false // First obstacle is always clean so players get oriented
    );
    const obs2 = createLevelObstacle(
      2,
      MP_FLAPPY_WIDTH + 90 + initialDiff.pillarSpacing,
      level,
      gameMode,
      0,
      rng,
      obs1,
      true
    );
    const obstacles: SharedObstacle[] = [obs1, obs2];

    const players = new Map<string, ActivePlayerState>();
    for (const member of room.members.values()) {
      players.set(member.playerId, {
        playerId: member.playerId,
        nickname: member.nickname,
        birdId: member.birdId,
        y: MP_START_BIRD_Y,
        vy: 0,
        score: 0,
        lives: INITIAL_LIVES,
        maxLives: INITIAL_LIVES,
        invulnerableUntil: 0,
        alive: true,
        eliminatedAt: null,
        connected: member.connected,
        disconnectedAt: member.connected ? null : Date.now(),
        passedObstacleIds: new Set<number>(),
        lastFlapAt: 0,
        lastFlapSeq: -1,
      });
    }

    const match: ActiveMatch = {
      matchId,
      roomCode: room.roomCode,
      level,
      gameMode,
      environmentId,
      seed,
      rng,
      nextObstacleId: 3,
      obstacles,
      players,
      phase: "countdown",
      startedAt: 0,
      elapsedSeconds: 0,
      countdownTimer: null,
      simTimer: null,
      lastTickMs: Date.now(),
      broadcastAccumulator: 0,
    };

    room.status = "countdown";
    room.matchId = matchId;
    room.finishedAt = null;
    this.matches.set(room.roomCode, match);

    // Synchronized countdown
    let remaining = this.config.countdownSeconds;
    this.callbacks.onCountdown(room.roomCode, matchId, remaining);

    match.countdownTimer = setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        this.callbacks.onCountdown(room.roomCode, matchId, remaining);
        return;
      }

      if (match.countdownTimer) {
        clearInterval(match.countdownTimer);
        match.countdownTimer = null;
      }

      match.phase = "playing";
      match.startedAt = Date.now();
      match.lastTickMs = match.startedAt;
      room.status = "playing";

      // Give every alive connected bird an initial upward wingbeat on GO
      for (const p of match.players.values()) {
        if (p.alive && p.connected) {
          p.vy = MP_FLAP_VELOCITY * 0.72;
        }
      }

      const initialSnapshot = this.buildSnapshot(match);
      this.callbacks.onStarted(
        room.roomCode,
        matchId,
        seed,
        match.startedAt,
        initialSnapshot
      );

      const tickMs = Math.round(1000 / this.config.simTickHz);
      match.simTimer = setInterval(() => {
        this.stepMatch(match, room);
      }, tickMs);
    }, 1000);

    return matchId;
  }

  /**
   * Server-validated flap processing with rate limiting & duplicate-sequence protection.
   */
  processFlap(
    roomCode: string,
    playerId: string,
    seq: number
  ): boolean {
    const match = this.matches.get(roomCode.toUpperCase());
    if (!match || match.phase !== "playing") return false;

    const player = match.players.get(playerId);
    if (!player || !player.alive || !player.connected) return false;

    if (seq <= player.lastFlapSeq) return false;

    const now = Date.now();
    if (now - player.lastFlapAt < this.config.flapMinIntervalMs) {
      return false;
    }

    player.lastFlapSeq = seq;
    player.lastFlapAt = now;
    player.vy = MP_FLAP_VELOCITY;
    return true;
  }

  markDisconnected(roomCode: string, playerId: string): boolean {
    const match = this.matches.get(roomCode.toUpperCase());
    if (!match || match.phase === "finished") return false;
    const player = match.players.get(playerId);
    if (!player) return false;
    player.connected = false;
    player.disconnectedAt = Date.now();
    return true;
  }

  markReconnected(roomCode: string, playerId: string): GameStateSnapshot | null {
    const match = this.matches.get(roomCode.toUpperCase());
    if (!match) return null;
    const player = match.players.get(playerId);
    if (!player) return null;
    player.connected = true;
    player.disconnectedAt = null;
    return this.buildSnapshot(match);
  }

  getSnapshot(roomCode: string): GameStateSnapshot | null {
    const match = this.matches.get(roomCode.toUpperCase());
    if (!match) return null;
    return this.buildSnapshot(match);
  }

  private stepMatch(match: ActiveMatch, room: RoomRecord): void {
    if (match.phase !== "playing") return;

    const now = Date.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - match.lastTickMs) / 1000));
    match.lastTickMs = now;
    match.elapsedSeconds += dt;

    // 1. Advance shared deterministic level/mode obstacle sequence
    const diff = getLevelDifficulty(
      match.level,
      match.gameMode,
      match.elapsedSeconds
    );
    for (const pillar of match.obstacles) {
      pillar.x -= diff.scrollSpeed * dt;
    }
    updateObstacleMotion(match.obstacles, match.elapsedSeconds);
    match.obstacles = match.obstacles.filter(
      (p) => p.x + MP_PILLAR_WIDTH > -24
    );

    const lastObstacle = match.obstacles[match.obstacles.length - 1];
    if (
      !lastObstacle ||
      lastObstacle.x < MP_FLAPPY_WIDTH - diff.pillarSpacing
    ) {
      match.obstacles.push(
        createLevelObstacle(
          match.nextObstacleId++,
          MP_FLAPPY_WIDTH + 24,
          match.level,
          match.gameMode,
          match.elapsedSeconds,
          match.rng,
          lastObstacle ?? null,
          true
        )
      );
    }

    // 2. Simulate each alive player authoritatively with 3-Life System
    for (const player of match.players.values()) {
      if (!player.alive) continue;

      if (!player.connected) {
        if (
          player.disconnectedAt !== null &&
          now - player.disconnectedAt >= this.config.reconnectGraceMs
        ) {
          player.lives = 0;
          this.eliminatePlayer(match, player, "disconnect_timeout", now);
        }
        continue;
      }

      const prevVy = player.vy;
      player.vy = Math.min(MP_MAX_FALL_SPEED, prevVy + MP_GRAVITY * dt);
      player.y += (prevVy + player.vy) * 0.5 * dt;

      // Authoritative collision check — strictly skipped while in recovery protection
      const isInvulnerable = now < player.invulnerableUntil;
      if (isInvulnerable) {
        // Soft clamp inside vertical bounds during recovery protection so bird stays visible
        if (player.y < 24) {
          player.y = 24;
          player.vy = Math.max(0, player.vy);
        } else if (player.y > 440) {
          player.y = 440;
          player.vy = MP_FLAP_VELOCITY * 0.5;
        }
      } else if (checkMultiplayerCollision(player.y, match.obstacles)) {
        if (player.lives > 1) {
          // Non-fatal collision: remove exactly ONE life & grant recovery protection
          player.lives -= 1;
          player.invulnerableUntil = now + this.config.recoveryInvulnMs;
          player.y = computeSafeRecoveryY(match.obstacles);
          player.vy = MP_FLAP_VELOCITY * 0.52;
          this.callbacks.onHit(
            match.roomCode,
            match.matchId,
            player.playerId,
            player.nickname,
            player.lives,
            player.maxLives,
            this.config.recoveryInvulnMs
          );
          // Immediately broadcast updated hearts/position so HUD stays instant
          this.callbacks.onState(match.roomCode, this.buildSnapshot(match));
        } else {
          // Final life lost: eliminate player cleanly
          player.lives = 0;
          this.eliminatePlayer(match, player, "collision", now);
          continue;
        }
      }

      // Authoritative obstacle scoring (each pillar counted at most once per player)
      for (const pillar of match.obstacles) {
        if (
          !player.passedObstacleIds.has(pillar.id) &&
          pillar.x + MP_PILLAR_WIDTH < MP_BIRD_X
        ) {
          player.passedObstacleIds.add(pillar.id);
          player.score += 1;
          this.callbacks.onScored(
            match.roomCode,
            match.matchId,
            player.playerId,
            player.score
          );
        }
      }
    }

    // 3. Check match completion (all players eliminated)
    const anyAlive = Array.from(match.players.values()).some((p) => p.alive);
    if (!anyAlive) {
      this.finishMatch(match, room);
      return;
    }

    // 4. Broadcast lean snapshot at configured broadcastHz
    match.broadcastAccumulator += dt;
    if (match.broadcastAccumulator >= 1 / this.config.broadcastHz) {
      match.broadcastAccumulator = 0;
      this.callbacks.onState(match.roomCode, this.buildSnapshot(match));
    }
  }

  private eliminatePlayer(
    match: ActiveMatch,
    player: ActivePlayerState,
    reason: "collision" | "disconnect_timeout",
    timestamp: number
  ): void {
    if (!player.alive) return;
    player.alive = false;
    player.lives = 0;
    player.eliminatedAt = timestamp;
    const leaderboard = this.computeLeaderboard(match);
    const entry = leaderboard.find((e) => e.playerId === player.playerId);
    this.callbacks.onEliminated(
      match.roomCode,
      match.matchId,
      player.playerId,
      player.nickname,
      player.score,
      entry?.rank ?? match.players.size,
      reason
    );
  }

  private finishMatch(match: ActiveMatch, room: RoomRecord): void {
    match.phase = "finished";
    if (match.simTimer) {
      clearInterval(match.simTimer);
      match.simTimer = null;
    }
    room.status = "finished";
    room.finishedAt = Date.now();

    const leaderboard = this.computeLeaderboard(match);
    const winners = leaderboard.filter((e) => e.rank === 1);
    const isDraw = winners.length > 1;

    const payload: MatchFinishedPayload = {
      matchId: match.matchId,
      roomCode: match.roomCode,
      level: match.level,
      gameMode: match.gameMode,
      environmentId: match.environmentId,
      finishedAt: room.finishedAt,
      isDraw,
      winnerIds: winners.map((w) => w.playerId),
      leaderboard,
    };

    this.callbacks.onState(match.roomCode, this.buildSnapshot(match));
    this.callbacks.onFinished(match.roomCode, payload);
  }

  computeLeaderboard(match: ActiveMatch): LeaderboardEntry[] {
    const list = Array.from(match.players.values());
    list.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (b.lives !== a.lives) return b.lives - a.lives;
      const aTime = a.eliminatedAt ?? Number.MAX_SAFE_INTEGER;
      const bTime = b.eliminatedAt ?? Number.MAX_SAFE_INTEGER;
      return bTime - aTime;
    });

    const scoreCounts = new Map<number, number>();
    for (const p of list) {
      scoreCounts.set(p.score, (scoreCounts.get(p.score) ?? 0) + 1);
    }

    const entries: LeaderboardEntry[] = [];
    let currentRank = 1;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (i > 0 && p.score < list[i - 1].score) {
        currentRank = i + 1;
      }
      const tied = (scoreCounts.get(p.score) ?? 0) > 1;
      entries.push({
        rank: currentRank,
        playerId: p.playerId,
        nickname: p.nickname,
        birdId: p.birdId,
        score: p.score,
        lives: p.lives,
        maxLives: p.maxLives,
        alive: p.alive,
        connected: p.connected,
        eliminatedAt: p.eliminatedAt,
        isWinner: currentRank === 1,
        isTie: tied,
      });
    }
    return entries;
  }

  private buildSnapshot(match: ActiveMatch): GameStateSnapshot {
    const now = Date.now();
    const ranked = this.computeLeaderboard(match);
    const rankById = new Map(ranked.map((r) => [r.playerId, r.rank]));

    const players: MatchPlayerSnapshot[] = Array.from(
      match.players.values()
    ).map((p) => ({
      playerId: p.playerId,
      nickname: p.nickname,
      birdId: p.birdId,
      y: Math.round(p.y * 10) / 10,
      vy: Math.round(p.vy * 10) / 10,
      score: p.score,
      lives: p.lives,
      maxLives: p.maxLives,
      invulnerable: p.alive && now < p.invulnerableUntil,
      alive: p.alive,
      eliminatedAt: p.eliminatedAt,
      connected: p.connected,
      rank: rankById.get(p.playerId) ?? 1,
      lastFlapSeq: p.lastFlapSeq,
    }));

    return {
      matchId: match.matchId,
      roomCode: match.roomCode,
      level: match.level,
      gameMode: match.gameMode,
      environmentId: match.environmentId,
      serverTime: now,
      elapsedSeconds: Math.round(match.elapsedSeconds * 1000) / 1000,
      players,
      obstacles: match.obstacles.map((o) => ({
        id: o.id,
        x: Math.round(o.x * 10) / 10,
        gapTop: o.gapTop,
        gapHeight: o.gapHeight,
        hasFire: o.hasFire,
        baseGapTop: o.baseGapTop,
        moveAmp: o.moveAmp,
        moveFreq: o.moveFreq,
        movePhase: o.movePhase,
      })),
    };
  }

  stopMatch(roomCode: string): void {
    const key = roomCode.toUpperCase();
    const match = this.matches.get(key);
    if (!match) return;
    if (match.countdownTimer) clearInterval(match.countdownTimer);
    if (match.simTimer) clearInterval(match.simTimer);
    this.matches.delete(key);
  }

  stopAll(): void {
    for (const code of Array.from(this.matches.keys())) {
      this.stopMatch(code);
    }
  }

  getActiveMatchCount(): number {
    let count = 0;
    for (const m of this.matches.values()) {
      if (m.phase === "countdown" || m.phase === "playing") count++;
    }
    return count;
  }
}
