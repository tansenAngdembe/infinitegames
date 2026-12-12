import { z } from "zod";
import {
  nicknameSchema,
  normalizeRoomCode,
  roomCodeSchema,
  sanitizeNickname,
  sessionTokenSchema,
} from "../multiplayer/protocol";

export { sanitizeNickname, normalizeRoomCode };

export const TTT_BOARD_SIZES = [3, 4, 5] as const;
export type TttBoardSize = (typeof TTT_BOARD_SIZES)[number];

export const TTT_FORMATS = ["single", "bo3", "bo5"] as const;
export type TttMatchFormat = (typeof TTT_FORMATS)[number];

export type TttSymbol = "X" | "O";
export type TttCell = TttSymbol | null;

export const TTT_MAX_PLAYERS = 2;
export const TTT_COUNTDOWN_SECONDS = 3;
export const TTT_MAX_ROUNDS_SAFEGUARD = 25;

export function getTttTargetWins(format: TttMatchFormat): number {
  if (format === "single") return 1;
  if (format === "bo5") return 3;
  return 2;
}

export function getTttFormatLabel(format: TttMatchFormat): string {
  if (format === "single") return "Single Round";
  if (format === "bo5") return "Best of 5";
  return "Best of 3";
}

export function getTttBoardLabel(size: TttBoardSize): string {
  if (size === 4) return "4×4 Advanced";
  if (size === 5) return "5×5 Expert";
  return "3×3 Classic";
}

// ---------------------------------------------------------------------------
// ZOD SCHEMAS FOR STRICT SERVER-SIDE INPUT VALIDATION
// ---------------------------------------------------------------------------
export const tttBoardSizeSchema = z
  .number()
  .int()
  .refine((v): v is TttBoardSize => v === 3 || v === 4 || v === 5, {
    message: "Board size must be 3, 4, or 5.",
  });

export const tttFormatSchema = z.enum(TTT_FORMATS);

export const tttPlayerRegisterSchema = z.object({
  nickname: nicknameSchema.optional(),
  sessionToken: sessionTokenSchema.optional(),
});

export const tttPlayerReconnectSchema = z.object({
  sessionToken: sessionTokenSchema,
  roomCode: roomCodeSchema.optional(),
});

export const tttRoomCreateSchema = z.object({
  nickname: nicknameSchema,
  boardSize: tttBoardSizeSchema.optional(),
  format: tttFormatSchema.optional(),
});

export const tttRoomJoinSchema = z.object({
  roomCode: roomCodeSchema,
  nickname: nicknameSchema,
});

export const tttRoomReadySchema = z.object({
  ready: z.boolean(),
});

export const tttRoomUpdateSettingsSchema = z.object({
  boardSize: tttBoardSizeSchema.optional(),
  format: tttFormatSchema.optional(),
});

export const tttMatchFindSchema = z.object({
  nickname: nicknameSchema,
});

/**
 * Strictly validates move payload — `.strict()` rejects forged playerId,
 * forged board arrays, forged scores, or any extra untrusted fields.
 */
export const tttMakeMoveSchema = z
  .object({
    roundId: z.string().min(4).max(64),
    cellIndex: z.number().int().min(0).max(24),
    expectedMoveSeq: z.number().int().min(0).max(100),
  })
  .strict();

// ---------------------------------------------------------------------------
// PUBLIC SHARED STATE TYPES (NEVER CONTAIN PRIVATE SESSION TOKENS!)
// ---------------------------------------------------------------------------
export type TttRoomStatus =
  | "waiting"
  | "countdown"
  | "playing"
  | "round_result"
  | "paused_disconnect"
  | "completed";

export interface TttPublicPlayer {
  playerId: string;
  nickname: string;
  symbol: TttSymbol;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
  wins: number;
  joinedAt: number;
}

export interface TttRoundHistoryEntry {
  roundNumber: number;
  roundId: string;
  winnerId: string | null;
  winnerNickname: string | null;
  winnerSymbol: TttSymbol | null;
  isDraw: boolean;
  winningCells: number[];
  movesPlayed: number;
  completedAt: number;
}

export interface TttRematchState {
  requestedBy: string | null;
  acceptedBy: string[];
  declinedBy: string | null;
}

export interface TttPublicRoomState {
  roomCode: string;
  mode: "private" | "matchmaking";
  status: TttRoomStatus;
  hostPlayerId: string;
  boardSize: TttBoardSize;
  format: TttMatchFormat;
  targetWins: number;
  currentRound: number;
  roundId: string | null;
  board: TttCell[];
  currentTurnSymbol: TttSymbol;
  currentTurnPlayerId: string | null;
  moveSeq: number;
  lastMoveIndex: number | null;
  winningCells: number[];
  drawCount: number;
  players: TttPublicPlayer[];
  roundHistory: TttRoundHistoryEntry[];
  winnerId: string | null;
  winnerNickname: string | null;
  completionReason: "wins" | "draw" | "abandonment" | "draw_limit" | null;
  rematch: TttRematchState;
  createdAt: number;
  updatedAt: number;
}

export interface TttOnlineStats {
  connectedPlayers: number;
  searchingPlayers: number;
  activeRooms: number;
}

// ---------------------------------------------------------------------------
// TYPED SOCKET.IO EVENT MAPS (SECTION 14)
// ---------------------------------------------------------------------------
export interface TttClientToServerEvents {
  "player:register": (
    payload: z.input<typeof tttPlayerRegisterSchema>
  ) => void;
  "player:reconnect": (
    payload: z.input<typeof tttPlayerReconnectSchema>
  ) => void;
  "room:create": (payload: z.input<typeof tttRoomCreateSchema>) => void;
  "room:join": (payload: z.input<typeof tttRoomJoinSchema>) => void;
  "room:leave": () => void;
  "room:ready": (payload: z.input<typeof tttRoomReadySchema>) => void;
  "room:update-settings": (
    payload: z.input<typeof tttRoomUpdateSettingsSchema>
  ) => void;
  "match:find": (payload: z.input<typeof tttMatchFindSchema>) => void;
  "match:cancel-search": () => void;
  "match:start": () => void;
  "match:make-move": (payload: z.input<typeof tttMakeMoveSchema>) => void;
  "match:rematch-request": () => void;
  "match:rematch-accept": () => void;
  "match:rematch-decline": () => void;
}

export interface TttServerToClientEvents {
  "player:registered": (payload: {
    playerId: string;
    sessionToken: string;
    nickname: string;
    activeRoomCode: string | null;
  }) => void;
  "server:stats": (payload: TttOnlineStats) => void;
  "room:created": (payload: { room: TttPublicRoomState }) => void;
  "room:joined": (payload: {
    room: TttPublicRoomState;
    playerId: string;
  }) => void;
  "room:updated": (payload: { room: TttPublicRoomState }) => void;
  "room:error": (payload: { code: string; message: string }) => void;
  "match:searching": (payload: { queuedCount: number }) => void;
  "match:found": (payload: { room: TttPublicRoomState }) => void;
  "match:cancelled": () => void;
  "match:countdown": (payload: {
    roomCode: string;
    roundNumber: number;
    secondsLeft: number;
  }) => void;
  "match:started": (payload: { room: TttPublicRoomState }) => void;
  "match:board-updated": (payload: {
    roomCode: string;
    roundId: string;
    board: TttCell[];
    lastMoveIndex: number;
    lastMoveSymbol: TttSymbol;
    lastMovePlayerId: string;
    moveSeq: number;
  }) => void;
  "match:turn-updated": (payload: {
    roomCode: string;
    currentTurnSymbol: TttSymbol;
    currentTurnPlayerId: string | null;
  }) => void;
  "match:round-result": (payload: {
    roomCode: string;
    round: TttRoundHistoryEntry;
    room: TttPublicRoomState;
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
    reason: "wins" | "draw" | "abandonment" | "draw_limit";
    room: TttPublicRoomState;
  }) => void;
  "match:rematch-requested": (payload: {
    roomCode: string;
    requestedBy: string;
    requesterNickname: string;
    rematch: TttRematchState;
  }) => void;
  "match:rematch-updated": (payload: {
    roomCode: string;
    rematch: TttRematchState;
    status: "pending" | "accepted" | "declined";
    room: TttPublicRoomState;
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
