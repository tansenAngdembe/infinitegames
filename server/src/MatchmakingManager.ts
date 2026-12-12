import type {
  FlappyGameMode,
  FlappyLevelId,
} from "../../src/lib/multiplayer/gameConfig";
import {
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS,
} from "../../src/lib/multiplayer/protocol";

export interface QueueEntry {
  playerId: string;
  socketId: string;
  level: FlappyLevelId;
  gameMode: FlappyGameMode;
  joinedAt: number;
}

export class MatchmakingManager {
  private queue: QueueEntry[] = [];

  addToQueue(
    playerId: string,
    socketId: string,
    level: FlappyLevelId = 2,
    gameMode: FlappyGameMode = "classic"
  ): { added: boolean; queuedCount: number } {
    // Prevent duplicate queue entries for the same player
    if (this.queue.some((e) => e.playerId === playerId)) {
      return { added: false, queuedCount: this.queue.length };
    }
    this.queue.push({
      playerId,
      socketId,
      level,
      gameMode,
      joinedAt: Date.now(),
    });
    return { added: true, queuedCount: this.queue.length };
  }

  removeFromQueue(playerId: string): boolean {
    const prevLen = this.queue.length;
    this.queue = this.queue.filter((e) => e.playerId !== playerId);
    return this.queue.length !== prevLen;
  }

  isQueued(playerId: string): boolean {
    return this.queue.some((e) => e.playerId === playerId);
  }

  getQueuedCount(): number {
    return this.queue.length;
  }

  getEntries(): QueueEntry[] {
    return [...this.queue];
  }

  /**
   * Pops a ready match batch:
   * - Immediately if 4 players are waiting
   * - Or 2–3 players once the oldest queued player has waited >= partialWaitMs
   */
  popReadyBatch(partialWaitMs: number): QueueEntry[] | null {
    if (this.queue.length >= MAX_ROOM_PLAYERS) {
      return this.queue.splice(0, MAX_ROOM_PLAYERS);
    }
    if (this.queue.length >= MIN_ROOM_PLAYERS) {
      const oldestWait = Date.now() - this.queue[0].joinedAt;
      if (oldestWait >= partialWaitMs) {
        return this.queue.splice(0, this.queue.length);
      }
    }
    return null;
  }

  /**
   * Removes solo players who exceeded maxWaitMs so abandoned entries never linger.
   */
  pruneTimedOut(maxWaitMs: number): QueueEntry[] {
    const now = Date.now();
    const timedOut: QueueEntry[] = [];
    const remaining: QueueEntry[] = [];

    for (const entry of this.queue) {
      if (now - entry.joinedAt > maxWaitMs && this.queue.length < MIN_ROOM_PLAYERS) {
        timedOut.push(entry);
      } else {
        remaining.push(entry);
      }
    }
    this.queue = remaining;
    return timedOut;
  }
}
