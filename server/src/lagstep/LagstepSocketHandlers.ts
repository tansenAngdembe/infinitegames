import crypto from "node:crypto";
import type { Namespace, Server, Socket } from "socket.io";
import {
  getCharacterDefinition,
  type LagstepCharacterId,
} from "../../../src/lib/lagstep/characters";
import {
  getMultiplayerArena,
  resolveArenaId,
} from "../../../src/lib/lagstep/maps";
import {
  buildLrsResults,
  createLrsSimWorld,
  eliminateForDisconnect,
  type LrsSimWorld,
  serializeLrsSnapshot,
  stepLrsSimTick,
} from "../../../src/lib/lagstep/multiplayerCore";
import {
  clockPingSchema,
  createRoomPayloadSchema,
  emotePayloadSchema,
  inputPayloadSchema,
  joinRoomPayloadSchema,
  LAGSTEP_MAX_MATCH_SECONDS,
  LAGSTEP_MAX_PLAYERS,
  LAGSTEP_MIN_PLAYERS,
  LAGSTEP_RECONNECT_WINDOW_MS,
  type LagstepClientToServerEvents,
  type LagstepMapId,
  type LagstepRoomPhase,
  type LagstepRoomSettings,
  type LagstepRoomState,
  type LagstepServerToClientEvents,
  quickMatchPayloadSchema,
  reconnectPayloadSchema,
  selectCharacterPayloadSchema,
  setReadyPayloadSchema,
  updateSettingsPayloadSchema,
} from "../../../src/lib/lagstep/protocol";
import { logger } from "../logger";

interface ServerPlayer {
  playerId: string;
  socketId: string | null;
  reconnectToken: string;
  nickname: string;
  characterId: LagstepCharacterId | null;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  pingMs: number;
  seriesPoints: number;
  seriesFirsts: number;
  seriesLivesLost: number;
  disconnectTimer: NodeJS.Timeout | null;
  lastEmoteAt: number;
}

interface ServerRoom {
  roomCode: string;
  creatorIp: string;
  phase: LagstepRoomPhase;
  settings: LagstepRoomSettings & {
    seed: number;
    resolvedMapId: Exclude<LagstepMapId, "random">;
  };
  roundNumber: number;
  players: Map<string, ServerPlayer>;
  characterLocks: Map<LagstepCharacterId, string>;
  countdownSeconds: number;
  countdownTimer: NodeJS.Timeout | null;
  simInterval: NodeJS.Timeout | null;
  world: LrsSimWorld | null;
  matchStartedAtMs: number | null;
  createdAtMs: number;
}

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_ROOMS_PER_IP = 8;
const MAX_TOTAL_ROOMS = 250;

function generateRoomCode(existing: Map<string, ServerRoom>): string {
  for (let i = 0; i < 40; i++) {
    let code = "";
    const bytes = crypto.randomBytes(6);
    for (let j = 0; j < 6; j++) {
      code += ROOM_CODE_ALPHABET[bytes[j] % ROOM_CODE_ALPHABET.length];
    }
    if (!existing.has(code)) return code;
  }
  return `LG${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
}

function randomSeed(): number {
  return (crypto.randomBytes(3).readUIntBE(0, 3) % 900_000) + 10_000;
}

function toLocksRecord(
  locks: Map<LagstepCharacterId, string>
): Partial<Record<LagstepCharacterId, string>> {
  const rec: Partial<Record<LagstepCharacterId, string>> = {};
  for (const [charId, pid] of locks.entries()) {
    rec[charId] = pid;
  }
  return rec;
}

function toPublicRoom(room: ServerRoom): LagstepRoomState {
  return {
    roomCode: room.roomCode,
    phase: room.phase,
    settings: { ...room.settings },
    roundNumber: room.roundNumber,
    players: Array.from(room.players.values()).map((p) => ({
      playerId: p.playerId,
      nickname: p.nickname,
      characterId: p.characterId,
      ready: p.ready,
      isHost: p.isHost,
      connected: p.connected,
      pingMs: p.pingMs,
      seriesPoints: p.seriesPoints,
      seriesFirsts: p.seriesFirsts,
      seriesLivesLost: p.seriesLivesLost,
    })),
    characterLocks: toLocksRecord(room.characterLocks),
    countdownSeconds: room.countdownSeconds,
    matchStartedAtMs: room.matchStartedAtMs,
  };
}

export function attachLagstepNamespace(io: Server) {
  const nsp: Namespace<LagstepClientToServerEvents, LagstepServerToClientEvents> =
    io.of("/lagstep");

  const rooms = new Map<string, ServerRoom>();
  const socketToSession = new Map<string, { roomCode: string; playerId: string }>();
  const rateWindows = new Map<string, number[]>();

  function allowEvent(socketId: string, maxPerSec: number): boolean {
    const now = Date.now();
    const list = (rateWindows.get(socketId) ?? []).filter((t) => now - t < 1000);
    if (list.length >= maxPerSec) return false;
    list.push(now);
    rateWindows.set(socketId, list);
    return true;
  }

  function stopRoomTimers(room: ServerRoom) {
    if (room.countdownTimer) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
    }
    if (room.simInterval) {
      clearInterval(room.simInterval);
      room.simInterval = null;
    }
  }

  function cleanupRoomIfEmpty(room: ServerRoom) {
    if (room.players.size > 0) return;
    stopRoomTimers(room);
    rooms.delete(room.roomCode);
    logger.info("lagstep.room.cleaned", { roomCode: room.roomCode });
  }

  function ensureHost(room: ServerRoom) {
    const existingHost = Array.from(room.players.values()).find(
      (p) => p.isHost && p.connected
    );
    if (existingHost) return;
    for (const p of room.players.values()) p.isHost = false;
    const nextHost =
      Array.from(room.players.values()).find((p) => p.connected) ??
      Array.from(room.players.values())[0];
    if (nextHost) nextHost.isHost = true;
  }

  function removePlayerFromRoom(
    room: ServerRoom,
    playerId: string,
    wasDisconnectTimeout = false
  ) {
    const player = room.players.get(playerId);
    if (!player) return;
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
    if (player.socketId) {
      socketToSession.delete(player.socketId);
    }
    if (player.characterId && room.characterLocks.get(player.characterId) === playerId) {
      room.characterLocks.delete(player.characterId);
    }
    room.players.delete(playerId);

    if (room.world && room.phase === "playing") {
      eliminateForDisconnect(room.world, playerId);
      if (room.world.completed) {
        finishMatch(room);
      }
    }

    ensureHost(room);
    if (room.players.size === 0) {
      cleanupRoomIfEmpty(room);
      return;
    }
    if (room.phase === "countdown" && room.players.size < LAGSTEP_MIN_PLAYERS) {
      stopRoomTimers(room);
      room.phase = "lobby";
      room.countdownSeconds = 0;
    }
    nsp.to(room.roomCode).emit("lagstep:character_locks", {
      characterLocks: toLocksRecord(room.characterLocks),
    });
    nsp.to(room.roomCode).emit("lagstep:room_updated", {
      room: toPublicRoom(room),
    });
    if (wasDisconnectTimeout) {
      logger.info("lagstep.player.timeout_eliminated", {
        roomCode: room.roomCode,
        playerId,
      });
    }
  }

  function beginCountdown(room: ServerRoom) {
    if (room.phase !== "lobby") return;
    const activePlayers = Array.from(room.players.values()).filter((p) => p.connected);
    if (activePlayers.length < LAGSTEP_MIN_PLAYERS) return;
    if (activePlayers.some((p) => !p.characterId || !p.ready)) return;

    const seenChars = new Set<LagstepCharacterId>();
    for (const p of activePlayers) {
      if (!p.characterId || seenChars.has(p.characterId)) return;
      seenChars.add(p.characterId);
    }

    stopRoomTimers(room);
    room.phase = "countdown";
    room.countdownSeconds = 3;
    nsp.to(room.roomCode).emit("lagstep:room_updated", { room: toPublicRoom(room) });
    nsp.to(room.roomCode).emit("lagstep:countdown", { secondsLeft: 3 });

    room.countdownTimer = setInterval(() => {
      room.countdownSeconds -= 1;
      if (room.countdownSeconds > 0) {
        nsp.to(room.roomCode).emit("lagstep:countdown", {
          secondsLeft: room.countdownSeconds,
        });
      } else {
        if (room.countdownTimer) {
          clearInterval(room.countdownTimer);
          room.countdownTimer = null;
        }
        startMatch(room);
      }
    }, 1000);
  }

  function startMatch(room: ServerRoom) {
    const arena = getMultiplayerArena(room.settings.mapId, room.settings.seed);
    room.settings.resolvedMapId = arena.id;

    const participants = Array.from(room.players.values())
      .filter((p) => p.characterId !== null)
      .map((p) => ({
        playerId: p.playerId,
        nickname: p.nickname,
        characterId: p.characterId as LagstepCharacterId,
      }));

    if (participants.length < LAGSTEP_MIN_PLAYERS) {
      room.phase = "lobby";
      nsp.to(room.roomCode).emit("lagstep:room_updated", { room: toPublicRoom(room) });
      return;
    }

    const startedAtMs = Date.now();
    const world = createLrsSimWorld({
      arena,
      lagDelay: room.settings.lagDelay,
      intensity: room.settings.intensity,
      startingLives: room.settings.startingLives,
      startedAtMs,
      players: participants,
    });

    room.world = world;
    room.phase = "playing";
    room.matchStartedAtMs = startedAtMs;

    const initSnap = serializeLrsSnapshot(world, startedAtMs);
    nsp.to(room.roomCode).emit("lagstep:room_updated", { room: toPublicRoom(room) });
    nsp.to(room.roomCode).emit("lagstep:match_started", {
      startedAtMs,
      snapshot: initSnap,
    });

    // 30 Hz authoritative broadcast (2 x 60 Hz deterministic steps per broadcast)
    room.simInterval = setInterval(() => {
      if (!room.world || room.phase !== "playing") return;
      stepLrsSimTick(room.world);
      stepLrsSimTick(room.world);

      const now = Date.now();
      const snap = serializeLrsSnapshot(room.world, now);
      nsp.to(room.roomCode).emit("lagstep:snapshot", snap);

      if (
        room.world.completed ||
        room.world.elapsedSec >= LAGSTEP_MAX_MATCH_SECONDS
      ) {
        finishMatch(room);
      }
    }, 33);
  }

  function finishMatch(room: ServerRoom) {
    stopRoomTimers(room);
    if (!room.world) return;
    room.phase = "results";

    const seriesTotals: Record<
      string,
      { points: number; firsts: number; livesLost: number }
    > = {};
    for (const p of room.players.values()) {
      seriesTotals[p.playerId] = {
        points: p.seriesPoints,
        firsts: p.seriesFirsts,
        livesLost: p.seriesLivesLost,
      };
    }

    const results = buildLrsResults({
      world: room.world,
      roundNumber: room.roundNumber,
      seriesLength: room.settings.seriesLength,
      seriesTotals,
    });

    // Commit round points to players
    for (const row of results.rankings) {
      const p = room.players.get(row.playerId);
      if (p) {
        p.seriesPoints += row.roundPoints;
        if (row.rank === 1) p.seriesFirsts += 1;
        p.seriesLivesLost += row.livesLost;
        p.ready = false;
      }
    }

    nsp.to(room.roomCode).emit("lagstep:results", results);
    nsp.to(room.roomCode).emit("lagstep:room_updated", { room: toPublicRoom(room) });
  }

  function countRoomsForIp(ip: string): number {
    let count = 0;
    for (const r of rooms.values()) {
      if (r.creatorIp === ip) count += 1;
    }
    return count;
  }

  function attachPlayerToRoom(
    socket: Socket<LagstepClientToServerEvents, LagstepServerToClientEvents>,
    room: ServerRoom,
    nickname: string,
    isHost: boolean
  ): ServerPlayer {
    const playerId = `lg_${crypto.randomBytes(6).toString("hex")}`;
    const reconnectToken = crypto.randomBytes(16).toString("hex");
    const player: ServerPlayer = {
      playerId,
      socketId: socket.id,
      reconnectToken,
      nickname,
      characterId: null,
      ready: false,
      isHost,
      connected: true,
      pingMs: 0,
      seriesPoints: 0,
      seriesFirsts: 0,
      seriesLivesLost: 0,
      disconnectTimer: null,
      lastEmoteAt: 0,
    };
    room.players.set(playerId, player);
    socketToSession.set(socket.id, { roomCode: room.roomCode, playerId });
    socket.join(room.roomCode);
    return player;
  }

  nsp.on("connection", (socket) => {
    const clientIp =
      (socket.handshake.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim() ||
      socket.handshake.address ||
      "unknown";

    socket.on("lagstep:create_room", (raw, ack) => {
      if (!allowEvent(socket.id, 15)) {
        ack?.({ ok: false, code: "RATE_LIMITED", message: "Too many requests." });
        return;
      }
      if (rooms.size >= MAX_TOTAL_ROOMS) {
        ack?.({ ok: false, code: "SERVER_BUSY", message: "Server is at capacity. Try again shortly." });
        return;
      }
      if (countRoomsForIp(clientIp) >= MAX_ROOMS_PER_IP) {
        ack?.({ ok: false, code: "TOO_MANY_ROOMS", message: "Active room limit reached for your IP." });
        return;
      }
      const parsed = createRoomPayloadSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({ ok: false, code: "INVALID_PAYLOAD", message: parsed.error.issues[0]?.message ?? "Invalid payload" });
        return;
      }

      const existing = socketToSession.get(socket.id);
      if (existing) {
        const prevRoom = rooms.get(existing.roomCode);
        if (prevRoom) removePlayerFromRoom(prevRoom, existing.playerId);
      }

      const roomCode = generateRoomCode(rooms);
      const s = parsed.data.settings;
      const seed = s?.seed ?? randomSeed();
      const mapId = s?.mapId ?? "neon-vault";
      const room: ServerRoom = {
        roomCode,
        creatorIp: clientIp,
        phase: "lobby",
        settings: {
          mode: "last-runner-standing",
          mapId,
          resolvedMapId: resolveArenaId(mapId, seed),
          lagDelay: s?.lagDelay ?? 2.0,
          intensity: s?.intensity ?? "normal",
          startingLives: s?.startingLives ?? 3,
          seriesLength: s?.seriesLength ?? 1,
          isPublic: s?.isPublic ?? true,
          seed,
        },
        roundNumber: 1,
        players: new Map(),
        characterLocks: new Map(),
        countdownSeconds: 0,
        countdownTimer: null,
        simInterval: null,
        world: null,
        matchStartedAtMs: null,
        createdAtMs: Date.now(),
      };
      rooms.set(roomCode, room);

      const player = attachPlayerToRoom(socket, room, parsed.data.nickname, true);
      const pub = toPublicRoom(room);
      ack?.({
        ok: true,
        roomCode,
        playerId: player.playerId,
        reconnectToken: player.reconnectToken,
        room: pub,
      });
      nsp.to(roomCode).emit("lagstep:room_updated", { room: pub });
    });

    socket.on("lagstep:join_room", (raw, ack) => {
      if (!allowEvent(socket.id, 15)) {
        ack?.({ ok: false, code: "RATE_LIMITED", message: "Too many requests." });
        return;
      }
      const parsed = joinRoomPayloadSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({ ok: false, code: "INVALID_PAYLOAD", message: parsed.error.issues[0]?.message ?? "Invalid room code" });
        return;
      }
      const room = rooms.get(parsed.data.roomCode);
      if (!room) {
        ack?.({ ok: false, code: "ROOM_NOT_FOUND", message: "Room not found." });
        return;
      }
      if (room.phase !== "lobby") {
        ack?.({ ok: false, code: "MATCH_IN_PROGRESS", message: "Match already started in this room." });
        return;
      }
      if (room.players.size >= LAGSTEP_MAX_PLAYERS) {
        ack?.({ ok: false, code: "ROOM_FULL", message: "Room is full (4/4 players)." });
        return;
      }

      const existing = socketToSession.get(socket.id);
      if (existing) {
        const prevRoom = rooms.get(existing.roomCode);
        if (prevRoom) removePlayerFromRoom(prevRoom, existing.playerId);
      }

      const player = attachPlayerToRoom(socket, room, parsed.data.nickname, false);
      const pub = toPublicRoom(room);
      ack?.({
        ok: true,
        roomCode: room.roomCode,
        playerId: player.playerId,
        reconnectToken: player.reconnectToken,
        room: pub,
      });
      nsp.to(room.roomCode).emit("lagstep:room_updated", { room: pub });
    });

    socket.on("lagstep:quick_match", (raw, ack) => {
      if (!allowEvent(socket.id, 15)) {
        ack?.({ ok: false, code: "RATE_LIMITED", message: "Too many requests." });
        return;
      }
      const parsed = quickMatchPayloadSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({ ok: false, code: "INVALID_PAYLOAD", message: parsed.error.issues[0]?.message ?? "Invalid nickname" });
        return;
      }

      const existing = socketToSession.get(socket.id);
      if (existing) {
        const prevRoom = rooms.get(existing.roomCode);
        if (prevRoom) removePlayerFromRoom(prevRoom, existing.playerId);
      }

      let targetRoom: ServerRoom | undefined;
      for (const r of rooms.values()) {
        if (r.phase === "lobby" && r.settings.isPublic && r.players.size < LAGSTEP_MAX_PLAYERS) {
          targetRoom = r;
          break;
        }
      }

      if (!targetRoom) {
        if (rooms.size >= MAX_TOTAL_ROOMS) {
          ack?.({ ok: false, code: "SERVER_BUSY", message: "Server busy. Try again shortly." });
          return;
        }
        const roomCode = generateRoomCode(rooms);
        const seed = randomSeed();
        targetRoom = {
          roomCode,
          creatorIp: clientIp,
          phase: "lobby",
          settings: {
            mode: "last-runner-standing",
            mapId: "neon-vault",
            resolvedMapId: "neon-vault",
            lagDelay: 2.0,
            intensity: "normal",
            startingLives: 3,
            seriesLength: 1,
            isPublic: true,
            seed,
          },
          roundNumber: 1,
          players: new Map(),
          characterLocks: new Map(),
          countdownSeconds: 0,
          countdownTimer: null,
          simInterval: null,
          world: null,
          matchStartedAtMs: null,
          createdAtMs: Date.now(),
        };
        rooms.set(roomCode, targetRoom);
      }

      const isHost = targetRoom.players.size === 0;
      const player = attachPlayerToRoom(socket, targetRoom, parsed.data.nickname, isHost);
      const pub = toPublicRoom(targetRoom);
      ack?.({
        ok: true,
        roomCode: targetRoom.roomCode,
        playerId: player.playerId,
        reconnectToken: player.reconnectToken,
        room: pub,
      });
      nsp.to(targetRoom.roomCode).emit("lagstep:room_updated", { room: pub });
    });

    socket.on("lagstep:reconnect", (raw, ack) => {
      const parsed = reconnectPayloadSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({ ok: false, code: "INVALID_PAYLOAD", message: "Invalid reconnect payload." });
        return;
      }
      const room = rooms.get(parsed.data.roomCode);
      if (!room) {
        ack?.({ ok: false, code: "ROOM_NOT_FOUND", message: "Room expired." });
        return;
      }
      const player = Array.from(room.players.values()).find(
        (p) => p.reconnectToken === parsed.data.reconnectToken
      );
      if (!player) {
        ack?.({ ok: false, code: "SESSION_EXPIRED", message: "Reconnect window expired." });
        return;
      }

      if (player.disconnectTimer) {
        clearTimeout(player.disconnectTimer);
        player.disconnectTimer = null;
      }
      if (player.socketId) {
        socketToSession.delete(player.socketId);
      }
      player.socketId = socket.id;
      player.connected = true;
      socketToSession.set(socket.id, { roomCode: room.roomCode, playerId: player.playerId });
      socket.join(room.roomCode);

      if (room.world) {
        const simP = room.world.players.find((sp) => sp.playerId === player.playerId);
        if (simP && simP.status === "alive") {
          simP.connected = true;
        }
      }

      const pub = toPublicRoom(room);
      const snapshot = room.world ? serializeLrsSnapshot(room.world, Date.now()) : undefined;
      ack?.({ ok: true, playerId: player.playerId, room: pub, snapshot });
      nsp.to(room.roomCode).emit("lagstep:room_updated", { room: pub });
    });

    // ATOMIC SERVER-AUTHORITATIVE CHARACTER LOCKING
    socket.on("lagstep:select_character", (raw, ack) => {
      if (!allowEvent(socket.id, 20)) {
        ack?.({ ok: false, code: "RATE_LIMITED", message: "Too fast!", characterLocks: {} });
        return;
      }
      const session = socketToSession.get(socket.id);
      if (!session) {
        ack?.({ ok: false, code: "NOT_IN_ROOM", message: "Join a room first.", characterLocks: {} });
        return;
      }
      const room = rooms.get(session.roomCode);
      const player = room?.players.get(session.playerId);
      if (!room || !player) {
        ack?.({ ok: false, code: "ROOM_NOT_FOUND", message: "Room not found.", characterLocks: {} });
        return;
      }
      if (room.phase !== "lobby") {
        ack?.({
          ok: false,
          code: "LOCKED_PHASE",
          message: "Cannot change character during a match.",
          characterLocks: toLocksRecord(room.characterLocks),
        });
        return;
      }
      if (player.ready) {
        ack?.({
          ok: false,
          code: "PLAYER_READY",
          message: "Unready first to switch character.",
          characterLocks: toLocksRecord(room.characterLocks),
        });
        return;
      }

      const parsed = selectCharacterPayloadSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({
          ok: false,
          code: "UNKNOWN_CHARACTER",
          message: "Unknown character.",
          characterLocks: toLocksRecord(room.characterLocks),
        });
        return;
      }

      const requestedId = parsed.data.characterId;
      const existingOwner = room.characterLocks.get(requestedId);
      if (existingOwner && existingOwner !== player.playerId) {
        const ownerName = room.players.get(existingOwner)?.nickname ?? "Another player";
        ack?.({
          ok: false,
          code: "CHARACTER_TAKEN",
          message: `${getCharacterDefinition(requestedId).name} is already taken by ${ownerName}.`,
          characterLocks: toLocksRecord(room.characterLocks),
        });
        return;
      }

      if (player.characterId && room.characterLocks.get(player.characterId) === player.playerId) {
        room.characterLocks.delete(player.characterId);
      }

      room.characterLocks.set(requestedId, player.playerId);
      player.characterId = requestedId;

      ack?.({ ok: true, characterId: requestedId });
      nsp.to(room.roomCode).emit("lagstep:character_locks", {
        characterLocks: toLocksRecord(room.characterLocks),
      });
      nsp.to(room.roomCode).emit("lagstep:room_updated", { room: toPublicRoom(room) });
    });

    socket.on("lagstep:set_ready", (raw) => {
      const session = socketToSession.get(socket.id);
      if (!session) return;
      const room = rooms.get(session.roomCode);
      const player = room?.players.get(session.playerId);
      if (!room || !player || room.phase !== "lobby") return;
      const parsed = setReadyPayloadSchema.safeParse(raw);
      if (!parsed.success) return;

      if (parsed.data.ready && !player.characterId) {
        socket.emit("lagstep:error", {
          code: "CHARACTER_REQUIRED",
          message: "Select a unique character before readying up.",
        });
        return;
      }

      player.ready = parsed.data.ready;
      nsp.to(room.roomCode).emit("lagstep:room_updated", { room: toPublicRoom(room) });

      const connected = Array.from(room.players.values()).filter((p) => p.connected);
      if (
        connected.length >= LAGSTEP_MIN_PLAYERS &&
        connected.every((p) => p.ready && p.characterId !== null)
      ) {
        beginCountdown(room);
      }
    });

    socket.on("lagstep:update_settings", (raw) => {
      const session = socketToSession.get(socket.id);
      if (!session) return;
      const room = rooms.get(session.roomCode);
      const player = room?.players.get(session.playerId);
      if (!room || !player || !player.isHost || room.phase !== "lobby") return;
      const parsed = updateSettingsPayloadSchema.safeParse(raw);
      if (!parsed.success) return;

      const nextSeed = parsed.data.seed ?? (parsed.data.mapId === "random" ? randomSeed() : room.settings.seed);
      const nextMapId = parsed.data.mapId ?? room.settings.mapId;
      room.settings = {
        ...room.settings,
        ...parsed.data,
        mode: "last-runner-standing",
        mapId: nextMapId,
        resolvedMapId: resolveArenaId(nextMapId, nextSeed),
        seed: nextSeed,
      };
      nsp.to(room.roomCode).emit("lagstep:room_updated", { room: toPublicRoom(room) });
    });

    socket.on("lagstep:start_match", () => {
      const session = socketToSession.get(socket.id);
      if (!session) return;
      const room = rooms.get(session.roomCode);
      const player = room?.players.get(session.playerId);
      if (!room || !player || !player.isHost || room.phase !== "lobby") return;
      beginCountdown(room);
    });

    socket.on("lagstep:rematch", () => {
      const session = socketToSession.get(socket.id);
      if (!session) return;
      const room = rooms.get(session.roomCode);
      if (!room || room.phase !== "results") return;

      stopRoomTimers(room);
      room.phase = "lobby";
      room.world = null;
      room.matchStartedAtMs = null;

      // Advance series round or reset series if completed — always preserve character assignments!
      if (room.roundNumber >= room.settings.seriesLength) {
        room.roundNumber = 1;
        for (const p of room.players.values()) {
          p.seriesPoints = 0;
          p.seriesFirsts = 0;
          p.seriesLivesLost = 0;
        }
      } else {
        room.roundNumber += 1;
      }

      if (room.settings.mapId === "random") {
        room.settings.seed = randomSeed();
        room.settings.resolvedMapId = resolveArenaId("random", room.settings.seed);
      }
      for (const p of room.players.values()) {
        p.ready = false;
      }
      nsp.to(room.roomCode).emit("lagstep:room_updated", { room: toPublicRoom(room) });
    });

    socket.on("lagstep:leave_room", () => {
      const session = socketToSession.get(socket.id);
      if (!session) return;
      const room = rooms.get(session.roomCode);
      if (room) {
        socket.leave(room.roomCode);
        removePlayerFromRoom(room, session.playerId);
      }
    });

    socket.on("lagstep:input", (raw) => {
      if (!allowEvent(socket.id, 75)) return;
      const session = socketToSession.get(socket.id);
      if (!session) return;
      const room = rooms.get(session.roomCode);
      if (!room || room.phase !== "playing" || !room.world) return;
      const parsed = inputPayloadSchema.safeParse(raw);
      if (!parsed.success) return;

      const simP = room.world.players.find((p) => p.playerId === session.playerId);
      if (!simP || !simP.connected || simP.status !== "alive") return;
      if (parsed.data.seq <= simP.lastAckSeq) return;

      simP.lastAckSeq = parsed.data.seq;
      simP.inputX = Math.max(-1, Math.min(1, parsed.data.ix));
      simP.inputZ = Math.max(-1, Math.min(1, parsed.data.iz));
    });

    socket.on("lagstep:emote", (raw) => {
      const session = socketToSession.get(socket.id);
      if (!session) return;
      const room = rooms.get(session.roomCode);
      const player = room?.players.get(session.playerId);
      if (!room || !player) return;
      const now = Date.now();
      if (now - player.lastEmoteAt < 1800) return;
      const parsed = emotePayloadSchema.safeParse(raw);
      if (!parsed.success) return;
      player.lastEmoteAt = now;
      nsp.to(room.roomCode).emit("lagstep:emote_broadcast", {
        playerId: player.playerId,
        nickname: player.nickname,
        emote: parsed.data.emote,
      });
    });

    socket.on("lagstep:clock_ping", (raw, ack) => {
      const parsed = clockPingSchema.safeParse(raw);
      if (!parsed.success) return;
      const serverReceivedMs = Date.now();
      const session = socketToSession.get(socket.id);
      if (session) {
        const room = rooms.get(session.roomCode);
        const player = room?.players.get(session.playerId);
        if (player) {
          player.pingMs = Math.max(0, Math.min(999, serverReceivedMs - parsed.data.clientSentMs));
        }
      }
      ack?.({ clientSentMs: parsed.data.clientSentMs, serverReceivedMs });
    });

    socket.on("disconnect", () => {
      rateWindows.delete(socket.id);
      const session = socketToSession.get(socket.id);
      if (!session) return;
      socketToSession.delete(socket.id);
      const room = rooms.get(session.roomCode);
      const player = room?.players.get(session.playerId);
      if (!room || !player) return;

      player.connected = false;
      player.socketId = null;
      if (room.world) {
        const simP = room.world.players.find((sp) => sp.playerId === player.playerId);
        if (simP) simP.connected = false;
      }
      ensureHost(room);
      nsp.to(room.roomCode).emit("lagstep:room_updated", { room: toPublicRoom(room) });

      // Reserve slot & character for 30s; if expired, eliminate (cause "disconnected") & free character
      player.disconnectTimer = setTimeout(() => {
        removePlayerFromRoom(room, player.playerId, true);
      }, LAGSTEP_RECONNECT_WINDOW_MS);
    });
  });

  const sweepTimer = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (
        room.players.size === 0 ||
        (room.phase === "lobby" && now - room.createdAtMs > 60 * 60 * 1000)
      ) {
        stopRoomTimers(room);
        rooms.delete(room.roomCode);
      }
    }
  }, 60_000);
  sweepTimer.unref?.();

  return {
    getStats() {
      let activeMatches = 0;
      let totalPlayers = 0;
      for (const r of rooms.values()) {
        if (r.phase === "playing") activeMatches += 1;
        totalPlayers += r.players.size;
      }
      return { rooms: rooms.size, activeMatches, players: totalPlayers };
    },
  };
}
