"use client";

import { io, type Socket } from "socket.io-client";
import type { BirdId } from "./birds";
import { isValidBirdId } from "./birds";
import {
  isValidGameMode,
  isValidLevelId,
  type FlappyGameMode,
  type FlappyLevelId,
} from "./gameConfig";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "./protocol";

export type MultiplayerSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;

const SESSION_TOKEN_KEY = "playgrid_flappy_mp_session_token_v1";
const NICKNAME_KEY = "playgrid_flappy_mp_nickname_v1";
const BIRD_KEY = "playgrid_flappy_mp_bird_v1";
const LEVEL_KEY = "playgrid_flappy_level_v1";
const MODE_KEY = "playgrid_flappy_mode_v1";

let sharedSocket: MultiplayerSocket | null = null;

export function getMultiplayerServerUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_MULTIPLAYER_SERVER_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  ) {
    return "http://localhost:4001";
  }
  return null;
}

export function getMultiplayerSocket(): MultiplayerSocket | null {
  if (typeof window === "undefined") return null;
  if (sharedSocket) return sharedSocket;

  const url = getMultiplayerServerUrl();
  if (!url) return null;

  sharedSocket = io(url, {
    autoConnect: false,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 12,
    reconnectionDelay: 600,
    reconnectionDelayMax: 4000,
    timeout: 8000,
  });

  return sharedSocket;
}

export function getStoredSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredSessionToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function getStoredNickname(): string {
  if (typeof window === "undefined") return "";
  try {
    return (
      window.sessionStorage.getItem(NICKNAME_KEY) ??
      window.localStorage.getItem(NICKNAME_KEY) ??
      ""
    );
  } catch {
    return "";
  }
}

export function setStoredNickname(nickname: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(NICKNAME_KEY, nickname);
    window.localStorage.setItem(NICKNAME_KEY, nickname);
  } catch {
    // ignore
  }
}

/**
 * Bird selection is scoped strictly to sessionStorage (per browser tab/session)
 * so separate tabs on the same device never leak or overwrite each other's bird.
 */
export function getStoredBirdId(): BirdId {
  if (typeof window === "undefined") return "sunny";
  try {
    const raw = window.sessionStorage.getItem(BIRD_KEY);
    return isValidBirdId(raw) ? raw : "sunny";
  } catch {
    return "sunny";
  }
}

export function setStoredBirdId(birdId: BirdId): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(BIRD_KEY, birdId);
  } catch {
    // ignore
  }
}

export function getStoredLevel(): FlappyLevelId {
  if (typeof window === "undefined") return 1;
  try {
    const raw = Number(window.localStorage.getItem(LEVEL_KEY));
    return isValidLevelId(raw) ? raw : 1;
  } catch {
    return 1;
  }
}

export function setStoredLevel(level: FlappyLevelId): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LEVEL_KEY, String(level));
  } catch {
    // ignore
  }
}

export function getStoredGameMode(): FlappyGameMode {
  if (typeof window === "undefined") return "classic";
  try {
    const raw = window.localStorage.getItem(MODE_KEY);
    return isValidGameMode(raw) ? raw : "classic";
  } catch {
    return "classic";
  }
}

export function setStoredGameMode(mode: FlappyGameMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MODE_KEY, mode);
  } catch {
    // ignore
  }
}
