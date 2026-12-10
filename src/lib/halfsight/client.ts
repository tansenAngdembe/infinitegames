"use client";

import { io, type Socket } from "socket.io-client";
import { getMultiplayerServerUrl } from "../multiplayer/client";
import type {
  HalfsightClientToServerEvents,
  HalfsightServerToClientEvents,
} from "./core";

export type HalfsightSocket = Socket<
  HalfsightServerToClientEvents,
  HalfsightClientToServerEvents
>;

const HS_TOKEN_KEY = "playgrid_halfsight_mp_token_v1";

let sharedSocket: HalfsightSocket | null = null;

export function getHalfsightSocket(): HalfsightSocket | null {
  if (typeof window === "undefined") return null;
  if (sharedSocket) return sharedSocket;

  const baseUrl = getMultiplayerServerUrl();
  if (!baseUrl) return null;

  sharedSocket = io(`${baseUrl}/halfsight`, {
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

export function getStoredHalfsightToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(HS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredHalfsightToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(HS_TOKEN_KEY, token);
  } catch {
    // Ignore storage failures
  }
}

export function clearStoredHalfsightToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(HS_TOKEN_KEY);
  } catch {
    // Ignore
  }
}
