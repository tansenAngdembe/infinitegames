import { z } from "zod";
import { CHARACTER_IDS, type LagstepCharacterId } from "./characters";
export type { LagstepCharacterId } from "./characters";

export const LAGSTEP_MAX_PLAYERS = 4;
export const LAGSTEP_MIN_PLAYERS = 2;
export const LAGSTEP_RECONNECT_WINDOW_MS = 30_000;
export const LAGSTEP_MAX_MATCH_SECONDS = 300; // 5:00 time limit
export const LAGSTEP_SUDDEN_DEATH_SECONDS = 210; // 3:30 sudden death

export const lagDelaySchema = z.union([
  z.literal(1.5),
  z.literal(2.0),
  z.literal(2.5),
  z.literal(3.0),
]);
export type LagDelaySeconds = z.infer<typeof lagDelaySchema>;

export const hazardIntensitySchema = z.enum(["chill", "normal", "hard"]);
export type HazardIntensity = z.infer<typeof hazardIntensitySchema>;

export const multiplayerModeSchema = z.enum(["last-runner-standing"]);
export type LagstepMultiplayerMode = z.infer<typeof multiplayerModeSchema>;

export const startingLivesSchema = z.number().int().min(1).max(5);
export const seriesLengthSchema = z.union([z.literal(1), z.literal(3), z.literal(5)]);
export type SeriesLength = z.infer<typeof seriesLengthSchema>;

export const mapIdSchema = z.enum([
  "neon-vault",
  "twin-blades",
  "trap-core",
  "random",
]);
export type LagstepMapId = z.infer<typeof mapIdSchema>;

export const characterIdSchema = z.enum(
  CHARACTER_IDS as [LagstepCharacterId, ...LagstepCharacterId[]]
);

export const nicknameSchema = z
  .string()
  .trim()
  .min(2, "Nickname must be 2–16 characters")
  .max(16, "Nickname must be 2–16 characters")
  .transform((s) => s.replace(/[<>"'`&]/g, "").trim())
  .refine((s) => s.length >= 2, "Nickname contains invalid characters");

export const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,8}$/, "Invalid room code");

export const quickEmoteSchema = z.enum([
  "Nice!",
  "Watch out!",
  "Wait!",
  "Go!",
  "Clutch!",
  "GG!",
]);
export type QuickEmote = z.infer<typeof quickEmoteSchema>;

export const roomSettingsSchema = z.object({
  mode: multiplayerModeSchema,
  mapId: mapIdSchema,
  lagDelay: lagDelaySchema,
  intensity: hazardIntensitySchema,
  startingLives: startingLivesSchema,
  seriesLength: seriesLengthSchema,
  isPublic: z.boolean(),
  seed: z.number().int().min(1).max(999_999).optional(),
});
export type LagstepRoomSettings = z.infer<typeof roomSettingsSchema>;

export const createRoomPayloadSchema = z.object({
  nickname: nicknameSchema,
  settings: roomSettingsSchema.partial().optional(),
});

export const joinRoomPayloadSchema = z.object({
  roomCode: roomCodeSchema,
  nickname: nicknameSchema,
});

export const quickMatchPayloadSchema = z.object({
  nickname: nicknameSchema,
});

export const reconnectPayloadSchema = z.object({
  roomCode: roomCodeSchema,
  reconnectToken: z.string().min(8).max(128),
});

export const selectCharacterPayloadSchema = z.object({
  characterId: characterIdSchema,
});

export const setReadyPayloadSchema = z.object({
  ready: z.boolean(),
});

export const updateSettingsPayloadSchema = roomSettingsSchema.partial();

export const inputPayloadSchema = z.object({
  seq: z.number().int().min(0).max(10_000_000),
  ix: z.number().min(-1.05).max(1.05),
  iz: z.number().min(-1.05).max(1.05),
  clientTimeMs: z.number().optional(),
});

export const emotePayloadSchema = z.object({
  emote: quickEmoteSchema,
});

export const clockPingSchema = z.object({
  clientSentMs: z.number(),
});

export interface LagstepPublicPlayer {
  playerId: string;
  nickname: string;
  characterId: LagstepCharacterId | null;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  pingMs: number;
  seriesPoints: number;
  seriesFirsts: number;
  seriesLivesLost: number;
}

export type LagstepRoomPhase = "lobby" | "countdown" | "playing" | "results";

export interface LagstepRoomState {
  roomCode: string;
  phase: LagstepRoomPhase;
  settings: LagstepRoomSettings & { seed: number; resolvedMapId: Exclude<LagstepMapId, "random"> };
  roundNumber: number;
  players: LagstepPublicPlayer[];
  /** Authoritative map of characterId -> playerId (including 30s disconnected reservations) */
  characterLocks: Partial<Record<LagstepCharacterId, string>>;
  countdownSeconds: number;
  matchStartedAtMs: number | null;
}

export type PlayerMatchStatus = "alive" | "escaped" | "eliminated";

export interface CompactPlayerSnapshot {
  id: string;
  ox: number;
  oz: number;
  oyaw: number;
  rx: number;
  rz: number;
  ryaw: number;
  anim: "Idle" | "Run" | "Hit_Laser" | "Hit_Blade" | "PickUp_Key" | "Victory";
  lives: number;
  maxLives: number;
  status: PlayerMatchStatus;
  hasKey: boolean;
  invulnSec: number;
  respawnEpoch: number;
  ghosted: boolean;
  escapePlace: number | null;
  escapeTimeSec: number | null;
  eliminatedCause: string | null;
  lastAckSeq: number;
  hitReason: string | null;
}

export interface KillFeedEvent {
  id: string;
  timeSec: number;
  text: string;
  kind: "hit" | "eliminated" | "escaped" | "trap" | "sudden_death";
}

export interface TrapPadState {
  id: string;
  activeSec: number;
  cooldownSec: number;
}

export interface LagstepMatchSnapshot {
  tick: number;
  serverTimeMs: number;
  matchElapsedSec: number;
  suddenDeath: boolean;
  trapPads: TrapPadState[];
  events: KillFeedEvent[];
  players: CompactPlayerSnapshot[];
}

export interface LagstepMatchResultRow {
  rank: number;
  playerId: string;
  nickname: string;
  characterId: LagstepCharacterId;
  status: PlayerMatchStatus;
  livesRemaining: number;
  livesLost: number;
  hasKey: boolean;
  escapeTimeSec: number | null;
  eliminatedCause: string | null;
  roundPoints: number;
  seriesPoints: number;
}

export interface LagstepMatchResults {
  mapId: LagstepMapId;
  seed: number;
  roundNumber: number;
  seriesLength: SeriesLength;
  seriesComplete: boolean;
  seriesWinnerName: string | null;
  rankings: LagstepMatchResultRow[];
}

export interface LagstepClientToServerEvents {
  "lagstep:create_room": (
    payload: z.input<typeof createRoomPayloadSchema>,
    ack?: (res: { ok: true; roomCode: string; playerId: string; reconnectToken: string; room: LagstepRoomState } | { ok: false; code: string; message: string }) => void
  ) => void;
  "lagstep:join_room": (
    payload: z.input<typeof joinRoomPayloadSchema>,
    ack?: (res: { ok: true; roomCode: string; playerId: string; reconnectToken: string; room: LagstepRoomState } | { ok: false; code: string; message: string }) => void
  ) => void;
  "lagstep:quick_match": (
    payload: z.input<typeof quickMatchPayloadSchema>,
    ack?: (res: { ok: true; roomCode: string; playerId: string; reconnectToken: string; room: LagstepRoomState } | { ok: false; code: string; message: string }) => void
  ) => void;
  "lagstep:reconnect": (
    payload: z.input<typeof reconnectPayloadSchema>,
    ack?: (res: { ok: true; playerId: string; room: LagstepRoomState; snapshot?: LagstepMatchSnapshot } | { ok: false; code: string; message: string }) => void
  ) => void;
  "lagstep:select_character": (
    payload: z.input<typeof selectCharacterPayloadSchema>,
    ack?: (res: { ok: true; characterId: LagstepCharacterId } | { ok: false; code: string; message: string; characterLocks: Partial<Record<LagstepCharacterId, string>> }) => void
  ) => void;
  "lagstep:set_ready": (payload: z.input<typeof setReadyPayloadSchema>) => void;
  "lagstep:update_settings": (payload: z.input<typeof updateSettingsPayloadSchema>) => void;
  "lagstep:start_match": () => void;
  "lagstep:rematch": () => void;
  "lagstep:leave_room": () => void;
  "lagstep:input": (payload: z.input<typeof inputPayloadSchema>) => void;
  "lagstep:emote": (payload: z.input<typeof emotePayloadSchema>) => void;
  "lagstep:clock_ping": (
    payload: z.input<typeof clockPingSchema>,
    ack?: (res: { clientSentMs: number; serverReceivedMs: number }) => void
  ) => void;
}

export interface LagstepServerToClientEvents {
  "lagstep:room_updated": (payload: { room: LagstepRoomState }) => void;
  "lagstep:character_locks": (payload: { characterLocks: Partial<Record<LagstepCharacterId, string>> }) => void;
  "lagstep:countdown": (payload: { secondsLeft: number }) => void;
  "lagstep:match_started": (payload: { startedAtMs: number; snapshot: LagstepMatchSnapshot }) => void;
  "lagstep:snapshot": (snapshot: LagstepMatchSnapshot) => void;
  "lagstep:results": (results: LagstepMatchResults) => void;
  "lagstep:emote_broadcast": (payload: { playerId: string; nickname: string; emote: QuickEmote }) => void;
  "lagstep:error": (payload: { code: string; message: string }) => void;
}
