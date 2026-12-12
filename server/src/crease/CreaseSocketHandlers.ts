import crypto from "node:crypto";
import type { Namespace, Server, Socket } from "socket.io";
import { getCreaseCharacter, type CreaseCharacterId } from "../../../src/lib/crease/characters";
import {
  applyCellEffects,
  applyFold,
  cloneSheet,
  getTopCell,
  isWalkableCell,
  type SheetState,
  solveCreaseLevel,
} from "../../../src/lib/crease/core";
import { buildSheetFromLevel, CREASE_LEVELS } from "../../../src/lib/crease/levels";
import {
  creaseCharacterSchema,
  type CreaseClientToServerEvents,
  creaseNicknameSchema,
  creaseRoomCodeSchema,
  type CreaseServerToClientEvents,
  FOLD_WAR_MAX_PLAYERS,
  FOLD_WAR_RECONNECT_MS,
  FOLD_WAR_TURN_SECONDS,
  foldActionSchema,
  type FoldWarRoomState,
  moveDeltaSchema,
} from "../../../src/lib/crease/protocol";

interface ServerFoldPlayer {
  playerId: string;
  slot: 0 | 1;
  socketId: string | null;
  reconnectToken: string;
  nickname: string;
  characterId: CreaseCharacterId | null;
  ready: boolean;
  connected: boolean;
  disconnectTimer: NodeJS.Timeout | null;
}

interface ServerFoldRoom {
  roomCode: string;
  isPublic: boolean;
  phase: "lobby" | "playing" | "results";
  players: Map<string, ServerFoldPlayer>;
  characterLocks: Map<CreaseCharacterId, string>;
  activeTurnPlayerId: string | null;
  turnSecondsLeft: number;
  turnTimer: NodeJS.Timeout | null;
  foldId: number;
  lastFold: FoldWarRoomState["lastFold"];
  sheet: SheetState | null;
  winnerId: string | null;
  winnerNickname: string | null;
  winReason: string | null;
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeCode(existing: Map<string, ServerFoldRoom>): string {
  for (let i = 0; i < 30; i++) {
    const b = crypto.randomBytes(6);
    let code = "";
    for (let j = 0; j < 6; j++) code += CODE_CHARS[b[j] % CODE_CHARS.length];
    if (!existing.has(code)) return code;
  }
  return `CR${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
}

function locksObj(locks: Map<CreaseCharacterId, string>): Partial<Record<CreaseCharacterId, string>> {
  const rec: Partial<Record<CreaseCharacterId, string>> = {};
  for (const [k, v] of locks.entries()) rec[k] = v;
  return rec;
}

function toPublic(room: ServerFoldRoom): FoldWarRoomState {
  return {
    roomCode: room.roomCode,
    phase: room.phase,
    players: Array.from(room.players.values())
      .sort((a, b) => a.slot - b.slot)
      .map((p) => ({
        playerId: p.playerId,
        slot: p.slot,
        nickname: p.nickname,
        characterId: p.characterId,
        ready: p.ready,
        connected: p.connected,
      })),
    characterLocks: locksObj(room.characterLocks),
    activeTurnPlayerId: room.activeTurnPlayerId,
    turnSecondsLeft: room.turnSecondsLeft,
    foldId: room.foldId,
    lastFold: room.lastFold,
    sheet: room.sheet,
    winnerId: room.winnerId,
    winnerNickname: room.winnerNickname,
    winReason: room.winReason,
  };
}

export function attachCreaseNamespace(io: Server) {
  const nsp: Namespace<CreaseClientToServerEvents, CreaseServerToClientEvents> =
    io.of("/crease");

  const rooms = new Map<string, ServerFoldRoom>();
  const socketToSession = new Map<string, { roomCode: string; playerId: string }>();

  function clearTurnTimer(room: ServerFoldRoom) {
    if (room.turnTimer) {
      clearInterval(room.turnTimer);
      room.turnTimer = null;
    }
  }

  function advanceTurn(room: ServerFoldRoom) {
    const list = Array.from(room.players.values()).sort((a, b) => a.slot - b.slot);
    if (list.length < 2) return;
    const next = list.find((p) => p.playerId !== room.activeTurnPlayerId) ?? list[0];
    room.activeTurnPlayerId = next.playerId;
    room.turnSecondsLeft = FOLD_WAR_TURN_SECONDS;
    nsp.to(room.roomCode).emit("crease:room_updated", { room: toPublic(room) });
  }

  function startMatch(room: ServerFoldRoom) {
    const list = Array.from(room.players.values()).sort((a, b) => a.slot - b.slot);
    if (list.length !== 2) return;
    const baseSheet = buildSheetFromLevel(CREASE_LEVELS[0]);
    baseSheet.foldLimit = 12;
    baseSheet.player = { x: 0, y: 0 };
    baseSheet.player2 = { x: 0, y: baseSheet.height - 1 };

    room.sheet = baseSheet;
    room.phase = "playing";
    room.foldId = 0;
    room.lastFold = null;
    room.winnerId = null;
    room.winnerNickname = null;
    room.winReason = null;
    room.activeTurnPlayerId = list[0].playerId;
    room.turnSecondsLeft = FOLD_WAR_TURN_SECONDS;

    clearTurnTimer(room);
    room.turnTimer = setInterval(() => {
      if (room.phase !== "playing") {
        clearTurnTimer(room);
        return;
      }
      room.turnSecondsLeft -= 1;
      if (room.turnSecondsLeft <= 0) {
        advanceTurn(room);
      } else {
        nsp.to(room.roomCode).emit("crease:room_updated", { room: toPublic(room) });
      }
    }, 1000);

    nsp.to(room.roomCode).emit("crease:room_updated", { room: toPublic(room) });
  }

  function endMatch(room: ServerFoldRoom, winner: ServerFoldPlayer, reason: string) {
    clearTurnTimer(room);
    room.phase = "results";
    room.winnerId = winner.playerId;
    room.winnerNickname = winner.nickname;
    room.winReason = reason;
    for (const p of room.players.values()) p.ready = false;
    nsp.to(room.roomCode).emit("crease:room_updated", { room: toPublic(room) });
  }

  function removePlayer(room: ServerFoldRoom, playerId: string) {
    const p = room.players.get(playerId);
    if (!p) return;
    if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
    if (p.socketId) socketToSession.delete(p.socketId);
    if (p.characterId && room.characterLocks.get(p.characterId) === playerId) {
      room.characterLocks.delete(p.characterId);
    }
    room.players.delete(playerId);

    if (room.players.size === 0) {
      clearTurnTimer(room);
      rooms.delete(room.roomCode);
      return;
    }

    // If opponent remains during match, award them victory!
    const remaining = Array.from(room.players.values())[0];
    if (room.phase === "playing" && remaining) {
      endMatch(room, remaining, "Opponent disconnected");
    } else {
      nsp.to(room.roomCode).emit("crease:character_locks", {
        characterLocks: locksObj(room.characterLocks),
      });
      nsp.to(room.roomCode).emit("crease:room_updated", { room: toPublic(room) });
    }
  }

  function joinInto(
    socket: Socket<CreaseClientToServerEvents, CreaseServerToClientEvents>,
    room: ServerFoldRoom,
    nickname: string
  ): ServerFoldPlayer {
    const takenSlots = new Set(Array.from(room.players.values()).map((p) => p.slot));
    const slot: 0 | 1 = takenSlots.has(0) ? 1 : 0;
    const playerId = `cr_${crypto.randomBytes(6).toString("hex")}`;
    const reconnectToken = crypto.randomBytes(16).toString("hex");
    const player: ServerFoldPlayer = {
      playerId,
      slot,
      socketId: socket.id,
      reconnectToken,
      nickname,
      characterId: null,
      ready: false,
      connected: true,
      disconnectTimer: null,
    };
    room.players.set(playerId, player);
    socketToSession.set(socket.id, { roomCode: room.roomCode, playerId });
    socket.join(room.roomCode);
    return player;
  }

  nsp.on("connection", (socket) => {
    socket.on("crease:create_room", (raw, ack) => {
      const nick = creaseNicknameSchema.safeParse(raw?.nickname);
      if (!nick.success) {
        ack?.({ ok: false, code: "INVALID_NICKNAME", message: "Nickname must be 2–16 characters." });
        return;
      }
      const code = makeCode(rooms);
      const room: ServerFoldRoom = {
        roomCode: code,
        isPublic: raw?.isPublic ?? true,
        phase: "lobby",
        players: new Map(),
        characterLocks: new Map(),
        activeTurnPlayerId: null,
        turnSecondsLeft: FOLD_WAR_TURN_SECONDS,
        turnTimer: null,
        foldId: 0,
        lastFold: null,
        sheet: null,
        winnerId: null,
        winnerNickname: null,
        winReason: null,
      };
      rooms.set(code, room);
      const p = joinInto(socket, room, nick.data);
      const pub = toPublic(room);
      ack?.({ ok: true, roomCode: code, playerId: p.playerId, reconnectToken: p.reconnectToken, room: pub });
      nsp.to(code).emit("crease:room_updated", { room: pub });
    });

    socket.on("crease:join_room", (raw, ack) => {
      const nick = creaseNicknameSchema.safeParse(raw?.nickname);
      const code = creaseRoomCodeSchema.safeParse(raw?.roomCode);
      if (!nick.success || !code.success) {
        ack?.({ ok: false, code: "INVALID_PAYLOAD", message: "Check nickname and room code." });
        return;
      }
      const room = rooms.get(code.data);
      if (!room) {
        ack?.({ ok: false, code: "ROOM_NOT_FOUND", message: "Room not found." });
        return;
      }
      if (room.players.size >= FOLD_WAR_MAX_PLAYERS || room.phase !== "lobby") {
        ack?.({ ok: false, code: "ROOM_FULL", message: "Room is full or already playing." });
        return;
      }
      const p = joinInto(socket, room, nick.data);
      const pub = toPublic(room);
      ack?.({ ok: true, roomCode: room.roomCode, playerId: p.playerId, reconnectToken: p.reconnectToken, room: pub });
      nsp.to(room.roomCode).emit("crease:room_updated", { room: pub });
    });

    socket.on("crease:quick_match", (raw, ack) => {
      const nick = creaseNicknameSchema.safeParse(raw?.nickname);
      if (!nick.success) {
        ack?.({ ok: false, code: "INVALID_NICKNAME", message: "Enter a 2–16 character nickname." });
        return;
      }
      let target: ServerFoldRoom | undefined;
      for (const r of rooms.values()) {
        if (r.isPublic && r.phase === "lobby" && r.players.size < FOLD_WAR_MAX_PLAYERS) {
          target = r;
          break;
        }
      }
      if (!target) {
        const code = makeCode(rooms);
        target = {
          roomCode: code,
          isPublic: true,
          phase: "lobby",
          players: new Map(),
          characterLocks: new Map(),
          activeTurnPlayerId: null,
          turnSecondsLeft: FOLD_WAR_TURN_SECONDS,
          turnTimer: null,
          foldId: 0,
          lastFold: null,
          sheet: null,
          winnerId: null,
          winnerNickname: null,
          winReason: null,
        };
        rooms.set(code, target);
      }
      const p = joinInto(socket, target, nick.data);
      const pub = toPublic(target);
      ack?.({ ok: true, roomCode: target.roomCode, playerId: p.playerId, reconnectToken: p.reconnectToken, room: pub });
      nsp.to(target.roomCode).emit("crease:room_updated", { room: pub });
    });

    socket.on("crease:reconnect", (raw, ack) => {
      const code = creaseRoomCodeSchema.safeParse(raw?.roomCode);
      if (!code.success || !raw?.reconnectToken) {
        ack?.({ ok: false, code: "INVALID_PAYLOAD", message: "Invalid reconnect payload." });
        return;
      }
      const room = rooms.get(code.data);
      if (!room) {
        ack?.({ ok: false, code: "ROOM_NOT_FOUND", message: "Room expired." });
        return;
      }
      const p = Array.from(room.players.values()).find(
        (pl) => pl.reconnectToken === raw.reconnectToken
      );
      if (!p) {
        ack?.({ ok: false, code: "SESSION_EXPIRED", message: "Reconnect window expired." });
        return;
      }
      if (p.disconnectTimer) {
        clearTimeout(p.disconnectTimer);
        p.disconnectTimer = null;
      }
      if (p.socketId) socketToSession.delete(p.socketId);
      p.socketId = socket.id;
      p.connected = true;
      socketToSession.set(socket.id, { roomCode: room.roomCode, playerId: p.playerId });
      socket.join(room.roomCode);

      const pub = toPublic(room);
      ack?.({ ok: true, playerId: p.playerId, room: pub });
      nsp.to(room.roomCode).emit("crease:room_updated", { room: pub });
    });

    // ATOMIC SERVER-AUTHORITATIVE CHARACTER LOCKING
    socket.on("crease:select_character", (raw, ack) => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      const player = room?.players.get(sess.playerId);
      if (!room || !player || room.phase !== "lobby" || player.ready) return;

      const parsed = creaseCharacterSchema.safeParse(raw?.characterId);
      if (!parsed.success) {
        ack?.({
          ok: false,
          code: "UNKNOWN_CHARACTER",
          message: "Unknown character.",
          characterLocks: locksObj(room.characterLocks),
        });
        return;
      }
      const charId = parsed.data;
      const owner = room.characterLocks.get(charId);
      if (owner && owner !== player.playerId) {
        ack?.({
          ok: false,
          code: "CHARACTER_TAKEN",
          message: `${getCreaseCharacter(charId).name} is already taken.`,
          characterLocks: locksObj(room.characterLocks),
        });
        return;
      }
      if (player.characterId && room.characterLocks.get(player.characterId) === player.playerId) {
        room.characterLocks.delete(player.characterId);
      }
      room.characterLocks.set(charId, player.playerId);
      player.characterId = charId;

      ack?.({ ok: true, characterId: charId });
      nsp.to(room.roomCode).emit("crease:character_locks", {
        characterLocks: locksObj(room.characterLocks),
      });
      nsp.to(room.roomCode).emit("crease:room_updated", { room: toPublic(room) });
    });

    socket.on("crease:set_ready", (raw) => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      const player = room?.players.get(sess.playerId);
      if (!room || !player || room.phase !== "lobby") return;
      if (raw?.ready && !player.characterId) {
        socket.emit("crease:error", { code: "CHAR_REQUIRED", message: "Pick a character first." });
        return;
      }
      player.ready = Boolean(raw?.ready);
      nsp.to(room.roomCode).emit("crease:room_updated", { room: toPublic(room) });

      const all = Array.from(room.players.values());
      if (all.length === 2 && all.every((p) => p.ready && p.characterId !== null && p.connected)) {
        startMatch(room);
      }
    });

    // SERVER-AUTHORITATIVE FOLD WITH ANTI-TRAP SOLVER CHECK
    socket.on("crease:fold", (raw, ack) => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      if (!room || room.phase !== "playing" || !room.sheet) return;
      if (room.activeTurnPlayerId !== sess.playerId) {
        ack?.({ ok: false, code: "NOT_YOUR_TURN", message: "Wait for your fold turn!" });
        return;
      }
      const parsed = foldActionSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({ ok: false, code: "INVALID_FOLD", message: "Invalid fold action." });
        return;
      }

      const foldRes = applyFold(room.sheet, parsed.data);
      if (!foldRes.ok || !foldRes.nextState) {
        ack?.({ ok: false, code: "INVALID_FOLD", message: foldRes.reason ?? "Invalid fold." });
        return;
      }

      // Anti-trap solver check: ensure BOTH players still have a solvable path to exit!
      const checkP1 = solveCreaseLevel(foldRes.nextState, false, 3);
      const p2Sheet = cloneSheet(foldRes.nextState);
      if (p2Sheet.player2) p2Sheet.player = { ...p2Sheet.player2 };
      const checkP2 = solveCreaseLevel(p2Sheet, false, 3);

      if (!checkP1.solvable || !checkP2.solvable) {
        ack?.({
          ok: false,
          code: "TRAPS_PLAYER",
          message: "Fold rejected: would trap a player in an unwinnable position.",
        });
        return;
      }

      room.sheet = foldRes.nextState;
      room.foldId += 1;
      room.lastFold = parsed.data;
      ack?.({ ok: true, foldId: room.foldId });

      // Advance turn cleanly
      const list = Array.from(room.players.values()).sort((a, b) => a.slot - b.slot);
      const next = list.find((p) => p.playerId !== room.activeTurnPlayerId) ?? list[0];
      room.activeTurnPlayerId = next.playerId;
      room.turnSecondsLeft = FOLD_WAR_TURN_SECONDS;

      const pub = toPublic(room);
      nsp.to(room.roomCode).emit("crease:fold_applied", {
        foldId: room.foldId,
        action: parsed.data,
        byPlayerId: sess.playerId,
        room: pub,
      });
      nsp.to(room.roomCode).emit("crease:room_updated", { room: pub });
    });

    socket.on("crease:move", (raw, ack) => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      const player = room?.players.get(sess.playerId);
      if (!room || !player || room.phase !== "playing" || !room.sheet) return;
      const parsed = moveDeltaSchema.safeParse(raw);
      if (!parsed.success) return;

      const pos = player.slot === 0 ? room.sheet.player : room.sheet.player2;
      if (!pos) return;
      const nx = pos.x + parsed.data.dx;
      const ny = pos.y + parsed.data.dy;
      const top = getTopCell(room.sheet, nx, ny);
      if (!isWalkableCell(top, room.sheet.switchesActivated, room.sheet.hasKey)) {
        ack?.({ ok: false, message: "Blocked" });
        return;
      }
      pos.x = nx;
      pos.y = ny;
      applyCellEffects(room.sheet, pos);
      ack?.({ ok: true });

      if (top === "exit") {
        endMatch(room, player, "Reached the Exit Flag first!");
      } else {
        nsp.to(room.roomCode).emit("crease:room_updated", { room: toPublic(room) });
      }
    });

    socket.on("crease:rematch", () => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      if (!room || room.phase !== "results") return;
      clearTurnTimer(room);
      room.phase = "lobby";
      room.sheet = null;
      room.winnerId = null;
      room.winnerNickname = null;
      for (const p of room.players.values()) p.ready = false;
      nsp.to(room.roomCode).emit("crease:room_updated", { room: toPublic(room) });
    });

    socket.on("crease:leave_room", () => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      const room = rooms.get(sess.roomCode);
      if (room) {
        socket.leave(room.roomCode);
        removePlayer(room, sess.playerId);
      }
    });

    socket.on("disconnect", () => {
      const sess = socketToSession.get(socket.id);
      if (!sess) return;
      socketToSession.delete(socket.id);
      const room = rooms.get(sess.roomCode);
      const player = room?.players.get(sess.playerId);
      if (!room || !player) return;

      player.connected = false;
      player.socketId = null;
      nsp.to(room.roomCode).emit("crease:room_updated", { room: toPublic(room) });

      player.disconnectTimer = setTimeout(() => {
        removePlayer(room, player.playerId);
      }, FOLD_WAR_RECONNECT_MS);
    });
  });

  return {
    getStats() {
      return { rooms: rooms.size };
    },
  };
}
