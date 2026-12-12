import crypto from "node:crypto";

export interface TttPlayerSession {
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
 * Manages temporary in-memory Tic Tac Toe player identities and cryptographic
 * reconnection tokens. Nicknames are display-only; identity is bound strictly
 * to server-issued playerId + sessionToken.
 */
export class TttPlayerSessionManager {
  private byPlayerId = new Map<string, TttPlayerSession>();
  private byToken = new Map<string, TttPlayerSession>();
  private bySocketId = new Map<string, TttPlayerSession>();

  createSession(socketId: string, nickname?: string): TttPlayerSession {
    const playerId = `ttt_${crypto.randomBytes(6).toString("hex")}`;
    const sessionToken = crypto.randomBytes(24).toString("hex");
    const safeNick =
      nickname && nickname.length >= 2
        ? nickname
        : `Player_${playerId.slice(-4).toUpperCase()}`;
    const now = Date.now();

    const session: TttPlayerSession = {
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

  getBySocketId(socketId: string): TttPlayerSession | undefined {
    return this.bySocketId.get(socketId);
  }

  getByPlayerId(playerId: string): TttPlayerSession | undefined {
    return this.byPlayerId.get(playerId);
  }

  updateNickname(
    playerId: string,
    nickname: string
  ): TttPlayerSession | undefined {
    const session = this.byPlayerId.get(playerId);
    if (!session) return undefined;
    session.nickname = nickname;
    session.lastSeenAt = Date.now();
    return session;
  }

  reconnectSession(
    sessionToken: string,
    newSocketId: string
  ): { session: TttPlayerSession; previousSocketId: string | null } | null {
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

  disconnectSocket(socketId: string): TttPlayerSession | null {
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
