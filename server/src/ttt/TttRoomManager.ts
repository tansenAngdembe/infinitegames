import crypto from "node:crypto";
import {
  getTttTargetWins,
  TTT_MAX_PLAYERS,
  type TttBoardSize,
  type TttCell,
  type TttMatchFormat,
  type TttPublicPlayer,
  type TttPublicRoomState,
  type TttRematchState,
  type TttRoomStatus,
  type TttRoundHistoryEntry,
  type TttSymbol,
} from "../../../src/lib/ttt-multiplayer/protocol";
import type { TttPlayerSession } from "./TttPlayerSessionManager";

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

export interface TttRoomMember {
  playerId: string;
  nickname: string;
  symbol: TttSymbol;
  isReady: boolean;
  connected: boolean;
  wins: number;
  joinedAt: number;
}

export interface TttRoomRecord {
  roomCode: string;
  mode: "private" | "matchmaking";
  status: TttRoomStatus;
  statusBeforePause: TttRoomStatus | null;
  hostPlayerId: string;
  boardSize: TttBoardSize;
  format: TttMatchFormat;
  currentRound: number;
  roundId: string | null;
  board: TttCell[];
  currentTurnSymbol: TttSymbol;
  moveSeq: number;
  lastMoveIndex: number | null;
  winningCells: number[];
  drawCount: number;
  members: Map<string, TttRoomMember>;
  roundHistory: TttRoundHistoryEntry[];
  winnerId: string | null;
  winnerNickname: string | null;
  completionReason: "wins" | "draw" | "abandonment" | "draw_limit" | null;
  rematch: TttRematchState;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
}

export class TttRoomManager {
  private rooms = new Map<string, TttRoomRecord>();

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 30; attempt++) {
      const bytes = crypto.randomBytes(CODE_LENGTH);
      let code = "";
      for (let i = 0; i < CODE_LENGTH; i++) {
        code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString("hex").toUpperCase();
  }

  createRoom(
    host: TttPlayerSession,
    mode: "private" | "matchmaking" = "private",
    options?: { boardSize?: TttBoardSize; format?: TttMatchFormat }
  ): TttRoomRecord {
    const code = this.generateUniqueCode();
    const now = Date.now();
    const boardSize: TttBoardSize = options?.boardSize ?? 3;
    const format: TttMatchFormat = options?.format ?? "bo3";
    const members = new Map<string, TttRoomMember>();

    members.set(host.playerId, {
      playerId: host.playerId,
      nickname: host.nickname,
      symbol: "X",
      isReady: true,
      connected: host.connected,
      wins: 0,
      joinedAt: now,
    });

    const room: TttRoomRecord = {
      roomCode: code,
      mode,
      status: "waiting",
      statusBeforePause: null,
      hostPlayerId: host.playerId,
      boardSize,
      format,
      currentRound: 0,
      roundId: null,
      board: Array<TttCell>(boardSize * boardSize).fill(null),
      currentTurnSymbol: "X",
      moveSeq: 0,
      lastMoveIndex: null,
      winningCells: [],
      drawCount: 0,
      members,
      roundHistory: [],
      winnerId: null,
      winnerNickname: null,
      completionReason: null,
      rematch: { requestedBy: null, acceptedBy: [], declinedBy: null },
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    };

    this.rooms.set(code, room);
    host.roomCode = code;
    return room;
  }

  getRoom(roomCode: string): TttRoomRecord | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  joinRoom(
    roomCode: string,
    session: TttPlayerSession
  ):
    | { ok: true; room: TttRoomRecord; member: TttRoomMember }
    | { ok: false; code: string; message: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return {
        ok: false,
        code: "ROOM_NOT_FOUND",
        message: "Room not found or has expired.",
      };
    }

    if (room.members.has(session.playerId)) {
      return {
        ok: false,
        code: "ALREADY_IN_ROOM",
        message: "You are already in this room.",
      };
    }

    if (room.status !== "waiting") {
      return {
        ok: false,
        code: "MATCH_ALREADY_STARTED",
        message: "Match has already started in this room.",
      };
    }

    if (room.members.size >= TTT_MAX_PLAYERS) {
      return {
        ok: false,
        code: "ROOM_FULL",
        message: "This room is already full (2/2 players).",
      };
    }

    const usedX = Array.from(room.members.values()).some(
      (m) => m.symbol === "X"
    );
    const member: TttRoomMember = {
      playerId: session.playerId,
      nickname: session.nickname,
      symbol: usedX ? "O" : "X",
      isReady: room.mode === "matchmaking",
      connected: session.connected,
      wins: 0,
      joinedAt: Date.now(),
    };

    room.members.set(session.playerId, member);
    room.updatedAt = Date.now();
    session.roomCode = room.roomCode;
    return { ok: true, room, member };
  }

  leaveRoom(
    roomCode: string,
    playerId: string
  ): {
    room: TttRoomRecord | null;
    removedMember: TttRoomMember | null;
    hostChanged: boolean;
  } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) return { room: null, removedMember: null, hostChanged: false };

    const removed = room.members.get(playerId) ?? null;
    if (!removed) return { room, removedMember: null, hostChanged: false };

    room.members.delete(playerId);
    room.updatedAt = Date.now();

    if (room.members.size === 0) {
      this.rooms.delete(room.roomCode);
      return { room: null, removedMember: removed, hostChanged: false };
    }

    let hostChanged = false;
    if (room.hostPlayerId === playerId) {
      const nextHost =
        Array.from(room.members.values()).find((m) => m.connected) ??
        Array.from(room.members.values())[0];
      if (nextHost) {
        room.hostPlayerId = nextHost.playerId;
        nextHost.isReady = true;
        if (room.status === "waiting") {
          nextHost.symbol = "X";
        }
        hostChanged = true;
      }
    }

    return { room, removedMember: removed, hostChanged };
  }

  setReady(
    roomCode: string,
    playerId: string,
    ready: boolean
  ): TttRoomRecord | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room || room.status !== "waiting") return null;
    const member = room.members.get(playerId);
    if (!member) return null;
    member.isReady = ready;
    room.updatedAt = Date.now();
    return room;
  }

  updateSettings(
    roomCode: string,
    playerId: string,
    patch: { boardSize?: TttBoardSize; format?: TttMatchFormat }
  ):
    | { ok: true; room: TttRoomRecord }
    | { ok: false; code: string; message: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return { ok: false, code: "ROOM_NOT_FOUND", message: "Room not found." };
    }
    if (room.hostPlayerId !== playerId) {
      return {
        ok: false,
        code: "NOT_HOST",
        message: "Only the room host can change board size or match format.",
      };
    }
    if (room.status !== "waiting" && room.status !== "completed") {
      return {
        ok: false,
        code: "SETTINGS_LOCKED",
        message: "Settings are locked while a match is in progress.",
      };
    }

    if (patch.boardSize !== undefined) {
      room.boardSize = patch.boardSize;
      if (room.status === "waiting") {
        room.board = Array<TttCell>(patch.boardSize * patch.boardSize).fill(
          null
        );
      }
    }
    if (patch.format !== undefined) {
      room.format = patch.format;
    }
    room.updatedAt = Date.now();
    return { ok: true, room };
  }

  swapPlayerSymbols(room: TttRoomRecord): void {
    for (const member of room.members.values()) {
      member.symbol = member.symbol === "X" ? "O" : "X";
    }
  }

  getPlayerBySymbol(
    room: TttRoomRecord,
    symbol: TttSymbol
  ): TttRoomMember | undefined {
    return Array.from(room.members.values()).find((m) => m.symbol === symbol);
  }

  toPublicState(room: TttRoomRecord): TttPublicRoomState {
    const players: TttPublicPlayer[] = Array.from(room.members.values())
      .sort((a, b) => (a.symbol === "X" ? -1 : b.symbol === "X" ? 1 : a.joinedAt - b.joinedAt))
      .map((m) => ({
        playerId: m.playerId,
        nickname: m.nickname,
        symbol: m.symbol,
        isHost: m.playerId === room.hostPlayerId,
        isReady: m.isReady,
        connected: m.connected,
        wins: m.wins,
        joinedAt: m.joinedAt,
      }));

    const turnPlayer = this.getPlayerBySymbol(room, room.currentTurnSymbol);

    return {
      roomCode: room.roomCode,
      mode: room.mode,
      status: room.status,
      hostPlayerId: room.hostPlayerId,
      boardSize: room.boardSize,
      format: room.format,
      targetWins: getTttTargetWins(room.format),
      currentRound: room.currentRound,
      roundId: room.roundId,
      board: [...room.board],
      currentTurnSymbol: room.currentTurnSymbol,
      currentTurnPlayerId:
        room.status === "playing" ? turnPlayer?.playerId ?? null : null,
      moveSeq: room.moveSeq,
      lastMoveIndex: room.lastMoveIndex,
      winningCells: [...room.winningCells],
      drawCount: room.drawCount,
      players,
      roundHistory: room.roundHistory,
      winnerId: room.winnerId,
      winnerNickname: room.winnerNickname,
      completionReason: room.completionReason,
      rematch: {
        requestedBy: room.rematch.requestedBy,
        acceptedBy: [...room.rematch.acceptedBy],
        declinedBy: room.rematch.declinedBy,
      },
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
    };
  }

  expireStaleRooms(idleTtlMs: number, completedTtlMs: number): TttRoomRecord[] {
    const now = Date.now();
    const expired: TttRoomRecord[] = [];
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = Array.from(room.members.values()).some(
        (m) => m.connected
      );
      const isIdle =
        room.status === "waiting" &&
        (now - room.updatedAt > idleTtlMs ||
          (!anyConnected && now - room.updatedAt > 60_000));
      const isFinished =
        room.status === "completed" &&
        room.completedAt !== null &&
        now - room.completedAt > completedTtlMs;

      if (isIdle || isFinished) {
        this.rooms.delete(code);
        expired.push(room);
      }
    }
    return expired;
  }

  getRoomCount(): number {
    return this.rooms.size;
  }
}
