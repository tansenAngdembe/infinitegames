"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  DoorOpen,
  Link2,
  Loader2,
  LogOut,
  Maximize2,
  Minimize2,
  Play,
  PlusCircle,
  RotateCcw,
  Search,
  Share2,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import {
  getTttBoardLabel,
  getTttFormatLabel,
  normalizeRoomCode,
  sanitizeNickname,
  TTT_BOARD_SIZES,
  TTT_FORMATS,
  type TttBoardSize,
  type TttCell,
  type TttMatchFormat,
  type TttOnlineStats,
  type TttPublicRoomState,
  type TttRoundHistoryEntry,
  type TttSymbol,
} from "@/lib/ttt-multiplayer/protocol";
import {
  getStoredTttNickname,
  getStoredTttSessionToken,
  getTttSocket,
  setStoredTttNickname,
  setStoredTttSessionToken,
} from "@/lib/ttt-multiplayer/client";
import { getMultiplayerServerUrl } from "@/lib/multiplayer/client";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useGameAudio } from "@/hooks/useGameAudio";
import { CelebrationConfetti } from "@/components/three/CelebrationConfetti";

type ConnectionState =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "unconfigured";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function SymbolMark({
  symbol,
  sizeClass = "h-10 w-10",
}: {
  symbol: TttSymbol;
  sizeClass?: string;
}) {
  if (symbol === "X") {
    return (
      <svg
        viewBox="0 0 48 48"
        className={`${sizeClass} text-[var(--accent)]`}
        aria-hidden="true"
      >
        <line
          x1="11"
          y1="11"
          x2="37"
          y2="37"
          stroke="currentColor"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <line
          x1="37"
          y1="11"
          x2="11"
          y2="37"
          stroke="currentColor"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 48 48"
      className={`${sizeClass} text-amber-600 dark:text-amber-400`}
      aria-hidden="true"
    >
      <circle
        cx="24"
        cy="24"
        r="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="5.5"
      />
    </svg>
  );
}

/**
 * Compact decorative 3×3 board preview for the landing card.
 */
function MiniBoardPreview() {
  const sample: TttCell[] = ["X", null, "O", null, "X", "O", null, null, "X"];
  return (
    <div
      aria-hidden="true"
      className="grid h-20 w-20 shrink-0 grid-cols-3 gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-1.5"
    >
      {sample.map((cell, i) => (
        <span
          key={i}
          className={`flex items-center justify-center rounded-xs text-[10px] font-bold ${
            i === 0 || i === 4 || i === 8
              ? "bg-[var(--accent)]/18 text-[var(--accent)]"
              : "bg-[var(--surface)] text-amber-600 dark:text-amber-400"
          }`}
        >
          {cell ?? ""}
        </span>
      ))}
    </div>
  );
}

export function TttMultiplayerClient() {
  const searchParams = useSearchParams();
  const inviteCodeParam = normalizeRoomCode(searchParams.get("room") ?? "");
  const audio = useGameAudio("tic-tac-toe");

  const fullscreenContainerRef = useRef<HTMLDivElement>(null);
  const {
    isFullscreen,
    error: fullscreenError,
    enter: enterFullscreen,
    toggle: toggleFullscreen,
    clearError: clearFullscreenError,
  } = useFullscreen(fullscreenContainerRef);
  const enterFullscreenRef = useRef(enterFullscreen);
  useEffect(() => {
    enterFullscreenRef.current = enterFullscreen;
  }, [enterFullscreen]);

  const [connState, setConnState] = useState<ConnectionState>("connecting");
  const [serverStats, setServerStats] = useState<TttOnlineStats | null>(null);
  const [playerId, setPlayerId] = useState<string>("");
  const [nickname, setNickname] = useState<string>("");
  const [preferredSize, setPreferredSize] = useState<TttBoardSize>(3);
  const [preferredFormat, setPreferredFormat] = useState<TttMatchFormat>("bo3");
  const [joinCodeInput, setJoinCodeInput] = useState<string>(inviteCodeParam);

  const [room, setRoom] = useState<TttPublicRoomState | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [queuedCount, setQueuedCount] = useState(0);

  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [pendingCell, setPendingCell] = useState<number | null>(null);
  const [lastRoundResult, setLastRoundResult] =
    useState<TttRoundHistoryEntry | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);

  const playerIdRef = useRef<string>("");
  const roomRef = useRef<TttPublicRoomState | null>(null);
  const hadConnectedRef = useRef<boolean>(false);

  useEffect(() => {
    playerIdRef.current = playerId;
  }, [playerId]);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const saved = getStoredTttNickname();
      if (saved) setNickname(saved);
      setCanNativeShare(
        typeof navigator !== "undefined" && typeof navigator.share === "function"
      );
      if (inviteCodeParam.length === 6) {
        setJoinCodeInput(inviteCodeParam);
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, [inviteCodeParam]);

  // Socket.IO /ttt real-time connection & listeners
  useEffect(() => {
    const serverUrl = getMultiplayerServerUrl();
    const socket = getTttSocket();
    if (!serverUrl || !socket) {
      const id = window.requestAnimationFrame(() => setConnState("unconfigured"));
      return () => window.cancelAnimationFrame(id);
    }

    const registerSession = () => {
      hadConnectedRef.current = true;
      setConnState("connected");
      const token = getStoredTttSessionToken();
      const savedNick = sanitizeNickname(getStoredTttNickname());
      socket.emit("player:register", {
        sessionToken: token ?? undefined,
        nickname: savedNick.length >= 2 ? savedNick : undefined,
      });
    };

    const onConnect = () => {
      setErrorMsg(null);
      registerSession();
    };

    const onDisconnect = () => {
      setPendingCell(null);
      setConnState(hadConnectedRef.current ? "reconnecting" : "disconnected");
    };

    const onConnectError = () => {
      setPendingCell(null);
      setConnState(hadConnectedRef.current ? "reconnecting" : "disconnected");
    };

    const onRegistered = (payload: {
      playerId: string;
      sessionToken: string;
      nickname: string;
      activeRoomCode: string | null;
    }) => {
      playerIdRef.current = payload.playerId;
      setPlayerId(payload.playerId);
      setStoredTttSessionToken(payload.sessionToken);
      setNickname((curr) => (curr.trim().length >= 2 ? curr : payload.nickname));
    };

    const onStats = (stats: TttOnlineStats) => {
      setServerStats(stats);
    };

    const onRoomCreated = ({ room: nextRoom }: { room: TttPublicRoomState }) => {
      setRoom(nextRoom);
      setIsSearching(false);
      setLastRoundResult(null);
      setCountdownSeconds(null);
      setPendingCell(null);
      setErrorMsg(null);
    };

    const onRoomJoined = ({
      room: nextRoom,
      playerId: joinedId,
    }: {
      room: TttPublicRoomState;
      playerId: string;
    }) => {
      setRoom(nextRoom);
      setIsSearching(false);
      setErrorMsg(null);
      if (joinedId !== playerIdRef.current) {
        const joined = nextRoom.players.find((p) => p.playerId === joinedId);
        audio.play("turn");
        if (joined) showToast(`${joined.nickname} joined as Player ${joined.symbol}!`);
      }
    };

    const onRoomUpdated = ({ room: nextRoom }: { room: TttPublicRoomState }) => {
      const prev = roomRef.current;
      if (nextRoom.status === "playing") {
        setCountdownSeconds(null);
      }
      if (
        prev &&
        (nextRoom.roundId !== prev.roundId ||
          (nextRoom.status === "countdown" && prev.status === "completed"))
      ) {
        setPendingCell(null);
        if (nextRoom.currentRound === 1 && prev.status === "completed") {
          setLastRoundResult(null);
        }
      }
      setRoom(nextRoom);
    };

    const onRoomError = (payload: { message: string }) => {
      setErrorMsg(payload.message);
      setIsSearching(false);
      setPendingCell(null);
    };

    const onMatchSearching = (payload: { queuedCount: number }) => {
      setIsSearching(true);
      setQueuedCount(payload.queuedCount);
      setErrorMsg(null);
    };

    const onMatchFound = ({ room: nextRoom }: { room: TttPublicRoomState }) => {
      setIsSearching(false);
      setRoom(nextRoom);
      setLastRoundResult(null);
      setErrorMsg(null);
      audio.play("turn");
      showToast("Opponent found! Starting synchronized countdown...");
    };

    const onMatchCancelled = () => {
      setIsSearching(false);
      setQueuedCount(0);
    };

    const onMatchCountdown = (payload: { secondsLeft: number }) => {
      setCountdownSeconds(payload.secondsLeft);
      setPendingCell(null);
      void enterFullscreenRef.current();
      audio.play("turn");
    };

    const onMatchStarted = ({ room: nextRoom }: { room: TttPublicRoomState }) => {
      setRoom(nextRoom);
      setCountdownSeconds(null);
      setLastRoundResult(null);
      setPendingCell(null);
      audio.play("turn");
    };

    const onBoardUpdated = (payload: {
      lastMoveSymbol: TttSymbol;
      lastMovePlayerId: string;
    }) => {
      setPendingCell(null);
      if (payload.lastMovePlayerId === playerIdRef.current) {
        audio.play(payload.lastMoveSymbol === "X" ? "placeX" : "placeO");
      } else {
        audio.play("opponentMove");
      }
    };

    const onRoundResult = (payload: {
      round: TttRoundHistoryEntry;
      room: TttPublicRoomState;
    }) => {
      setRoom(payload.room);
      setLastRoundResult(payload.round);
      setPendingCell(null);
      if (payload.round.isDraw) {
        audio.play("draw");
      } else {
        audio.play("win");
      }
    };

    const onCompleted = (payload: {
      winnerId: string | null;
      reason: "wins" | "draw" | "abandonment" | "draw_limit";
      room: TttPublicRoomState;
    }) => {
      setRoom(payload.room);
      setCountdownSeconds(null);
      setPendingCell(null);
      if (payload.reason === "abandonment") {
        showToast("Opponent left or disconnected — match ended.");
      }
      if (payload.winnerId) {
        audio.play("win");
      } else {
        audio.play("draw");
      }
    };

    const onRematchRequested = (payload: {
      requestedBy: string;
      requesterNickname: string;
    }) => {
      if (payload.requestedBy !== playerIdRef.current) {
        showToast(`${payload.requesterNickname} requested a rematch!`);
      }
    };

    const onRematchUpdated = (payload: {
      status: "pending" | "accepted" | "declined";
      room: TttPublicRoomState;
    }) => {
      setRoom(payload.room);
      if (payload.status === "declined") {
        showToast("Rematch was declined.");
      } else if (payload.status === "accepted") {
        setLastRoundResult(null);
        showToast("Rematch accepted! Starting players swapped fairly.");
      }
    };

    const onPlayerDisconnected = (payload: {
      playerId: string;
      nickname: string;
    }) => {
      if (payload.playerId !== playerIdRef.current) {
        showToast(`${payload.nickname} disconnected — waiting for reconnect...`);
      }
    };

    const onPlayerReconnected = (payload: {
      playerId: string;
      nickname: string;
    }) => {
      if (payload.playerId !== playerIdRef.current) {
        showToast(`${payload.nickname} reconnected!`);
      }
    };

    const onMatchError = (payload: { message: string }) => {
      setErrorMsg(payload.message);
      setPendingCell(null);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("player:registered", onRegistered);
    socket.on("server:stats", onStats);
    socket.on("room:created", onRoomCreated);
    socket.on("room:joined", onRoomJoined);
    socket.on("room:updated", onRoomUpdated);
    socket.on("room:error", onRoomError);
    socket.on("match:searching", onMatchSearching);
    socket.on("match:found", onMatchFound);
    socket.on("match:cancelled", onMatchCancelled);
    socket.on("match:countdown", onMatchCountdown);
    socket.on("match:started", onMatchStarted);
    socket.on("match:board-updated", onBoardUpdated);
    socket.on("match:round-result", onRoundResult);
    socket.on("match:completed", onCompleted);
    socket.on("match:rematch-requested", onRematchRequested);
    socket.on("match:rematch-updated", onRematchUpdated);
    socket.on("player:disconnected", onPlayerDisconnected);
    socket.on("player:reconnected", onPlayerReconnected);
    socket.on("match:error", onMatchError);

    if (socket.connected) {
      registerSession();
    } else {
      socket.connect();
    }

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("player:registered", onRegistered);
      socket.off("server:stats", onStats);
      socket.off("room:created", onRoomCreated);
      socket.off("room:joined", onRoomJoined);
      socket.off("room:updated", onRoomUpdated);
      socket.off("room:error", onRoomError);
      socket.off("match:searching", onMatchSearching);
      socket.off("match:found", onMatchFound);
      socket.off("match:cancelled", onMatchCancelled);
      socket.off("match:countdown", onMatchCountdown);
      socket.off("match:started", onMatchStarted);
      socket.off("match:board-updated", onBoardUpdated);
      socket.off("match:round-result", onRoundResult);
      socket.off("match:completed", onCompleted);
      socket.off("match:rematch-requested", onRematchRequested);
      socket.off("match:rematch-updated", onRematchUpdated);
      socket.off("player:disconnected", onPlayerDisconnected);
      socket.off("player:reconnected", onPlayerReconnected);
      socket.off("match:error", onMatchError);
    };
  }, [audio, showToast]);

  const validateNickname = (): string | null => {
    const clean = sanitizeNickname(nickname);
    if (clean.length < 2) {
      setErrorMsg("Please enter a nickname between 2 and 16 characters.");
      return null;
    }
    if (clean.length > 16) {
      setErrorMsg("Nickname must be 16 characters or fewer.");
      return null;
    }
    setStoredTttNickname(clean);
    setNickname(clean);
    setErrorMsg(null);
    return clean;
  };

  const handleCreateRoom = () => {
    const validNick = validateNickname();
    if (!validNick) return;
    const socket = getTttSocket();
    if (!socket?.connected) {
      setErrorMsg("Not connected to the multiplayer server yet.");
      return;
    }
    socket.emit("room:create", {
      nickname: validNick,
      boardSize: preferredSize,
      format: preferredFormat,
    });
  };

  const handleJoinRoom = () => {
    const validNick = validateNickname();
    if (!validNick) return;
    const code = normalizeRoomCode(joinCodeInput);
    if (code.length !== 6) {
      setErrorMsg("Please enter a valid 6-character room code.");
      return;
    }
    const socket = getTttSocket();
    if (!socket?.connected) {
      setErrorMsg("Not connected to the multiplayer server yet.");
      return;
    }
    socket.emit("room:join", { roomCode: code, nickname: validNick });
  };

  const handleFindMatch = () => {
    const validNick = validateNickname();
    if (!validNick) return;
    const socket = getTttSocket();
    if (!socket?.connected) {
      setErrorMsg("Not connected to the multiplayer server yet.");
      return;
    }
    setErrorMsg(null);
    socket.emit("match:find", { nickname: validNick });
  };

  const handleCancelSearch = () => {
    getTttSocket()?.emit("match:cancel-search");
    setIsSearching(false);
  };

  const handleUpdateSettings = (patch: {
    boardSize?: TttBoardSize;
    format?: TttMatchFormat;
  }) => {
    if (patch.boardSize !== undefined) setPreferredSize(patch.boardSize);
    if (patch.format !== undefined) setPreferredFormat(patch.format);
    if (room && room.hostPlayerId === playerId) {
      getTttSocket()?.emit("room:update-settings", patch);
    }
  };

  const handleToggleReady = () => {
    const me = room?.players.find((p) => p.playerId === playerId);
    if (!me) return;
    getTttSocket()?.emit("room:ready", { ready: !me.isReady });
  };

  const handleStartMatch = () => {
    setErrorMsg(null);
    getTttSocket()?.emit("match:start");
  };

  const handleCellClick = (cellIndex: number) => {
    if (!room || room.status !== "playing" || !room.roundId) return;
    if (room.currentTurnPlayerId !== playerId) return;
    if (room.board[cellIndex] !== null || pendingCell !== null) return;
    const socket = getTttSocket();
    if (!socket?.connected) {
      setErrorMsg("Connection lost — waiting to reconnect.");
      return;
    }
    setPendingCell(cellIndex);
    setErrorMsg(null);
    socket.emit("match:make-move", {
      roundId: room.roundId,
      cellIndex,
      expectedMoveSeq: room.moveSeq,
    });
  };

  const executeLeaveRoom = () => {
    getTttSocket()?.emit("room:leave");
    setRoom(null);
    setLastRoundResult(null);
    setCountdownSeconds(null);
    setPendingCell(null);
    setConfirmLeaveOpen(false);
    setErrorMsg(null);
  };

  const handleLeaveClick = () => {
    if (
      room &&
      (room.status === "countdown" ||
        room.status === "playing" ||
        room.status === "round_result" ||
        room.status === "paused_disconnect")
    ) {
      setConfirmLeaveOpen(true);
      return;
    }
    executeLeaveRoom();
  };

  const inviteUrl =
    room && typeof window !== "undefined"
      ? `${window.location.origin}/games/tic-tac-toe-multiplayer?room=${room.roomCode}`
      : "";

  const copyText = async (text: string, type: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {
      showToast("Copy failed — select and copy manually.");
    }
  };

  const handleNativeShare = async () => {
    if (!room || typeof navigator === "undefined" || !navigator.share) return;
    try {
      await navigator.share({
        title: "Tic Tac Toe Multiplayer — PlayGrid",
        text: `Join my Tic Tac Toe match! Room code: ${room.roomCode}`,
        url: inviteUrl,
      });
    } catch {
      // cancelled
    }
  };

  const playerX = room?.players.find((p) => p.symbol === "X") ?? null;
  const playerO = room?.players.find((p) => p.symbol === "O") ?? null;
  const myPlayer = room?.players.find((p) => p.playerId === playerId) ?? null;
  const opponent = room?.players.find((p) => p.playerId !== playerId) ?? null;
  const isHost = Boolean(room && room.hostPlayerId === playerId);

  const wrapperClassName = isFullscreen
    ? "fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-[var(--bg)] p-3 sm:p-4"
    : "relative";

  // ---------------------------------------------------------------------------
  // SHARED CONNECTION & FULLSCREEN HEADER BAR
  // ---------------------------------------------------------------------------
  const connectionBar = (
    <div
      className={`${
        isFullscreen ? "mb-2.5 shrink-0" : "mb-5"
      } flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs`}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5">
          {connState === "connected" ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="font-medium text-[var(--text-primary)]">
                Live Server Connected
              </span>
            </>
          ) : connState === "connecting" || connState === "reconnecting" ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
              <span className="font-medium text-amber-700 dark:text-amber-300">
                {connState === "reconnecting"
                  ? "Reconnecting to match server..."
                  : "Connecting to multiplayer server..."}
              </span>
            </>
          ) : (
            <>
              <WifiOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span className="text-[var(--text-secondary)]">
                {connState === "unconfigured"
                  ? "Multiplayer server URL not configured."
                  : "Game server offline — start `npm run dev:server` locally."}
              </span>
            </>
          )}
        </span>

        {connState === "connected" && serverStats && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] ring-1 ring-[var(--border)]">
            <Users className="h-3 w-3 text-emerald-600" />
            {serverStats.connectedPlayers} online
            {serverStats.searchingPlayers > 0
              ? ` · ${serverStats.searchingPlayers} searching`
              : ""}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-pressed={isFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Exit Fullscreen</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Fullscreen</span>
            </>
          )}
        </button>

        {!isFullscreen && (
          <Link
            href="/games/tic-tac-toe"
            className="font-medium text-[var(--accent)] hover:underline"
          >
            Play Solo / Local 2P
          </Link>
        )}
      </div>
    </div>
  );

  const alertsBlock = (
    <>
      {fullscreenError && (
        <div
          role="status"
          className="mb-3 flex shrink-0 items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <span>{fullscreenError}</span>
          <button
            type="button"
            onClick={clearFullscreenError}
            aria-label="Dismiss fullscreen notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="mb-3 flex shrink-0 items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-700/50 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {toastMsg && (
        <div
          role="status"
          className="mb-3 shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
        >
          {toastMsg}
        </div>
      )}
    </>
  );

  // ---------------------------------------------------------------------------
  // VIEW 1: ACTIVE MATCH OR MATCH COMPLETED SCREEN
  // ---------------------------------------------------------------------------
  if (room && room.status !== "waiting") {
    const isPlaying = room.status === "playing";
    const isCompleted = room.status === "completed";
    const isPaused = room.status === "paused_disconnect";
    const isMyTurn = isPlaying && room.currentTurnPlayerId === playerId;
    const winSet = new Set(room.winningCells);

    const gridColsClass =
      room.boardSize === 5
        ? "grid-cols-5 gap-1.5 sm:gap-2"
        : room.boardSize === 4
        ? "grid-cols-4 gap-2 sm:gap-2.5"
        : "grid-cols-3 gap-2.5 sm:gap-3";

    const markSizeClass =
      room.boardSize === 5
        ? "h-7 w-7 sm:h-9 sm:w-9"
        : room.boardSize === 4
        ? "h-9 w-9 sm:h-11 sm:w-11"
        : "h-12 w-12 sm:h-14 sm:w-14";

    const rematch = room.rematch;
    const iRequestedRematch = rematch.requestedBy === playerId;
    const oppRequestedRematch = Boolean(
      rematch.requestedBy && rematch.requestedBy !== playerId
    );
    const canRematch = Boolean(
      isCompleted && opponent && opponent.connected && myPlayer?.connected
    );

    return (
      <div ref={fullscreenContainerRef} className={wrapperClassName}>
        <CelebrationConfetti
          active={Boolean(isCompleted && room.winnerId === playerId)}
        />
        {connectionBar}
        {alertsBlock}

        <div
          className={
            isFullscreen
              ? "flex min-h-0 flex-1 flex-col overflow-y-auto"
              : ""
          }
        >
          {/* Match Header */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                Tic Tac Toe
              </h2>
              {room.mode === "private" && (
                <span className="rounded bg-[var(--surface)] px-2 py-0.5 font-mono text-xs font-semibold tracking-wider text-[var(--text-primary)] ring-1 ring-[var(--border)]">
                  Room {room.roomCode}
                </span>
              )}
              <span className="rounded bg-[var(--surface)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)] ring-1 ring-[var(--border)]">
                {getTttBoardLabel(room.boardSize)}
              </span>
              <span className="rounded bg-[var(--accent)]/12 px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">
                {getTttFormatLabel(room.format)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLeaveClick}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave Match
            </button>
          </div>

          {/* Leave Active Match Confirmation */}
          {confirmLeaveOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Confirm leave active match"
              className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs dark:border-amber-700/50 dark:bg-amber-950/40"
            >
              <p className="font-medium text-amber-900 dark:text-amber-200">
                Leave this active match? Leaving forfeits the match to your
                opponent.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmLeaveOpen(false)}
                  className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 font-medium text-[var(--text-primary)]"
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={executeLeaveRoom}
                  className="h-8 rounded-md bg-rose-600 px-3 font-medium text-white hover:bg-rose-700"
                >
                  Leave Match
                </button>
              </div>
            </div>
          )}

          {/* Scoreboard (Player X vs Player O) */}
          <div className="mb-4 grid grid-cols-3 items-center gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4">
            {/* Player X */}
            <div
              className={`flex items-center gap-2.5 rounded-lg p-1.5 transition-colors ${
                isPlaying && room.currentTurnSymbol === "X"
                  ? "bg-[var(--accent)]/10 ring-1 ring-[var(--accent)]/40"
                  : ""
              }`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] font-mono text-base font-bold text-white">
                X
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                  {playerX?.nickname ?? "Player X"}
                  {playerX?.playerId === playerId && (
                    <span className="ml-1 text-[10px] font-medium text-[var(--accent)]">
                      (You)
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {!playerX?.connected
                    ? "Disconnected"
                    : isPlaying && room.currentTurnSymbol === "X"
                    ? "Your Turn!"
                    : "Waiting"}
                </p>
              </div>
            </div>

            {/* Center Score */}
            <div className="text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Round {Math.max(1, room.currentRound)} · {room.drawCount}{" "}
                {room.drawCount === 1 ? "Draw" : "Draws"}
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)] sm:text-3xl">
                {playerX?.wins ?? 0}
                <span className="mx-1.5 text-[var(--text-muted)]">–</span>
                {playerO?.wins ?? 0}
              </p>
            </div>

            {/* Player O */}
            <div
              className={`flex items-center justify-end gap-2.5 rounded-lg p-1.5 text-right transition-colors ${
                isPlaying && room.currentTurnSymbol === "O"
                  ? "bg-amber-500/12 ring-1 ring-amber-500/40"
                  : ""
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                  {playerO?.nickname ?? "Player O"}
                  {playerO?.playerId === playerId && (
                    <span className="ml-1 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                      (You)
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {!playerO?.connected
                    ? "Disconnected"
                    : isPlaying && room.currentTurnSymbol === "O"
                    ? "Active Turn"
                    : "Waiting"}
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-600 font-mono text-base font-bold text-white">
                O
              </span>
            </div>
          </div>

          {/* Disconnect Pause Banner */}
          {isPaused && (
            <div className="mb-3 flex items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200">
              <Loader2 className="h-4 w-4 animate-spin" />
              Match paused — waiting for disconnected player to reconnect...
            </div>
          )}

          {/* Turn Status Pill */}
          {isPlaying && (
            <div className="mb-3 flex justify-center">
              <span
                className={`rounded-full px-3.5 py-1 text-xs font-semibold ${
                  isMyTurn
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {isMyTurn
                  ? `Your Turn — Place ${myPlayer?.symbol ?? ""}`
                  : `Waiting for ${opponent?.nickname ?? "opponent"} (${room.currentTurnSymbol})...`}
              </span>
            </div>
          )}

          {/* Responsive N×N Interactive Board */}
          <div className="relative mx-auto w-full max-w-[440px]">
            <div
              role="grid"
              aria-label={`${room.boardSize} by ${room.boardSize} Tic Tac Toe board`}
              className={`grid aspect-square w-full rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-2.5 shadow-sm sm:p-3.5 ${gridColsClass}`}
            >
              {room.board.map((cell, idx) => {
                const row = Math.floor(idx / room.boardSize) + 1;
                const col = (idx % room.boardSize) + 1;
                const isWinCell = winSet.has(idx);
                const isLastMove = room.lastMoveIndex === idx;
                const canClick =
                  isMyTurn && cell === null && pendingCell === null;

                return (
                  <button
                    key={idx}
                    type="button"
                    role="gridcell"
                    disabled={!canClick}
                    aria-label={`Row ${row} Column ${col}, ${
                      cell ? `occupied by ${cell}` : "empty"
                    }`}
                    onClick={() => handleCellClick(idx)}
                    className={`tile-3d relative flex items-center justify-center rounded-[10px] border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                      isWinCell
                        ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-400/50 dark:bg-emerald-950/45"
                        : isLastMove
                        ? "border-[var(--accent)] bg-[var(--surface)] ring-2 ring-[var(--accent)]/30"
                        : canClick
                        ? "cursor-pointer border-[var(--border)] bg-[var(--surface)] hover:-translate-y-0.5 hover:border-[var(--accent)] motion-reduce:transform-none"
                        : "cursor-default border-[var(--border)] bg-[var(--surface)]/85"
                    }`}
                  >
                    {cell ? (
                      <SymbolMark symbol={cell} sizeClass={markSizeClass} />
                    ) : pendingCell === idx ? (
                      <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Synchronized 3-2-1 Countdown Overlay */}
            {countdownSeconds !== null && countdownSeconds > 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[14px] bg-[#182230]/40 backdrop-blur-[1px]">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 px-8 py-4 text-center shadow-lg">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--accent)]">
                    Round {room.currentRound} · Get Ready
                  </p>
                  <p className="mt-0.5 font-mono text-5xl font-bold tabular-nums text-[var(--text-primary)]">
                    {countdownSeconds}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Round Result Banner (between rounds) */}
          {room.status === "round_result" && lastRoundResult && (
            <div className="mx-auto mt-4 max-w-[440px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3.5 text-center">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {lastRoundResult.isDraw
                  ? `Round ${lastRoundResult.roundNumber} ended in a Draw!`
                  : `${lastRoundResult.winnerNickname} (${lastRoundResult.winnerSymbol}) wins Round ${lastRoundResult.roundNumber}!`}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Next round starting automatically...
              </p>
            </div>
          )}

          {/* Match Completed Card & Mutual Rematch Controls */}
          {isCompleted && (
            <div className="mx-auto mt-4 w-full max-w-lg rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-900/50 dark:text-amber-200">
                <Trophy className="h-3.5 w-3.5" />
                Match Complete
              </span>
              <h3 className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
                {room.winnerId === playerId
                  ? "You Won the Match!"
                  : room.winnerNickname
                  ? `${room.winnerNickname} Wins!`
                  : "Match Ended in a Draw"}
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Final Score: {playerX?.nickname ?? "X"} {playerX?.wins ?? 0} –{" "}
                {playerO?.wins ?? 0} {playerO?.nickname ?? "O"} ·{" "}
                {room.roundHistory.length}{" "}
                {room.roundHistory.length === 1 ? "round" : "rounds"} played (
                {room.drawCount} {room.drawCount === 1 ? "draw" : "draws"})
                {room.completionReason === "abandonment"
                  ? " · Opponent left/disconnected"
                  : ""}
              </p>

              {/* Host can optionally change settings before rematch */}
              {isHost && canRematch && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
                  {TTT_BOARD_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => handleUpdateSettings({ boardSize: sz })}
                      className={`rounded-md px-2 py-1 font-medium ${
                        room.boardSize === sz
                          ? "bg-[var(--accent)] text-white"
                          : "border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {sz}×{sz}
                    </button>
                  ))}
                  <span className="text-[var(--border-strong)]">|</span>
                  {TTT_FORMATS.map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => handleUpdateSettings({ format: fmt })}
                      className={`rounded-md px-2 py-1 font-medium ${
                        room.format === fmt
                          ? "bg-[var(--accent)] text-white"
                          : "border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {getTttFormatLabel(fmt)}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {canRematch ? (
                  oppRequestedRematch ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          getTttSocket()?.emit("match:rematch-accept")
                        }
                        className="tile-3d inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-medium text-white hover:bg-emerald-700"
                      >
                        <Check className="h-4 w-4" />
                        Accept Rematch
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          getTttSocket()?.emit("match:rematch-decline")
                        }
                        className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--text-primary)]"
                      >
                        <X className="h-4 w-4" />
                        Decline
                      </button>
                    </>
                  ) : iRequestedRematch ? (
                    <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--accent)]/40 bg-[var(--bg)] px-4 text-sm font-medium text-[var(--accent)]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Waiting for opponent to accept...
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        getTttSocket()?.emit("match:rematch-request")
                      }
                      className="tile-3d inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Request Rematch
                    </button>
                  )
                ) : (
                  <span className="text-xs text-[var(--text-muted)]">
                    Opponent is no longer connected for a rematch.
                  </span>
                )}

                <button
                  type="button"
                  onClick={executeLeaveRoom}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  <LogOut className="h-4 w-4" />
                  Return to Menu
                </button>
              </div>
            </div>
          )}

          {/* Session Match History */}
          {room.roundHistory.length > 0 && (
            <div className="mx-auto mt-4 w-full max-w-lg rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Session Match History
              </h3>
              <ul className="space-y-1.5 text-xs">
                {[...room.roundHistory].reverse().map((r) => (
                  <li
                    key={r.roundId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2"
                  >
                    <span className="font-mono font-semibold text-[var(--text-muted)]">
                      R{r.roundNumber}
                    </span>
                    <span className="text-[var(--text-secondary)]">
                      {r.movesPlayed} moves
                    </span>
                    <span
                      className={`font-semibold ${
                        r.isDraw
                          ? "text-[var(--text-muted)]"
                          : r.winnerId === playerId
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {r.isDraw
                        ? "Draw"
                        : r.winnerId === playerId
                        ? `You Won (${r.winnerSymbol})`
                        : `${r.winnerNickname} Won (${r.winnerSymbol})`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 2: 2-PLAYER WAITING LOBBY
  // ---------------------------------------------------------------------------
  if (room && room.status === "waiting") {
    const bothConnected = Boolean(playerX?.connected && playerO?.connected);

    return (
      <div ref={fullscreenContainerRef} className={wrapperClassName}>
        {connectionBar}
        {alertsBlock}

        <div className={isFullscreen ? "min-h-0 flex-1 overflow-y-auto" : ""}>
          {/* Room Header & Share Actions */}
          <div className="mb-5 flex flex-col justify-between gap-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {room.mode === "matchmaking"
                  ? "Random Match Lobby"
                  : "Private Room"}{" "}
                · {room.players.length}/2 Players ·{" "}
                {getTttBoardLabel(room.boardSize)} ·{" "}
                {getTttFormatLabel(room.format)}
              </p>
              {room.mode === "private" && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-2xl font-bold tracking-widest text-[var(--text-primary)]">
                    {room.roomCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(room.roomCode, "code")}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    {copiedType === "code" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedType === "code" ? "Copied" : "Copy Code"}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(inviteUrl, "link")}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    {copiedType === "link" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" />
                    )}
                    {copiedType === "link" ? "Link Copied" : "Copy Invite Link"}
                  </button>
                  {canNativeShare && (
                    <button
                      type="button"
                      onClick={() => void handleNativeShare()}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={executeLeaveRoom}
              className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:self-auto"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave Room
            </button>
          </div>

          {/* Player X & Player O Slots */}
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                { slot: playerX, sym: "X" as const },
                { slot: playerO, sym: "O" as const },
              ] as const
            ).map(({ slot, sym }) =>
              slot ? (
                <div
                  key={slot.playerId}
                  className={`flex flex-col items-center rounded-[12px] border p-5 text-center ${
                    slot.playerId === playerId
                      ? "border-[var(--accent)] bg-[var(--surface)] ring-1 ring-[var(--accent)]/25"
                      : "border-[var(--border)] bg-[var(--surface)]"
                  }`}
                >
                  <div className="mb-2 flex w-full items-center justify-between text-[11px]">
                    {slot.isHost ? (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                        <Crown className="h-3 w-3" />
                        Host · Player {sym}
                      </span>
                    ) : (
                      <span className="font-semibold text-[var(--text-muted)]">
                        Player {sym}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        slot.connected ? "text-emerald-600" : "text-amber-600"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          slot.connected ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                      />
                      {slot.connected ? "Connected" : "Reconnecting"}
                    </span>
                  </div>

                  <span
                    className={`mt-1 flex h-14 w-14 items-center justify-center rounded-full text-lg font-bold text-white ${
                      sym === "X" ? "bg-[var(--accent)]" : "bg-amber-600"
                    }`}
                  >
                    {getInitials(slot.nickname)}
                  </span>
                  <p className="mt-2.5 text-base font-semibold text-[var(--text-primary)]">
                    {slot.nickname}
                    {slot.playerId === playerId && (
                      <span className="ml-1 text-xs font-medium text-[var(--accent)]">
                        (You)
                      </span>
                    )}
                  </p>
                  <span
                    className={`mt-2 rounded-full px-3 py-0.5 text-[11px] font-medium ${
                      slot.isHost || slot.isReady
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : "bg-[var(--surface-subtle)] text-[var(--text-muted)]"
                    }`}
                  >
                    {slot.isHost
                      ? "Room Host"
                      : slot.isReady
                      ? "Ready"
                      : "Not Ready"}
                  </span>
                </div>
              ) : (
                <div
                  key={`empty-${sym}`}
                  className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--bg)]/60 p-8 text-center"
                >
                  <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
                  <p className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">
                    Waiting for Player {sym}...
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Share code{" "}
                    <strong className="font-mono">{room.roomCode}</strong> or
                    copy the invite link above.
                  </p>
                </div>
              )
            )}
          </div>

          {/* Board Size + Format Settings & Start Controls */}
          <div className="mt-5 flex flex-col justify-between gap-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Board:
                </span>
                {TTT_BOARD_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    disabled={!isHost || room.mode === "matchmaking"}
                    onClick={() => handleUpdateSettings({ boardSize: sz })}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-default ${
                      room.boardSize === sz
                        ? "bg-[var(--accent)] text-white"
                        : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] disabled:opacity-60"
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Format:
                </span>
                {TTT_FORMATS.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    disabled={!isHost || room.mode === "matchmaking"}
                    onClick={() => handleUpdateSettings({ format: fmt })}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-default ${
                      room.format === fmt
                        ? "bg-[var(--accent)] text-white"
                        : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] disabled:opacity-60"
                    }`}
                  >
                    {getTttFormatLabel(fmt)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {!isHost && myPlayer && room.mode === "private" && (
                <button
                  type="button"
                  onClick={handleToggleReady}
                  className={`tile-3d inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium ${
                    myPlayer.isReady
                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
                  }`}
                >
                  <Check className="h-4 w-4" />
                  {myPlayer.isReady ? "Ready!" : "Mark Ready"}
                </button>
              )}

              {isHost && room.mode === "private" && (
                <button
                  type="button"
                  disabled={!bothConnected}
                  onClick={handleStartMatch}
                  className="tile-3d inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Play className="h-4 w-4" />
                  Start Match
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 3: TIC TAC TOE MULTIPLAYER HOME SCREEN
  // ---------------------------------------------------------------------------
  return (
    <div ref={fullscreenContainerRef} className={wrapperClassName}>
      {connectionBar}
      {alertsBlock}

      <div
        className={`space-y-6 ${
          isFullscreen ? "min-h-0 flex-1 overflow-y-auto" : ""
        }`}
      >
        {/* Top Nickname & Mini Board Preview Bar */}
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              <MiniBoardPreview />
              <div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Tic Tac Toe Multiplayer
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Challenge a friend or find an opponent online.
                </p>
                <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                  3×3 Classic · 4×4 Advanced · 5×5 Expert · Single Round, Best
                  of 3 &amp; Best of 5
                </p>
              </div>
            </div>

            <div className="w-full md:w-64">
              <label
                htmlFor="ttt-mp-nickname"
                className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
              >
                Player Nickname (2–16 chars)
              </label>
              <input
                id="ttt-mp-nickname"
                type="text"
                minLength={2}
                maxLength={16}
                value={nickname}
                onChange={(e) => {
                  setNickname(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="Enter your nickname..."
                className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Searching Queue State OR Two Main Mode Cards */}
        {isSearching ? (
          <div className="rounded-[12px] border border-[var(--accent)]/40 bg-[var(--bg)] p-8 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[var(--accent)]" />
            <h3 className="mt-3 text-lg font-semibold text-[var(--text-primary)]">
              Finding opponent...
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {queuedCount <= 1
                ? "Waiting for another real player to join the 3×3 Best-of-3 queue."
                : `${queuedCount} players in queue — matching you now!`}
            </p>
            <button
              type="button"
              onClick={handleCancelSearch}
              className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <X className="h-3.5 w-3.5" />
              Cancel Search
            </button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {/* Card A: Create Private Room + Join by Code */}
            <div className="flex flex-col justify-between rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent)]/12 text-[var(--accent)]">
                  <PlusCircle className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                  Create Private Room
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Create a private game and invite your friend using a room
                  code.
                </p>

                {/* Board Size & Format Selection */}
                <div className="mt-4 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      Board:
                    </span>
                    {TTT_BOARD_SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setPreferredSize(sz)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          preferredSize === sz
                            ? "bg-[var(--accent)] text-white"
                            : "border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {getTttBoardLabel(sz)}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      Format:
                    </span>
                    {TTT_FORMATS.map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setPreferredFormat(fmt)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          preferredFormat === fmt
                            ? "bg-[var(--accent)] text-white"
                            : "border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {getTttFormatLabel(fmt)}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={connState !== "connected"}
                  onClick={handleCreateRoom}
                  className="tile-3d mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  Create Room
                </button>
              </div>

              {/* Join Room by Code */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleJoinRoom();
                }}
                className="mt-5 border-t border-[var(--border)] pt-4"
              >
                <label
                  htmlFor="ttt-join-code"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Have a friend&apos;s room code?
                </label>
                <div className="flex gap-2">
                  <input
                    id="ttt-join-code"
                    type="text"
                    maxLength={6}
                    value={joinCodeInput}
                    onChange={(e) =>
                      setJoinCodeInput(normalizeRoomCode(e.target.value))
                    }
                    placeholder="ABC123"
                    className="h-10 min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-sm font-semibold uppercase tracking-widest text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={
                      connState !== "connected" || joinCodeInput.length < 6
                    }
                    className="tile-3d inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-45"
                  >
                    <DoorOpen className="h-4 w-4" />
                    Join Room
                  </button>
                </div>
              </form>
            </div>

            {/* Card B: Find Random Match */}
            <div className="flex flex-col justify-between rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-400">
                  <Search className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                  Find Random Match
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Find an available opponent and start playing automatically.
                </p>

                <ul className="mt-4 space-y-1.5 text-xs text-[var(--text-muted)]">
                  <li>• Real FIFO matchmaking — zero bots or fake players.</li>
                  <li>• Default 3×3 Classic board · Best of 3 format.</li>
                  <li>• Automatic X/O assignment &amp; alternating rematch starter.</li>
                  <li>• Fullscreen mode &amp; live reconnection protection.</li>
                </ul>
              </div>

              <button
                type="button"
                disabled={connState !== "connected"}
                onClick={handleFindMatch}
                className="tile-3d mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2F7D57] px-4 text-sm font-medium text-white hover:bg-[#256747] disabled:opacity-50"
              >
                Find Match
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
