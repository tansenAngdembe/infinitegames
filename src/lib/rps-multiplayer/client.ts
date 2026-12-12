"use client";

import { io, type Socket } from "socket.io-client";
import { getMultiplayerServerUrl } from "../multiplayer/client";
import type {
  RpsClientToServerEvents,
  RpsServerToClientEvents,
} from "./protocol";

export type RpsMultiplayerSocket = Socket<
  RpsServerToClientEvents,
  RpsClientToServerEvents
>;

const RPS_SESSION_TOKEN_KEY = "playgrid_rps_mp_session_token_v1";
const RPS_NICKNAME_KEY = "playgrid_rps_mp_nickname_v1";

let sharedRpsSocket: RpsMultiplayerSocket | null = null;

export function getRpsSocket(): RpsMultiplayerSocket | null {
  if (typeof window === "undefined") return null;
  if (sharedRpsSocket) return sharedRpsSocket;

  const baseUrl = getMultiplayerServerUrl();
  if (!baseUrl) return null;

  sharedRpsSocket = io(`${baseUrl}/rps`, {
    autoConnect: false,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 12,
    reconnectionDelay: 600,
    reconnectionDelayMax: 4000,
    timeout: 8000,
  });

  return sharedRpsSocket;
}

export function getStoredRpsSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(RPS_SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredRpsSessionToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(RPS_SESSION_TOKEN_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function getStoredRpsNickname(): string {
  if (typeof window === "undefined") return "";
  try {
    return (
      window.sessionStorage.getItem(RPS_NICKNAME_KEY) ??
      window.localStorage.getItem(RPS_NICKNAME_KEY) ??
      ""
    );
  } catch {
    return "";
  }
}

export function setStoredRpsNickname(nickname: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(RPS_NICKNAME_KEY, nickname);
    window.localStorage.setItem(RPS_NICKNAME_KEY, nickname);
  } catch {
    // ignore
  }
}
