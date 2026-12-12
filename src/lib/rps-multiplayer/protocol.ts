import { z } from "zod";
import {
  nicknameSchema,
  normalizeRoomCode,
  roomCodeSchema,
  sanitizeNickname,
  sessionTokenSchema,
} from "../multiplayer/protocol";

export { sanitizeNickname, normalizeRoomCode };

export const RPS_CHOICES = ["rock", "paper", "scissors"] as const;
export type RpsChoice = (typeof RPS_CHOICES)[number];

export const RPS_FORMATS = ["bo3", "bo5"] as const;
export type RpsMatchFormat = (typeof RPS_FORMATS)[number];

export const RPS_MAX_PLAYERS = 2;
export const RPS_COUNTDOWN_SECONDS = 3;
export const RPS_MAX_ROUNDS_SAFEGUARD = 25;

export function getTargetWins(format: RpsMatchFormat): number {
  return format === "bo5" ? 3 : 2;
}

export function getFormatLabel(format: RpsMatchFormat): string {
  return format === "bo5" ? "Best of 5" : "Best of 3";
}

// ---------------------------------------------------------------------------
// ZOD SCHEMAS FOR STRICT SERVER-SIDE INPUT VALIDATION
// ---------------------------------------------------------------------------
export const rpsChoiceSchema = z.enum(RPS_CHOICES);
export const rpsFormatSchema = z.enum(RPS_FORMATS);

export const rpsPlayerRegisterSchema = z.object({
  nickname: nicknameSchema.optional(),
  sessionToken: sessionTokenSchema.optional(),
});

export const rpsPlayerReconnectSchema = z.object({
  sessionToken: sessionTokenSchema,
  roomCode: roomCodeSchema.optional(),
});

export const rpsRoomCreateSchema = z.object({
  nickname: nicknameSchema,
  format: rpsFormatSchema.optional(),
});

export const rpsRoomJoinSchema = z.object({
  roomCode: roomCodeSchema,
  nickname: nicknameSchema,
});

export const rpsRoomReadySchema = z.object({
  ready: z.boolean(),
});

export const rpsRoomUpdateFormatSchema = z.object({
  format: rpsFormatSchema,
});

export const rpsMatchFindSchema = z.object({
  nickname: nicknameSchema,
});

export const rpsSubmitChoiceSchema = z
  .object({
    roundNumber: z.number().int().min(1).max(RPS_MAX_ROUNDS_SAFEGUARD + 5),
    choice: rpsChoiceSchema,
  })
  .strict(); // Rejects any forged extra fields such as playerId or score!

// ---------------------------------------------------------------------------
// PUBLIC SHARED STATE TYPES (NEVER CONTAIN HIDDEN CHOICES OR SESSION TOKENS)
// ---------------------------------------------------------------------------
export type RpsRoomStatus =
  | "waiting"
  | "countdown"
  | "choosing"
  | "round_result"
  | "paused_disconnect"
  | "completed";

export interface RpsPublicPlayer {
  playerId: string;
  nickname: string;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
  wins: number;
  /** True once player locked in their choice for the active round (choice itself stays hidden!) */
  hasSubmittedChoice: boolean;
  joinedAt: number;
}

export interface RpsRoundHistoryEntry {
  roundNumber: number;
  choices: Record<string, RpsChoice>;
  winnerId: string | null;
  winnerNickname: string | null;
  isDraw: boolean;
  summary: string;
  completedAt: number;
}

export interface RpsRematchState {
  requestedBy: string | null;
  acceptedBy: string[];
  declinedBy: string | null;
}

export interface RpsPublicRoomState {
  roomCode: string;
  mode: "private" | "matchmaking";
  status: RpsRoomStatus;
  hostPlayerId: string;
  format: RpsMatchFormat;
  targetWins: number;
  currentRound: number;
  drawCount: number;
  players: RpsPublicPlayer[];
  roundHistory: RpsRoundHistoryEntry[];
  winnerId: string | null;
  winnerNickname: string | null;
  completionReason: "wins" | "abandonment" | "draw_limit" | null;
  rematch: RpsRematchState;
  createdAt: number;
  updatedAt: number;
}

export interface RpsOnlineStats {
  connectedPlayers: number;
  searchingPlayers: number;
  activeRooms: number;
}

// ---------------------------------------------------------------------------
// TYPED SOCKET.IO EVENT MAPS (SECTION 13)
// ---------------------------------------------------------------------------
export interface RpsClientToServerEvents {
  "player:register": (
    payload: z.input<typeof rpsPlayerRegisterSchema>
  ) => void;
  "player:reconnect": (
    payload: z.input<typeof rpsPlayerReconnectSchema>
  ) => void;
  "room:create": (payload: z.input<typeof rpsRoomCreateSchema>) => void;
  "room:join": (payload: z.input<typeof rpsRoomJoinSchema>) => void;
  "room:leave": () => void;
  "room:ready": (payload: z.input<typeof rpsRoomReadySchema>) => void;
  "room:update-format": (
    payload: z.input<typeof rpsRoomUpdateFormatSchema>
  ) => void;
  "match:find": (payload: z.input<typeof rpsMatchFindSchema>) => void;
  "match:cancel-search": () => void;
  "match:start": () => void;
  "match:submit-choice": (
    payload: z.input<typeof rpsSubmitChoiceSchema>
  ) => void;
  "match:rematch-request": () => void;
  "match:rematch-accept": () => void;
  "match:rematch-decline": () => void;
}

export interface RpsServerToClientEvents {
  "player:registered": (payload: {
    playerId: string;
    sessionToken: string;
    nickname: string;
    activeRoomCode: string | null;
    mySubmittedChoice?: RpsChoice | null;
  }) => void;
  "server:stats": (payload: RpsOnlineStats) => void;
  "room:created": (payload: { room: RpsPublicRoomState }) => void;
  "room:joined": (payload: {
    room: RpsPublicRoomState;
    playerId: string;
  }) => void;
  "room:updated": (payload: { room: RpsPublicRoomState }) => void;
  "room:error": (payload: { code: string; message: string }) => void;
  "match:searching": (payload: { queuedCount: number }) => void;
  "match:found": (payload: { room: RpsPublicRoomState }) => void;
  "match:cancelled": () => void;
  "match:countdown": (payload: {
    roomCode: string;
    roundNumber: number;
    secondsLeft: number;
  }) => void;
  "match:started": (payload: { room: RpsPublicRoomState }) => void;
  "match:choice-accepted": (payload: {
    roomCode: string;
    roundNumber: number;
    choice: RpsChoice;
  }) => void;
  "match:opponent-submitted": (payload: {
    roomCode: string;
    roundNumber: number;
    playerId: string;
  }) => void;
  "match:round-result": (payload: {
    roomCode: string;
    round: RpsRoundHistoryEntry;
    room: RpsPublicRoomState;
  }) => void;
  "match:score-updated": (payload: {
    roomCode: string;
    scores: Record<string, number>;
    drawCount: number;
    currentRound: number;
  }) => void;
  "match:completed": (payload: {
    roomCode: string;
    winnerId: string | null;
    winnerNickname: string | null;
    reason: "wins" | "abandonment" | "draw_limit";
    room: RpsPublicRoomState;
  }) => void;
  "match:rematch-requested": (payload: {
    roomCode: string;
    requestedBy: string;
    requesterNickname: string;
    rematch: RpsRematchState;
  }) => void;
  "match:rematch-updated": (payload: {
    roomCode: string;
    rematch: RpsRematchState;
    status: "pending" | "accepted" | "declined";
    room: RpsPublicRoomState;
  }) => void;
  "player:disconnected": (payload: {
    roomCode: string;
    playerId: string;
    nickname: string;
    gracePeriodMs: number;
  }) => void;
  "player:reconnected": (payload: {
    roomCode: string;
    playerId: string;
    nickname: string;
  }) => void;
  "match:error": (payload: { code: string; message: string }) => void;
}
