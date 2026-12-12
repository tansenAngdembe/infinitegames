import crypto from "node:crypto";
import {
  getTttTargetWins,
  TTT_COUNTDOWN_SECONDS,
  TTT_MAX_PLAYERS,
  TTT_MAX_ROUNDS_SAFEGUARD,
  type TttCell,
  type TttPublicRoomState,
  type TttRematchState,
  type TttRoundHistoryEntry,
  type TttSymbol,
} from "../../../src/lib/ttt-multiplayer/protocol";
import { TicTacToeEngine } from "./TicTacToeEngine";
import type { TttRoomManager, TttRoomRecord } from "./TttRoomManager";

export interface TttMatchCallbacks {
  onRoomUpdated: (roomCode: string, state: TttPublicRoomState) => void;
  onCountdown: (
    roomCode: string,
    roundNumber: number,
    secondsLeft: number
  ) => void;
  onStarted: (roomCode: string, state: TttPublicRoomState) => void;
  onBoardUpdated: (payload: {
    roomCode: string;
    roundId: string;
    board: TttCell[];
    lastMoveIndex: number;
    lastMoveSymbol: TttSymbol;
    lastMovePlayerId: string;
    moveSeq: number;
  }) => void;
  onTurnUpdated: (
    roomCode: string,
    currentTurnSymbol: TttSymbol,
    currentTurnPlayerId: string | null
  ) => void;
  onRoundResult: (
    roomCode: string,
    round: TttRoundHistoryEntry,
    state: TttPublicRoomState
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
    reason: "wins" | "draw" | "abandonment" | "draw_limit",
    state: TttPublicRoomState
  ) => void;
  onRematchRequested: (
    roomCode: string,
    requestedBy: string,
    requesterNickname: string,
    rematch: TttRematchState
  ) => void;
  onRematchUpdated: (
    roomCode: string,
    rematch: TttRematchState,
    status: "pending" | "accepted" | "declined",
    state: TttPublicRoomState
  ) => void;
}

function parseIntEnv(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export class TttMatchManager {
  private engine = new TicTacToeEngine();
  private countdownTimers = new Map<string, NodeJS.Timeout>();
  private nextRoundTimers = new Map<string, NodeJS.Timeout>();
  private disconnectTimers = new Map<string, NodeJS.Timeout>();
  private countdownSeconds: number;
  private roundResultDelayMs: number;
  private reconnectGraceMs: number;

  constructor(
    private rooms: TttRoomManager,
    private callbacks: TttMatchCallbacks,
    reconnectGraceMs: number
  ) {
    this.countdownSeconds = parseIntEnv(
      "MP_TTT_COUNTDOWN_SECONDS",
      TTT_COUNTDOWN_SECONDS
    );
    this.roundResultDelayMs = parseIntEnv("MP_TTT_ROUND_DELAY_MS", 2200);
    this.reconnectGraceMs = reconnectGraceMs;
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
    for (const [key, t] of this.disconnectTimers.entries()) {
      if (key.startsWith(`${roomCode}:`)) {
        clearTimeout(t);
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

  startMatch(
    room: TttRoomRecord,
    options?: { alternateStarter?: boolean }
  ): { ok: true } | { ok: false; code: string; message: string } {
    const members = Array.from(room.members.values());
    if (members.length < TTT_MAX_PLAYERS) {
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
        message: "Both players must be connected to start.",
      };
    }

    this.clearRoundTimers(room.roomCode);

    if (options?.alternateStarter) {
      this.rooms.swapPlayerSymbols(room);
    }

    for (const m of members) {
      m.wins = 0;
    }
    room.currentRound = 1;
    room.drawCount = 0;
    room.roundHistory = [];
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
    room: TttRoomRecord,
    isMatchStart: boolean
  ): void {
    this.clearRoundTimers(room.roomCode);
    room.status = "countdown";
    room.roundId = `r_${crypto.randomBytes(6).toString("hex")}`;
    room.board = this.engine.createEmptyBoard(room.boardSize);
    room.currentTurnSymbol = "X";
    room.moveSeq = 0;
    room.lastMoveIndex = null;
    room.winningCells = [];
    room.updatedAt = Date.now();

    this.callbacks.onRoomUpdated(room.roomCode, this.rooms.toPublicState(room));

    let remaining = this.countdownSeconds;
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
      this.countdownTimers.delete(room.roomCode);

      liveRoom.status = "playing";
      liveRoom.updatedAt = Date.now();
      const pub = this.rooms.toPublicState(liveRoom);
      if (isMatchStart) {
        this.callbacks.onStarted(liveRoom.roomCode, pub);
      }
      this.callbacks.onTurnUpdated(
        liveRoom.roomCode,
        pub.currentTurnSymbol,
        pub.currentTurnPlayerId
      );
      this.callbacks.onRoomUpdated(liveRoom.roomCode, pub);
    }, 1000);

    this.countdownTimers.set(room.roomCode, interval);
  }

  /**
   * Authoritative turn, coordinate, roundId, and move-sequence validation.
   */
  makeMove(
    room: TttRoomRecord,
    playerId: string,
    roundId: string,
    cellIndex: number,
    expectedMoveSeq: number
  ): { ok: true } | { ok: false; code: string; message: string } {
    if (room.status !== "playing") {
      return {
        ok: false,
        code: "MATCH_NOT_ACTIVE",
        message: "Moves are not accepted right now.",
      };
    }

    if (!room.roundId || room.roundId !== roundId) {
      return {
        ok: false,
        code: "INVALID_ROUND",
        message: "That round is no longer active.",
      };
    }

    if (expectedMoveSeq !== room.moveSeq) {
      return {
        ok: false,
        code: "STALE_MOVE_SEQ",
        message: "Duplicate or out-of-order move rejected.",
      };
    }

    const totalCells = room.boardSize * room.boardSize;
    if (cellIndex < 0 || cellIndex >= totalCells) {
      return {
        ok: false,
        code: "INVALID_CELL",
        message: "Selected cell is outside the board.",
      };
    }

    const member = room.members.get(playerId);
    if (!member || !member.connected) {
      return {
        ok: false,
        code: "UNAUTHORIZED",
        message: "You are not an active connected player in this room.",
      };
    }

    if (member.symbol !== room.currentTurnSymbol) {
      return {
        ok: false,
        code: "NOT_YOUR_TURN",
        message: "Please wait for your turn.",
      };
    }

    if (room.board[cellIndex] !== null) {
      return {
        ok: false,
        code: "CELL_OCCUPIED",
        message: "That square is already occupied.",
      };
    }

    // Apply authoritative move
    room.board[cellIndex] = member.symbol;
    room.moveSeq += 1;
    room.lastMoveIndex = cellIndex;
    room.updatedAt = Date.now();

    this.callbacks.onBoardUpdated({
      roomCode: room.roomCode,
      roundId: room.roundId,
      board: [...room.board],
      lastMoveIndex: cellIndex,
      lastMoveSymbol: member.symbol,
      lastMovePlayerId: playerId,
      moveSeq: room.moveSeq,
    });

    const evalRes = this.engine.evaluateBoard(room.board, room.boardSize);
    if (evalRes.winner === null) {
      room.currentTurnSymbol = room.currentTurnSymbol === "X" ? "O" : "X";
      const nextTurnPlayer = this.rooms.getPlayerBySymbol(
        room,
        room.currentTurnSymbol
      );
      this.callbacks.onTurnUpdated(
        room.roomCode,
        room.currentTurnSymbol,
        nextTurnPlayer?.playerId ?? null
      );
      this.callbacks.onRoomUpdated(
        room.roomCode,
        this.rooms.toPublicState(room)
      );
      return { ok: true };
    }

    // Round finished (Win or Draw)
    const isDraw = evalRes.winner === "draw";
    const winnerSymbol: TttSymbol | null =
      evalRes.winner === "X" || evalRes.winner === "O" ? evalRes.winner : null;
    const winnerMember = winnerSymbol
      ? this.rooms.getPlayerBySymbol(room, winnerSymbol) ?? null
      : null;

    if (isDraw) {
      room.drawCount += 1;
    } else if (winnerMember) {
      winnerMember.wins += 1;
    }

    room.winningCells = evalRes.winningCells;
    room.status = "round_result";

    const roundEntry: TttRoundHistoryEntry = {
      roundNumber: room.currentRound,
      roundId: room.roundId,
      winnerId: winnerMember?.playerId ?? null,
      winnerNickname: winnerMember?.nickname ?? null,
      winnerSymbol: winnerMember?.symbol ?? null,
      isDraw,
      winningCells: [...evalRes.winningCells],
      movesPlayed: room.moveSeq,
      completedAt: Date.now(),
    };
    room.roundHistory.push(roundEntry);

    const scores: Record<string, number> = {};
    for (const m of room.members.values()) {
      scores[m.playerId] = m.wins;
    }

    const pub = this.rooms.toPublicState(room);
    this.callbacks.onRoundResult(room.roomCode, roundEntry, pub);
    this.callbacks.onScoreUpdated(
      room.roomCode,
      scores,
      room.drawCount,
      room.currentRound
    );

    const targetWins = getTttTargetWins(room.format);
    if (room.format === "single") {
      this.completeMatch(
        room,
        winnerMember?.playerId ?? null,
        winnerMember?.nickname ?? null,
        isDraw ? "draw" : "wins"
      );
      return { ok: true };
    }

    if (winnerMember && winnerMember.wins >= targetWins) {
      this.completeMatch(
        room,
        winnerMember.playerId,
        winnerMember.nickname,
        "wins"
      );
      return { ok: true };
    }

    if (room.roundHistory.length >= TTT_MAX_ROUNDS_SAFEGUARD) {
      const sorted = Array.from(room.members.values()).sort(
        (a, b) => b.wins - a.wins
      );
      const leader =
        sorted[0] && sorted[1] && sorted[0].wins > sorted[1].wins
          ? sorted[0]
          : null;
      this.completeMatch(
        room,
        leader?.playerId ?? null,
        leader?.nickname ?? null,
        "draw_limit"
      );
      return { ok: true };
    }

    this.scheduleNextRound(room);
    return { ok: true };
  }

  private scheduleNextRound(room: TttRoomRecord): void {
    this.clearRoundTimers(room.roomCode);
    const timer = setTimeout(() => {
      this.nextRoundTimers.delete(room.roomCode);
      const liveRoom = this.rooms.getRoom(room.roomCode);
      if (!liveRoom || liveRoom.status !== "round_result") return;
      liveRoom.currentRound += 1;
      this.beginRoundCountdown(liveRoom, false);
    }, this.roundResultDelayMs);
    this.nextRoundTimers.set(room.roomCode, timer);
  }

  private completeMatch(
    room: TttRoomRecord,
    winnerId: string | null,
    winnerNickname: string | null,
    reason: "wins" | "draw" | "abandonment" | "draw_limit"
  ): void {
    this.clearRoundTimers(room.roomCode);
    room.status = "completed";
    room.statusBeforePause = null;
    room.winnerId = winnerId;
    room.winnerNickname = winnerNickname;
    room.completionReason = reason;
    room.completedAt = Date.now();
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
  // DISCONNECT PAUSE & TOKEN RECONNECTION
  // -------------------------------------------------------------------------
  handlePlayerDisconnect(
    room: TttRoomRecord,
    playerId: string,
    onGraceExpired: (expiredRoom: TttRoomRecord) => void
  ): void {
    const member = room.members.get(playerId);
    if (!member) return;

    member.connected = false;
    room.updatedAt = Date.now();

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

    const isActive =
      room.status === "countdown" ||
      room.status === "playing" ||
      room.status === "round_result";

    if (isActive) {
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
    }, this.reconnectGraceMs);

    this.disconnectTimers.set(key, timer);
  }

  handlePlayerReconnect(room: TttRoomRecord, playerId: string): void {
    const member = room.members.get(playerId);
    if (!member) return;

    this.clearDisconnectTimer(room.roomCode, playerId);
    member.connected = true;
    room.updatedAt = Date.now();

    const allConnected = Array.from(room.members.values()).every(
      (m) => m.connected
    );

    if (room.status === "paused_disconnect" && allConnected) {
      const resume = room.statusBeforePause ?? "playing";
      room.statusBeforePause = null;
      if (resume === "countdown") {
        this.beginRoundCountdown(room, room.roundHistory.length === 0);
      } else if (resume === "round_result") {
        room.status = "round_result";
        this.scheduleNextRound(room);
      } else {
        room.status = "playing";
      }
    }

    this.callbacks.onRoomUpdated(room.roomCode, this.rooms.toPublicState(room));
  }

  // -------------------------------------------------------------------------
  // TWO-PLAYER MUTUAL REMATCH WITH ALTERNATING FIRST PLAYER (X/O SWAP)
  // -------------------------------------------------------------------------
  requestRematch(
    room: TttRoomRecord,
    playerId: string
  ): { ok: true } | { ok: false; code: string; message: string } {
    if (room.status !== "completed") {
      return {
        ok: false,
        code: "MATCH_NOT_COMPLETED",
        message: "Rematch is only available after a match finishes.",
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
        message: "Opponent is no longer connected to this room.",
      };
    }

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
    room: TttRoomRecord,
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
      // Alternate who plays X (moves first) fairly on every rematch!
      this.startMatch(room, { alternateStarter: true });
    }
    return { ok: true };
  }

  declineRematch(
    room: TttRoomRecord,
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
