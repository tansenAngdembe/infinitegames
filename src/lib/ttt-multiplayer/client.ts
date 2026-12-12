"use client";

import { io, type Socket } from "socket.io-client";
import { getMultiplayerServerUrl } from "../multiplayer/client";
import type {
  TttClientToServerEvents,
  TttServerToClientEvents,
} from "./protocol";

export type TttMultiplayerSocket = Socket<
  TttServerToClientEvents,
  TttClientToServerEvents
>;

const TTT_SESSION_TOKEN_KEY = "playgrid_ttt_mp_session_token_v1";
const TTT_NICKNAME_KEY = "playgrid_ttt_mp_nickname_v1";

let sharedTttSocket: TttMultiplayerSocket | null = null;

export function getTttSocket(): TttMultiplayerSocket | null {
  if (typeof window === "undefined") return null;
  if (sharedTttSocket) return sharedTttSocket;

  const baseUrl = getMultiplayerServerUrl();
  if (!baseUrl) return null;

  sharedTttSocket = io(`${baseUrl}/ttt`, {
    autoConnect: false,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 12,
    reconnectionDelay: 600,
    reconnectionDelayMax: 4000,
    timeout: 8000,
  });

  return sharedTttSocket;
}

export function getStoredTttSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(TTT_SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredTttSessionToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(TTT_SESSION_TOKEN_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function getStoredTttNickname(): string {
  if (typeof window === "undefined") return "";
  try {
    return (
      window.sessionStorage.getItem(TTT_NICKNAME_KEY) ??
      window.localStorage.getItem(TTT_NICKNAME_KEY) ??
      ""
    );
  } catch {
    return "";
  }
}

export function setStoredTttNickname(nickname: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(TTT_NICKNAME_KEY, nickname);
    window.localStorage.setItem(TTT_NICKNAME_KEY, nickname);
  } catch {
    // ignore
  }
}
