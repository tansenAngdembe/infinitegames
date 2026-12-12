import type { TttMatchManager } from "./TttMatchManager";
import type { TttMatchmakingManager } from "./TttMatchmakingManager";
import type { TttPlayerSessionManager } from "./TttPlayerSessionManager";
import type { TttRoomManager } from "./TttRoomManager";

export class TttCleanupManager {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private sessions: TttPlayerSessionManager,
    private rooms: TttRoomManager,
    private matchmaking: TttMatchmakingManager,
    private matchManager: TttMatchManager
  ) {}

  start(
    options: {
      roomIdleTtlMs: number;
      finishedMatchTtlMs: number;
      sessionIdleTtlMs: number;
    },
    onStatsChanged: () => void
  ): void {
    this.stop();
    this.timer = setInterval(() => {
      const prunedQueue = this.matchmaking.pruneInvalid((entry) => {
        const s = this.sessions.getByPlayerId(entry.playerId);
        return Boolean(
          s && s.connected && s.socketId === entry.socketId && !s.roomCode
        );
      });

      const expiredRooms = this.rooms.expireStaleRooms(
        options.roomIdleTtlMs,
        options.finishedMatchTtlMs
      );
      for (const room of expiredRooms) {
        this.matchManager.clearAllRoomTimers(room.roomCode);
        for (const member of room.members.values()) {
          const sess = this.sessions.getByPlayerId(member.playerId);
          if (sess && sess.roomCode === room.roomCode) {
            sess.roomCode = null;
          }
        }
      }

      this.sessions.cleanupExpired(options.sessionIdleTtlMs);

      if (prunedQueue > 0 || expiredRooms.length > 0) {
        onStatsChanged();
      }
    }, 5000);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
