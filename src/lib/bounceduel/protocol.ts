import { z } from "zod";
import { BALL_IDS, type BallId } from "./characters";
import type { ArenaSizePreset, DuelState, ItemRatePreset } from "./core";
import { ALL_WEAPON_IDS, type WeaponId } from "./weapons";

export const BOUNCE_DUEL_MAX_PLAYERS = 4;
export const BOUNCE_DUEL_MIN_PLAYERS = 2;
export const BOUNCE_DUEL_RECONNECT_MS = 30_000;

export const ballIdSchema = z.enum(BALL_IDS as [BallId, ...BallId[]]);

export const bdNicknameSchema = z
  .string()
  .trim()
  .min(2)
  .max(16)
  .transform((s) => s.replace(/[<>"'`&]/g, "").trim())
  .refine((s) => s.length >= 2, "Nickname must be 2–16 characters");

export const bdRoomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,8}$/);

export const bdInputSchema = z.object({
  seq: z.number().int().min(0),
  moveX: z.number().min(-1).max(1),
  moveZ: z.number().min(-1).max(1),
  fire: z.boolean(),
  shield: z.boolean().optional().default(false),
  dash: z.boolean().optional().default(false),
});

export const bdRoomSettingsSchema = z.object({
  hearts: z.union([z.literal(5), z.literal(10), z.literal(20)]),
  arenaSize: z.enum(["compact", "standard", "large"]),
  itemRate: z.enum(["low", "normal", "chaos"]),
  startingWeapon: z.union([
    z.literal("none"),
    z.literal("random"),
    z.enum(ALL_WEAPON_IDS as [WeaponId, ...WeaponId[]]),
  ]),
});

export interface BounceDuelRoomSettings {
  hearts: 5 | 10 | 20;
  arenaSize: ArenaSizePreset;
  itemRate: ItemRatePreset;
  startingWeapon: WeaponId | "random" | "none";
}

export interface BounceDuelOnlinePlayer {
  playerId: string;
  nickname: string;
  ballId: BallId | null;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
}

export interface BounceDuelRoomState {
  roomCode: string;
  phase: "lobby" | "playing" | "results";
  hostPlayerId: string;
  settings: BounceDuelRoomSettings;
  players: BounceDuelOnlinePlayer[];
  ballLocks: Partial<Record<BallId, string>>;
  winnerId: string | null;
  winnerBallId: BallId | null;
  winnerName: string | null;
  winnerHeartsLeft: number;
}

export interface BounceDuelClientToServerEvents {
  "bounceduel:create_room": (
    payload: { nickname: string; isPublic?: boolean },
    ack?: (
      res:
        | { ok: true; roomCode: string; playerId: string; reconnectToken: string; room: BounceDuelRoomState }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "bounceduel:join_room": (
    payload: { roomCode: string; nickname: string },
    ack?: (
      res:
        | { ok: true; roomCode: string; playerId: string; reconnectToken: string; room: BounceDuelRoomState }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "bounceduel:quick_match": (
    payload: { nickname: string },
    ack?: (
      res:
        | { ok: true; roomCode: string; playerId: string; reconnectToken: string; room: BounceDuelRoomState }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "bounceduel:reconnect": (
    payload: { roomCode: string; reconnectToken: string },
    ack?: (
      res:
        | { ok: true; playerId: string; room: BounceDuelRoomState; snapshot: DuelState | null }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "bounceduel:select_ball": (
    payload: { ballId: BallId },
    ack?: (
      res:
        | { ok: true; ballId: BallId }
        | { ok: false; code: string; message: string; ballLocks: Partial<Record<BallId, string>> }
    ) => void
  ) => void;
  "bounceduel:update_settings": (
    payload: BounceDuelRoomSettings,
    ack?: (res: { ok: true } | { ok: false; message: string }) => void
  ) => void;
  "bounceduel:set_ready": (payload: { ready: boolean }) => void;
  "bounceduel:start_match": (
    ack?: (res: { ok: true } | { ok: false; message: string }) => void
  ) => void;
  "bounceduel:input": (payload: {
    seq: number;
    moveX: number;
    moveZ: number;
    fire: boolean;
    shield?: boolean;
    dash?: boolean;
  }) => void;
  "bounceduel:ping": (
    payload: { clientTime: number },
    ack?: (res: { clientTime: number; serverTime: number }) => void
  ) => void;
  "bounceduel:rematch": () => void;
  "bounceduel:leave_room": () => void;
}

export interface BounceDuelServerToClientEvents {
  "bounceduel:room_updated": (payload: { room: BounceDuelRoomState }) => void;
  "bounceduel:ball_locks": (payload: { ballLocks: Partial<Record<BallId, string>> }) => void;
  "bounceduel:snapshot": (payload: {
    state: DuelState;
    serverTime: number;
    tick: number;
    ackedSeqByPlayer: Record<string, number>;
  }) => void;
  "bounceduel:error": (payload: { code: string; message: string }) => void;
}
