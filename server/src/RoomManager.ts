import crypto from "node:crypto";
import {
  BIRD_IDS,
  BIRDS_BY_ID,
  type BirdId,
} from "../../src/lib/multiplayer/birds";
import {
  pickRandomEnvironment,
  type CountryEnvironmentId,
  type FlappyGameMode,
  type FlappyLevelId,
} from "../../src/lib/multiplayer/gameConfig";
import {
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS,
  ROOM_CODE_LENGTH,
  type BirdSelectionInfo,
  type PublicPlayerSlot,
  type PublicRoomState,
  type RoomStatus,
} from "../../src/lib/multiplayer/protocol";
import type { PlayerSession } from "./PlayerSessionManager";

// Excludes visually ambiguous characters (0, O, 1, I, L)
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export interface RoomMember {
  playerId: string;
  nickname: string;
  birdId: BirdId;
  isReady: boolean;
  connected: boolean;
  joinedAt: number;
}

export interface RoomRecord {
  roomCode: string;
  mode: "private" | "matchmaking";
  status: RoomStatus;
  hostPlayerId: string;
  level: FlappyLevelId;
  gameMode: FlappyGameMode;
  environmentId: CountryEnvironmentId;
  members: Map<string, RoomMember>;
  /** Authoritative unique bird ownership inside this room: birdId -> playerId */
  birdOwners: Map<BirdId, string>;
  createdAt: number;
  updatedAt: number;
  finishedAt: number | null;
  matchId: string | null;
}

export class RoomManager {
  private rooms = new Map<string, RoomRecord>();
  private lastCreatedEnvironmentId: CountryEnvironmentId | null = null;

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 30; attempt++) {
      const bytes = crypto.randomBytes(ROOM_CODE_LENGTH);
      let code = "";
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString("hex").toUpperCase();
  }

  /**
   * Finds the first bird not owned by any other player in the room.
   */
  private findFirstAvailableBird(
    room: RoomRecord,
    forPlayerId?: string
  ): BirdId | null {
    for (const candidate of BIRD_IDS) {
      const owner = room.birdOwners.get(candidate);
      if (!owner || owner === forPlayerId) {
        return candidate;
      }
    }
    return null;
  }

  /**
   * Atomically assigns a bird to a member, releasing any previous bird held
   * by that member. Fails cleanly if another player already owns the bird.
   */
  private assignBirdAtomic(
    room: RoomRecord,
    playerId: string,
    requestedBird: BirdId
  ): { ok: true; birdId: BirdId } | { ok: false; ownerNickname: string } {
    const existingOwner = room.birdOwners.get(requestedBird);
    if (existingOwner && existingOwner !== playerId) {
      const ownerMember = room.members.get(existingOwner);
      return {
        ok: false,
        ownerNickname: ownerMember?.nickname ?? "another player",
      };
    }

    // Release previous bird held by this player in this room
    for (const [bid, ownerId] of room.birdOwners.entries()) {
      if (ownerId === playerId && bid !== requestedBird) {
        room.birdOwners.delete(bid);
      }
    }

    room.birdOwners.set(requestedBird, playerId);
    const member = room.members.get(playerId);
    if (member) {
      member.birdId = requestedBird;
    }
    return { ok: true, birdId: requestedBird };
  }

  private releasePlayerBird(room: RoomRecord, playerId: string): void {
    for (const [bid, ownerId] of room.birdOwners.entries()) {
      if (ownerId === playerId) {
        room.birdOwners.delete(bid);
      }
    }
  }

  createRoom(
    host: PlayerSession,
    mode: "private" | "matchmaking" = "private",
    options?: {
      level?: FlappyLevelId;
      gameMode?: FlappyGameMode;
    }
  ): RoomRecord {
    const code = this.generateUniqueCode();
    const now = Date.now();
    const members = new Map<string, RoomMember>();
    const birdOwners = new Map<BirdId, string>();

    members.set(host.playerId, {
      playerId: host.playerId,
      nickname: host.nickname,
      birdId: host.birdId,
      isReady: mode === "matchmaking",
      connected: host.connected,
      joinedAt: now,
    });
    birdOwners.set(host.birdId, host.playerId);

    const environmentId = pickRandomEnvironment(this.lastCreatedEnvironmentId);
    this.lastCreatedEnvironmentId = environmentId;

    const room: RoomRecord = {
      roomCode: code,
      mode,
      status: "waiting",
      hostPlayerId: host.playerId,
      level: options?.level ?? 1,
      gameMode: options?.gameMode ?? "classic",
      environmentId,
      members,
      birdOwners,
      createdAt: now,
      updatedAt: now,
      finishedAt: null,
      matchId: null,
    };

    this.rooms.set(code, room);
    host.roomCode = code;
    return room;
  }

  /**
   * Host-only settings update (Level 1..5, Classic/Fire mode).
   * Strictly blocked once countdown or gameplay has started.
   */
  updateRoomSettings(
    roomCode: string,
    playerId: string,
    patch: { level?: FlappyLevelId; gameMode?: FlappyGameMode }
  ):
    | { ok: true; room: RoomRecord }
    | { ok: false; code: string; message: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return {
        ok: false,
        code: "ROOM_NOT_FOUND",
        message: "Room not found.",
      };
    }
    if (room.hostPlayerId !== playerId) {
      return {
        ok: false,
        code: "NOT_HOST",
        message: "Only the room host can change level or game mode.",
      };
    }
    if (room.status !== "waiting") {
      return {
        ok: false,
        code: "SETTINGS_LOCKED",
        message: "Level and game mode are locked while a match is in progress.",
      };
    }
    if (patch.level !== undefined) {
      room.level = patch.level;
    }
    if (patch.gameMode !== undefined) {
      room.gameMode = patch.gameMode;
    }
    room.updatedAt = Date.now();
    return { ok: true, room };
  }

  getRoom(roomCode: string): RoomRecord | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  joinRoom(
    roomCode: string,
    session: PlayerSession
  ):
    | {
        ok: true;
        room: RoomRecord;
        member: RoomMember;
        reassignedFromBirdId?: BirdId;
      }
    | { ok: false; code: string; message: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return {
        ok: false,
        code: "ROOM_NOT_FOUND",
        message: "Room not found or has expired.",
      };
    }

    // Re-sync if already a member (restore reserved bird cleanly without duplicates)
    const existing = room.members.get(session.playerId);
    if (existing) {
      existing.connected = true;
      if (room.status === "waiting") {
        existing.nickname = session.nickname;
        // Attempt requested bird if different, otherwise keep their reserved bird
        if (session.birdId !== existing.birdId) {
          const swap = this.assignBirdAtomic(
            room,
            session.playerId,
            session.birdId
          );
          if (swap.ok) {
            session.birdId = swap.birdId;
          } else {
            // Keep their previously reserved bird so session matches room truth
            session.birdId = existing.birdId;
          }
        }
      } else {
        session.birdId = existing.birdId;
      }
      session.roomCode = room.roomCode;
      room.updatedAt = Date.now();
      return { ok: true, room, member: existing };
    }

    if (room.status !== "waiting") {
      return {
        ok: false,
        code: "ROOM_IN_PROGRESS",
        message: "This match is already in progress or finished.",
      };
    }

    if (room.members.size >= MAX_ROOM_PLAYERS) {
      return {
        ok: false,
        code: "ROOM_FULL",
        message: `This room already has the maximum of ${MAX_ROOM_PLAYERS} players.`,
      };
    }

    // Enforce unique bird on join: use preferred bird if free, otherwise assign first free bird
    let assignedBird = session.birdId;
    let reassignedFromBirdId: BirdId | undefined;
    const owner = room.birdOwners.get(assignedBird);
    if (owner && owner !== session.playerId) {
      const fallback = this.findFirstAvailableBird(room, session.playerId);
      if (!fallback) {
        return {
          ok: false,
          code: "NO_BIRDS_AVAILABLE",
          message: "No birds are currently available in this room.",
        };
      }
      reassignedFromBirdId = assignedBird;
      assignedBird = fallback;
    }

    const member: RoomMember = {
      playerId: session.playerId,
      nickname: session.nickname,
      birdId: assignedBird,
      isReady: false,
      connected: session.connected,
      joinedAt: Date.now(),
    };

    room.members.set(session.playerId, member);
    room.birdOwners.set(assignedBird, session.playerId);
    room.updatedAt = Date.now();
    session.birdId = assignedBird;
    session.roomCode = room.roomCode;

    return { ok: true, room, member, reassignedFromBirdId };
  }

  leaveRoom(
    roomCode: string,
    playerId: string
  ): {
    room: RoomRecord | null;
    removedMember: RoomMember | null;
    hostChanged: boolean;
  } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return { room: null, removedMember: null, hostChanged: false };
    }

    const removedMember = room.members.get(playerId) ?? null;
    if (!removedMember) {
      return { room, removedMember: null, hostChanged: false };
    }

    // Release the player's bird immediately so others can pick it
    this.releasePlayerBird(room, playerId);
    room.members.delete(playerId);
    room.updatedAt = Date.now();

    if (room.members.size === 0) {
      this.rooms.delete(room.roomCode);
      return { room: null, removedMember, hostChanged: false };
    }

    let hostChanged = false;
    if (room.hostPlayerId === playerId) {
      hostChanged = this.transferHost(room);
    }

    return { room, removedMember, hostChanged };
  }

  /**
   * Transfers host status to the earliest-joined connected player (or earliest member).
   */
  transferHost(room: RoomRecord): boolean {
    const sorted = Array.from(room.members.values()).sort(
      (a, b) => a.joinedAt - b.joinedAt
    );
    const nextHost = sorted.find((m) => m.connected) ?? sorted[0];
    if (!nextHost || nextHost.playerId === room.hostPlayerId) return false;
    room.hostPlayerId = nextHost.playerId;
    room.updatedAt = Date.now();
    return true;
  }

  setMemberConnection(
    roomCode: string,
    playerId: string,
    connected: boolean
  ): { room: RoomRecord | null; hostChanged: boolean } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) return { room: null, hostChanged: false };
    const member = room.members.get(playerId);
    if (!member) return { room, hostChanged: false };

    // Bird remains reserved in room.birdOwners during temporary disconnect grace window!
    member.connected = connected;
    room.updatedAt = Date.now();

    let hostChanged = false;
    if (
      !connected &&
      room.hostPlayerId === playerId &&
      (room.status === "waiting" || room.status === "finished")
    ) {
      const otherConnected = Array.from(room.members.values()).some(
        (m) => m.playerId !== playerId && m.connected
      );
      if (otherConnected) {
        hostChanged = this.transferHost(room);
      }
    }

    return { room, hostChanged };
  }

  setReady(
    roomCode: string,
    playerId: string,
    ready: boolean
  ): RoomRecord | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room || room.status !== "waiting") return null;
    const member = room.members.get(playerId);
    if (!member) return null;
    member.isReady = ready;
    room.updatedAt = Date.now();
    return room;
  }

  updateMemberProfile(
    roomCode: string,
    playerId: string,
    patch: { nickname?: string; birdId?: BirdId }
  ):
    | { ok: true; room: RoomRecord; birdId: BirdId }
    | { ok: false; code: string; message: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return { ok: false, code: "ROOM_NOT_FOUND", message: "Room not found." };
    }
    if (room.status !== "waiting") {
      return {
        ok: false,
        code: "PROFILE_LOCKED",
        message: "Bird and nickname cannot be changed after the match begins.",
      };
    }
    const member = room.members.get(playerId);
    if (!member) {
      return {
        ok: false,
        code: "NOT_IN_ROOM",
        message: "Player is not in this room.",
      };
    }

    // Atomically validate unique bird selection BEFORE mutating
    if (patch.birdId !== undefined && patch.birdId !== member.birdId) {
      const res = this.assignBirdAtomic(room, playerId, patch.birdId);
      if (!res.ok) {
        const birdName = BIRDS_BY_ID[patch.birdId]?.name ?? patch.birdId;
        return {
          ok: false,
          code: "BIRD_TAKEN",
          message: `${birdName} is already in use by ${res.ownerNickname}. Please choose another bird.`,
        };
      }
    }

    if (patch.nickname !== undefined) {
      member.nickname = patch.nickname;
    }

    room.updatedAt = Date.now();
    return { ok: true, room, birdId: member.birdId };
  }

  /**
   * Verifies every active player in the room has a valid, unique bird before match start.
   */
  validateUniqueBirds(
    room: RoomRecord
  ): { ok: true } | { ok: false; message: string } {
    const seen = new Set<BirdId>();
    for (const member of room.members.values()) {
      if (!BIRD_IDS.includes(member.birdId)) {
        return {
          ok: false,
          message: `${member.nickname} has an invalid bird selection.`,
        };
      }
      if (seen.has(member.birdId)) {
        return {
          ok: false,
          message: "Duplicate bird detected in room. Every player must pick a unique bird.",
        };
      }
      if (room.birdOwners.get(member.birdId) !== member.playerId) {
        return {
          ok: false,
          message: "Bird ownership state out of sync. Please re-select your bird.",
        };
      }
      seen.add(member.birdId);
    }
    return { ok: true };
  }

  resetForRematch(roomCode: string): RoomRecord | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) return null;
    room.status = "waiting";
    room.matchId = null;
    room.finishedAt = null;
    // Assign a fresh random country environment avoiding immediate repetition
    room.environmentId = pickRandomEnvironment(room.environmentId);
    this.lastCreatedEnvironmentId = room.environmentId;
    room.updatedAt = Date.now();

    // Release birds of permanently disconnected players on rematch reset
    for (const [pid, m] of room.members.entries()) {
      if (!m.connected) {
        this.releasePlayerBird(room, pid);
        room.members.delete(pid);
      } else {
        m.isReady = false;
      }
    }

    if (room.members.size === 0) {
      this.rooms.delete(room.roomCode);
      return null;
    }
    if (!room.members.has(room.hostPlayerId)) {
      this.transferHost(room);
    }
    return room;
  }

  deleteRoom(roomCode: string): void {
    this.rooms.delete(roomCode.toUpperCase());
  }

  toPublicState(room: RoomRecord): PublicRoomState {
    const players: PublicPlayerSlot[] = Array.from(room.members.values())
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((m) => ({
        playerId: m.playerId,
        nickname: m.nickname,
        birdId: m.birdId,
        isHost: m.playerId === room.hostPlayerId,
        isReady: m.isReady,
        connected: m.connected,
        joinedAt: m.joinedAt,
      }));

    const birdSelections: Partial<Record<BirdId, BirdSelectionInfo>> = {};
    for (const [birdId, ownerId] of room.birdOwners.entries()) {
      const owner = room.members.get(ownerId);
      if (owner) {
        birdSelections[birdId] = {
          playerId: owner.playerId,
          nickname: owner.nickname,
          connected: owner.connected,
        };
      }
    }

    return {
      roomCode: room.roomCode,
      mode: room.mode,
      status: room.status,
      hostPlayerId: room.hostPlayerId,
      level: room.level,
      gameMode: room.gameMode,
      environmentId: room.environmentId,
      players,
      birdSelections,
      maxPlayers: MAX_ROOM_PLAYERS,
      minPlayers: MIN_ROOM_PLAYERS,
      createdAt: room.createdAt,
      matchId: room.matchId,
    };
  }

  expireStaleRooms(idleTtlMs: number, finishedTtlMs: number): string[] {
    const now = Date.now();
    const expired: string[] = [];

    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = Array.from(room.members.values()).some(
        (m) => m.connected
      );
      const isIdleExpired =
        room.status === "waiting" &&
        (now - room.updatedAt > idleTtlMs ||
          (!anyConnected && now - room.updatedAt > 60_000));
      const isFinishedExpired =
        room.status === "finished" &&
        room.finishedAt !== null &&
        now - room.finishedAt > finishedTtlMs;

      if (isIdleExpired || isFinishedExpired) {
        this.rooms.delete(code);
        expired.push(code);
      }
    }

    return expired;
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  getAllRooms(): RoomRecord[] {
    return Array.from(this.rooms.values());
  }
}
