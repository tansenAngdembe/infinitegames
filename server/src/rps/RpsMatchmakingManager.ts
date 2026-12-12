export interface RpsQueueEntry {
  playerId: string;
  socketId: string;
  joinedAt: number;
}

/**
 * Atomic FIFO 2-player matchmaking queue:
 * - Never matches a player with themselves.
 * - Prevents duplicate queue entries for one player.
 * - Automatically skips stale/disconnected entries via the caller's validity predicate.
 */
export class RpsMatchmakingManager {
  private queue: RpsQueueEntry[] = [];

  enqueue(
    playerId: string,
    socketId: string
  ): { added: boolean; queuedCount: number } {
    if (this.queue.some((e) => e.playerId === playerId)) {
      return { added: false, queuedCount: this.queue.length };
    }
    this.queue.push({ playerId, socketId, joinedAt: Date.now() });
    return { added: true, queuedCount: this.queue.length };
  }

  removeByPlayerId(playerId: string): boolean {
    const prev = this.queue.length;
    this.queue = this.queue.filter((e) => e.playerId !== playerId);
    return this.queue.length !== prev;
  }

  removeBySocketId(socketId: string): boolean {
    const prev = this.queue.length;
    this.queue = this.queue.filter((e) => e.socketId !== socketId);
    return this.queue.length !== prev;
  }

  isQueued(playerId: string): boolean {
    return this.queue.some((e) => e.playerId === playerId);
  }

  pruneInvalid(isEligible: (entry: RpsQueueEntry) => boolean): number {
    const prev = this.queue.length;
    this.queue = this.queue.filter(isEligible);
    return prev - this.queue.length;
  }

  /**
   * Atomically pops the next two distinct eligible players in FIFO order.
   */
  popMatchPair(
    isEligible: (entry: RpsQueueEntry) => boolean
  ): [RpsQueueEntry, RpsQueueEntry] | null {
    this.pruneInvalid(isEligible);
    if (this.queue.length < 2) return null;

    const first = this.queue[0];
    const secondIdx = this.queue.findIndex(
      (e, idx) => idx > 0 && e.playerId !== first.playerId
    );
    if (secondIdx === -1) return null;

    const second = this.queue[secondIdx];
    this.queue.splice(secondIdx, 1);
    this.queue.splice(0, 1);
    return [first, second];
  }

  getQueuedCount(): number {
    return this.queue.length;
  }
}
