import { z } from "zod";
import { CREASE_CHARACTER_IDS, type CreaseCharacterId } from "./characters";
import type { FoldAction, SheetState } from "./core";
export type { CreaseCharacterId } from "./characters";

export const FOLD_WAR_MAX_PLAYERS = 2;
export const FOLD_WAR_TURN_SECONDS = 10;
export const FOLD_WAR_RECONNECT_MS = 30_000;

export const creaseCharacterSchema = z.enum(
  CREASE_CHARACTER_IDS as [CreaseCharacterId, ...CreaseCharacterId[]]
);

export const creaseNicknameSchema = z
  .string()
  .trim()
  .min(2)
  .max(16)
  .transform((s) => s.replace(/[<>"'`&]/g, "").trim())
  .refine((s) => s.length >= 2, "Invalid nickname");

export const creaseRoomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,8}$/);

export const foldActionSchema = z.object({
  axis: z.enum(["vertical", "horizontal", "diagonal"]),
  index: z.number().int().min(1).max(20),
  side: z.enum([
    "left_over_right",
    "right_over_left",
    "top_over_bottom",
    "bottom_over_top",
  ]),
});

export const moveDeltaSchema = z.object({
  dx: z.number().int().min(-1).max(1),
  dy: z.number().int().min(-1).max(1),
});

export interface FoldWarPublicPlayer {
  playerId: string;
  slot: 0 | 1;
  nickname: string;
  characterId: CreaseCharacterId | null;
  ready: boolean;
  connected: boolean;
}

export interface FoldWarRoomState {
  roomCode: string;
  phase: "lobby" | "playing" | "results";
  players: FoldWarPublicPlayer[];
  characterLocks: Partial<Record<CreaseCharacterId, string>>;
  activeTurnPlayerId: string | null;
  turnSecondsLeft: number;
  foldId: number;
  lastFold: FoldAction | null;
  sheet: SheetState | null;
  winnerId: string | null;
  winnerNickname: string | null;
  winReason: string | null;
}

export interface CreaseClientToServerEvents {
  "crease:create_room": (
    payload: { nickname: string; isPublic?: boolean },
    ack?: (
      res:
        | { ok: true; roomCode: string; playerId: string; reconnectToken: string; room: FoldWarRoomState }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "crease:join_room": (
    payload: { roomCode: string; nickname: string },
    ack?: (
      res:
        | { ok: true; roomCode: string; playerId: string; reconnectToken: string; room: FoldWarRoomState }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "crease:quick_match": (
    payload: { nickname: string },
    ack?: (
      res:
        | { ok: true; roomCode: string; playerId: string; reconnectToken: string; room: FoldWarRoomState }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "crease:reconnect": (
    payload: { roomCode: string; reconnectToken: string },
    ack?: (
      res:
        | { ok: true; playerId: string; room: FoldWarRoomState }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "crease:select_character": (
    payload: { characterId: CreaseCharacterId },
    ack?: (
      res:
        | { ok: true; characterId: CreaseCharacterId }
        | { ok: false; code: string; message: string; characterLocks: Partial<Record<CreaseCharacterId, string>> }
    ) => void
  ) => void;
  "crease:set_ready": (payload: { ready: boolean }) => void;
  "crease:fold": (
    payload: FoldAction,
    ack?: (res: { ok: true; foldId: number } | { ok: false; code: string; message: string }) => void
  ) => void;
  "crease:move": (
    payload: { dx: number; dy: number },
    ack?: (res: { ok: true } | { ok: false; message: string }) => void
  ) => void;
  "crease:rematch": () => void;
  "crease:leave_room": () => void;
}

export interface CreaseServerToClientEvents {
  "crease:room_updated": (payload: { room: FoldWarRoomState }) => void;
  "crease:character_locks": (payload: {
    characterLocks: Partial<Record<CreaseCharacterId, string>>;
  }) => void;
  "crease:fold_applied": (payload: {
    foldId: number;
    action: FoldAction;
    byPlayerId: string;
    room: FoldWarRoomState;
  }) => void;
  "crease:error": (payload: { code: string; message: string }) => void;
}
