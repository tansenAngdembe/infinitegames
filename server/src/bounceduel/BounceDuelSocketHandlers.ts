import crypto from "node:crypto";
import type { Namespace, Server, Socket } from "socket.io";
import { BALL_IDS, type BallId } from "../../../src/lib/bounceduel/characters";
import {
  createDuelState,
  type DuelState,
  type PlayerInput,
  SIM_DT,
  stepDuelState,
} from "../../../src/lib/bounceduel/core";
import {
  ballIdSchema,
  bdInputSchema,
  bdNicknameSchema,
  bdRoomCodeSchema,
  bdRoomSettingsSchema,
  BOUNCE_DUEL_MAX_PLAYERS,
  BOUNCE_DUEL_MIN_PLAYERS,
  BOUNCE_DUEL_RECONNECT_MS,
  type BounceDuelClientToServerEvents,
  type BounceDuelRoomSettings,
  type BounceDuelRoomState,
  type BounceDuelServerToClientEvents,
} from "../../../src/lib/bounceduel/protocol";

interface InternalPlayer {
  playerId: string;
  socketId: string | null;
  reconnectToken: string;
  nickname: string;
  ballId: BallId | null;
  ready: boolean;
  connected: boolean;
  disconnectTimer: NodeJS.Timeout | null;
  latestInput: PlayerInput;
  lastSeq: number;
}

interface InternalRoom {
  roomCode: string;
  isPublic: boolean;
  phase: "lobby" | "playing" | "results";
  hostPlayerId: string;
  settings: BounceDuelRoomSettings;
  players: InternalPlayer[];
  ballLocks: Partial<Record<BallId, string>>;
  simState: DuelState | null;
  tickTimer: NodeJS.Timeout | null;
  winnerId: string | null;
  winnerBallId: BallId | null;
  winnerName: string | null;
  winnerHeartsLeft: number;
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateRoomCode(existing: Set<string>): string {
  for (let i = 0; i < 64; i++) {
    let code = "";
    for (let j = 0; j < 6; j++) {
      code += CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

function toPublicRoom(room: InternalRoom): BounceDuelRoomState {
  return {
    roomCode: room.roomCode,
    phase: room.phase,
    hostPlayerId: room.hostPlayerId,
    settings: { ...room.settings },
    players: room.players.map((p) => ({
      playerId: p.playerId,
      nickname: p.nickname,
      ballId: p.ballId,
      ready: p.ready,
      connected: p.connected,
      isHost: p.playerId === room.hostPlayerId,
    })),
    ballLocks: { ...room.ballLocks },
    winnerId: room.winnerId,
    winnerBallId: room.winnerBallId,
    winnerName: room.winnerName,
    winnerHeartsLeft: room.winnerHeartsLeft,
  };
}

export function attachBounceDuelNamespace(io: Server) {
  const nsp: Namespace<BounceDuelClientToServerEvents, BounceDuelServerToClientEvents> =
    io.of("/bounceduel");

  const rooms = new Map<string, InternalRoom>();
  const socketToSession = new Map<string, { roomCode: string; playerId: string }>();
  const rateLimits = new Map<string, number[]>();

  function allowEvent(socketId: string, maxPerSec = 45): boolean {
    const now = Date.now();
    const list = (rateLimits.get(socketId) ?? []).filter((ts) => now - ts < 1000);
    if (list.length >= maxPerSec) return false;
    list.push(now);
    rateLimits.set(socketId, list);
    return true;
  }

  function broadcastRoom(room: InternalRoom) {
    nsp.to(room.roomCode).emit("bounceduel:room_updated", {
      room: toPublicRoom(room),
    });
  }

  function stopSimLoop(room: InternalRoom) {
    if (room.tickTimer) {
      clearInterval(room.tickTimer);
      room.tickTimer = null;
    }
  }

  function cleanupRoomIfEmpty(room: InternalRoom) {
    if (room.players.length === 0) {
      stopSimLoop(room);
      rooms.delete(room.roomCode);
    }
  }

  function assignFirstFreeBall(room: InternalRoom, player: InternalPlayer) {
    const free = BALL_IDS.find((id) => !room.ballLocks[id]);
    if (free) {
      player.ballId = free;
      room.ballLocks[free] = player.playerId;
    }
  }

  function startMatch(room: InternalRoom) {
    stopSimLoop(room);
    const seed = crypto.randomInt(100_000, 999_999);
    const fighters = room.players.map((p) => {
      if (!p.ballId) assignFirstFreeBall(room, p);
      return {
        id: p.playerId,
        ballId: p.ballId ?? "red",
        name: p.nickname,
        isAi: false,
      };
    });

    room.phase = "playing";
    room.winnerId = null;
    room.winnerBallId = null;
    room.winnerName = null;
    room.winnerHeartsLeft = 0;

    room.simState = createDuelState({
      seed,
      hearts: room.settings.hearts,
      arenaSize: room.settings.arenaSize,
      itemRate: room.settings.itemRate,
      startingWeapon: room.settings.startingWeapon,
      fighters,
    });

    broadcastRoom(room);

    // Server-authoritative fixed-60 Hz physics accumulator with 25 Hz snapshot broadcast
    let lastStepMs = performance.now();
    let accumulator = 0;
    let lastBroadcastMs = performance.now();
    const BROADCAST_INTERVAL_MS = 40; // 25 snapshots/sec

    room.tickTimer = setInterval(() => {
      const sim = room.simState;
      if (!sim || room.phase !== "playing") {
        stopSimLoop(room);
        return;
      }

      const nowMs = performance.now();
      const rawDt = Math.min(0.1, (nowMs - lastStepMs) / 1000);
      lastStepMs = nowMs;
      accumulator += rawDt;

      let stepped = false;
      while (accumulator >= SIM_DT) {
        const inputMap: Record<string, PlayerInput> = {};
        for (const p of room.players) {
          inputMap[p.playerId] = { ...p.latestInput };
          p.latestInput.shield = false;
        }
        stepDuelState(sim, inputMap);
        accumulator -= SIM_DT;
        stepped = true;

        if (sim.phase === "finished") break;
      }

      if (sim.phase === "finished") {
        const ackedSeqByPlayer: Record<string, number> = {};
        for (const p of room.players) ackedSeqByPlayer[p.playerId] = p.lastSeq;
        nsp.to(room.roomCode).emit("bounceduel:snapshot", {
          state: sim,
          serverTime: Date.now(),
          tick: sim.tick,
          ackedSeqByPlayer,
        });
        room.phase = "results";
        room.winnerId = sim.winnerId;
        room.winnerBallId = sim.winnerBallId;
        room.winnerName = sim.winnerName;
        room.winnerHeartsLeft = sim.winnerHeartsLeft;
        for (const p of room.players) p.ready = false;
        stopSimLoop(room);
        broadcastRoom(room);
        return;
      }

      if (stepped && nowMs - lastBroadcastMs >= BROADCAST_INTERVAL_MS) {
        lastBroadcastMs = nowMs;
        const ackedSeqByPlayer: Record<string, number> = {};
        for (const p of room.players) ackedSeqByPlayer[p.playerId] = p.lastSeq;
        nsp.to(room.roomCode).emit("bounceduel:snapshot", {
          state: sim,
          serverTime: Date.now(),
          tick: sim.tick,
          ackedSeqByPlayer,
        });
      }
    }, 16);
  }

  function removePlayerPermanently(room: InternalRoom, playerId: string) {
    const idx = room.players.findIndex((p) => p.playerId === playerId);
    if (idx === -1) return;
    const [removed] = room.players.splice(idx, 1);
    if (removed.disconnectTimer) clearTimeout(removed.disconnectTimer);
    if (removed.ballId && room.ballLocks[removed.ballId] === playerId) {
      delete room.ballLocks[removed.ballId];
    }

    // Transfer host if host left
    if (room.hostPlayerId === playerId && room.players.length > 0) {
      room.hostPlayerId = room.players[0].playerId;
    }

    if (room.phase === "playing" && room.players.length < BOUNCE_DUEL_MIN_PLAYERS) {
      stopSimLoop(room);
      room.phase = "lobby";
      room.simState = null;
    }

    cleanupRoomIfEmpty(room);
    if (rooms.has(room.roomCode)) {
      broadcastRoom(room);
    }
  }

  nsp.on("connection", (socket: Socket<BounceDuelClientToServerEvents, BounceDuelServerToClientEvents>) => {
    const leaveCurrent = () => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      socketToSession.delete(socket.id);
      socket.leave(sess.roomCode);
      const room = rooms.get(sess.roomCode);
      if (room) removePlayerPermanently(room, sess.playerId);
    };

    socket.on("bounceduel:create_room", (payload, ack) => {
      if (!allowEvent(socket.id, 10)) {
        ack?.({ ok: false, code: "RATE_LIMIT", message: "Too many requests." });
        return;
      }
      const parsed = bdNicknameSchema.safeParse(payload?.nickname);
      if (!parsed.success) {
        ack?.({ ok: false, code: "INVALID_NICKNAME", message: "Nickname must be 2–16 characters." });
        return;
      }
      leaveCurrent();

      const roomCode = generateRoomCode(new Set(rooms.keys()));
      const playerId = crypto.randomUUID();
      const reconnectToken = crypto.randomBytes(16).toString("hex");
      const player: InternalPlayer = {
        playerId,
        socketId: socket.id,
        reconnectToken,
        nickname: parsed.data,
        ballId: null,
        ready: false,
        connected: true,
        disconnectTimer: null,
        latestInput: { moveX: 0, moveZ: 0, fire: false, shield: false },
        lastSeq: -1,
      };

      const room: InternalRoom = {
        roomCode,
        isPublic: Boolean(payload?.isPublic),
        phase: "lobby",
        hostPlayerId: playerId,
        settings: {
          hearts: 10,
          arenaSize: "standard",
          itemRate: "normal",
          startingWeapon: "none",
        },
        players: [player],
        ballLocks: {},
        simState: null,
        tickTimer: null,
        winnerId: null,
        winnerBallId: null,
        winnerName: null,
        winnerHeartsLeft: 0,
      };
      assignFirstFreeBall(room, player);

      rooms.set(roomCode, room);
      socketToSession.set(socket.id, { roomCode, playerId });
      socket.join(roomCode);

      ack?.({
        ok: true,
        roomCode,
        playerId,
        reconnectToken,
        room: toPublicRoom(room),
      });
      broadcastRoom(room);
    });

    socket.on("bounceduel:join_room", (payload, ack) => {
      if (!allowEvent(socket.id, 10)) {
        ack?.({ ok: false, code: "RATE_LIMIT", message: "Too many requests." });
        return;
      }
      const nick = bdNicknameSchema.safeParse(payload?.nickname);
      const codeRes = bdRoomCodeSchema.safeParse(payload?.roomCode);
      if (!nick.success || !codeRes.success) {
        ack?.({ ok: false, code: "INVALID_INPUT", message: "Invalid room code or nickname." });
        return;
      }

      const room = rooms.get(codeRes.data);
      if (!room) {
        ack?.({ ok: false, code: "NOT_FOUND", message: "Room not found." });
        return;
      }
      if (room.phase !== "lobby") {
        ack?.({ ok: false, code: "IN_PROGRESS", message: "Match already in progress." });
        return;
      }
      if (room.players.length >= BOUNCE_DUEL_MAX_PLAYERS) {
        ack?.({ ok: false, code: "ROOM_FULL", message: "Room is full (max 4 players)." });
        return;
      }

      leaveCurrent();

      const playerId = crypto.randomUUID();
      const reconnectToken = crypto.randomBytes(16).toString("hex");
      const player: InternalPlayer = {
        playerId,
        socketId: socket.id,
        reconnectToken,
        nickname: nick.data,
        ballId: null,
        ready: false,
        connected: true,
        disconnectTimer: null,
        latestInput: { moveX: 0, moveZ: 0, fire: false, shield: false },
        lastSeq: -1,
      };
      assignFirstFreeBall(room, player);
      room.players.push(player);

      socketToSession.set(socket.id, { roomCode: room.roomCode, playerId });
      socket.join(room.roomCode);

      ack?.({
        ok: true,
        roomCode: room.roomCode,
        playerId,
        reconnectToken,
        room: toPublicRoom(room),
      });
      broadcastRoom(room);
    });

    socket.on("bounceduel:quick_match", (payload, ack) => {
      if (!allowEvent(socket.id, 10)) {
        ack?.({ ok: false, code: "RATE_LIMIT", message: "Too many requests." });
        return;
      }
      const nick = bdNicknameSchema.safeParse(payload?.nickname);
      if (!nick.success) {
        ack?.({ ok: false, code: "INVALID_NICKNAME", message: "Nickname must be 2–16 characters." });
        return;
      }
      leaveCurrent();

      let targetRoom: InternalRoom | null = null;
      for (const r of rooms.values()) {
        if (r.isPublic && r.phase === "lobby" && r.players.length < BOUNCE_DUEL_MAX_PLAYERS) {
          targetRoom = r;
          break;
        }
      }

      const playerId = crypto.randomUUID();
      const reconnectToken = crypto.randomBytes(16).toString("hex");
      const player: InternalPlayer = {
        playerId,
        socketId: socket.id,
        reconnectToken,
        nickname: nick.data,
        ballId: null,
        ready: false,
        connected: true,
        disconnectTimer: null,
        latestInput: { moveX: 0, moveZ: 0, fire: false, shield: false },
        lastSeq: -1,
      };

      if (!targetRoom) {
        const roomCode = generateRoomCode(new Set(rooms.keys()));
        targetRoom = {
          roomCode,
          isPublic: true,
          phase: "lobby",
          hostPlayerId: playerId,
          settings: {
            hearts: 10,
            arenaSize: "standard",
            itemRate: "normal",
            startingWeapon: "none",
          },
          players: [player],
          ballLocks: {},
          simState: null,
          tickTimer: null,
          winnerId: null,
          winnerBallId: null,
          winnerName: null,
          winnerHeartsLeft: 0,
        };
        assignFirstFreeBall(targetRoom, player);
        rooms.set(roomCode, targetRoom);
      } else {
        assignFirstFreeBall(targetRoom, player);
        targetRoom.players.push(player);
      }

      socketToSession.set(socket.id, { roomCode: targetRoom.roomCode, playerId });
      socket.join(targetRoom.roomCode);

      ack?.({
        ok: true,
        roomCode: targetRoom.roomCode,
        playerId,
        reconnectToken,
        room: toPublicRoom(targetRoom),
      });
      broadcastRoom(targetRoom);
    });

    socket.on("bounceduel:select_ball", (payload, ack) => {
      if (!allowEvent(socket.id, 20)) return;
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      if (!room || room.phase !== "lobby") return;
      const parsed = ballIdSchema.safeParse(payload?.ballId);
      if (!parsed.success) return;

      const ballId = parsed.data;
      const holder = room.ballLocks[ballId];
      if (holder && holder !== sess.playerId) {
        ack?.({
          ok: false,
          code: "BALL_TAKEN",
          message: "That ball is already taken by another player.",
          ballLocks: { ...room.ballLocks },
        });
        return;
      }

      const player = room.players.find((p) => p.playerId === sess.playerId);
      if (!player) return;

      if (player.ballId && room.ballLocks[player.ballId] === player.playerId) {
        delete room.ballLocks[player.ballId];
      }
      player.ballId = ballId;
      room.ballLocks[ballId] = player.playerId;

      ack?.({ ok: true, ballId });
      nsp.to(room.roomCode).emit("bounceduel:ball_locks", {
        ballLocks: { ...room.ballLocks },
      });
      broadcastRoom(room);
    });

    socket.on("bounceduel:update_settings", (payload, ack) => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      if (!room || room.phase !== "lobby") return;
      if (room.hostPlayerId !== sess.playerId) {
        ack?.({ ok: false, message: "Only the room host can change settings." });
        return;
      }
      const parsed = bdRoomSettingsSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, message: "Invalid settings." });
        return;
      }
      room.settings = parsed.data;
      ack?.({ ok: true });
      broadcastRoom(room);
    });

    socket.on("bounceduel:set_ready", (payload) => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      if (!room || room.phase !== "lobby") return;
      const player = room.players.find((p) => p.playerId === sess.playerId);
      if (!player) return;
      player.ready = Boolean(payload?.ready);
      broadcastRoom(room);
    });

    socket.on("bounceduel:start_match", (ack) => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      if (!room || room.phase !== "lobby") {
        ack?.({ ok: false, message: "Room is not in lobby." });
        return;
      }
      if (room.hostPlayerId !== sess.playerId) {
        ack?.({ ok: false, message: "Only the host can start the match." });
        return;
      }
      if (room.players.length < BOUNCE_DUEL_MIN_PLAYERS) {
        ack?.({ ok: false, message: "Need at least 2 players to start." });
        return;
      }
      ack?.({ ok: true });
      startMatch(room);
    });

    socket.on("bounceduel:input", (payload) => {
      if (!allowEvent(socket.id, 65)) return;
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      if (!room || room.phase !== "playing") return;
      const parsed = bdInputSchema.safeParse(payload);
      if (!parsed.success) return;

      const player = room.players.find((p) => p.playerId === sess.playerId);
      if (!player || parsed.data.seq <= player.lastSeq) return;
      player.lastSeq = parsed.data.seq;
      player.latestInput = {
        moveX: parsed.data.moveX,
        moveZ: parsed.data.moveZ,
        fire: parsed.data.fire,
        shield: player.latestInput.shield || Boolean(parsed.data.shield),
      };
    });

    socket.on("bounceduel:ping", (payload, ack) => {
      ack?.({
        clientTime: typeof payload?.clientTime === "number" ? payload.clientTime : Date.now(),
        serverTime: Date.now(),
      });
    });

    socket.on("bounceduel:rematch", () => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      if (!room || room.phase !== "results") return;
      if (room.players.length >= BOUNCE_DUEL_MIN_PLAYERS) {
        startMatch(room);
      } else {
        room.phase = "lobby";
        broadcastRoom(room);
      }
    });

    socket.on("bounceduel:reconnect", (payload, ack) => {
      const codeRes = bdRoomCodeSchema.safeParse(payload?.roomCode);
      if (!codeRes.success || typeof payload?.reconnectToken !== "string") {
        ack?.({ ok: false, code: "INVALID", message: "Invalid reconnect payload." });
        return;
      }
      const room = rooms.get(codeRes.data);
      if (!room) {
        ack?.({ ok: false, code: "EXPIRED", message: "Room no longer exists." });
        return;
      }
      const player = room.players.find((p) => p.reconnectToken === payload.reconnectToken);
      if (!player) {
        ack?.({ ok: false, code: "INVALID_TOKEN", message: "Session expired." });
        return;
      }

      if (player.disconnectTimer) {
        clearTimeout(player.disconnectTimer);
        player.disconnectTimer = null;
      }
      player.socketId = socket.id;
      player.connected = true;
      socketToSession.set(socket.id, { roomCode: room.roomCode, playerId: player.playerId });
      socket.join(room.roomCode);

      ack?.({
        ok: true,
        playerId: player.playerId,
        room: toPublicRoom(room),
        snapshot: room.simState,
      });
      broadcastRoom(room);
    });

    socket.on("bounceduel:leave_room", () => {
      leaveCurrent();
    });

    socket.on("disconnect", () => {
      rateLimits.delete(socket.id);
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      socketToSession.delete(socket.id);
      const room = rooms.get(sess.roomCode);
      if (!room) return;
      const player = room.players.find((p) => p.playerId === sess.playerId);
      if (!player) return;

      player.connected = false;
      player.socketId = null;
      player.disconnectTimer = setTimeout(() => {
        removePlayerPermanently(room, player.playerId);
      }, BOUNCE_DUEL_RECONNECT_MS);

      broadcastRoom(room);
    });
  });

  return {
    getStats: () => ({
      rooms: rooms.size,
    }),
  };
}
