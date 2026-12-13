import { z } from "zod";
import type { BaghChalMove, BaghChalSide, BaghChalState } from "./engine";

export const BAGH_CHAL_RECONNECT_MS = 30_000;

export const bcSideSchema = z.enum(["tiger", "goat"]);

export const bcNicknameSchema = z
  .string()
  .trim()
  .min(2)
  .max(16)
  .transform((s) => s.replace(/[<>"'`&]/g, "").trim())
  .refine((s) => s.length >= 2, "Nickname must be 2–16 characters");

export const bcRoomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,8}$/);

export const bcMoveSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("place"), to: z.number().int().min(0).max(24) }),
  z.object({
    type: z.literal("move"),
    from: z.number().int().min(0).max(24),
    to: z.number().int().min(0).max(24),
  }),
  z.object({
    type: z.literal("capture"),
    from: z.number().int().min(0).max(24),
    over: z.number().int().min(0).max(24),
    to: z.number().int().min(0).max(24),
  }),
]);

export interface BaghChalOnlinePlayer {
  playerId: string;
  nickname: string;
  side: BaghChalSide;
  connected: boolean;
  isHost: boolean;
  wantsRematch: boolean;
}

export interface BaghChalRoomState {
  roomCode: string;
  phase: "waiting" | "playing" | "finished";
  players: BaghChalOnlinePlayer[];
  gameState: BaghChalState;
}

export interface BaghChalClientToServerEvents {
  "baghchal:create_room": (
    payload: { nickname: string; side: BaghChalSide },
    ack?: (
      res:
        | { ok: true; roomCode: string; playerId: string; reconnectToken: string; room: BaghChalRoomState }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "baghchal:join_room": (
    payload: { roomCode: string; nickname: string },
    ack?: (
      res:
        | { ok: true; roomCode: string; playerId: string; reconnectToken: string; room: BaghChalRoomState }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "baghchal:quick_match": (
    payload: { nickname: string },
    ack?: (
      res:
        | { ok: true; status: "queued" }
        | { ok: true; status: "matched"; roomCode: string; playerId: string; reconnectToken: string; room: BaghChalRoomState }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "baghchal:cancel_match": () => void;
  "baghchal:move": (
    payload: { move: BaghChalMove; expectedMoveCount: number },
    ack?: (res: { ok: true } | { ok: false; code: string; message: string }) => void
  ) => void;
  "baghchal:rematch": (ack?: (res: { ok: true } | { ok: false; message: string }) => void) => void;
  "baghchal:reconnect": (
    payload: { roomCode: string; reconnectToken: string },
    ack?: (
      res:
        | { ok: true; playerId: string; room: BaghChalRoomState }
        | { ok: false; code: string; message: string }
    ) => void
  ) => void;
  "baghchal:leave_room": () => void;
}

export interface BaghChalServerToClientEvents {
  "baghchal:room_updated": (payload: { room: BaghChalRoomState }) => void;
  "baghchal:matched": (payload: {
    roomCode: string;
    playerId: string;
    reconnectToken: string;
    room: BaghChalRoomState;
  }) => void;
  "baghchal:error": (payload: { code: string; message: string }) => void;
}
