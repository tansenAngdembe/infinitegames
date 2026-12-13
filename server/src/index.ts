import http from "node:http";
import { Server } from "socket.io";
import {
  gameFlapSchema,
  matchmakingJoinSchema,
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS,
  playerInitializeSchema,
  playerReconnectSchema,
  playerUpdateProfileSchema,
  roomCreateSchema,
  roomJoinSchema,
  roomReadySchema,
  roomUpdateSettingsSchema,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "../../src/lib/multiplayer/protocol";
import { loadServerConfig } from "./config";
import { FlappyGameEngine } from "./FlappyGameEngine";
import { logger } from "./logger";
import { MatchmakingManager } from "./MatchmakingManager";
import { PlayerSessionManager } from "./PlayerSessionManager";
import { RoomManager } from "./RoomManager";
import { attachRpsNamespace } from "./rps/RpsSocketHandlers";
import { attachTttNamespace } from "./ttt/TttSocketHandlers";
import { attachHalfsightNamespace } from "./halfsight/HalfsightSocketHandlers";
import { attachLagstepNamespace } from "./lagstep/LagstepSocketHandlers";
import { attachBounceDuelNamespace } from "./bounceduel/BounceDuelSocketHandlers";
import { attachBaghChalNamespace } from "./baghchal/BaghChalSocketHandlers";

const config = loadServerConfig();
const sessions = new PlayerSessionManager();
const rooms = new RoomManager();
const matchmaking = new MatchmakingManager();

// Per-socket sliding-window event rate limiter (non-flap control events)
const controlRateMap = new Map<string, number[]>();
function allowControlEvent(socketId: string, maxPerSec = 25): boolean {
  const now = Date.now();
  const list = (controlRateMap.get(socketId) ?? []).filter(
    (ts) => now - ts < 1000
  );
  if (list.length >= maxPerSec) {
    io.to(socketId).emit("room:error", {
      code: "RATE_LIMITED",
      message: "Too many requests. Please wait a moment.",
    });
    return false;
  }
  list.push(now);
  controlRateMap.set(socketId, list);
  return true;
}

const serverStartMs = Date.now();

const httpServer = http.createServer((req, res) => {
  const origin = req.headers.origin;
  const originAllowed =
    origin &&
    (config.allowedOrigins.includes("*") ||
      config.allowedOrigins.includes(origin));

  if (originAllowed && origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }

  if (req.url === "/health" && req.method === "GET") {
    const body = JSON.stringify({
      status: "ok",
      service: "playgrid-flappy-multiplayer",
      uptimeSeconds: Math.floor((Date.now() - serverStartMs) / 1000),
      rooms: rooms.getRoomCount(),
      activeMatches: gameEngine.getActiveMatchCount(),
      queuedPlayers: matchmaking.getQueuedCount(),
      connectedSessions: sessions.getConnectedCount(),
      rps: rpsRuntime.getStats(),
      ttt: tttRuntime.getStats(),
      halfsight: halfsightRuntime.getStats(),
      lagstep: lagstepRuntime.getStats(),
      bounceduel: bounceDuelRuntime.getStats(),
      baghchal: baghChalRuntime.getStats(),
    });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(body);
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: (origin, callback) => {
      // Allow non-browser health/CLI clients with no origin header
      if (!origin) return callback(null, true);
      if (
        config.allowedOrigins.includes("*") ||
        config.allowedOrigins.includes(origin)
      ) {
        return callback(null, true);
      }
      logger.warn("cors.rejected", { origin });
      return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST"],
    credentials: true,
  },
  transports: ["websocket", "polling"],
  pingInterval: 10_000,
  pingTimeout: 8_000,
});

const rpsRuntime = attachRpsNamespace(io, config);
const tttRuntime = attachTttNamespace(io, config);
const halfsightRuntime = attachHalfsightNamespace(io);
const lagstepRuntime = attachLagstepNamespace(io);
const bounceDuelRuntime = attachBounceDuelNamespace(io);
const baghChalRuntime = attachBaghChalNamespace(io);

const gameEngine = new FlappyGameEngine(config, {
  onCountdown: (roomCode, matchId, secondsLeft) => {
    io.to(roomCode).emit("game:countdown", { roomCode, matchId, secondsLeft });
  },
  onStarted: (roomCode, matchId, seed, startedAt, initialState) => {
    const room = rooms.getRoom(roomCode);
    if (room) {
      io.to(roomCode).emit("room:updated", { room: rooms.toPublicState(room) });
    }
    io.to(roomCode).emit("game:started", {
      roomCode,
      matchId,
      seed,
      startedAt,
      initialState,
    });
    logger.info("match.started", {
      roomCode,
      matchId,
      players: initialState.players.length,
    });
  },
  onState: (roomCode, snapshot) => {
    io.to(roomCode).emit("game:state", snapshot);
  },
  onScored: (roomCode, matchId, playerId, score) => {
    io.to(roomCode).emit("game:player-scored", { matchId, playerId, score });
  },
  onHit: (
    roomCode,
    matchId,
    playerId,
    nickname,
    livesRemaining,
    maxLives,
    recoveryMs
  ) => {
    io.to(roomCode).emit("game:player-hit", {
      roomCode,
      matchId,
      playerId,
      nickname,
      livesRemaining,
      maxLives,
      recoveryMs,
    });
  },
  onEliminated: (
    roomCode,
    matchId,
    playerId,
    nickname,
    finalScore,
    rank,
    reason
  ) => {
    io.to(roomCode).emit("game:player-eliminated", {
      matchId,
      playerId,
      nickname,
      finalScore,
      rank,
      reason,
    });
  },
  onFinished: (roomCode, payload) => {
    const room = rooms.getRoom(roomCode);
    if (room) {
      io.to(roomCode).emit("room:updated", { room: rooms.toPublicState(room) });
    }
    io.to(roomCode).emit("match:finished", payload);
    io.to(roomCode).emit("match:leaderboard", {
      matchId: payload.matchId,
      leaderboard: payload.leaderboard,
    });
    logger.info("match.finished", {
      roomCode,
      matchId: payload.matchId,
      isDraw: payload.isDraw,
      winners: payload.winnerIds,
    });
  },
});

function detachFromCurrentRoom(socketId: string): void {
  const session = sessions.getBySocketId(socketId);
  if (!session || !session.roomCode) return;

  const code = session.roomCode;
  const socket = io.sockets.sockets.get(socketId);
  socket?.leave(code);
  session.roomCode = null;

  const { room, removedMember } = rooms.leaveRoom(code, session.playerId);
  if (!room) {
    gameEngine.stopMatch(code);
  }
  if (removedMember) {
    io.to(code).emit("room:player-left", {
      roomCode: code,
      playerId: session.playerId,
      nickname: removedMember.nickname,
      room: room ? rooms.toPublicState(room) : null,
    });
    if (room) {
      io.to(code).emit("room:updated", { room: rooms.toPublicState(room) });
    }
  }
}

io.on("connection", (socket) => {
  logger.info("socket.connected", { socketId: socket.id });

  // 1. player:initialize
  socket.on("player:initialize", (rawPayload) => {
    if (!allowControlEvent(socket.id)) return;
    const parsed = playerInitializeSchema.safeParse(rawPayload ?? {});
    if (!parsed.success) {
      socket.emit("room:error", {
        code: "INVALID_PAYLOAD",
        message: parsed.error.issues[0]?.message ?? "Invalid initialization data.",
      });
      return;
    }

    const { nickname, birdId, sessionToken } = parsed.data;

    // Attempt seamless reconnection if client supplied a valid token
    if (sessionToken) {
      const reconnected = sessions.reconnectSession(sessionToken, socket.id);
      if (reconnected) {
        const { session, previousSocketId } = reconnected;
        if (previousSocketId && previousSocketId !== socket.id) {
          io.sockets.sockets.get(previousSocketId)?.disconnect(true);
        }
        if (nickname || birdId) {
          const activeRoom = session.roomCode
            ? rooms.getRoom(session.roomCode)
            : undefined;
          if (!activeRoom) {
            sessions.updateProfile(session.playerId, { nickname, birdId });
          } else if (activeRoom.status === "waiting") {
            // Preserve the player's already-reserved bird in the room on reconnect!
            const member = activeRoom.members.get(session.playerId);
            if (member) {
              session.birdId = member.birdId;
            }
            if (nickname) {
              const res = rooms.updateMemberProfile(
                activeRoom.roomCode,
                session.playerId,
                { nickname }
              );
              if (res.ok) {
                sessions.updateProfile(session.playerId, { nickname });
              }
            }
          }
        }
        if (session.roomCode) {
          const room = rooms.getRoom(session.roomCode);
          if (room) {
            socket.join(room.roomCode);
            rooms.setMemberConnection(room.roomCode, session.playerId, true);
            const snapshot = gameEngine.markReconnected(
              room.roomCode,
              session.playerId
            );
            io.to(room.roomCode).emit("game:player-reconnected", {
              roomCode: room.roomCode,
              playerId: session.playerId,
              nickname: session.nickname,
            });
            io.to(room.roomCode).emit("room:updated", {
              room: rooms.toPublicState(room),
            });
            if (snapshot) {
              socket.emit("game:state", snapshot);
            }
          } else {
            session.roomCode = null;
          }
        }

        socket.emit("player:initialized", {
          playerId: session.playerId,
          sessionToken: session.sessionToken,
          nickname: session.nickname,
          birdId: session.birdId,
          activeRoomCode: session.roomCode,
        });
        return;
      }
    }

    // Create fresh temporary session
    const existing = sessions.getBySocketId(socket.id);
    const session =
      existing ?? sessions.createSession(socket.id, nickname, birdId ?? "sunny");

    if (existing && (nickname || birdId)) {
      sessions.updateProfile(existing.playerId, { nickname, birdId });
    }

    socket.emit("player:initialized", {
      playerId: session.playerId,
      sessionToken: session.sessionToken,
      nickname: session.nickname,
      birdId: session.birdId,
      activeRoomCode: session.roomCode,
    });
  });

  // 2. player:reconnect (explicit reconnection flow)
  socket.on("player:reconnect", (rawPayload) => {
    if (!allowControlEvent(socket.id)) return;
    const parsed = playerReconnectSchema.safeParse(rawPayload);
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
      io.sockets.sockets.get(previousSocketId)?.disconnect(true);
    }

    if (
      parsed.data.roomCode &&
      session.roomCode &&
      session.roomCode !== parsed.data.roomCode
    ) {
      socket.emit("room:error", {
        code: "ROOM_MISMATCH",
        message: "Session does not belong to the requested room.",
      });
      return;
    }

    if (session.roomCode) {
      const room = rooms.getRoom(session.roomCode);
      if (room) {
        const member = room.members.get(session.playerId);
        if (member) {
          session.birdId = member.birdId;
        }
        socket.join(room.roomCode);
        rooms.setMemberConnection(room.roomCode, session.playerId, true);
        const snap = gameEngine.markReconnected(room.roomCode, session.playerId);
        socket.emit("player:initialized", {
          playerId: session.playerId,
          sessionToken: session.sessionToken,
          nickname: session.nickname,
          birdId: session.birdId,
          activeRoomCode: session.roomCode,
        });
        io.to(room.roomCode).emit("game:player-reconnected", {
          roomCode: room.roomCode,
          playerId: session.playerId,
          nickname: session.nickname,
        });
        io.to(room.roomCode).emit("room:updated", {
          room: rooms.toPublicState(room),
        });
        if (snap) {
          socket.emit("game:state", snap);
        }
        return;
      } else {
        session.roomCode = null;
      }
    }

    socket.emit("player:initialized", {
      playerId: session.playerId,
      sessionToken: session.sessionToken,
      nickname: session.nickname,
      birdId: session.birdId,
      activeRoomCode: session.roomCode,
    });
  });

  // 3. player:update-profile
  socket.on("player:update-profile", (rawPayload) => {
    if (!allowControlEvent(socket.id)) return;
    const session = sessions.getBySocketId(socket.id);
    if (!session) {
      socket.emit("room:error", {
        code: "NOT_INITIALIZED",
        message: "Initialize session first.",
      });
      return;
    }

    const parsed = playerUpdateProfileSchema.safeParse(rawPayload);
    if (!parsed.success) {
      socket.emit("room:error", {
        code: "INVALID_PROFILE",
        message: parsed.error.issues[0]?.message ?? "Invalid profile update.",
      });
      return;
    }

    if (session.roomCode) {
      const result = rooms.updateMemberProfile(
        session.roomCode,
        session.playerId,
        parsed.data
      );
      if (!result.ok) {
        socket.emit("room:error", { code: result.code, message: result.message });
        return;
      }
      sessions.updateProfile(session.playerId, parsed.data);
      io.to(session.roomCode).emit("room:updated", {
        room: rooms.toPublicState(result.room),
      });
    } else {
      sessions.updateProfile(session.playerId, parsed.data);
    }

    socket.emit("player:profile-updated", {
      playerId: session.playerId,
      nickname: session.nickname,
      birdId: session.birdId,
    });
  });

  // 4. room:create
  socket.on("room:create", (rawPayload) => {
    if (!allowControlEvent(socket.id)) return;
    const parsed = roomCreateSchema.safeParse(rawPayload);
    if (!parsed.success) {
      socket.emit("room:error", {
        code: "INVALID_ROOM_CREATE",
        message: parsed.error.issues[0]?.message ?? "Invalid nickname or bird.",
      });
      return;
    }

    let session = sessions.getBySocketId(socket.id);
    if (!session) {
      session = sessions.createSession(
        socket.id,
        parsed.data.nickname,
        parsed.data.birdId
      );
      socket.emit("player:initialized", {
        playerId: session.playerId,
        sessionToken: session.sessionToken,
        nickname: session.nickname,
        birdId: session.birdId,
        activeRoomCode: null,
      });
    } else {
      sessions.updateProfile(session.playerId, parsed.data);
    }

    matchmaking.removeFromQueue(session.playerId);
    if (session.roomCode) {
      detachFromCurrentRoom(socket.id);
    }

    const room = rooms.createRoom(session, "private", {
      level: parsed.data.level,
      gameMode: parsed.data.gameMode,
    });
    socket.join(room.roomCode);
    const pub = rooms.toPublicState(room);
    socket.emit("room:created", { room: pub });
    socket.emit("room:updated", { room: pub });
    logger.info("room.created", {
      roomCode: room.roomCode,
      hostPlayerId: session.playerId,
      level: room.level,
      gameMode: room.gameMode,
      environmentId: room.environmentId,
    });
  });

  // 4b. room:update-settings (host-only level & game mode selector before match starts)
  socket.on("room:update-settings", (rawPayload) => {
    if (!allowControlEvent(socket.id)) return;
    const session = sessions.getBySocketId(socket.id);
    if (!session || !session.roomCode) {
      socket.emit("room:error", {
        code: "NOT_IN_ROOM",
        message: "You must be inside a room to change settings.",
      });
      return;
    }

    const parsed = roomUpdateSettingsSchema.safeParse(rawPayload);
    if (!parsed.success) {
      socket.emit("room:error", {
        code: "INVALID_SETTINGS",
        message: parsed.error.issues[0]?.message ?? "Invalid level or game mode.",
      });
      return;
    }

    const res = rooms.updateRoomSettings(
      session.roomCode,
      session.playerId,
      parsed.data
    );
    if (!res.ok) {
      socket.emit("room:error", { code: res.code, message: res.message });
      return;
    }

    io.to(res.room.roomCode).emit("room:updated", {
      room: rooms.toPublicState(res.room),
    });
  });

  // 5. room:join
  socket.on("room:join", (rawPayload) => {
    if (!allowControlEvent(socket.id)) return;
    const parsed = roomJoinSchema.safeParse(rawPayload);
    if (!parsed.success) {
      socket.emit("room:error", {
        code: "INVALID_ROOM_JOIN",
        message: parsed.error.issues[0]?.message ?? "Invalid room code or nickname.",
      });
      return;
    }

    let session = sessions.getBySocketId(socket.id);
    if (!session) {
      session = sessions.createSession(
        socket.id,
        parsed.data.nickname,
        parsed.data.birdId
      );
      socket.emit("player:initialized", {
        playerId: session.playerId,
        sessionToken: session.sessionToken,
        nickname: session.nickname,
        birdId: session.birdId,
        activeRoomCode: null,
      });
    } else {
      sessions.updateProfile(session.playerId, {
        nickname: parsed.data.nickname,
        birdId: parsed.data.birdId,
      });
    }

    matchmaking.removeFromQueue(session.playerId);
    if (session.roomCode && session.roomCode !== parsed.data.roomCode) {
      detachFromCurrentRoom(socket.id);
    }

    const res = rooms.joinRoom(parsed.data.roomCode, session);
    if (!res.ok) {
      socket.emit("room:error", { code: res.code, message: res.message });
      return;
    }

    // Update room & emit player-joined (including reassignedFromBirdId if auto-resolved on join)
    socket.join(res.room.roomCode);
    const pub = rooms.toPublicState(res.room);
    const joinedSlot = pub.players.find((p) => p.playerId === session.playerId)!;
    io.to(res.room.roomCode).emit("room:player-joined", {
      roomCode: res.room.roomCode,
      player: joinedSlot,
      room: pub,
      reassignedFromBirdId: res.reassignedFromBirdId,
    });
    io.to(res.room.roomCode).emit("room:updated", { room: pub });
  });

  // 6. room:leave
  socket.on("room:leave", () => {
    if (!allowControlEvent(socket.id)) return;
    detachFromCurrentRoom(socket.id);
  });

  // 7. room:ready
  socket.on("room:ready", (rawPayload) => {
    if (!allowControlEvent(socket.id)) return;
    const session = sessions.getBySocketId(socket.id);
    if (!session || !session.roomCode) return;

    const parsed = roomReadySchema.safeParse(rawPayload);
    if (!parsed.success) return;

    const room = rooms.setReady(
      session.roomCode,
      session.playerId,
      parsed.data.ready
    );
    if (room) {
      io.to(room.roomCode).emit("room:updated", {
        room: rooms.toPublicState(room),
      });
    }
  });

  // 8. room:start (host only, requires >= 2 connected players)
  socket.on("room:start", () => {
    if (!allowControlEvent(socket.id)) return;
    const session = sessions.getBySocketId(socket.id);
    if (!session || !session.roomCode) return;

    const room = rooms.getRoom(session.roomCode);
    if (!room) {
      socket.emit("room:error", { code: "ROOM_NOT_FOUND", message: "Room not found." });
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
      socket.emit("room:error", {
        code: "INVALID_STATE",
        message: "Match is already starting or active.",
      });
      return;
    }

    const connectedCount = Array.from(room.members.values()).filter(
      (m) => m.connected
    ).length;
    if (connectedCount < MIN_ROOM_PLAYERS) {
      socket.emit("room:error", {
        code: "NOT_ENOUGH_PLAYERS",
        message: `At least ${MIN_ROOM_PLAYERS} connected players are required to start.`,
      });
      return;
    }

    const uniqueCheck = rooms.validateUniqueBirds(room);
    if (!uniqueCheck.ok) {
      socket.emit("room:error", {
        code: "DUPLICATE_BIRD",
        message: uniqueCheck.message,
      });
      return;
    }

    gameEngine.startMatch(room);
    io.to(room.roomCode).emit("room:updated", {
      room: rooms.toPublicState(room),
    });
  });

  // 9. matchmaking:join
  socket.on("matchmaking:join", (rawPayload) => {
    if (!allowControlEvent(socket.id)) return;
    const parsed = matchmakingJoinSchema.safeParse(rawPayload);
    if (!parsed.success) {
      socket.emit("match:error", {
        code: "INVALID_MATCHMAKING",
        message: parsed.error.issues[0]?.message ?? "Invalid nickname or bird.",
      });
      return;
    }

    let session = sessions.getBySocketId(socket.id);
    if (!session) {
      session = sessions.createSession(
        socket.id,
        parsed.data.nickname,
        parsed.data.birdId
      );
      socket.emit("player:initialized", {
        playerId: session.playerId,
        sessionToken: session.sessionToken,
        nickname: session.nickname,
        birdId: session.birdId,
        activeRoomCode: null,
      });
    } else {
      sessions.updateProfile(session.playerId, parsed.data);
    }

    if (session.roomCode) {
      detachFromCurrentRoom(socket.id);
    }

    const { added, queuedCount } = matchmaking.addToQueue(
      session.playerId,
      socket.id,
      parsed.data.level ?? 2,
      parsed.data.gameMode ?? "classic"
    );
    if (!added) {
      socket.emit("matchmaking:searching", {
        queuedCount,
        maxPlayers: MAX_ROOM_PLAYERS,
        waitMs: config.matchmakingPartialWaitMs,
      });
      return;
    }

    // Notify everyone in queue of updated real player count
    for (const entry of matchmaking.getEntries()) {
      io.to(entry.socketId).emit("matchmaking:searching", {
        queuedCount,
        maxPlayers: MAX_ROOM_PLAYERS,
        waitMs: config.matchmakingPartialWaitMs,
      });
      if (queuedCount > 1) {
        io.to(entry.socketId).emit("matchmaking:player-found", {
          queuedCount,
          maxPlayers: MAX_ROOM_PLAYERS,
        });
      }
    }

    // Immediately match if 4 players are ready
    tryLaunchMatchmakingBatch();
  });

  // 10. matchmaking:cancel
  socket.on("matchmaking:cancel", () => {
    const session = sessions.getBySocketId(socket.id);
    if (!session) return;
    const removed = matchmaking.removeFromQueue(session.playerId);
    if (removed) {
      const count = matchmaking.getQueuedCount();
      for (const entry of matchmaking.getEntries()) {
        io.to(entry.socketId).emit("matchmaking:searching", {
          queuedCount: count,
          maxPlayers: MAX_ROOM_PLAYERS,
          waitMs: config.matchmakingPartialWaitMs,
        });
      }
    }
  });

  // 11. game:flap (validated & rate-limited inside FlappyGameEngine)
  socket.on("game:flap", (rawPayload) => {
    const session = sessions.getBySocketId(socket.id);
    if (!session || !session.roomCode) return;

    const parsed = gameFlapSchema.safeParse(rawPayload);
    if (!parsed.success) return;

    gameEngine.processFlap(session.roomCode, session.playerId, parsed.data.seq);
  });

  // 12. game:request-state
  socket.on("game:request-state", () => {
    if (!allowControlEvent(socket.id)) return;
    const session = sessions.getBySocketId(socket.id);
    if (!session || !session.roomCode) return;

    const room = rooms.getRoom(session.roomCode);
    if (room) {
      socket.emit("room:updated", { room: rooms.toPublicState(room) });
    }
    const snap = gameEngine.getSnapshot(session.roomCode);
    if (snap) {
      socket.emit("game:state", snap);
    }
  });

  // 13. match:rematch
  socket.on("match:rematch", () => {
    if (!allowControlEvent(socket.id)) return;
    const session = sessions.getBySocketId(socket.id);
    if (!session || !session.roomCode) return;

    const room = rooms.getRoom(session.roomCode);
    if (!room) {
      socket.emit("match:error", {
        code: "ROOM_EXPIRED",
        message: "Room expired. Please create or join a new room.",
      });
      return;
    }
    if (room.status !== "finished") {
      socket.emit("match:error", {
        code: "MATCH_NOT_FINISHED",
        message: "Rematch is only available after a match finishes.",
      });
      return;
    }

    gameEngine.stopMatch(room.roomCode);
    const updatedRoom = rooms.resetForRematch(room.roomCode);
    if (!updatedRoom) return;

    io.to(updatedRoom.roomCode).emit("room:updated", {
      room: rooms.toPublicState(updatedRoom),
    });
  });

  // Disconnect handler with grace period & host failover
  socket.on("disconnect", (reason) => {
    controlRateMap.delete(socket.id);
    const session = sessions.disconnectBySocketId(socket.id);
    if (!session) return;

    logger.info("socket.disconnected", {
      socketId: socket.id,
      playerId: session.playerId,
      reason,
    });

    if (matchmaking.removeFromQueue(session.playerId)) {
      const count = matchmaking.getQueuedCount();
      for (const entry of matchmaking.getEntries()) {
        io.to(entry.socketId).emit("matchmaking:searching", {
          queuedCount: count,
          maxPlayers: MAX_ROOM_PLAYERS,
          waitMs: config.matchmakingPartialWaitMs,
        });
      }
    }

    if (session.roomCode) {
      const code = session.roomCode;
      const room = rooms.getRoom(code);
      if (!room) {
        session.roomCode = null;
        return;
      }

      if (room.status === "waiting") {
        // Transfer host immediately if host disconnected while waiting, keep grace window before pruning
        rooms.setMemberConnection(code, session.playerId, false);
        io.to(code).emit("game:player-disconnected", {
          roomCode: code,
          playerId: session.playerId,
          nickname: session.nickname,
          gracePeriodMs: config.reconnectGraceMs,
        });
        io.to(code).emit("room:updated", { room: rooms.toPublicState(room) });

        // Remove from waiting room if they do not return within grace window
        setTimeout(() => {
          const current = sessions.getByPlayerId(session.playerId);
          const currentRoom = rooms.getRoom(code);
          if (
            current &&
            !current.connected &&
            current.roomCode === code &&
            currentRoom &&
            currentRoom.status === "waiting"
          ) {
            current.roomCode = null;
            const { room: afterRoom, removedMember } = rooms.leaveRoom(
              code,
              session.playerId
            );
            if (removedMember) {
              io.to(code).emit("room:player-left", {
                roomCode: code,
                playerId: session.playerId,
                nickname: removedMember.nickname,
                room: afterRoom ? rooms.toPublicState(afterRoom) : null,
              });
              if (afterRoom) {
                io.to(code).emit("room:updated", {
                  room: rooms.toPublicState(afterRoom),
                });
              }
            }
          }
        }, config.reconnectGraceMs);
      } else {
        // Active or finished match: preserve state for reconnection grace period
        rooms.setMemberConnection(code, session.playerId, false);
        gameEngine.markDisconnected(code, session.playerId);
        io.to(code).emit("game:player-disconnected", {
          roomCode: code,
          playerId: session.playerId,
          nickname: session.nickname,
          gracePeriodMs: config.reconnectGraceMs,
        });
        io.to(code).emit("room:updated", { room: rooms.toPublicState(room) });
      }
    }
  });
});

function tryLaunchMatchmakingBatch(): void {
  const batch = matchmaking.popReadyBatch(config.matchmakingPartialWaitMs);
  if (!batch || batch.length < MIN_ROOM_PLAYERS) return;

  const validPairs = batch
    .map((entry) => ({
      entry,
      session: sessions.getByPlayerId(entry.playerId),
    }))
    .filter(
      (
        item
      ): item is {
        entry: (typeof batch)[number];
        session: NonNullable<ReturnType<typeof sessions.getByPlayerId>>;
      } => Boolean(item.session && item.session.connected && item.session.socketId)
    );

  if (validPairs.length < MIN_ROOM_PLAYERS) {
    // Re-queue remaining connected player
    for (const item of validPairs) {
      if (item.session.socketId) {
        matchmaking.addToQueue(
          item.session.playerId,
          item.session.socketId,
          item.entry.level,
          item.entry.gameMode
        );
      }
    }
    return;
  }

  const hostPair = validPairs[0];
  const host = hostPair.session;
  const room = rooms.createRoom(host, "matchmaking", {
    level: hostPair.entry.level,
    gameMode: hostPair.entry.gameMode,
  });
  io.sockets.sockets.get(host.socketId!)?.join(room.roomCode);

  for (let i = 1; i < validPairs.length; i++) {
    const p = validPairs[i].session;
    rooms.joinRoom(room.roomCode, p);
    rooms.setReady(room.roomCode, p.playerId, true);
    io.sockets.sockets.get(p.socketId!)?.join(room.roomCode);
  }

  const pub = rooms.toPublicState(room);
  io.to(room.roomCode).emit("matchmaking:matched", { room: pub });
  io.to(room.roomCode).emit("room:updated", { room: pub });

  // Automatically kick off synchronized countdown for matched rooms
  setTimeout(() => {
    const liveRoom = rooms.getRoom(room.roomCode);
    if (liveRoom && liveRoom.status === "waiting") {
      const connectedCount = Array.from(liveRoom.members.values()).filter(
        (m) => m.connected
      ).length;
      const uniqueCheck = rooms.validateUniqueBirds(liveRoom);
      if (connectedCount >= MIN_ROOM_PLAYERS && uniqueCheck.ok) {
        gameEngine.startMatch(liveRoom);
        io.to(liveRoom.roomCode).emit("room:updated", {
          room: rooms.toPublicState(liveRoom),
        });
      }
    }
  }, 1100);
}

// Periodic matchmaking check + memory cleanup sweeper
const maintenanceTimer = setInterval(() => {
  tryLaunchMatchmakingBatch();

  const timedOut = matchmaking.pruneTimedOut(config.matchmakingMaxWaitMs);
  for (const entry of timedOut) {
    io.to(entry.socketId).emit("match:error", {
      code: "MATCHMAKING_TIMEOUT",
      message:
        "No opponents found right now. Try creating a private room and sharing the invite link!",
    });
  }

  const expiredCodes = rooms.expireStaleRooms(
    config.roomIdleTtlMs,
    config.finishedMatchTtlMs
  );
  for (const code of expiredCodes) {
    gameEngine.stopMatch(code);
    logger.info("room.expired", { roomCode: code });
  }

  sessions.cleanupExpired(config.sessionIdleTtlMs);
}, 1000);

httpServer.listen(config.port, config.host, () => {
  logger.info("server.started", {
    host: config.host,
    port: config.port,
    allowedOrigins: config.allowedOrigins,
  });
});

function gracefulShutdown(signal: string): void {
  logger.info("server.shutdown", { signal });
  clearInterval(maintenanceTimer);
  gameEngine.stopAll();
  rpsRuntime.shutdown();
  tttRuntime.shutdown();
  io.close(() => {
    httpServer.close(() => {
      process.exit(0);
    });
  });
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
