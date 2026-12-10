import crypto from "node:crypto";
import {
  applyCoopRopeConstraints,
  checkHazardCollision,
  COOP_MAX_PLAYERS,
  createInitialDynamicState,
  DEFAULT_ROPE_CONFIG,
  DEFAULT_TEAM_LIVES,
  generateLevel,
  getDailySeedInfo,
  MIN_MP_PLAYERS,
  PING_LIFETIME_MS,
  PLAYER_RADIUS,
  RESPAWN_DELAY_MS,
  stepDynamicWorld,
  validateServerMovement,
  VERSUS_MAX_PLAYERS,
  type DifficultyTier,
  type LensType,
  type LevelDef,
  type MpGameMode,
  type MpPlayerState,
  type MpRoomPhase,
  type MpRoomSnapshot,
  type PingKind,
  type VersusRoundSummary,
  type WorldDynamicState,
  type WorldPing,
} from "../../../src/lib/halfsight/core";

export interface HsSession {
  playerId: string;
  sessionToken: string;
  socketId: string;
  nickname: string;
  roomCode: string | null;
  connected: boolean;
  disconnectedAt: number | null;
}

export interface HsInternalPlayer extends MpPlayerState {
  lastMoveAt: number;
  lastSeq: number;
}

export interface HsInternalRoom {
  roomCode: string;
  mode: MpGameMode;
  tier: DifficultyTier;
  seed: number;
  ropeEnabled: boolean;
  useDailySeed: boolean;
  phase: MpRoomPhase;
  hostPlayerId: string;
  teamLives: number;
  maxTeamLives: number;
  activeCheckpointIndex: number;
  roundNumber: number;
  totalRounds: number;
  guideRotationIndex: number;
  startedAt: number | null;
  elapsedSec: number;
  countdownSeconds: number;
  level: LevelDef;
  dynamic: WorldDynamicState;
  players: Map<string, HsInternalPlayer>;
  pings: WorldPing[];
  versusSummary: VersusRoundSummary | null;
  versusEvents: string[];
  liesThisRound: number;
  lieDeathsThisRound: number;
  runnersEscapedThisRound: number;
  guidePointsDelta: number;
  createdAt: number;
  lastActivityAt: number;
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateRoomCode(existing: Set<string>): string {
  for (let i = 0; i < 64; i++) {
    let code = "";
    const bytes = crypto.randomBytes(6);
    for (let j = 0; j < 6; j++) {
      code += CODE_CHARS[bytes[j]! % CODE_CHARS.length];
    }
    if (!existing.has(code)) return code;
  }
  return `HS${Math.floor(1000 + Math.random() * 8999)}`;
}

function makeUniqueNickname(
  room: HsInternalRoom,
  desired: string,
  excludePlayerId?: string
): string {
  const taken = new Set<string>();
  for (const p of room.players.values()) {
    if (p.playerId !== excludePlayerId) taken.add(p.nickname.toLowerCase());
  }
  if (!taken.has(desired.toLowerCase())) return desired;
  for (let i = 2; i < 99; i++) {
    const candidate = `${desired.slice(0, 13)}#${i}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return desired;
}

export class HalfsightRoomManager {
  private sessions = new Map<string, HsSession>(); // playerId -> session
  private tokenIndex = new Map<string, string>(); // token -> playerId
  private socketIndex = new Map<string, string>(); // socketId -> playerId
  private rooms = new Map<string, HsInternalRoom>();

  getStats() {
    return {
      rooms: this.rooms.size,
      sessions: this.sessions.size,
    };
  }

  getAllRooms(): HsInternalRoom[] {
    return Array.from(this.rooms.values());
  }

  getRoom(roomCode: string): HsInternalRoom | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  getSessionBySocket(socketId: string): HsSession | undefined {
    const pid = this.socketIndex.get(socketId);
    return pid ? this.sessions.get(pid) : undefined;
  }

  initSession(
    socketId: string,
    nickname?: string,
    sessionToken?: string
  ): HsSession {
    if (sessionToken) {
      const existingId = this.tokenIndex.get(sessionToken);
      const existing = existingId ? this.sessions.get(existingId) : undefined;
      if (existing) {
        if (existing.socketId && existing.socketId !== socketId) {
          this.socketIndex.delete(existing.socketId);
        }
        existing.socketId = socketId;
        existing.connected = true;
        existing.disconnectedAt = null;
        if (nickname) existing.nickname = nickname;
        this.socketIndex.set(socketId, existing.playerId);

        if (existing.roomCode) {
          const room = this.rooms.get(existing.roomCode);
          const mp = room?.players.get(existing.playerId);
          if (mp) {
            mp.connected = true;
          } else {
            existing.roomCode = null;
          }
        }
        return existing;
      }
    }

    const existingForSock = this.getSessionBySocket(socketId);
    if (existingForSock) {
      if (nickname) existingForSock.nickname = nickname;
      return existingForSock;
    }

    const playerId = `hs_${crypto.randomBytes(6).toString("hex")}`;
    const token = crypto.randomBytes(16).toString("hex");
    const session: HsSession = {
      playerId,
      sessionToken: token,
      socketId,
      nickname: nickname || `Explorer${Math.floor(100 + Math.random() * 899)}`,
      roomCode: null,
      connected: true,
      disconnectedAt: null,
    };
    this.sessions.set(playerId, session);
    this.tokenIndex.set(token, playerId);
    this.socketIndex.set(socketId, playerId);
    return session;
  }

  markDisconnected(socketId: string): {
    session?: HsSession;
    room?: HsInternalRoom;
  } {
    const session = this.getSessionBySocket(socketId);
    if (!session) return {};
    this.socketIndex.delete(socketId);
    session.connected = false;
    session.disconnectedAt = Date.now();

    if (session.roomCode) {
      const room = this.rooms.get(session.roomCode);
      if (room) {
        const p = room.players.get(session.playerId);
        if (p) {
          p.connected = false;
        }
        return { session, room };
      }
    }
    return { session };
  }

  createRoom(
    session: HsSession,
    opts: {
      mode: MpGameMode;
      tier: DifficultyTier;
      seed?: number;
      ropeEnabled: boolean;
      useDailySeed: boolean;
    }
  ): HsInternalRoom {
    if (session.roomCode) {
      this.leaveRoom(session);
    }

    const roomCode = generateRoomCode(new Set(this.rooms.keys()));
    const seed = opts.useDailySeed
      ? getDailySeedInfo().seed
      : opts.seed ?? Math.floor(10000 + Math.random() * 900000);
    const level = generateLevel(seed, opts.tier, `Halfsight · ${roomCode}`);
    const now = Date.now();

    const room: HsInternalRoom = {
      roomCode,
      mode: opts.mode,
      tier: opts.tier,
      seed: level.seed,
      ropeEnabled: opts.ropeEnabled,
      useDailySeed: opts.useDailySeed,
      phase: "lobby",
      hostPlayerId: session.playerId,
      teamLives: DEFAULT_TEAM_LIVES,
      maxTeamLives: DEFAULT_TEAM_LIVES,
      activeCheckpointIndex: 0,
      roundNumber: 1,
      totalRounds: opts.mode === "versus" ? 3 : 1,
      guideRotationIndex: 0,
      startedAt: null,
      elapsedSec: 0,
      countdownSeconds: 0,
      level,
      dynamic: createInitialDynamicState(level),
      players: new Map(),
      pings: [],
      versusSummary: null,
      versusEvents: [],
      liesThisRound: 0,
      lieDeathsThisRound: 0,
      runnersEscapedThisRound: 0,
      guidePointsDelta: 0,
      createdAt: now,
      lastActivityAt: now,
    };

    const player: HsInternalPlayer = {
      playerId: session.playerId,
      nickname: session.nickname,
      role: opts.mode === "versus" ? "guide" : "architect",
      lens: opts.mode === "versus" ? "omniscient" : "architect",
      isHost: true,
      ready: true,
      connected: true,
      spectator: false,
      alive: true,
      respawnAt: null,
      reachedExit: false,
      x: level.start.x,
      y: 0,
      z: level.start.z,
      vx: 0,
      vz: 0,
      yaw: 0,
      deaths: 0,
      score: 0,
      lastMoveAt: now,
      lastSeq: 0,
    };

    room.players.set(session.playerId, player);
    session.roomCode = roomCode;
    this.rooms.set(roomCode, room);
    this.assignRolesAndLenses(room);
    return room;
  }

  joinRoom(
    session: HsSession,
    roomCode: string
  ): { ok: true; room: HsInternalRoom } | { ok: false; code: string; message: string } {
    const code = roomCode.toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, code: "ROOM_NOT_FOUND", message: "Room not found." };
    }

    if (room.players.has(session.playerId)) {
      const existing = room.players.get(session.playerId)!;
      existing.connected = true;
      session.roomCode = code;
      return { ok: true, room };
    }

    const maxPlayers =
      room.mode === "versus" ? VERSUS_MAX_PLAYERS : COOP_MAX_PLAYERS;
    if (room.players.size >= maxPlayers) {
      return { ok: false, code: "ROOM_FULL", message: "This room is full." };
    }

    if (session.roomCode && session.roomCode !== code) {
      this.leaveRoom(session);
    }

    const now = Date.now();
    const isLateJoiner = room.phase !== "lobby";
    const uniqueName = makeUniqueNickname(room, session.nickname);
    session.nickname = uniqueName;

    const player: HsInternalPlayer = {
      playerId: session.playerId,
      nickname: uniqueName,
      role: "oracle",
      lens: "oracle",
      isHost: false,
      ready: false,
      connected: true,
      spectator: isLateJoiner,
      alive: !isLateJoiner,
      respawnAt: null,
      reachedExit: false,
      x: room.level.start.x,
      y: 0,
      z: room.level.start.z,
      vx: 0,
      vz: 0,
      yaw: 0,
      deaths: 0,
      score: 0,
      lastMoveAt: now,
      lastSeq: 0,
    };

    room.players.set(session.playerId, player);
    session.roomCode = code;
    room.lastActivityAt = now;

    if (!isLateJoiner) {
      this.assignRolesAndLenses(room);
    }
    return { ok: true, room };
  }

  findQuickMatchRoom(mode: MpGameMode): HsInternalRoom | null {
    const maxPlayers = mode === "versus" ? VERSUS_MAX_PLAYERS : COOP_MAX_PLAYERS;
    for (const room of this.rooms.values()) {
      if (
        room.mode === mode &&
        room.phase === "lobby" &&
        room.players.size < maxPlayers
      ) {
        return room;
      }
    }
    return null;
  }

  leaveRoom(session: HsSession): HsInternalRoom | null {
    if (!session.roomCode) return null;
    const code = session.roomCode;
    session.roomCode = null;

    const room = this.rooms.get(code);
    if (!room) return null;

    room.players.delete(session.playerId);
    if (room.players.size === 0) {
      this.rooms.delete(code);
      return null;
    }

    // Migrate host gracefully if host left
    if (room.hostPlayerId === session.playerId) {
      const nextHost = Array.from(room.players.values())[0]!;
      room.hostPlayerId = nextHost.playerId;
      nextHost.isHost = true;
      nextHost.ready = true;
    }

    if (room.phase === "lobby") {
      this.assignRolesAndLenses(room);
    }
    room.lastActivityAt = Date.now();
    return room;
  }

  kickPlayer(
    hostSession: HsSession,
    targetPlayerId: string
  ): { ok: true; room: HsInternalRoom; kickedSocketId?: string } | { ok: false; message: string } {
    if (!hostSession.roomCode) return { ok: false, message: "Not in a room." };
    const room = this.rooms.get(hostSession.roomCode);
    if (!room) return { ok: false, message: "Room not found." };
    if (room.hostPlayerId !== hostSession.playerId) {
      return { ok: false, message: "Only the host can kick players." };
    }
    if (targetPlayerId === hostSession.playerId) {
      return { ok: false, message: "Host cannot kick themselves." };
    }
    const targetSession = this.sessions.get(targetPlayerId);
    if (targetSession) {
      targetSession.roomCode = null;
    }
    room.players.delete(targetPlayerId);
    if (room.phase === "lobby") {
      this.assignRolesAndLenses(room);
    }
    return { ok: true, room, kickedSocketId: targetSession?.socketId };
  }

  updateSettings(
    session: HsSession,
    patch: {
      mode?: MpGameMode;
      tier?: DifficultyTier;
      seed?: number;
      ropeEnabled?: boolean;
      useDailySeed?: boolean;
    }
  ): { ok: true; room: HsInternalRoom } | { ok: false; message: string } {
    if (!session.roomCode) return { ok: false, message: "Not in a room." };
    const room = this.rooms.get(session.roomCode);
    if (!room) return { ok: false, message: "Room not found." };
    if (room.hostPlayerId !== session.playerId) {
      return { ok: false, message: "Only the host can change settings." };
    }
    if (room.phase !== "lobby") {
      return { ok: false, message: "Settings can only be changed in the lobby." };
    }

    if (patch.mode) room.mode = patch.mode;
    if (patch.tier) room.tier = patch.tier;
    if (patch.ropeEnabled !== undefined) room.ropeEnabled = patch.ropeEnabled;
    if (patch.useDailySeed !== undefined) room.useDailySeed = patch.useDailySeed;

    const nextSeed = room.useDailySeed
      ? getDailySeedInfo().seed
      : patch.seed ?? room.seed;
    room.level = generateLevel(nextSeed, room.tier, `Halfsight · ${room.roomCode}`);
    room.seed = room.level.seed;
    room.totalRounds = room.mode === "versus" ? Math.max(2, room.players.size) : 1;
    this.assignRolesAndLenses(room);
    room.lastActivityAt = Date.now();
    return { ok: true, room };
  }

  setReady(session: HsSession, ready: boolean): HsInternalRoom | null {
    if (!session.roomCode) return null;
    const room = this.rooms.get(session.roomCode);
    if (!room) return null;
    const p = room.players.get(session.playerId);
    if (p) p.ready = ready;
    return room;
  }

  assignRolesAndLenses(room: HsInternalRoom): void {
    const active = Array.from(room.players.values()).filter((p) => !p.spectator);
    if (room.mode === "coop") {
      active.forEach((p, idx) => {
        const lens: LensType = idx % 2 === 0 ? "architect" : "oracle";
        p.role = lens;
        p.lens = lens;
      });
    } else {
      // Versus "Misdirection": 1 Guide (omniscient) + Runners (alternating architect/oracle)
      const guideIdx =
        active.length > 0 ? room.guideRotationIndex % active.length : 0;
      let runnerCount = 0;
      active.forEach((p, idx) => {
        if (idx === guideIdx) {
          p.role = "guide";
          p.lens = "omniscient";
        } else {
          p.role = "runner";
          p.lens = runnerCount % 2 === 0 ? "architect" : "oracle";
          runnerCount++;
        }
      });
    }
  }

  startMatch(
    session: HsSession
  ): { ok: true; room: HsInternalRoom } | { ok: false; message: string } {
    if (!session.roomCode) return { ok: false, message: "Not in a room." };
    const room = this.rooms.get(session.roomCode);
    if (!room) return { ok: false, message: "Room not found." };
    if (room.hostPlayerId !== session.playerId) {
      return { ok: false, message: "Only the host can start." };
    }
    const connectedPlayers = Array.from(room.players.values()).filter(
      (p) => p.connected
    );
    if (connectedPlayers.length < MIN_MP_PLAYERS) {
      return {
        ok: false,
        message: `Need at least ${MIN_MP_PLAYERS} connected players to start.`,
      };
    }

    room.roundNumber = 1;
    room.guideRotationIndex = 0;
    room.totalRounds =
      room.mode === "versus" ? Math.max(2, connectedPlayers.length) : 1;
    for (const p of room.players.values()) {
      p.score = 0;
      p.deaths = 0;
      p.spectator = false;
    }

    this.prepareRound(room, false);
    return { ok: true, room };
  }

  prepareRound(room: HsInternalRoom, rotateGuide: boolean): void {
    if (rotateGuide && room.mode === "versus") {
      room.roundNumber += 1;
      room.guideRotationIndex += 1;
      const nextSeed = (room.seed + 7919) >>> 0;
      room.level = generateLevel(nextSeed, room.tier, `Versus Round ${room.roundNumber}`);
      room.seed = room.level.seed;
    }

    room.phase = "countdown";
    room.countdownSeconds = 3;
    room.teamLives = room.maxTeamLives;
    room.activeCheckpointIndex = 0;
    room.elapsedSec = 0;
    room.startedAt = null;
    room.pings = [];
    room.dynamic = createInitialDynamicState(room.level);
    room.versusSummary = null;
    room.versusEvents = [];
    room.liesThisRound = 0;
    room.lieDeathsThisRound = 0;
    room.runnersEscapedThisRound = 0;
    room.guidePointsDelta = 0;

    for (const p of room.players.values()) {
      p.spectator = false;
    }
    this.assignRolesAndLenses(room);

    // Spawn players neatly around start tile
    let offsetIdx = 0;
    for (const p of room.players.values()) {
      const ang = (offsetIdx * Math.PI * 2) / Math.max(1, room.players.size);
      const r = room.players.size > 1 ? 0.65 : 0;
      p.x = room.level.start.x + Math.cos(ang) * r;
      p.y = 0;
      p.z = room.level.start.z + Math.sin(ang) * r;
      p.vx = 0;
      p.vz = 0;
      p.alive = true;
      p.respawnAt = null;
      p.reachedExit = false;
      p.lastMoveAt = Date.now();
      offsetIdx++;
    }
  }

  handleMove(
    session: HsSession,
    payload: {
      seq: number;
      x: number;
      y: number;
      z: number;
      vx: number;
      vz: number;
      yaw: number;
    }
  ): { corrected: boolean; x: number; y: number; z: number } | null {
    if (!session.roomCode) return null;
    const room = this.rooms.get(session.roomCode);
    if (!room || room.phase !== "playing") return null;

    const p = room.players.get(session.playerId);
    if (!p || !p.alive || p.spectator || p.reachedExit) return null;

    const now = Date.now();
    const dtSec = Math.max(0.016, (now - p.lastMoveAt) / 1000);
    p.lastMoveAt = now;
    p.lastSeq = payload.seq;

    const validated = validateServerMovement(
      room.level,
      room.dynamic,
      { x: p.x, y: p.y, z: p.z },
      { x: payload.x, y: payload.y, z: payload.z },
      dtSec,
      room.elapsedSec
    );

    p.x = validated.x;
    p.y = validated.y;
    p.z = validated.z;
    p.vx = payload.vx;
    p.vz = payload.vz;
    p.yaw = payload.yaw;
    room.lastActivityAt = now;

    return validated;
  }

  spawnPing(
    session: HsSession,
    kind: PingKind,
    x: number,
    y: number,
    z: number
  ): { room: HsInternalRoom; ping: WorldPing } | null {
    if (!session.roomCode) return null;
    const room = this.rooms.get(session.roomCode);
    if (!room || room.phase !== "playing") return null;
    const p = room.players.get(session.playerId);
    if (!p || p.spectator) return null;

    const now = Date.now();
    let isLie: boolean | undefined;

    // In Versus mode, check whether Guide's ping contradicts actual level geometry!
    if (room.mode === "versus" && p.role === "guide") {
      const hasHazardNear = room.level.hazards.some(
        (h) => Math.hypot(h.x - x, h.z - z) < 2.2
      );
      const hasWallNear = room.level.walls.some(
        (w) =>
          Math.abs(w.x - x) < w.w * 0.5 + 1.2 &&
          Math.abs(w.z - z) < w.d * 0.5 + 1.2
      );
      if (kind === "safe" && hasHazardNear) isLie = true;
      else if (kind === "danger" && !hasHazardNear) isLie = true;
      else if (kind === "wall" && !hasWallNear) isLie = true;
      else isLie = false;

      if (isLie) {
        room.liesThisRound += 1;
        room.versusEvents.push(
          `${p.nickname} (Guide) sent a FALSE "${kind.toUpperCase()}" ping!`
        );
      }
    }

    const ping: WorldPing = {
      id: `pg_${crypto.randomBytes(4).toString("hex")}`,
      playerId: p.playerId,
      playerName: p.nickname,
      role: p.role,
      kind,
      x,
      y,
      z,
      createdAt: now,
      expiresAt: now + PING_LIFETIME_MS,
      isLie,
    };

    room.pings = [...room.pings.filter((old) => old.expiresAt > now).slice(-14), ping];
    room.lastActivityAt = now;
    return { room, ping };
  }

  /** Authoritative 20 Hz server simulation tick across all active rooms. */
  tickAll(
    dtSec: number,
    callbacks: {
      onState: (room: HsInternalRoom) => void;
      onPlayerDied: (
        room: HsInternalRoom,
        p: HsInternalPlayer,
        hazardKind: string,
        fromGuideLie: boolean
      ) => void;
      onCheckpoint: (room: HsInternalRoom, index: number, playerName: string) => void;
    }
  ): void {
    const now = Date.now();

    for (const room of this.rooms.values()) {
      // Expire old pings
      room.pings = room.pings.filter((pg) => pg.expiresAt > now);

      if (room.phase === "countdown") {
        room.countdownSeconds -= dtSec;
        if (room.countdownSeconds <= 0) {
          room.phase = "playing";
          room.countdownSeconds = 0;
          room.startedAt = now;
          room.elapsedSec = 0;
        }
        callbacks.onState(room);
        continue;
      }

      if (room.phase !== "playing") continue;

      room.elapsedSec = room.startedAt ? (now - room.startedAt) / 1000 : room.elapsedSec + dtSec;

      const activePlayers = Array.from(room.players.values()).filter(
        (p) => !p.spectator
      );

      // Respawn players whose 3s timer finished
      const spawnPoint = this.getCurrentSpawn(room);
      for (const p of activePlayers) {
        if (!p.alive && p.respawnAt && now >= p.respawnAt) {
          p.alive = true;
          p.respawnAt = null;
          p.x = spawnPoint.x;
          p.y = 0;
          p.z = spawnPoint.z;
          p.vx = 0;
          p.vz = 0;
        }
      }

      // Step dynamic world (collapsing tiles & pressure plates)
      stepDynamicWorld(room.level, room.dynamic, activePlayers, dtSec);

      // Co-op rope constraints on server
      if (room.mode === "coop" && room.ropeEnabled) {
        applyCoopRopeConstraints(
          room.level,
          room.dynamic,
          activePlayers,
          DEFAULT_ROPE_CONFIG,
          room.elapsedSec,
          dtSec
        );
      }

      // Evaluate checkpoints, hazards, and exit for each alive player
      for (const p of activePlayers) {
        if (!p.alive || p.reachedExit) continue;

        // Versus Guide is an observer who does not trigger runner hazards or exit
        if (room.mode === "versus" && p.role === "guide") continue;

        // Checkpoints
        for (const cp of room.level.checkpoints) {
          if (
            cp.index > room.activeCheckpointIndex &&
            Math.hypot(p.x - cp.x, p.z - cp.z) <= cp.radius
          ) {
            room.activeCheckpointIndex = cp.index;
            if (room.mode === "versus") {
              p.score += 50;
            }
            callbacks.onCheckpoint(room, cp.index, p.nickname);
          }
        }

        // Authoritative deterministic hazard check
        const hit = checkHazardCollision(
          room.level,
          room.dynamic,
          p.x,
          p.y,
          p.z,
          PLAYER_RADIUS,
          room.elapsedSec
        );
        if (hit) {
          p.alive = false;
          p.deaths += 1;
          p.respawnAt = now + RESPAWN_DELAY_MS;
          room.teamLives = Math.max(0, room.teamLives - 1);

          // Check if runner died near a Guide's lying "SAFE" ping
          let fromGuideLie = false;
          if (room.mode === "versus") {
            const lyingSafePing = room.pings.find(
              (pg) =>
                pg.role === "guide" &&
                pg.kind === "safe" &&
                pg.isLie &&
                Math.hypot(pg.x - p.x, pg.z - p.z) < 4.5
            );
            if (lyingSafePing) {
              fromGuideLie = true;
              room.lieDeathsThisRound += 1;
              room.guidePointsDelta += 100;
              const guide = activePlayers.find((g) => g.role === "guide");
              if (guide) guide.score += 100;
              room.versusEvents.push(
                `${p.nickname} trusted a lying SAFE ping and died (+100 Guide)!`
              );
            }
          }

          callbacks.onPlayerDied(room, p, hit.kind, fromGuideLie);

          if (room.mode === "coop" && room.teamLives <= 0) {
            room.phase = "failed";
            break;
          }
          continue;
        }

        // Exit reached!
        if (
          Math.hypot(p.x - room.level.exit.x, p.z - room.level.exit.z) < 1.4
        ) {
          p.reachedExit = true;
          if (room.mode === "versus") {
            p.score += 150;
            room.runnersEscapedThisRound += 1;
            room.guidePointsDelta -= 40;
            const guide = activePlayers.find((g) => g.role === "guide");
            if (guide) guide.score = Math.max(0, guide.score - 40);
            room.versusEvents.push(`${p.nickname} escaped to the Exit (+150 Runner, -40 Guide)!`);
          }
        }
      }

      // Check win / round completion
      if (room.phase === "playing") {
        const runners =
          room.mode === "versus"
            ? activePlayers.filter((p) => p.role === "runner")
            : activePlayers;
        const allFinished =
          runners.length > 0 && runners.every((p) => p.reachedExit);

        if (allFinished || (room.mode === "versus" && room.teamLives <= 0)) {
          if (room.mode === "coop") {
            room.phase = "won";
          } else {
            const guide = activePlayers.find((g) => g.role === "guide");
            room.versusSummary = {
              roundNumber: room.roundNumber,
              guideId: guide?.playerId ?? "",
              guideName: guide?.nickname ?? "Guide",
              liesTold: room.liesThisRound,
              runnerDeathsFromLies: room.lieDeathsThisRound,
              runnersEscaped: room.runnersEscapedThisRound,
              guidePointsDelta: room.guidePointsDelta,
              events: room.versusEvents.slice(-6),
            };
            room.phase =
              room.roundNumber >= room.totalRounds ? "won" : "round-end";
          }
        }
      }

      callbacks.onState(room);
    }

    // Cleanup disconnected sessions > 60s and idle rooms > 30 min
    for (const session of this.sessions.values()) {
      if (
        !session.connected &&
        session.disconnectedAt &&
        now - session.disconnectedAt > 60_000
      ) {
        this.leaveRoom(session);
        this.tokenIndex.delete(session.sessionToken);
        this.sessions.delete(session.playerId);
      }
    }
    for (const [code, room] of this.rooms.entries()) {
      if (room.players.size === 0 || now - room.lastActivityAt > 30 * 60_000) {
        this.rooms.delete(code);
      }
    }
  }

  private getCurrentSpawn(room: HsInternalRoom): { x: number; z: number } {
    if (room.activeCheckpointIndex > 0) {
      const cp = room.level.checkpoints.find(
        (c) => c.index === room.activeCheckpointIndex
      );
      if (cp) return { x: cp.x, z: cp.z };
    }
    return { x: room.level.start.x, z: room.level.start.z };
  }

  toSnapshot(room: HsInternalRoom): MpRoomSnapshot {
    return {
      roomCode: room.roomCode,
      mode: room.mode,
      tier: room.tier,
      seed: room.seed,
      ropeEnabled: room.ropeEnabled,
      useDailySeed: room.useDailySeed,
      phase: room.phase,
      hostPlayerId: room.hostPlayerId,
      maxPlayers:
        room.mode === "versus" ? VERSUS_MAX_PLAYERS : COOP_MAX_PLAYERS,
      teamLives: room.teamLives,
      maxTeamLives: room.maxTeamLives,
      activeCheckpointIndex: room.activeCheckpointIndex,
      roundNumber: room.roundNumber,
      totalRounds: room.totalRounds,
      startedAt: room.startedAt,
      elapsedSec: Number(room.elapsedSec.toFixed(2)),
      countdownSeconds: Math.ceil(Math.max(0, room.countdownSeconds)),
      players: Array.from(room.players.values()).map((p) => ({
        playerId: p.playerId,
        nickname: p.nickname,
        role: p.role,
        lens: p.lens,
        isHost: p.isHost,
        ready: p.ready,
        connected: p.connected,
        spectator: p.spectator,
        alive: p.alive,
        respawnAt: p.respawnAt,
        reachedExit: p.reachedExit,
        x: Number(p.x.toFixed(3)),
        y: Number(p.y.toFixed(3)),
        z: Number(p.z.toFixed(3)),
        vx: Number(p.vx.toFixed(3)),
        vz: Number(p.vz.toFixed(3)),
        yaw: Number(p.yaw.toFixed(3)),
        deaths: p.deaths,
        score: p.score,
      })),
      pings: room.pings,
      dynamic: room.dynamic,
      versusSummary: room.versusSummary,
    };
  }
}
