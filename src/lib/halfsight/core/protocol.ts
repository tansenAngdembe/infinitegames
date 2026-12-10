/**
 * Shared Socket.IO protocol + Zod validation schemas for Halfsight Multiplayer
 * (/halfsight namespace): supports both Co-op (2-4p) and Versus Misdirection (2-6p).
 */
import { z } from "zod";
import type {
  DifficultyTier,
  LensType,
  PlayerRole,
  WorldDynamicState,
  WorldPing,
} from "./types";

export type MpGameMode = "coop" | "versus";
export type MpRoomPhase = "lobby" | "countdown" | "playing" | "round-end" | "won" | "failed";

export const COOP_MAX_PLAYERS = 4;
export const VERSUS_MAX_PLAYERS = 6;
export const MIN_MP_PLAYERS = 2;
export const DEFAULT_TEAM_LIVES = 5;
export const RESPAWN_DELAY_MS = 3000;
export const PING_LIFETIME_MS = 5000;

export const nicknameSchema = z
  .string()
  .trim()
  .min(2, "Nickname must be 2–16 characters.")
  .max(16, "Nickname must be 2–16 characters.")
  .transform((v) => v.replace(/[<>]/g, "").replace(/[\u0000-\u001F\u007F]/g, ""));

export const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,8}$/, "Invalid room code format.");

export const mpModeSchema = z.enum(["coop", "versus"]);
export const tierSchema = z.enum(["small", "medium", "large"]);
export const pingKindSchema = z.enum(["go", "wait", "danger", "wall", "look", "safe"]);

export const hsInitSchema = z.object({
  nickname: nicknameSchema.optional(),
  sessionToken: z.string().min(8).max(128).optional(),
});

export const hsCreateRoomSchema = z.object({
  nickname: nicknameSchema,
  mode: mpModeSchema.default("coop"),
  tier: tierSchema.default("medium"),
  seed: z.number().int().positive().optional(),
  ropeEnabled: z.boolean().default(true),
  useDailySeed: z.boolean().default(false),
});

export const hsJoinRoomSchema = z.object({
  roomCode: roomCodeSchema,
  nickname: nicknameSchema,
});

export const hsQuickMatchSchema = z.object({
  nickname: nicknameSchema,
  mode: mpModeSchema.default("coop"),
});

export const hsUpdateSettingsSchema = z.object({
  mode: mpModeSchema.optional(),
  tier: tierSchema.optional(),
  seed: z.number().int().positive().optional(),
  ropeEnabled: z.boolean().optional(),
  useDailySeed: z.boolean().optional(),
});

export const hsReadySchema = z.object({
  ready: z.boolean(),
});

export const hsKickSchema = z.object({
  targetPlayerId: z.string().min(2).max(64),
});

export const hsMoveSchema = z.object({
  seq: z.number().int().nonnegative(),
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
  vx: z.number().finite(),
  vz: z.number().finite(),
  yaw: z.number().finite(),
});

export const hsPingSchema = z.object({
  kind: pingKindSchema,
  x: z.number().finite(),
  y: z.number().finite().default(0.2),
  z: z.number().finite(),
});

export const hsQuickChatSchema = z.object({
  phraseId: z.number().int().min(0).max(7),
});

export const QUICK_CHAT_PHRASES = [
  "Follow me!",
  "Hold on, trap ahead!",
  "Wall on your left!",
  "Wall on your right!",
  "Clear — sprint now!",
  "Wait for the cycle!",
  "I don't trust that ping...",
  "Nice teamwork!",
] as const;

export interface MpPlayerState {
  playerId: string;
  nickname: string;
  role: PlayerRole;
  lens: LensType;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  spectator: boolean;
  alive: boolean;
  respawnAt: number | null;
  reachedExit: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  deaths: number;
  score: number;
}

export interface VersusRoundSummary {
  roundNumber: number;
  guideId: string;
  guideName: string;
  liesTold: number;
  runnerDeathsFromLies: number;
  runnersEscaped: number;
  guidePointsDelta: number;
  events: string[];
}

export interface MpRoomSnapshot {
  roomCode: string;
  mode: MpGameMode;
  tier: DifficultyTier;
  seed: number;
  ropeEnabled: boolean;
  useDailySeed: boolean;
  phase: MpRoomPhase;
  hostPlayerId: string;
  maxPlayers: number;
  teamLives: number;
  maxTeamLives: number;
  activeCheckpointIndex: number;
  roundNumber: number;
  totalRounds: number;
  startedAt: number | null;
  elapsedSec: number;
  countdownSeconds: number;
  players: MpPlayerState[];
  pings: WorldPing[];
  dynamic: WorldDynamicState;
  versusSummary: VersusRoundSummary | null;
}

export interface HalfsightClientToServerEvents {
  "hs:init": (payload: z.input<typeof hsInitSchema>) => void;
  "hs:room:create": (payload: z.input<typeof hsCreateRoomSchema>) => void;
  "hs:room:join": (payload: z.input<typeof hsJoinRoomSchema>) => void;
  "hs:room:quick-match": (payload: z.input<typeof hsQuickMatchSchema>) => void;
  "hs:room:leave": () => void;
  "hs:room:ready": (payload: z.input<typeof hsReadySchema>) => void;
  "hs:room:settings": (payload: z.input<typeof hsUpdateSettingsSchema>) => void;
  "hs:room:kick": (payload: z.input<typeof hsKickSchema>) => void;
  "hs:room:start": () => void;
  "hs:room:next-round": () => void;
  "hs:room:retry": () => void;
  "hs:player:move": (payload: z.input<typeof hsMoveSchema>) => void;
  "hs:ping:send": (payload: z.input<typeof hsPingSchema>) => void;
  "hs:chat:quick": (payload: z.input<typeof hsQuickChatSchema>) => void;
}

export interface HalfsightServerToClientEvents {
  "hs:initialized": (payload: {
    playerId: string;
    sessionToken: string;
    nickname: string;
    activeRoomCode: string | null;
  }) => void;
  "hs:room:state": (payload: { room: MpRoomSnapshot; serverNow: number }) => void;
  "hs:room:left": (payload: { reason: string }) => void;
  "hs:player:correction": (payload: { x: number; y: number; z: number; seq: number }) => void;
  "hs:player:died": (payload: {
    playerId: string;
    nickname: string;
    hazardKind: string;
    teamLives: number;
    fromGuideLie?: boolean;
  }) => void;
  "hs:checkpoint": (payload: { index: number; playerName: string }) => void;
  "hs:ping:spawned": (payload: { ping: WorldPing }) => void;
  "hs:chat:quick": (payload: {
    id: string;
    playerId: string;
    playerName: string;
    text: string;
    createdAt: number;
  }) => void;
  "hs:error": (payload: { code: string; message: string }) => void;
}
