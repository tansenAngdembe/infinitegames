import { z } from "zod";
import { BIRD_IDS, type BirdId } from "./birds";
import {
  FLAPPY_GAME_MODES,
  type CountryEnvironmentId,
  type FlappyGameMode,
  type FlappyLevelId,
} from "./gameConfig";
import type { SharedObstacle } from "./physics";

export const MAX_ROOM_PLAYERS = 4;
export const MIN_ROOM_PLAYERS = 2;
export const ROOM_CODE_LENGTH = 6;
export const COUNTDOWN_SECONDS = 3;

/**
 * Strips Unicode control characters & collapses repeated whitespace while
 * allowing international letters, numbers, spaces, hyphens, and underscores.
 */
export function sanitizeNickname(raw: string): string {
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned;
}

export function normalizeRoomCode(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

export const birdIdSchema = z.enum(BIRD_IDS);

export const levelIdSchema = z
  .number()
  .int()
  .min(1)
  .max(5)
  .transform((v) => v as FlappyLevelId);

export const gameModeSchema = z.enum(
  FLAPPY_GAME_MODES as [FlappyGameMode, ...FlappyGameMode[]]
);

export const nicknameSchema = z
  .string()
  .transform((val) => sanitizeNickname(val))
  .refine((val) => val.length >= 2, {
    message: "Nickname must be at least 2 characters.",
  })
  .refine((val) => val.length <= 16, {
    message: "Nickname must be 16 characters or fewer.",
  });

export const roomCodeSchema = z
  .string()
  .transform((val) => normalizeRoomCode(val))
  .refine((val) => /^[A-Z0-9]{6}$/.test(val), {
    message: "Room code must be 6 letters or numbers.",
  });

export const sessionTokenSchema = z
  .string()
  .min(16)
  .max(128)
  .regex(/^[a-fA-F0-9_-]+$/);

// ---------------------------------------------------------------------------
// ZOD SCHEMAS FOR ALL CLIENT-TO-SERVER PAYLOADS
// ---------------------------------------------------------------------------
export const playerInitializeSchema = z.object({
  nickname: nicknameSchema.optional(),
  birdId: birdIdSchema.optional(),
  sessionToken: sessionTokenSchema.optional(),
});

export const playerUpdateProfileSchema = z.object({
  nickname: nicknameSchema.optional(),
  birdId: birdIdSchema.optional(),
});

export const roomCreateSchema = z.object({
  nickname: nicknameSchema,
  birdId: birdIdSchema,
  level: levelIdSchema.optional(),
  gameMode: gameModeSchema.optional(),
});

export const roomUpdateSettingsSchema = z.object({
  level: levelIdSchema.optional(),
  gameMode: gameModeSchema.optional(),
});

export const roomJoinSchema = z.object({
  roomCode: roomCodeSchema,
  nickname: nicknameSchema,
  birdId: birdIdSchema,
});

export const roomReadySchema = z.object({
  ready: z.boolean(),
});

export const matchmakingJoinSchema = z.object({
  nickname: nicknameSchema,
  birdId: birdIdSchema,
  level: levelIdSchema.optional(),
  gameMode: gameModeSchema.optional(),
});

export const gameFlapSchema = z.object({
  seq: z.number().int().nonnegative().max(1_000_000),
  clientTime: z.number().finite().optional(),
});

export const playerReconnectSchema = z.object({
  sessionToken: sessionTokenSchema,
  roomCode: roomCodeSchema.optional(),
});

// ---------------------------------------------------------------------------
// PUBLIC SHARED STATE TYPES (NEVER CONTAIN PRIVATE SESSION TOKENS!)
// ---------------------------------------------------------------------------
export type RoomStatus = "waiting" | "countdown" | "playing" | "finished";

export interface PublicPlayerSlot {
  playerId: string;
  nickname: string;
  birdId: BirdId;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
  joinedAt: number;
}

export interface BirdSelectionInfo {
  playerId: string;
  nickname: string;
  connected: boolean;
}

export interface PublicRoomState {
  roomCode: string;
  mode: "private" | "matchmaking";
  status: RoomStatus;
  hostPlayerId: string;
  /** Authoritative room level (1..5), selected by host before match */
  level: FlappyLevelId;
  /** Authoritative room mode ("classic" | "fire"), selected by host before match */
  gameMode: FlappyGameMode;
  /** Server-chosen random country environment shared by all players in this match */
  environmentId: CountryEnvironmentId;
  players: PublicPlayerSlot[];
  /** Authoritative per-room unique mapping of birdId -> owner info */
  birdSelections: Partial<Record<BirdId, BirdSelectionInfo>>;
  maxPlayers: number;
  minPlayers: number;
  createdAt: number;
  matchId: string | null;
}

export interface MatchPlayerSnapshot {
  playerId: string;
  nickname: string;
  birdId: BirdId;
  y: number;
  vy: number;
  score: number;
  lives: number;
  maxLives: number;
  invulnerable: boolean;
  alive: boolean;
  eliminatedAt: number | null;
  connected: boolean;
  rank: number;
  lastFlapSeq: number;
}

export interface GameStateSnapshot {
  matchId: string;
  roomCode: string;
  level: FlappyLevelId;
  gameMode: FlappyGameMode;
  environmentId: CountryEnvironmentId;
  serverTime: number;
  elapsedSeconds: number;
  players: MatchPlayerSnapshot[];
  obstacles: SharedObstacle[];
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  nickname: string;
  birdId: BirdId;
  score: number;
  lives: number;
  maxLives: number;
  alive: boolean;
  connected: boolean;
  eliminatedAt: number | null;
  isWinner: boolean;
  isTie: boolean;
}

export interface MatchFinishedPayload {
  matchId: string;
  roomCode: string;
  level: FlappyLevelId;
  gameMode: FlappyGameMode;
  environmentId: CountryEnvironmentId;
  finishedAt: number;
  isDraw: boolean;
  winnerIds: string[];
  leaderboard: LeaderboardEntry[];
}

// ---------------------------------------------------------------------------
// TYPED SOCKET.IO EVENT MAPS
// ---------------------------------------------------------------------------
export interface ClientToServerEvents {
  "player:initialize": (payload: z.input<typeof playerInitializeSchema>) => void;
  "player:update-profile": (
    payload: z.input<typeof playerUpdateProfileSchema>
  ) => void;
  "room:create": (payload: z.input<typeof roomCreateSchema>) => void;
  "room:update-settings": (
    payload: z.input<typeof roomUpdateSettingsSchema>
  ) => void;
  "room:join": (payload: z.input<typeof roomJoinSchema>) => void;
  "room:leave": () => void;
  "room:ready": (payload: z.input<typeof roomReadySchema>) => void;
  "room:start": () => void;
  "matchmaking:join": (payload: z.input<typeof matchmakingJoinSchema>) => void;
  "matchmaking:cancel": () => void;
  "game:flap": (payload: z.input<typeof gameFlapSchema>) => void;
  "game:request-state": () => void;
  "player:reconnect": (payload: z.input<typeof playerReconnectSchema>) => void;
  "match:rematch": () => void;
}

export interface ServerToClientEvents {
  "player:initialized": (payload: {
    playerId: string;
    sessionToken: string;
    nickname: string;
    birdId: BirdId;
    activeRoomCode: string | null;
  }) => void;
  "player:profile-updated": (payload: {
    playerId: string;
    nickname: string;
    birdId: BirdId;
  }) => void;
  "room:created": (payload: { room: PublicRoomState }) => void;
  "room:updated": (payload: { room: PublicRoomState }) => void;
  "room:player-joined": (payload: {
    roomCode: string;
    player: PublicPlayerSlot;
    room: PublicRoomState;
    reassignedFromBirdId?: BirdId;
  }) => void;
  "room:player-left": (payload: {
    roomCode: string;
    playerId: string;
    nickname: string;
    room: PublicRoomState | null;
  }) => void;
  "room:error": (payload: { code: string; message: string }) => void;
  "matchmaking:searching": (payload: {
    queuedCount: number;
    maxPlayers: number;
    waitMs: number;
  }) => void;
  "matchmaking:player-found": (payload: {
    queuedCount: number;
    maxPlayers: number;
  }) => void;
  "matchmaking:matched": (payload: { room: PublicRoomState }) => void;
  "game:countdown": (payload: {
    roomCode: string;
    matchId: string;
    secondsLeft: number;
  }) => void;
  "game:started": (payload: {
    roomCode: string;
    matchId: string;
    seed: number;
    startedAt: number;
    initialState: GameStateSnapshot;
  }) => void;
  "game:state": (payload: GameStateSnapshot) => void;
  "game:player-scored": (payload: {
    matchId: string;
    playerId: string;
    score: number;
  }) => void;
  "game:player-hit": (payload: {
    roomCode: string;
    matchId: string;
    playerId: string;
    nickname: string;
    livesRemaining: number;
    maxLives: number;
    recoveryMs: number;
  }) => void;
  "game:player-eliminated": (payload: {
    matchId: string;
    playerId: string;
    nickname: string;
    finalScore: number;
    rank: number;
    reason: "collision" | "disconnect_timeout";
  }) => void;
  "game:player-disconnected": (payload: {
    roomCode: string;
    playerId: string;
    nickname: string;
    gracePeriodMs: number;
  }) => void;
  "game:player-reconnected": (payload: {
    roomCode: string;
    playerId: string;
    nickname: string;
  }) => void;
  "match:finished": (payload: MatchFinishedPayload) => void;
  "match:leaderboard": (payload: {
    matchId: string;
    leaderboard: LeaderboardEntry[];
  }) => void;
  "match:error": (payload: { code: string; message: string }) => void;
}
