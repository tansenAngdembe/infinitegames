import crypto from "node:crypto";
import type { Namespace, Server } from "socket.io";
import {
  hsCreateRoomSchema,
  hsInitSchema,
  hsJoinRoomSchema,
  hsKickSchema,
  hsMoveSchema,
  hsPingSchema,
  hsQuickChatSchema,
  hsQuickMatchSchema,
  hsReadySchema,
  hsUpdateSettingsSchema,
  QUICK_CHAT_PHRASES,
  type HalfsightClientToServerEvents,
  type HalfsightServerToClientEvents,
} from "../../../src/lib/halfsight/core";
import { HalfsightRoomManager } from "./HalfsightRoomManager";

export interface HalfsightRuntime {
  namespace: Namespace<
    HalfsightClientToServerEvents,
    HalfsightServerToClientEvents
  >;
  manager: HalfsightRoomManager;
  getStats: () => { rooms: number; sessions: number };
  dispose: () => void;
}

export function attachHalfsightNamespace(io: Server): HalfsightRuntime {
  const nsp = io.of("/halfsight") as Namespace<
    HalfsightClientToServerEvents,
    HalfsightServerToClientEvents
  >;
  const manager = new HalfsightRoomManager();

  const emitRoomState = (roomCode: string) => {
    const room = manager.getRoom(roomCode);
    if (!room) return;
    nsp.to(roomCode).emit("hs:room:state", {
      room: manager.toSnapshot(room),
      serverNow: Date.now(),
    });
  };

  // Authoritative 20 Hz server loop
  const tickTimer = setInterval(() => {
    manager.tickAll(0.05, {
      onState: (room) => {
        nsp.to(room.roomCode).emit("hs:room:state", {
          room: manager.toSnapshot(room),
          serverNow: Date.now(),
        });
      },
      onPlayerDied: (room, p, hazardKind, fromGuideLie) => {
        nsp.to(room.roomCode).emit("hs:player:died", {
          playerId: p.playerId,
          nickname: p.nickname,
          hazardKind,
          teamLives: room.teamLives,
          fromGuideLie,
        });
      },
      onCheckpoint: (room, index, playerName) => {
        nsp.to(room.roomCode).emit("hs:checkpoint", { index, playerName });
      },
    });
  }, 50);

  nsp.on("connection", (socket) => {
    socket.on("hs:init", (raw) => {
      const parsed = hsInitSchema.safeParse(raw ?? {});
      if (!parsed.success) {
        socket.emit("hs:error", {
          code: "INVALID_INIT",
          message: parsed.error.issues[0]?.message ?? "Invalid init payload.",
        });
        return;
      }

      const session = manager.initSession(
        socket.id,
        parsed.data.nickname,
        parsed.data.sessionToken
      );

      if (session.roomCode) {
        socket.join(session.roomCode);
        emitRoomState(session.roomCode);
      }

      socket.emit("hs:initialized", {
        playerId: session.playerId,
        sessionToken: session.sessionToken,
        nickname: session.nickname,
        activeRoomCode: session.roomCode,
      });
    });

    socket.on("hs:room:create", (raw) => {
      const parsed = hsCreateRoomSchema.safeParse(raw);
      if (!parsed.success) {
        socket.emit("hs:error", {
          code: "INVALID_CREATE",
          message: parsed.error.issues[0]?.message ?? "Invalid room settings.",
        });
        return;
      }
      const session = manager.initSession(socket.id, parsed.data.nickname);
      const room = manager.createRoom(session, parsed.data);
      socket.join(room.roomCode);
      socket.emit("hs:initialized", {
        playerId: session.playerId,
        sessionToken: session.sessionToken,
        nickname: session.nickname,
        activeRoomCode: room.roomCode,
      });
      emitRoomState(room.roomCode);
    });

    socket.on("hs:room:join", (raw) => {
      const parsed = hsJoinRoomSchema.safeParse(raw);
      if (!parsed.success) {
        socket.emit("hs:error", {
          code: "INVALID_JOIN",
          message: parsed.error.issues[0]?.message ?? "Invalid room code.",
        });
        return;
      }
      const session = manager.initSession(socket.id, parsed.data.nickname);
      const res = manager.joinRoom(session, parsed.data.roomCode);
      if (!res.ok) {
        socket.emit("hs:error", { code: res.code, message: res.message });
        return;
      }
      socket.join(res.room.roomCode);
      socket.emit("hs:initialized", {
        playerId: session.playerId,
        sessionToken: session.sessionToken,
        nickname: session.nickname,
        activeRoomCode: res.room.roomCode,
      });
      emitRoomState(res.room.roomCode);
    });

    socket.on("hs:room:quick-match", (raw) => {
      const parsed = hsQuickMatchSchema.safeParse(raw);
      if (!parsed.success) {
        socket.emit("hs:error", {
          code: "INVALID_QUICKMATCH",
          message: parsed.error.issues[0]?.message ?? "Invalid quick match request.",
        });
        return;
      }
      const session = manager.initSession(socket.id, parsed.data.nickname);
      const openRoom = manager.findQuickMatchRoom(parsed.data.mode);
      const room = openRoom
        ? (() => {
            const joined = manager.joinRoom(session, openRoom.roomCode);
            return joined.ok
              ? joined.room
              : manager.createRoom(session, {
                  mode: parsed.data.mode,
                  tier: "medium",
                  ropeEnabled: true,
                  useDailySeed: false,
                });
          })()
        : manager.createRoom(session, {
            mode: parsed.data.mode,
            tier: "medium",
            ropeEnabled: true,
            useDailySeed: false,
          });

      socket.join(room.roomCode);
      socket.emit("hs:initialized", {
        playerId: session.playerId,
        sessionToken: session.sessionToken,
        nickname: session.nickname,
        activeRoomCode: room.roomCode,
      });
      emitRoomState(room.roomCode);
    });

    socket.on("hs:room:leave", () => {
      const session = manager.getSessionBySocket(socket.id);
      if (!session || !session.roomCode) return;
      const oldCode = session.roomCode;
      socket.leave(oldCode);
      const remaining = manager.leaveRoom(session);
      socket.emit("hs:room:left", { reason: "Left room" });
      if (remaining) {
        emitRoomState(remaining.roomCode);
      }
    });

    socket.on("hs:room:ready", (raw) => {
      const parsed = hsReadySchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session) return;
      const room = manager.setReady(session, parsed.data.ready);
      if (room) emitRoomState(room.roomCode);
    });

    socket.on("hs:room:settings", (raw) => {
      const parsed = hsUpdateSettingsSchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session) return;
      const res = manager.updateSettings(session, parsed.data);
      if (!res.ok) {
        socket.emit("hs:error", { code: "SETTINGS_REJECTED", message: res.message });
        return;
      }
      emitRoomState(res.room.roomCode);
    });

    socket.on("hs:room:kick", (raw) => {
      const parsed = hsKickSchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session) return;
      const res = manager.kickPlayer(session, parsed.data.targetPlayerId);
      if (!res.ok) {
        socket.emit("hs:error", { code: "KICK_REJECTED", message: res.message });
        return;
      }
      if (res.kickedSocketId) {
        const kickedSock = nsp.sockets.get(res.kickedSocketId);
        kickedSock?.leave(res.room.roomCode);
        kickedSock?.emit("hs:room:left", { reason: "Removed by room host." });
      }
      emitRoomState(res.room.roomCode);
    });

    socket.on("hs:room:start", () => {
      const session = manager.getSessionBySocket(socket.id);
      if (!session) return;
      const res = manager.startMatch(session);
      if (!res.ok) {
        socket.emit("hs:error", { code: "START_REJECTED", message: res.message });
        return;
      }
      emitRoomState(res.room.roomCode);
    });

    socket.on("hs:room:next-round", () => {
      const session = manager.getSessionBySocket(socket.id);
      if (!session || !session.roomCode) return;
      const room = manager.getRoom(session.roomCode);
      if (!room || room.hostPlayerId !== session.playerId) return;
      manager.prepareRound(room, true);
      emitRoomState(room.roomCode);
    });

    socket.on("hs:room:retry", () => {
      const session = manager.getSessionBySocket(socket.id);
      if (!session || !session.roomCode) return;
      const room = manager.getRoom(session.roomCode);
      if (!room || room.hostPlayerId !== session.playerId) return;
      manager.prepareRound(room, false);
      emitRoomState(room.roomCode);
    });

    socket.on("hs:player:move", (raw) => {
      const parsed = hsMoveSchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session) return;
      const res = manager.handleMove(session, parsed.data);
      if (res?.corrected) {
        socket.emit("hs:player:correction", {
          x: res.x,
          y: res.y,
          z: res.z,
          seq: parsed.data.seq,
        });
      }
    });

    socket.on("hs:ping:send", (raw) => {
      const parsed = hsPingSchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session) return;
      const spawned = manager.spawnPing(
        session,
        parsed.data.kind,
        parsed.data.x,
        parsed.data.y,
        parsed.data.z
      );
      if (spawned) {
        nsp.to(spawned.room.roomCode).emit("hs:ping:spawned", {
          ping: spawned.ping,
        });
        emitRoomState(spawned.room.roomCode);
      }
    });

    socket.on("hs:chat:quick", (raw) => {
      const parsed = hsQuickChatSchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session || !session.roomCode) return;
      const text = QUICK_CHAT_PHRASES[parsed.data.phraseId];
      if (!text) return;
      nsp.to(session.roomCode).emit("hs:chat:quick", {
        id: `qc_${crypto.randomBytes(4).toString("hex")}`,
        playerId: session.playerId,
        playerName: session.nickname,
        text,
        createdAt: Date.now(),
      });
    });

    socket.on("disconnect", () => {
      const { room } = manager.markDisconnected(socket.id);
      if (room) {
        emitRoomState(room.roomCode);
      }
    });
  });

  return {
    namespace: nsp,
    manager,
    getStats: () => manager.getStats(),
    dispose: () => clearInterval(tickTimer),
  };
}
