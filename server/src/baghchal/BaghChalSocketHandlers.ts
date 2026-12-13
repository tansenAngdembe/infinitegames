import crypto from "node:crypto";
import { z } from "zod";
import type { Namespace, Server, Socket } from "socket.io";
import {
  applyBaghChalMove,
  createInitialBaghChalState,
  type BaghChalSide,
  type BaghChalState,
} from "../../../src/lib/baghchal/engine";
import {
  BAGH_CHAL_RECONNECT_MS,
  bcMoveSchema,
  bcNicknameSchema,
  bcRoomCodeSchema,
  bcSideSchema,
  type BaghChalClientToServerEvents,
  type BaghChalRoomState,
  type BaghChalServerToClientEvents,
} from "../../../src/lib/baghchal/protocol";

interface InternalBaghChalPlayer {
  playerId: string;
  socketId: string | null;
  reconnectToken: string;
  nickname: string;
  side: BaghChalSide;
  connected: boolean;
  isHost: boolean;
  wantsRematch: boolean;
  disconnectTimer: NodeJS.Timeout | null;
}

interface InternalBaghChalRoom {
  roomCode: string;
  phase: "waiting" | "playing" | "finished";
  players: InternalBaghChalPlayer[];
  gameState: BaghChalState;
  createdAt: number;
}

interface QueueEntry {
  socketId: string;
  nickname: string;
  enqueuedAt: number;
}

const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateRoomCode(existing: Map<string, InternalBaghChalRoom>): string {
  for (let attempt = 0; attempt < 32; attempt++) {
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

function toPublicRoom(room: InternalBaghChalRoom): BaghChalRoomState {
  return {
    roomCode: room.roomCode,
    phase: room.phase,
    players: room.players.map((p) => ({
      playerId: p.playerId,
      nickname: p.nickname,
      side: p.side,
      connected: p.connected,
      isHost: p.isHost,
      wantsRematch: p.wantsRematch,
    })),
    gameState: room.gameState,
  };
}

export function attachBaghChalNamespace(io: Server) {
  const nsp = io.of("/baghchal") as Namespace<
    BaghChalClientToServerEvents,
    BaghChalServerToClientEvents
  >;

  const rooms = new Map<string, InternalBaghChalRoom>();
  const socketToPlayer = new Map<string, { roomCode: string; playerId: string }>();
  const quickMatchQueue: QueueEntry[] = [];
  let quickMatchFlip = false;

  const removeFromQueue = (socketId: string) => {
    const idx = quickMatchQueue.findIndex((q) => q.socketId === socketId);
    if (idx !== -1) quickMatchQueue.splice(idx, 1);
  };

  const broadcastRoom = (room: InternalBaghChalRoom) => {
    nsp.to(room.roomCode).emit("baghchal:room_updated", {
      room: toPublicRoom(room),
    });
  };

  const removePlayerPermanently = (roomCode: string, playerId: string) => {
    const room = rooms.get(roomCode);
    if (!room) return;
    const idx = room.players.findIndex((p) => p.playerId === playerId);
    if (idx === -1) return;

    const [removed] = room.players.splice(idx, 1);
    if (removed.disconnectTimer) {
      clearTimeout(removed.disconnectTimer);
      removed.disconnectTimer = null;
    }
    if (removed.socketId) {
      socketToPlayer.delete(removed.socketId);
    }

    if (room.players.length === 0) {
      rooms.delete(roomCode);
      return;
    }

    const survivor = room.players[0];
    survivor.isHost = true;
    survivor.wantsRematch = false;

    if (room.phase === "playing" && room.gameState.winner === null) {
      room.gameState.winner = survivor.side;
      room.gameState.winReason = `${removed.nickname} left the match.`;
      room.phase = "finished";
    }

    broadcastRoom(room);
  };

  const detachCurrentRoomIfAny = (
    socket: Socket<BaghChalClientToServerEvents, BaghChalServerToClientEvents>
  ) => {
    const existing = socketToPlayer.get(socket.id);
    if (!existing) return;
    socket.leave(existing.roomCode);
    removePlayerPermanently(existing.roomCode, existing.playerId);
  };

  nsp.on("connection", (socket) => {
    socket.on("baghchal:create_room", (payload, ack) => {
      const nickRes = bcNicknameSchema.safeParse(payload?.nickname);
      const sideRes = bcSideSchema.safeParse(payload?.side);
      if (!nickRes.success || !sideRes.success) {
        ack?.({
          ok: false,
          code: "INVALID_PAYLOAD",
          message: "Enter a valid nickname (2–16 chars) and choose Tigers or Goats.",
        });
        return;
      }

      removeFromQueue(socket.id);
      detachCurrentRoomIfAny(socket);

      const roomCode = generateRoomCode(rooms);
      const playerId = crypto.randomUUID();
      const reconnectToken = crypto.randomBytes(16).toString("hex");

      const host: InternalBaghChalPlayer = {
        playerId,
        socketId: socket.id,
        reconnectToken,
        nickname: nickRes.data,
        side: sideRes.data,
        connected: true,
        isHost: true,
        wantsRematch: false,
        disconnectTimer: null,
      };

      const room: InternalBaghChalRoom = {
        roomCode,
        phase: "waiting",
        players: [host],
        gameState: createInitialBaghChalState(),
        createdAt: Date.now(),
      };

      rooms.set(roomCode, room);
      socketToPlayer.set(socket.id, { roomCode, playerId });
      socket.join(roomCode);

      ack?.({
        ok: true,
        roomCode,
        playerId,
        reconnectToken,
        room: toPublicRoom(room),
      });
    });

    socket.on("baghchal:join_room", (payload, ack) => {
      const codeRes = bcRoomCodeSchema.safeParse(payload?.roomCode);
      const nickRes = bcNicknameSchema.safeParse(payload?.nickname);
      if (!codeRes.success || !nickRes.success) {
        ack?.({
          ok: false,
          code: "INVALID_PAYLOAD",
          message: "Enter a valid room code and nickname (2–16 chars).",
        });
        return;
      }

      const room = rooms.get(codeRes.data);
      if (!room) {
        ack?.({
          ok: false,
          code: "ROOM_NOT_FOUND",
          message: `Room ${codeRes.data} was not found or has closed.`,
        });
        return;
      }

      if (room.players.length >= 2 || room.phase !== "waiting") {
        ack?.({
          ok: false,
          code: "ROOM_FULL",
          message: "This room already has two players.",
        });
        return;
      }

      removeFromQueue(socket.id);
      detachCurrentRoomIfAny(socket);

      const host = room.players[0];
      const assignedSide: BaghChalSide = host.side === "tiger" ? "goat" : "tiger";
      const playerId = crypto.randomUUID();
      const reconnectToken = crypto.randomBytes(16).toString("hex");

      const guest: InternalBaghChalPlayer = {
        playerId,
        socketId: socket.id,
        reconnectToken,
        nickname: nickRes.data,
        side: assignedSide,
        connected: true,
        isHost: false,
        wantsRematch: false,
        disconnectTimer: null,
      };

      room.players.push(guest);
      room.phase = "playing";
      room.gameState = createInitialBaghChalState();

      socketToPlayer.set(socket.id, { roomCode: room.roomCode, playerId });
      socket.join(room.roomCode);

      const pub = toPublicRoom(room);
      ack?.({
        ok: true,
        roomCode: room.roomCode,
        playerId,
        reconnectToken,
        room: pub,
      });
      broadcastRoom(room);
    });

    socket.on("baghchal:quick_match", (payload, ack) => {
      const nickRes = bcNicknameSchema.safeParse(payload?.nickname);
      if (!nickRes.success) {
        ack?.({
          ok: false,
          code: "INVALID_NICKNAME",
          message: "Nickname must be 2–16 characters.",
        });
        return;
      }

      detachCurrentRoomIfAny(socket);
      removeFromQueue(socket.id);

      // Purge any stale disconnected sockets from queue
      while (quickMatchQueue.length > 0) {
        const candidate = quickMatchQueue[0];
        const waitingSocket = nsp.sockets.get(candidate.socketId);
        if (!waitingSocket || !waitingSocket.connected || candidate.socketId === socket.id) {
          quickMatchQueue.shift();
          continue;
        }

        // Found live opponent!
        quickMatchQueue.shift();
        quickMatchFlip = !quickMatchFlip;
        const p1Side: BaghChalSide = quickMatchFlip ? "goat" : "tiger";
        const p2Side: BaghChalSide = p1Side === "goat" ? "tiger" : "goat";

        const roomCode = generateRoomCode(rooms);
        const p1Id = crypto.randomUUID();
        const p1Token = crypto.randomBytes(16).toString("hex");
        const p2Id = crypto.randomUUID();
        const p2Token = crypto.randomBytes(16).toString("hex");

        const p1: InternalBaghChalPlayer = {
          playerId: p1Id,
          socketId: waitingSocket.id,
          reconnectToken: p1Token,
          nickname: candidate.nickname,
          side: p1Side,
          connected: true,
          isHost: true,
          wantsRematch: false,
          disconnectTimer: null,
        };

        const p2: InternalBaghChalPlayer = {
          playerId: p2Id,
          socketId: socket.id,
          reconnectToken: p2Token,
          nickname: nickRes.data,
          side: p2Side,
          connected: true,
          isHost: false,
          wantsRematch: false,
          disconnectTimer: null,
        };

        const room: InternalBaghChalRoom = {
          roomCode,
          phase: "playing",
          players: [p1, p2],
          gameState: createInitialBaghChalState(),
          createdAt: Date.now(),
        };

        rooms.set(roomCode, room);
        socketToPlayer.set(waitingSocket.id, { roomCode, playerId: p1Id });
        socketToPlayer.set(socket.id, { roomCode, playerId: p2Id });

        waitingSocket.join(roomCode);
        socket.join(roomCode);

        const pub = toPublicRoom(room);
        waitingSocket.emit("baghchal:matched", {
          roomCode,
          playerId: p1Id,
          reconnectToken: p1Token,
          room: pub,
        });

        ack?.({
          ok: true,
          status: "matched",
          roomCode,
          playerId: p2Id,
          reconnectToken: p2Token,
          room: pub,
        });
        return;
      }

      quickMatchQueue.push({
        socketId: socket.id,
        nickname: nickRes.data,
        enqueuedAt: Date.now(),
      });
      ack?.({ ok: true, status: "queued" });
    });

    socket.on("baghchal:cancel_match", () => {
      removeFromQueue(socket.id);
    });

    socket.on("baghchal:move", (payload, ack) => {
      const mapping = socketToPlayer.get(socket.id);
      if (!mapping) {
        ack?.({ ok: false, code: "NOT_IN_ROOM", message: "You are not in an active room." });
        return;
      }

      const room = rooms.get(mapping.roomCode);
      const player = room?.players.find((p) => p.playerId === mapping.playerId);
      if (!room || !player) {
        ack?.({ ok: false, code: "ROOM_NOT_FOUND", message: "Room no longer exists." });
        return;
      }

      if (room.phase !== "playing" || room.gameState.winner !== null) {
        ack?.({ ok: false, code: "MATCH_NOT_ACTIVE", message: "Match is not currently active." });
        return;
      }

      const countRes = z.number().int().min(0).safeParse(payload?.expectedMoveCount);
      const moveRes = bcMoveSchema.safeParse(payload?.move);
      if (!countRes.success || !moveRes.success) {
        ack?.({ ok: false, code: "INVALID_MOVE_PAYLOAD", message: "Malformed move payload." });
        return;
      }

      if (countRes.data !== room.gameState.moveCount) {
        ack?.({
          ok: false,
          code: "DUPLICATE_OR_STALE_MOVE",
          message: "Move rejected because board state already advanced.",
        });
        return;
      }

      if (player.side !== room.gameState.turn) {
        ack?.({
          ok: false,
          code: "OUT_OF_TURN",
          message: "It is not your turn.",
        });
        return;
      }

      const applied = applyBaghChalMove(room.gameState, moveRes.data);
      if (!applied.ok) {
        ack?.({
          ok: false,
          code: "ILLEGAL_MOVE",
          message: applied.reason,
        });
        return;
      }

      room.gameState = applied.next;
      if (room.gameState.winner !== null) {
        room.phase = "finished";
      }

      ack?.({ ok: true });
      broadcastRoom(room);
    });

    socket.on("baghchal:rematch", (ack) => {
      const mapping = socketToPlayer.get(socket.id);
      if (!mapping) {
        ack?.({ ok: false, message: "Not in a room." });
        return;
      }
      const room = rooms.get(mapping.roomCode);
      const player = room?.players.find((p) => p.playerId === mapping.playerId);
      if (!room || !player) {
        ack?.({ ok: false, message: "Room not found." });
        return;
      }

      if (room.players.length < 2) {
        ack?.({ ok: false, message: "Opponent is no longer in the room." });
        return;
      }

      player.wantsRematch = true;

      if (room.players.every((p) => p.wantsRematch)) {
        // Swap sides so both players experience Tigers & Goats fairly!
        for (const p of room.players) {
          p.side = p.side === "tiger" ? "goat" : "tiger";
          p.wantsRematch = false;
        }
        room.gameState = createInitialBaghChalState();
        room.phase = "playing";
      }

      ack?.({ ok: true });
      broadcastRoom(room);
    });

    socket.on("baghchal:reconnect", (payload, ack) => {
      const codeRes = bcRoomCodeSchema.safeParse(payload?.roomCode);
      const token = typeof payload?.reconnectToken === "string" ? payload.reconnectToken : "";
      if (!codeRes.success || !token) {
        ack?.({ ok: false, code: "INVALID_PAYLOAD", message: "Invalid reconnect credentials." });
        return;
      }

      const room = rooms.get(codeRes.data);
      const player = room?.players.find((p) => p.reconnectToken === token);
      if (!room || !player) {
        ack?.({
          ok: false,
          code: "SESSION_EXPIRED",
          message: "Room session expired or already closed.",
        });
        return;
      }

      if (player.disconnectTimer) {
        clearTimeout(player.disconnectTimer);
        player.disconnectTimer = null;
      }
      if (player.socketId && player.socketId !== socket.id) {
        socketToPlayer.delete(player.socketId);
      }

      player.socketId = socket.id;
      player.connected = true;
      socketToPlayer.set(socket.id, { roomCode: room.roomCode, playerId: player.playerId });
      socket.join(room.roomCode);

      const pub = toPublicRoom(room);
      ack?.({ ok: true, playerId: player.playerId, room: pub });
      broadcastRoom(room);
    });

    socket.on("baghchal:leave_room", () => {
      removeFromQueue(socket.id);
      detachCurrentRoomIfAny(socket);
    });

    socket.on("disconnect", () => {
      removeFromQueue(socket.id);
      const mapping = socketToPlayer.get(socket.id);
      if (!mapping) return;
      socketToPlayer.delete(socket.id);

      const room = rooms.get(mapping.roomCode);
      const player = room?.players.find((p) => p.playerId === mapping.playerId);
      if (!room || !player) return;

      player.connected = false;
      player.socketId = null;
      broadcastRoom(room);

      if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
      player.disconnectTimer = setTimeout(() => {
        removePlayerPermanently(room.roomCode, player.playerId);
      }, BAGH_CHAL_RECONNECT_MS);
      player.disconnectTimer.unref?.();
    });
  });

  return {
    getStats: () => ({
      rooms: rooms.size,
      queuedPlayers: quickMatchQueue.length,
    }),
  };
}
