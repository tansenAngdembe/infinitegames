import crypto from "node:crypto";

export interface RpsPlayerSession {
  playerId: string;
  sessionToken: string;
  socketId: string | null;
  nickname: string;
  roomCode: string | null;
  connected: boolean;
  createdAt: number;
  lastSeenAt: number;
  disconnectedAt: number | null;
}

/**
 * Manages temporary in-memory RPS player identities & cryptographic reconnection tokens.
 * Nicknames are display-only; identity is strictly bound to server-issued playerId + sessionToken.
 */
export class RpsPlayerSessionManager {
  private byPlayerId = new Map<string, RpsPlayerSession>();
  private byToken = new Map<string, RpsPlayerSession>();
  private bySocketId = new Map<string, RpsPlayerSession>();

  createSession(socketId: string, nickname?: string): RpsPlayerSession {
    const playerId = `rps_${crypto.randomBytes(6).toString("hex")}`;
    const sessionToken = crypto.randomBytes(24).toString("hex");
    const safeNick =
      nickname && nickname.length >= 2
        ? nickname
        : `Player_${playerId.slice(-4).toUpperCase()}`;
    const now = Date.now();

    const session: RpsPlayerSession = {
      playerId,
      sessionToken,
      socketId,
      nickname: safeNick,
      roomCode: null,
      connected: true,
      createdAt: now,
      lastSeenAt: now,
      disconnectedAt: null,
    };

    this.byPlayerId.set(playerId, session);
    this.byToken.set(sessionToken, session);
    this.bySocketId.set(socketId, session);
    return session;
  }

  getBySocketId(socketId: string): RpsPlayerSession | undefined {
    return this.bySocketId.get(socketId);
  }

  getByPlayerId(playerId: string): RpsPlayerSession | undefined {
    return this.byPlayerId.get(playerId);
  }

  getByToken(sessionToken: string): RpsPlayerSession | undefined {
    return this.byToken.get(sessionToken);
  }

  updateNickname(playerId: string, nickname: string): RpsPlayerSession | undefined {
    const session = this.byPlayerId.get(playerId);
    if (!session) return undefined;
    session.nickname = nickname;
    session.lastSeenAt = Date.now();
    return session;
  }

  reconnectSession(
    sessionToken: string,
    newSocketId: string
  ): { session: RpsPlayerSession; previousSocketId: string | null } | null {
    const session = this.byToken.get(sessionToken);
    if (!session) return null;

    const previousSocketId = session.socketId;
    if (previousSocketId && previousSocketId !== newSocketId) {
      this.bySocketId.delete(previousSocketId);
    }

    session.socketId = newSocketId;
    session.connected = true;
    session.disconnectedAt = null;
    session.lastSeenAt = Date.now();
    this.bySocketId.set(newSocketId, session);
    return { session, previousSocketId };
  }

  disconnectSocket(socketId: string): RpsPlayerSession | null {
    const session = this.bySocketId.get(socketId);
    if (!session) return null;
    this.bySocketId.delete(socketId);
    session.socketId = null;
    session.connected = false;
    session.disconnectedAt = Date.now();
    session.lastSeenAt = Date.now();
    return session;
  }

  cleanupExpired(idleTtlMs: number): number {
    const now = Date.now();
    let removed = 0;
    for (const [playerId, session] of this.byPlayerId.entries()) {
      if (
        !session.connected &&
        session.roomCode === null &&
        session.disconnectedAt !== null &&
        now - session.disconnectedAt > idleTtlMs
      ) {
        this.byPlayerId.delete(playerId);
        this.byToken.delete(session.sessionToken);
        removed += 1;
      }
    }
    return removed;
  }

  getConnectedCount(): number {
    return this.bySocketId.size;
  }
}
