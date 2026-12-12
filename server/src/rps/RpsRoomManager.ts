import crypto from "node:crypto";
import {
  getTargetWins,
  RPS_MAX_PLAYERS,
  type RpsChoice,
  type RpsMatchFormat,
  type RpsPublicPlayer,
  type RpsPublicRoomState,
  type RpsRematchState,
  type RpsRoomStatus,
  type RpsRoundHistoryEntry,
} from "../../../src/lib/rps-multiplayer/protocol";
import type { RpsPlayerSession } from "./RpsPlayerSessionManager";

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

export interface RpsRoomMember {
  playerId: string;
  nickname: string;
  isReady: boolean;
  connected: boolean;
  wins: number;
  joinedAt: number;
}

export interface RpsRoomRecord {
  roomCode: string;
  mode: "private" | "matchmaking";
  status: RpsRoomStatus;
  /** Status to restore if a paused disconnect reconnects cleanly */
  statusBeforePause: RpsRoomStatus | null;
  hostPlayerId: string;
  format: RpsMatchFormat;
  currentRound: number;
  drawCount: number;
  members: Map<string, RpsRoomMember>;
  /** Strictly server-private hidden choices for the active round (never sent in public state!) */
  currentRoundChoices: Map<string, RpsChoice>;
  roundHistory: RpsRoundHistoryEntry[];
  winnerId: string | null;
  winnerNickname: string | null;
  completionReason: "wins" | "abandonment" | "draw_limit" | null;
  rematch: RpsRematchState;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
}

export class RpsRoomManager {
  private rooms = new Map<string, RpsRoomRecord>();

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
    host: RpsPlayerSession,
    mode: "private" | "matchmaking" = "private",
    format: RpsMatchFormat = "bo3"
  ): RpsRoomRecord {
    const code = this.generateUniqueCode();
    const now = Date.now();
    const members = new Map<string, RpsRoomMember>();

    members.set(host.playerId, {
      playerId: host.playerId,
      nickname: host.nickname,
      isReady: true,
      connected: host.connected,
      wins: 0,
      joinedAt: now,
    });

    const room: RpsRoomRecord = {
      roomCode: code,
      mode,
      status: "waiting",
      statusBeforePause: null,
      hostPlayerId: host.playerId,
      format,
      currentRound: 0,
      drawCount: 0,
      members,
      currentRoundChoices: new Map<string, RpsChoice>(),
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

  getRoom(roomCode: string): RpsRoomRecord | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  joinRoom(
    roomCode: string,
    session: RpsPlayerSession
  ):
    | { ok: true; room: RpsRoomRecord; member: RpsRoomMember }
    | { ok: false; code: string; message: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return {
        ok: false,
        code: "ROOM_NOT_FOUND",
        message: "Room not found or has expired.",
      };
    }

    // Prevent joining the same room twice via duplicate connection
    const existing = room.members.get(session.playerId);
    if (existing) {
      return {
        ok: false,
        code: "ALREADY_IN_ROOM",
        message: "You are already a member of this room.",
      };
    }

    if (room.status !== "waiting") {
      return {
        ok: false,
        code: "MATCH_ALREADY_STARTED",
        message: "Match has already started in this room.",
      };
    }

    if (room.members.size >= RPS_MAX_PLAYERS) {
      return {
        ok: false,
        code: "ROOM_FULL",
        message: "This room is already full (2/2 players).",
      };
    }

    const member: RpsRoomMember = {
      playerId: session.playerId,
      nickname: session.nickname,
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
    room: RpsRoomRecord | null;
    removedMember: RpsRoomMember | null;
    hostChanged: boolean;
  } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) return { room: null, removedMember: null, hostChanged: false };

    const removed = room.members.get(playerId) ?? null;
    if (!removed) return { room, removedMember: null, hostChanged: false };

    room.members.delete(playerId);
    room.currentRoundChoices.delete(playerId);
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
        hostChanged = true;
      }
    }

    return { room, removedMember: removed, hostChanged };
  }

  setReady(
    roomCode: string,
    playerId: string,
    ready: boolean
  ): RpsRoomRecord | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room || room.status !== "waiting") return null;
    const member = room.members.get(playerId);
    if (!member) return null;
    member.isReady = ready;
    room.updatedAt = Date.now();
    return room;
  }

  updateFormat(
    roomCode: string,
    playerId: string,
    format: RpsMatchFormat
  ):
    | { ok: true; room: RpsRoomRecord }
    | { ok: false; code: string; message: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return { ok: false, code: "ROOM_NOT_FOUND", message: "Room not found." };
    }
    if (room.hostPlayerId !== playerId) {
      return {
        ok: false,
        code: "NOT_HOST",
        message: "Only the room host can change the match format.",
      };
    }
    if (room.status !== "waiting" && room.status !== "completed") {
      return {
        ok: false,
        code: "FORMAT_LOCKED",
        message: "Match format cannot be changed while a match is active.",
      };
    }
    room.format = format;
    room.updatedAt = Date.now();
    return { ok: true, room };
  }

  deleteRoom(roomCode: string): void {
    this.rooms.delete(roomCode.toUpperCase());
  }

  /**
   * Produces a strictly sanitized public room snapshot.
   * NEVER leaks `currentRoundChoices` values or private session tokens!
   */
  toPublicState(room: RpsRoomRecord): RpsPublicRoomState {
    const players: RpsPublicPlayer[] = Array.from(room.members.values())
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((m) => ({
        playerId: m.playerId,
        nickname: m.nickname,
        isHost: m.playerId === room.hostPlayerId,
        isReady: m.isReady,
        connected: m.connected,
        wins: m.wins,
        hasSubmittedChoice: room.currentRoundChoices.has(m.playerId),
        joinedAt: m.joinedAt,
      }));

    return {
      roomCode: room.roomCode,
      mode: room.mode,
      status: room.status,
      hostPlayerId: room.hostPlayerId,
      format: room.format,
      targetWins: getTargetWins(room.format),
      currentRound: room.currentRound,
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

  expireStaleRooms(idleTtlMs: number, completedTtlMs: number): RpsRoomRecord[] {
    const now = Date.now();
    const expired: RpsRoomRecord[] = [];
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
