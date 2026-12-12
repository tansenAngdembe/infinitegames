import type { Namespace, Server } from "socket.io";
import {
  tttMakeMoveSchema,
  tttMatchFindSchema,
  tttPlayerReconnectSchema,
  tttPlayerRegisterSchema,
  tttRoomCreateSchema,
  tttRoomJoinSchema,
  tttRoomReadySchema,
  tttRoomUpdateSettingsSchema,
  type TttClientToServerEvents,
  type TttOnlineStats,
  type TttServerToClientEvents,
} from "../../../src/lib/ttt-multiplayer/protocol";
import type { ServerConfig } from "../config";
import { logger } from "../logger";
import { TttCleanupManager } from "./TttCleanupManager";
import { TttMatchmakingManager } from "./TttMatchmakingManager";
import { TttMatchManager } from "./TttMatchManager";
import { TttPlayerSessionManager } from "./TttPlayerSessionManager";
import { TttRoomManager } from "./TttRoomManager";

export interface TttRuntimeHandle {
  getStats: () => TttOnlineStats;
  shutdown: () => void;
}

/**
 * Mounts the Tic Tac Toe real-time multiplayer engine on the `/ttt`
 * Socket.IO namespace inside the persistent Node.js server.
 */
export function attachTttNamespace(
  io: Server,
  config: ServerConfig
): TttRuntimeHandle {
  const nsp: Namespace<TttClientToServerEvents, TttServerToClientEvents> =
    io.of("/ttt");

  const sessions = new TttPlayerSessionManager();
  const rooms = new TttRoomManager();
  const matchmaking = new TttMatchmakingManager();

  // Per-socket sliding-window rate limiter
  const rateMap = new Map<string, number[]>();
  const allowEvent = (socketId: string, maxPerSec = 20): boolean => {
    const now = Date.now();
    const list = (rateMap.get(socketId) ?? []).filter((ts) => now - ts < 1000);
    if (list.length >= maxPerSec) {
      nsp.to(socketId).emit("match:error", {
        code: "RATE_LIMITED",
        message: "Too many requests. Please slow down slightly.",
      });
      return false;
    }
    list.push(now);
    rateMap.set(socketId, list);
    return true;
  };

  const getStats = (): TttOnlineStats => ({
    connectedPlayers: sessions.getConnectedCount(),
    searchingPlayers: matchmaking.getQueuedCount(),
    activeRooms: rooms.getRoomCount(),
  });

  const broadcastStats = (): void => {
    nsp.emit("server:stats", getStats());
  };

  const matchManager = new TttMatchManager(
    rooms,
    {
      onRoomUpdated: (roomCode, state) => {
        nsp.to(roomCode).emit("room:updated", { room: state });
      },
      onCountdown: (roomCode, roundNumber, secondsLeft) => {
        nsp.to(roomCode).emit("match:countdown", {
          roomCode,
          roundNumber,
          secondsLeft,
        });
      },
      onStarted: (roomCode, state) => {
        nsp.to(roomCode).emit("match:started", { room: state });
        logger.info("ttt.match.started", {
          roomCode,
          boardSize: state.boardSize,
          format: state.format,
        });
      },
      onBoardUpdated: (payload) => {
        nsp.to(payload.roomCode).emit("match:board-updated", payload);
      },
      onTurnUpdated: (roomCode, currentTurnSymbol, currentTurnPlayerId) => {
        nsp.to(roomCode).emit("match:turn-updated", {
          roomCode,
          currentTurnSymbol,
          currentTurnPlayerId,
        });
      },
      onRoundResult: (roomCode, round, state) => {
        nsp.to(roomCode).emit("match:round-result", {
          roomCode,
          round,
          room: state,
        });
      },
      onScoreUpdated: (roomCode, scores, drawCount, currentRound) => {
        nsp.to(roomCode).emit("match:score-updated", {
          roomCode,
          scores,
          drawCount,
          currentRound,
        });
      },
      onCompleted: (roomCode, winnerId, winnerNickname, reason, state) => {
        nsp.to(roomCode).emit("match:completed", {
          roomCode,
          winnerId,
          winnerNickname,
          reason,
          room: state,
        });
        logger.info("ttt.match.completed", {
          roomCode,
          winnerId,
          reason,
          rounds: state.roundHistory.length,
        });
      },
      onRematchRequested: (
        roomCode,
        requestedBy,
        requesterNickname,
        rematch
      ) => {
        nsp.to(roomCode).emit("match:rematch-requested", {
          roomCode,
          requestedBy,
          requesterNickname,
          rematch,
        });
      },
      onRematchUpdated: (roomCode, rematch, status, state) => {
        nsp.to(roomCode).emit("match:rematch-updated", {
          roomCode,
          rematch,
          status,
          room: state,
        });
      },
    },
    config.reconnectGraceMs
  );

  const cleanup = new TttCleanupManager(
    sessions,
    rooms,
    matchmaking,
    matchManager
  );
  cleanup.start(
    {
      roomIdleTtlMs: config.roomIdleTtlMs,
      finishedMatchTtlMs: config.finishedMatchTtlMs,
      sessionIdleTtlMs: config.sessionIdleTtlMs,
    },
    broadcastStats
  );

  function detachPlayerFromRoom(socketId: string): void {
    const session = sessions.getBySocketId(socketId);
    if (!session || !session.roomCode) return;

    const code = session.roomCode;
    const room = rooms.getRoom(code);
    nsp.sockets.get(socketId)?.leave(code);
    session.roomCode = null;

    if (!room) return;

    const wasActive =
      room.status === "countdown" ||
      room.status === "playing" ||
      room.status === "round_result" ||
      room.status === "paused_disconnect";

    const { room: remainingRoom } = rooms.leaveRoom(code, session.playerId);

    if (!remainingRoom) {
      matchManager.clearAllRoomTimers(code);
      broadcastStats();
      return;
    }

    if (wasActive) {
      matchManager.clearAllRoomTimers(code);
      const survivor = Array.from(remainingRoom.members.values())[0];
      remainingRoom.status = "completed";
      remainingRoom.winnerId = survivor?.playerId ?? null;
      remainingRoom.winnerNickname = survivor?.nickname ?? null;
      remainingRoom.completionReason = "abandonment";
      remainingRoom.completedAt = Date.now();
      remainingRoom.rematch = {
        requestedBy: null,
        acceptedBy: [],
        declinedBy: null,
      };
      const pub = rooms.toPublicState(remainingRoom);
      nsp.to(code).emit("room:updated", { room: pub });
      nsp.to(code).emit("match:completed", {
        roomCode: code,
        winnerId: remainingRoom.winnerId,
        winnerNickname: remainingRoom.winnerNickname,
        reason: "abandonment",
        room: pub,
      });
    } else {
      remainingRoom.rematch = {
        requestedBy: null,
        acceptedBy: [],
        declinedBy: null,
      };
      nsp.to(code).emit("room:updated", {
        room: rooms.toPublicState(remainingRoom),
      });
    }
    broadcastStats();
  }

  function tryPairMatchmaking(): void {
    const pair = matchmaking.popMatchPair((entry) => {
      const s = sessions.getByPlayerId(entry.playerId);
      return Boolean(
        s &&
          s.connected &&
          s.socketId === entry.socketId &&
          !s.roomCode &&
          nsp.sockets.has(entry.socketId)
      );
    });
    if (!pair) return;

    const [first, second] = pair;
    const s1 = sessions.getByPlayerId(first.playerId);
    const s2 = sessions.getByPlayerId(second.playerId);
    if (!s1 || !s2 || !s1.socketId || !s2.socketId) return;

    // Default random matchmaking settings: 3×3 Classic, Best of 3
    const room = rooms.createRoom(s1, "matchmaking", {
      boardSize: 3,
      format: "bo3",
    });
    rooms.joinRoom(room.roomCode, s2);

    nsp.sockets.get(s1.socketId)?.join(room.roomCode);
    nsp.sockets.get(s2.socketId)?.join(room.roomCode);

    const pub = rooms.toPublicState(room);
    nsp.to(room.roomCode).emit("match:found", { room: pub });
    nsp.to(room.roomCode).emit("room:updated", { room: pub });
    broadcastStats();

    // Auto-start synchronized countdown for matched room once both players are connected
    setTimeout(() => {
      const liveRoom = rooms.getRoom(room.roomCode);
      if (
        liveRoom &&
        liveRoom.status === "waiting" &&
        liveRoom.members.size === 2 &&
        Array.from(liveRoom.members.values()).every((m) => m.connected)
      ) {
        matchManager.startMatch(liveRoom);
      }
    }, 700);
  }

  nsp.on("connection", (socket) => {
    socket.emit("server:stats", getStats());

    // 1. player:register
    socket.on("player:register", (rawPayload) => {
      if (!allowEvent(socket.id)) return;
      const parsed = tttPlayerRegisterSchema.safeParse(rawPayload ?? {});
      if (!parsed.success) {
        socket.emit("room:error", {
          code: "INVALID_REGISTER",
          message: parsed.error.issues[0]?.message ?? "Invalid registration.",
        });
        return;
      }

      const { nickname, sessionToken } = parsed.data;
      if (sessionToken) {
        const reconnected = sessions.reconnectSession(sessionToken, socket.id);
        if (reconnected) {
          const { session, previousSocketId } = reconnected;
          if (previousSocketId && previousSocketId !== socket.id) {
            nsp.sockets.get(previousSocketId)?.disconnect(true);
          }
          if (nickname && !session.roomCode) {
            sessions.updateNickname(session.playerId, nickname);
          }

          if (session.roomCode) {
            const room = rooms.getRoom(session.roomCode);
            if (room && room.members.has(session.playerId)) {
              socket.join(room.roomCode);
              matchManager.handlePlayerReconnect(room, session.playerId);
              nsp.to(room.roomCode).emit("player:reconnected", {
                roomCode: room.roomCode,
                playerId: session.playerId,
                nickname: session.nickname,
              });
            } else {
              session.roomCode = null;
            }
          }

          socket.emit("player:registered", {
            playerId: session.playerId,
            sessionToken: session.sessionToken,
            nickname: session.nickname,
            activeRoomCode: session.roomCode,
          });
          broadcastStats();
          return;
        }
      }

      const existing = sessions.getBySocketId(socket.id);
      const session = existing ?? sessions.createSession(socket.id, nickname);
      if (existing && nickname && !existing.roomCode) {
        sessions.updateNickname(existing.playerId, nickname);
      }

      socket.emit("player:registered", {
        playerId: session.playerId,
        sessionToken: session.sessionToken,
        nickname: session.nickname,
        activeRoomCode: session.roomCode,
      });
      broadcastStats();
    });

    // 2. player:reconnect
    socket.on("player:reconnect", (rawPayload) => {
      if (!allowEvent(socket.id)) return;
      const parsed = tttPlayerReconnectSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit("room:error", {
          code: "INVALID_SESSION",
          message: "Invalid reconnection token.",
        });
        return;
      }

      const res = sessions.reconnectSession(parsed.data.sessionToken, socket.id);
      if (!res) {
        socket.emit("room:error", {
          code: "SESSION_EXPIRED",
          message: "Session expired or invalid token.",
        });
        return;
      }

      const { session, previousSocketId } = res;
      if (previousSocketId && previousSocketId !== socket.id) {
        nsp.sockets.get(previousSocketId)?.disconnect(true);
      }

      if (
        parsed.data.roomCode &&
        session.roomCode &&
        session.roomCode !== parsed.data.roomCode
      ) {
        socket.emit("room:error", {
          code: "ROOM_MISMATCH",
          message: "Session does not belong to that room.",
        });
        return;
      }

      if (session.roomCode) {
        const room = rooms.getRoom(session.roomCode);
        if (room && room.members.has(session.playerId)) {
          socket.join(room.roomCode);
          matchManager.handlePlayerReconnect(room, session.playerId);
          nsp.to(room.roomCode).emit("player:reconnected", {
            roomCode: room.roomCode,
            playerId: session.playerId,
            nickname: session.nickname,
          });
        } else {
          session.roomCode = null;
        }
      }

      socket.emit("player:registered", {
        playerId: session.playerId,
        sessionToken: session.sessionToken,
        nickname: session.nickname,
        activeRoomCode: session.roomCode,
      });
      broadcastStats();
    });

    // 3. room:create
    socket.on("room:create", (rawPayload) => {
      if (!allowEvent(socket.id)) return;
      const parsed = tttRoomCreateSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit("room:error", {
          code: "INVALID_ROOM_CREATE",
          message: parsed.error.issues[0]?.message ?? "Invalid room settings.",
        });
        return;
      }

      let session = sessions.getBySocketId(socket.id);
      if (!session) {
        session = sessions.createSession(socket.id, parsed.data.nickname);
        socket.emit("player:registered", {
          playerId: session.playerId,
          sessionToken: session.sessionToken,
          nickname: session.nickname,
          activeRoomCode: null,
        });
      } else {
        sessions.updateNickname(session.playerId, parsed.data.nickname);
      }

      matchmaking.removeByPlayerId(session.playerId);
      if (session.roomCode) {
        detachPlayerFromRoom(socket.id);
      }

      const room = rooms.createRoom(session, "private", {
        boardSize: parsed.data.boardSize ?? 3,
        format: parsed.data.format ?? "bo3",
      });
      socket.join(room.roomCode);
      const pub = rooms.toPublicState(room);
      socket.emit("room:created", { room: pub });
      socket.emit("room:updated", { room: pub });
      broadcastStats();
    });

    // 4. room:join
    socket.on("room:join", (rawPayload) => {
      if (!allowEvent(socket.id)) return;
      const parsed = tttRoomJoinSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit("room:error", {
          code: "INVALID_ROOM_CODE",
          message:
            parsed.error.issues[0]?.message ?? "Invalid room code or nickname.",
        });
        return;
      }

      let session = sessions.getBySocketId(socket.id);
      if (!session) {
        session = sessions.createSession(socket.id, parsed.data.nickname);
        socket.emit("player:registered", {
          playerId: session.playerId,
          sessionToken: session.sessionToken,
          nickname: session.nickname,
          activeRoomCode: null,
        });
      } else {
        sessions.updateNickname(session.playerId, parsed.data.nickname);
      }

      matchmaking.removeByPlayerId(session.playerId);
      if (session.roomCode && session.roomCode !== parsed.data.roomCode) {
        detachPlayerFromRoom(socket.id);
      }

      const res = rooms.joinRoom(parsed.data.roomCode, session);
      if (!res.ok) {
        socket.emit("room:error", { code: res.code, message: res.message });
        return;
      }

      socket.join(res.room.roomCode);
      const pub = rooms.toPublicState(res.room);
      nsp.to(res.room.roomCode).emit("room:joined", {
        room: pub,
        playerId: session.playerId,
      });
      nsp.to(res.room.roomCode).emit("room:updated", { room: pub });
      broadcastStats();
    });

    // 5. room:leave
    socket.on("room:leave", () => {
      if (!allowEvent(socket.id)) return;
      detachPlayerFromRoom(socket.id);
    });

    // 6. room:ready
    socket.on("room:ready", (rawPayload) => {
      if (!allowEvent(socket.id)) return;
      const session = sessions.getBySocketId(socket.id);
      if (!session || !session.roomCode) return;

      const parsed = tttRoomReadySchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const room = rooms.setReady(
        session.roomCode,
        session.playerId,
        parsed.data.ready
      );
      if (room) {
        nsp.to(room.roomCode).emit("room:updated", {
          room: rooms.toPublicState(room),
        });
      }
    });

    // 7. room:update-settings (host only)
    socket.on("room:update-settings", (rawPayload) => {
      if (!allowEvent(socket.id)) return;
      const session = sessions.getBySocketId(socket.id);
      if (!session || !session.roomCode) {
        socket.emit("room:error", {
          code: "NOT_IN_ROOM",
          message: "You must be inside a room to change settings.",
        });
        return;
      }

      const parsed = tttRoomUpdateSettingsSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit("room:error", {
          code: "INVALID_SETTINGS",
          message: parsed.error.issues[0]?.message ?? "Invalid game settings.",
        });
        return;
      }

      const res = rooms.updateSettings(
        session.roomCode,
        session.playerId,
        parsed.data
      );
      if (!res.ok) {
        socket.emit("room:error", { code: res.code, message: res.message });
        return;
      }
      nsp.to(res.room.roomCode).emit("room:updated", {
        room: rooms.toPublicState(res.room),
      });
    });

    // 8. match:find
    socket.on("match:find", (rawPayload) => {
      if (!allowEvent(socket.id)) return;
      const parsed = tttMatchFindSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit("match:error", {
          code: "INVALID_NICKNAME",
          message: parsed.error.issues[0]?.message ?? "Invalid nickname.",
        });
        return;
      }

      let session = sessions.getBySocketId(socket.id);
      if (!session) {
        session = sessions.createSession(socket.id, parsed.data.nickname);
        socket.emit("player:registered", {
          playerId: session.playerId,
          sessionToken: session.sessionToken,
          nickname: session.nickname,
          activeRoomCode: null,
        });
      } else {
        if (session.roomCode) {
          socket.emit("match:error", {
            code: "ALREADY_IN_MATCH",
            message: "Leave your current room before searching for a new match.",
          });
          return;
        }
        sessions.updateNickname(session.playerId, parsed.data.nickname);
      }

      const { queuedCount } = matchmaking.enqueue(session.playerId, socket.id);
      socket.emit("match:searching", { queuedCount });
      broadcastStats();
      tryPairMatchmaking();
    });

    // 9. match:cancel-search
    socket.on("match:cancel-search", () => {
      if (!allowEvent(socket.id)) return;
      const session = sessions.getBySocketId(socket.id);
      if (session) matchmaking.removeByPlayerId(session.playerId);
      matchmaking.removeBySocketId(socket.id);
      socket.emit("match:cancelled");
      broadcastStats();
    });

    // 10. match:start (host only, requires 2 active players)
    socket.on("match:start", () => {
      if (!allowEvent(socket.id)) return;
      const session = sessions.getBySocketId(socket.id);
      if (!session || !session.roomCode) {
        socket.emit("match:error", {
          code: "NOT_IN_ROOM",
          message: "You are not currently in a room.",
        });
        return;
      }
      const room = rooms.getRoom(session.roomCode);
      if (!room) {
        socket.emit("room:error", {
          code: "ROOM_NOT_FOUND",
          message: "Room not found.",
        });
        return;
      }
      if (room.hostPlayerId !== session.playerId) {
        socket.emit("room:error", {
          code: "NOT_HOST",
          message: "Only the room host can start the match.",
        });
        return;
      }
      if (room.status !== "waiting") {
        socket.emit("match:error", {
          code: "MATCH_ALREADY_STARTED",
          message: "Match is already in progress.",
        });
        return;
      }

      const res = matchManager.startMatch(room);
      if (!res.ok) {
        socket.emit("match:error", { code: res.code, message: res.message });
      }
    });

    // 11. match:make-move (strict Zod validation rejects forged board/playerId/score!)
    socket.on("match:make-move", (rawPayload) => {
      if (!allowEvent(socket.id, 15)) return;
      const session = sessions.getBySocketId(socket.id);
      if (!session || !session.roomCode) {
        socket.emit("match:error", {
          code: "UNAUTHORIZED",
          message: "You are not in an active match.",
        });
        return;
      }

      const parsed = tttMakeMoveSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit("match:error", {
          code: "INVALID_MOVE",
          message: "Invalid move payload.",
        });
        return;
      }

      const room = rooms.getRoom(session.roomCode);
      if (!room || !room.members.has(session.playerId)) {
        socket.emit("match:error", {
          code: "UNAUTHORIZED",
          message: "Unauthorized room access.",
        });
        return;
      }

      const res = matchManager.makeMove(
        room,
        session.playerId,
        parsed.data.roundId,
        parsed.data.cellIndex,
        parsed.data.expectedMoveSeq
      );
      if (!res.ok) {
        socket.emit("match:error", { code: res.code, message: res.message });
      }
    });

    // 12. Rematch events
    socket.on("match:rematch-request", () => {
      if (!allowEvent(socket.id)) return;
      const session = sessions.getBySocketId(socket.id);
      if (!session || !session.roomCode) return;
      const room = rooms.getRoom(session.roomCode);
      if (!room) return;
      const res = matchManager.requestRematch(room, session.playerId);
      if (!res.ok) {
        socket.emit("match:error", { code: res.code, message: res.message });
      }
    });

    socket.on("match:rematch-accept", () => {
      if (!allowEvent(socket.id)) return;
      const session = sessions.getBySocketId(socket.id);
      if (!session || !session.roomCode) return;
      const room = rooms.getRoom(session.roomCode);
      if (!room) return;
      const res = matchManager.acceptRematch(room, session.playerId);
      if (!res.ok) {
        socket.emit("match:error", { code: res.code, message: res.message });
      }
    });

    socket.on("match:rematch-decline", () => {
      if (!allowEvent(socket.id)) return;
      const session = sessions.getBySocketId(socket.id);
      if (!session || !session.roomCode) return;
      const room = rooms.getRoom(session.roomCode);
      if (!room) return;
      matchManager.declineRematch(room, session.playerId);
    });

    // 13. Disconnect handling with grace period
    socket.on("disconnect", () => {
      rateMap.delete(socket.id);
      matchmaking.removeBySocketId(socket.id);
      const session = sessions.disconnectSocket(socket.id);
      if (!session) {
        broadcastStats();
        return;
      }
      matchmaking.removeByPlayerId(session.playerId);

      if (session.roomCode) {
        const code = session.roomCode;
        const room = rooms.getRoom(code);
        if (room && room.members.has(session.playerId)) {
          nsp.to(code).emit("player:disconnected", {
            roomCode: code,
            playerId: session.playerId,
            nickname: session.nickname,
            gracePeriodMs: config.reconnectGraceMs,
          });
          matchManager.handlePlayerDisconnect(
            room,
            session.playerId,
            (expiredRoom) => {
              const cur = sessions.getByPlayerId(session.playerId);
              if (
                cur &&
                !cur.connected &&
                cur.roomCode === code &&
                expiredRoom.status === "waiting"
              ) {
                cur.roomCode = null;
                const { room: after } = rooms.leaveRoom(code, session.playerId);
                if (after) {
                  nsp.to(code).emit("room:updated", {
                    room: rooms.toPublicState(after),
                  });
                }
                broadcastStats();
              }
            }
          );
        } else {
          session.roomCode = null;
        }
      }

      broadcastStats();
    });
  });

  return {
    getStats,
    shutdown: () => {
      cleanup.stop();
      matchManager.stopAll();
    },
  };
}
