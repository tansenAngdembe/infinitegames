import {
  getTargetWins,
  RPS_COUNTDOWN_SECONDS,
  RPS_MAX_PLAYERS,
  RPS_MAX_ROUNDS_SAFEGUARD,
  type RpsChoice,
  type RpsPublicRoomState,
  type RpsRematchState,
  type RpsRoundHistoryEntry,
} from "../../../src/lib/rps-multiplayer/protocol";
import { RockPaperScissorsEngine } from "./RockPaperScissorsEngine";
import type { RpsRoomManager, RpsRoomRecord } from "./RpsRoomManager";

export interface RpsMatchCallbacks {
  onRoomUpdated: (roomCode: string, state: RpsPublicRoomState) => void;
  onCountdown: (
    roomCode: string,
    roundNumber: number,
    secondsLeft: number
  ) => void;
  onStarted: (roomCode: string, state: RpsPublicRoomState) => void;
  onChoiceAccepted: (
    playerId: string,
    roomCode: string,
    roundNumber: number,
    choice: RpsChoice
  ) => void;
  onOpponentSubmitted: (
    opponentPlayerId: string,
    roomCode: string,
    roundNumber: number,
    submitterId: string
  ) => void;
  onRoundResult: (
    roomCode: string,
    round: RpsRoundHistoryEntry,
    state: RpsPublicRoomState
  ) => void;
  onScoreUpdated: (
    roomCode: string,
    scores: Record<string, number>,
    drawCount: number,
    currentRound: number
  ) => void;
  onCompleted: (
    roomCode: string,
    winnerId: string | null,
    winnerNickname: string | null,
    reason: "wins" | "abandonment" | "draw_limit",
    state: RpsPublicRoomState
  ) => void;
  onRematchRequested: (
    roomCode: string,
    requestedBy: string,
    requesterNickname: string,
    rematch: RpsRematchState
  ) => void;
  onRematchUpdated: (
    roomCode: string,
    rematch: RpsRematchState,
    status: "pending" | "accepted" | "declined",
    state: RpsPublicRoomState
  ) => void;
}

export interface RpsTimingConfig {
  countdownSeconds: number;
  roundResultDelayMs: number;
  reconnectGraceMs: number;
}

function parseIntEnv(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export class RpsMatchManager {
  private engine = new RockPaperScissorsEngine();
  private countdownTimers = new Map<string, NodeJS.Timeout>();
  private nextRoundTimers = new Map<string, NodeJS.Timeout>();
  private disconnectTimers = new Map<string, NodeJS.Timeout>(); // key: `${roomCode}:${playerId}`
  private timing: RpsTimingConfig;

  constructor(
    private rooms: RpsRoomManager,
    private callbacks: RpsMatchCallbacks,
    reconnectGraceMs: number
  ) {
    this.timing = {
      countdownSeconds: parseIntEnv(
        "MP_RPS_COUNTDOWN_SECONDS",
        RPS_COUNTDOWN_SECONDS
      ),
      roundResultDelayMs: parseIntEnv("MP_RPS_ROUND_DELAY_MS", 2400),
      reconnectGraceMs,
    };
  }

  getTiming(): RpsTimingConfig {
    return this.timing;
  }

  private clearRoundTimers(roomCode: string): void {
    const cd = this.countdownTimers.get(roomCode);
    if (cd) {
      clearInterval(cd);
      this.countdownTimers.delete(roomCode);
    }
    const nr = this.nextRoundTimers.get(roomCode);
    if (nr) {
      clearTimeout(nr);
      this.nextRoundTimers.delete(roomCode);
    }
  }

  private clearDisconnectTimer(roomCode: string, playerId: string): void {
    const key = `${roomCode}:${playerId}`;
    const t = this.disconnectTimers.get(key);
    if (t) {
      clearTimeout(t);
      this.disconnectTimers.delete(key);
    }
  }

  clearAllRoomTimers(roomCode: string): void {
    this.clearRoundTimers(roomCode);
    for (const [key, timer] of this.disconnectTimers.entries()) {
      if (key.startsWith(`${roomCode}:`)) {
        clearTimeout(timer);
        this.disconnectTimers.delete(key);
      }
    }
  }

  stopAll(): void {
    for (const t of this.countdownTimers.values()) clearInterval(t);
    for (const t of this.nextRoundTimers.values()) clearTimeout(t);
    for (const t of this.disconnectTimers.values()) clearTimeout(t);
    this.countdownTimers.clear();
    this.nextRoundTimers.clear();
    this.disconnectTimers.clear();
  }

  /**
   * Starts a brand-new authoritative match inside an existing 2-player room.
   */
  startMatch(
    room: RpsRoomRecord
  ): { ok: true } | { ok: false; code: string; message: string } {
    const members = Array.from(room.members.values());
    if (members.length < RPS_MAX_PLAYERS) {
      return {
        ok: false,
        code: "NOT_ENOUGH_PLAYERS",
        message: "Two players are required before starting a match.",
      };
    }
    if (members.some((m) => !m.connected)) {
      return {
        ok: false,
        code: "PLAYER_DISCONNECTED",
        message: "Both players must be connected to start the match.",
      };
    }

    this.clearRoundTimers(room.roomCode);

    // Reset all match state cleanly (never reuse old choices or scores)
    for (const m of members) {
      m.wins = 0;
    }
    room.currentRound = 1;
    room.drawCount = 0;
    room.roundHistory = [];
    room.currentRoundChoices.clear();
    room.winnerId = null;
    room.winnerNickname = null;
    room.completionReason = null;
    room.completedAt = null;
    room.statusBeforePause = null;
    room.rematch = { requestedBy: null, acceptedBy: [], declinedBy: null };
    room.updatedAt = Date.now();

    this.beginRoundCountdown(room, true);
    return { ok: true };
  }

  private beginRoundCountdown(
    room: RpsRoomRecord,
    isMatchStart: boolean
  ): void {
    this.clearRoundTimers(room.roomCode);
    room.status = "countdown";
    room.currentRoundChoices.clear();
    room.updatedAt = Date.now();

    this.callbacks.onRoomUpdated(room.roomCode, this.rooms.toPublicState(room));

    let remaining = this.timing.countdownSeconds;
    this.callbacks.onCountdown(room.roomCode, room.currentRound, remaining);

    const interval = setInterval(() => {
      const liveRoom = this.rooms.getRoom(room.roomCode);
      if (!liveRoom || liveRoom.status !== "countdown") {
        clearInterval(interval);
        this.countdownTimers.delete(room.roomCode);
        return;
      }

      remaining -= 1;
      if (remaining > 0) {
        this.callbacks.onCountdown(
          liveRoom.roomCode,
          liveRoom.currentRound,
          remaining
        );
        return;
      }

      clearInterval(interval);
      this.countdownTimers.delete(liveRoom.roomCode);

      liveRoom.status = "choosing";
      liveRoom.updatedAt = Date.now();
      const pub = this.rooms.toPublicState(liveRoom);
      if (isMatchStart) {
        this.callbacks.onStarted(liveRoom.roomCode, pub);
      }
      this.callbacks.onRoomUpdated(liveRoom.roomCode, pub);
    }, 1000);

    this.countdownTimers.set(room.roomCode, interval);
  }

  /**
   * Authoritative hidden choice submission:
   * - Rejects submissions outside "choosing" state
   * - Rejects replayed/mismatched round numbers
   * - Rejects duplicate submissions or attempts to change choice
   * - Keeps choice hidden until BOTH players submit, then reveals simultaneously
   */
  submitChoice(
    room: RpsRoomRecord,
    playerId: string,
    roundNumber: number,
    choice: RpsChoice
  ): { ok: true } | { ok: false; code: string; message: string } {
    if (room.status !== "choosing") {
      return {
        ok: false,
        code: "NOT_ACCEPTING_CHOICES",
        message: "Choices are not being accepted right now.",
      };
    }

    if (roundNumber !== room.currentRound) {
      return {
        ok: false,
        code: "INVALID_ROUND",
        message: "That round is no longer active.",
      };
    }

    const member = room.members.get(playerId);
    if (!member || !member.connected) {
      return {
        ok: false,
        code: "UNAUTHORIZED",
        message: "You are not an active player in this match.",
      };
    }

    if (room.currentRoundChoices.has(playerId)) {
      return {
        ok: false,
        code: "CHOICE_ALREADY_SUBMITTED",
        message: "Your choice is already locked in for this round.",
      };
    }

    room.currentRoundChoices.set(playerId, choice);
    room.updatedAt = Date.now();

    // Confirm ONLY to the submitting player
    this.callbacks.onChoiceAccepted(
      playerId,
      room.roomCode,
      room.currentRound,
      choice
    );

    // Inform opponent ONLY that a choice was locked in (never reveal what it is!)
    const opponent = Array.from(room.members.values()).find(
      (m) => m.playerId !== playerId
    );
    if (opponent) {
      this.callbacks.onOpponentSubmitted(
        opponent.playerId,
        room.roomCode,
        room.currentRound,
        playerId
      );
    }

    // If only 1 player has submitted so far, push sanitized room update and wait
    if (room.currentRoundChoices.size < RPS_MAX_PLAYERS) {
      this.callbacks.onRoomUpdated(
        room.roomCode,
        this.rooms.toPublicState(room)
      );
      return { ok: true };
    }

    // Both players have submitted -> compute official result simultaneously!
    this.resolveCurrentRound(room);
    return { ok: true };
  }

  private resolveCurrentRound(room: RpsRoomRecord): void {
    const members = Array.from(room.members.values()).sort(
      (a, b) => a.joinedAt - b.joinedAt
    );
    if (members.length < 2) return;

    const [p1, p2] = members;
    const c1 = room.currentRoundChoices.get(p1.playerId);
    const c2 = room.currentRoundChoices.get(p2.playerId);
    if (!c1 || !c2) return;

    const evaluation = this.engine.evaluateRound(
      { playerId: p1.playerId, nickname: p1.nickname, choice: c1 },
      { playerId: p2.playerId, nickname: p2.nickname, choice: c2 }
    );

    let winnerNickname: string | null = null;
    if (evaluation.isDraw) {
      room.drawCount += 1;
    } else if (evaluation.winnerPlayerId === p1.playerId) {
      p1.wins += 1;
      winnerNickname = p1.nickname;
    } else if (evaluation.winnerPlayerId === p2.playerId) {
      p2.wins += 1;
      winnerNickname = p2.nickname;
    }

    const roundEntry: RpsRoundHistoryEntry = {
      roundNumber: room.currentRound,
      choices: {
        [p1.playerId]: c1,
        [p2.playerId]: c2,
      },
      winnerId: evaluation.winnerPlayerId,
      winnerNickname,
      isDraw: evaluation.isDraw,
      summary: evaluation.summary,
      completedAt: Date.now(),
    };

    room.roundHistory.push(roundEntry);
    // Immediately clear private choices so old choices can never leak or be reused
    room.currentRoundChoices.clear();
    room.status = "round_result";
    room.updatedAt = Date.now();

    const scores: Record<string, number> = {
      [p1.playerId]: p1.wins,
      [p2.playerId]: p2.wins,
    };

    const pub = this.rooms.toPublicState(room);
    this.callbacks.onRoundResult(room.roomCode, roundEntry, pub);
    this.callbacks.onScoreUpdated(
      room.roomCode,
      scores,
      room.drawCount,
      room.currentRound
    );

    const targetWins = getTargetWins(room.format);
    if (p1.wins >= targetWins) {
      this.completeMatch(room, p1.playerId, p1.nickname, "wins");
      return;
    }
    if (p2.wins >= targetWins) {
      this.completeMatch(room, p2.playerId, p2.nickname, "wins");
      return;
    }
    if (room.roundHistory.length >= RPS_MAX_ROUNDS_SAFEGUARD) {
      const leader =
        p1.wins > p2.wins ? p1 : p2.wins > p1.wins ? p2 : null;
      this.completeMatch(
        room,
        leader?.playerId ?? null,
        leader?.nickname ?? null,
        "draw_limit"
      );
      return;
    }

    // Schedule next round automatically after Players see the revealed hands
    this.scheduleNextRound(room);
  }

  private scheduleNextRound(room: RpsRoomRecord): void {
    this.clearRoundTimers(room.roomCode);
    const timer = setTimeout(() => {
      this.nextRoundTimers.delete(room.roomCode);
      const liveRoom = this.rooms.getRoom(room.roomCode);
      if (!liveRoom || liveRoom.status !== "round_result") return;
      liveRoom.currentRound += 1;
      this.beginRoundCountdown(liveRoom, false);
    }, this.timing.roundResultDelayMs);
    this.nextRoundTimers.set(room.roomCode, timer);
  }

  private completeMatch(
    room: RpsRoomRecord,
    winnerId: string | null,
    winnerNickname: string | null,
    reason: "wins" | "abandonment" | "draw_limit"
  ): void {
    this.clearRoundTimers(room.roomCode);
    room.status = "completed";
    room.statusBeforePause = null;
    room.winnerId = winnerId;
    room.winnerNickname = winnerNickname;
    room.completionReason = reason;
    room.completedAt = Date.now();
    room.currentRoundChoices.clear();
    room.rematch = { requestedBy: null, acceptedBy: [], declinedBy: null };
    room.updatedAt = Date.now();

    const pub = this.rooms.toPublicState(room);
    this.callbacks.onRoomUpdated(room.roomCode, pub);
    this.callbacks.onCompleted(
      room.roomCode,
      winnerId,
      winnerNickname,
      reason,
      pub
    );
  }

  // -------------------------------------------------------------------------
  // DISCONNECT PAUSE / GRACE PERIOD / RECONNECTION RESTORATION
  // -------------------------------------------------------------------------
  handlePlayerDisconnect(
    room: RpsRoomRecord,
    playerId: string,
    onGraceExpired: (expiredRoom: RpsRoomRecord) => void
  ): void {
    const member = room.members.get(playerId);
    if (!member) return;

    member.connected = false;
    room.updatedAt = Date.now();

    // Cancel any rematch request involving a disconnected player
    if (
      room.status === "completed" &&
      (room.rematch.requestedBy === playerId ||
        room.rematch.acceptedBy.includes(playerId))
    ) {
      room.rematch = { requestedBy: null, acceptedBy: [], declinedBy: null };
      this.callbacks.onRematchUpdated(
        room.roomCode,
        room.rematch,
        "declined",
        this.rooms.toPublicState(room)
      );
    }

    // Pause active match while waiting for reconnection within grace period
    const isActiveMatch =
      room.status === "countdown" ||
      room.status === "choosing" ||
      room.status === "round_result";

    if (isActiveMatch) {
      this.clearRoundTimers(room.roomCode);
      room.statusBeforePause = room.status;
      room.status = "paused_disconnect";
    }

    this.callbacks.onRoomUpdated(room.roomCode, this.rooms.toPublicState(room));

    this.clearDisconnectTimer(room.roomCode, playerId);
    const key = `${room.roomCode}:${playerId}`;
    const timer = setTimeout(() => {
      this.disconnectTimers.delete(key);
      const liveRoom = this.rooms.getRoom(room.roomCode);
      if (!liveRoom) return;
      const liveMember = liveRoom.members.get(playerId);
      if (!liveMember || liveMember.connected) return;

      if (liveRoom.status === "paused_disconnect") {
        const remaining = Array.from(liveRoom.members.values()).find(
          (m) => m.playerId !== playerId && m.connected
        );
        this.completeMatch(
          liveRoom,
          remaining?.playerId ?? null,
          remaining?.nickname ?? null,
          "abandonment"
        );
      }
      onGraceExpired(liveRoom);
    }, this.timing.reconnectGraceMs);

    this.disconnectTimers.set(key, timer);
  }

  handlePlayerReconnect(room: RpsRoomRecord, playerId: string): RpsChoice | null {
    const member = room.members.get(playerId);
    if (!member) return null;

    this.clearDisconnectTimer(room.roomCode, playerId);
    member.connected = true;
    room.updatedAt = Date.now();

    const allConnected = Array.from(room.members.values()).every(
      (m) => m.connected
    );

    if (room.status === "paused_disconnect" && allConnected) {
      const resumeStatus = room.statusBeforePause ?? "choosing";
      room.statusBeforePause = null;
      if (resumeStatus === "countdown") {
        this.beginRoundCountdown(room, room.roundHistory.length === 0);
      } else if (resumeStatus === "round_result") {
        room.status = "round_result";
        this.scheduleNextRound(room);
      } else {
        room.status = "choosing";
      }
    }

    this.callbacks.onRoomUpdated(room.roomCode, this.rooms.toPublicState(room));
    // Return ONLY this player's own submitted choice (never opponent's!)
    return room.currentRoundChoices.get(playerId) ?? null;
  }

  // -------------------------------------------------------------------------
  // TWO-PLAYER REMATCH REQUEST / ACCEPT / DECLINE
  // -------------------------------------------------------------------------
  requestRematch(
    room: RpsRoomRecord,
    playerId: string
  ): { ok: true } | { ok: false; code: string; message: string } {
    if (room.status !== "completed") {
      return {
        ok: false,
        code: "MATCH_NOT_COMPLETED",
        message: "Rematch can only be requested after the match finishes.",
      };
    }

    const member = room.members.get(playerId);
    if (!member || !member.connected) {
      return {
        ok: false,
        code: "PLAYER_DISCONNECTED",
        message: "Disconnected players cannot request a rematch.",
      };
    }

    const members = Array.from(room.members.values());
    if (members.length < 2 || members.some((m) => !m.connected)) {
      return {
        ok: false,
        code: "OPPONENT_UNAVAILABLE",
        message: "Your opponent is no longer connected to this room.",
      };
    }

    // If opponent already requested, treat this as accepting immediately!
    if (
      room.rematch.requestedBy &&
      room.rematch.requestedBy !== playerId &&
      !room.rematch.declinedBy
    ) {
      return this.acceptRematch(room, playerId);
    }

    room.rematch = {
      requestedBy: playerId,
      acceptedBy: [playerId],
      declinedBy: null,
    };
    room.updatedAt = Date.now();

    const pub = this.rooms.toPublicState(room);
    this.callbacks.onRematchRequested(
      room.roomCode,
      playerId,
      member.nickname,
      pub.rematch
    );
    this.callbacks.onRematchUpdated(room.roomCode, pub.rematch, "pending", pub);
    return { ok: true };
  }

  acceptRematch(
    room: RpsRoomRecord,
    playerId: string
  ): { ok: true } | { ok: false; code: string; message: string } {
    if (room.status !== "completed") {
      return {
        ok: false,
        code: "MATCH_NOT_COMPLETED",
        message: "No completed match to rematch.",
      };
    }
    const members = Array.from(room.members.values());
    if (members.length < 2 || members.some((m) => !m.connected)) {
      return {
        ok: false,
        code: "OPPONENT_UNAVAILABLE",
        message: "Both players must be connected to start a rematch.",
      };
    }
    if (!room.rematch.requestedBy) {
      return this.requestRematch(room, playerId);
    }
    if (!room.rematch.acceptedBy.includes(playerId)) {
      room.rematch.acceptedBy.push(playerId);
    }
    room.rematch.declinedBy = null;
    room.updatedAt = Date.now();

    const bothAccepted = members.every((m) =>
      room.rematch.acceptedBy.includes(m.playerId)
    );
    const pub = this.rooms.toPublicState(room);
    this.callbacks.onRematchUpdated(
      room.roomCode,
      pub.rematch,
      bothAccepted ? "accepted" : "pending",
      pub
    );

    if (bothAccepted) {
      this.startMatch(room);
    }
    return { ok: true };
  }

  declineRematch(
    room: RpsRoomRecord,
    playerId: string
  ): { ok: true } | { ok: false; code: string; message: string } {
    if (room.status !== "completed") {
      return {
        ok: false,
        code: "MATCH_NOT_COMPLETED",
        message: "No rematch pending.",
      };
    }

    room.rematch = {
      requestedBy: null,
      acceptedBy: [],
      declinedBy: playerId,
    };
    room.updatedAt = Date.now();

    const pub = this.rooms.toPublicState(room);
    this.callbacks.onRematchUpdated(
      room.roomCode,
      pub.rematch,
      "declined",
      pub
    );
    return { ok: true };
  }
}
