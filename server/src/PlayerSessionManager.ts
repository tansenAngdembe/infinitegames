import crypto from "node:crypto";
import type { BirdId } from "../../src/lib/multiplayer/birds";
import { sanitizeNickname } from "../../src/lib/multiplayer/protocol";

export interface PlayerSession {
  playerId: string;
  /** Private secret token — NEVER expose in public room broadcasts! */
  sessionToken: string;
  socketId: string | null;
  nickname: string;
  birdId: BirdId;
  roomCode: string | null;
  connected: boolean;
  createdAt: number;
  lastSeenAt: number;
  disconnectedAt: number | null;
}

const FALLBACK_PREFIXES = ["Swift", "Sky", "Cloud", "Breeze", "Sunny", "Aero"];

function generateFallbackNickname(): string {
  const prefix =
    FALLBACK_PREFIXES[Math.floor(Math.random() * FALLBACK_PREFIXES.length)];
  const suffix = Math.floor(100 + Math.random() * 900);
  return `${prefix}${suffix}`;
}

export class PlayerSessionManager {
  private byPlayerId = new Map<string, PlayerSession>();
  private byToken = new Map<string, PlayerSession>();
  private bySocketId = new Map<string, PlayerSession>();

  createSession(
    socketId: string,
    nickname?: string,
    birdId: BirdId = "sunny"
  ): PlayerSession {
    const clean = nickname ? sanitizeNickname(nickname) : "";
    const safeNick =
      clean.length >= 2 && clean.length <= 16
        ? clean
        : generateFallbackNickname();

    const now = Date.now();
    const session: PlayerSession = {
      playerId: `plr_${crypto.randomBytes(6).toString("hex")}`,
      sessionToken: crypto.randomBytes(24).toString("hex"),
      socketId,
      nickname: safeNick,
      birdId,
      roomCode: null,
      connected: true,
      createdAt: now,
      lastSeenAt: now,
      disconnectedAt: null,
    };

    this.byPlayerId.set(session.playerId, session);
    this.byToken.set(session.sessionToken, session);
    this.bySocketId.set(socketId, session);
    return session;
  }

  getBySocketId(socketId: string): PlayerSession | undefined {
    return this.bySocketId.get(socketId);
  }

  getByPlayerId(playerId: string): PlayerSession | undefined {
    return this.byPlayerId.get(playerId);
  }

  validateToken(token: string): PlayerSession | undefined {
    return this.byToken.get(token);
  }

  /**
   * Reattaches an existing valid session to a newly connected socket.
   * Rejects invalid tokens and prevents active duplicate takeover without valid token.
   */
  reconnectSession(
    sessionToken: string,
    newSocketId: string
  ): { session: PlayerSession; previousSocketId: string | null } | null {
    const session = this.byToken.get(sessionToken);
    if (!session) return null;

    const previousSocketId = session.socketId;
    if (previousSocketId && previousSocketId !== newSocketId) {
      this.bySocketId.delete(previousSocketId);
    }

    // If newSocketId previously held a temporary unjoined session, clean it up
    const tempOnSocket = this.bySocketId.get(newSocketId);
    if (tempOnSocket && tempOnSocket.playerId !== session.playerId) {
      this.removeSession(tempOnSocket.playerId);
    }

    session.socketId = newSocketId;
    session.connected = true;
    session.disconnectedAt = null;
    session.lastSeenAt = Date.now();
    this.bySocketId.set(newSocketId, session);

    return { session, previousSocketId };
  }

  updateProfile(
    playerId: string,
    patch: { nickname?: string; birdId?: BirdId }
  ): PlayerSession | null {
    const session = this.byPlayerId.get(playerId);
    if (!session) return null;
    if (patch.nickname !== undefined) {
      session.nickname = patch.nickname;
    }
    if (patch.birdId !== undefined) {
      session.birdId = patch.birdId;
    }
    session.lastSeenAt = Date.now();
    return session;
  }

  disconnectBySocketId(socketId: string): PlayerSession | null {
    const session = this.bySocketId.get(socketId);
    if (!session) return null;

    this.bySocketId.delete(socketId);
    session.socketId = null;
    session.connected = false;
    session.disconnectedAt = Date.now();
    session.lastSeenAt = Date.now();
    return session;
  }

  removeSession(playerId: string): void {
    const session = this.byPlayerId.get(playerId);
    if (!session) return;
    if (session.socketId) {
      this.bySocketId.delete(session.socketId);
    }
    this.byToken.delete(session.sessionToken);
    this.byPlayerId.delete(playerId);
  }

  cleanupExpired(idleTtlMs: number): number {
    const now = Date.now();
    let removed = 0;
    for (const session of this.byPlayerId.values()) {
      if (
        !session.connected &&
        session.roomCode === null &&
        session.disconnectedAt !== null &&
        now - session.disconnectedAt > idleTtlMs
      ) {
        this.removeSession(session.playerId);
        removed++;
      }
    }
    return removed;
  }

  getConnectedCount(): number {
    return this.bySocketId.size;
  }
}
