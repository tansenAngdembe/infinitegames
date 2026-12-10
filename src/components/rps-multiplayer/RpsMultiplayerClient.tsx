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
  getFormatLabel,
  normalizeRoomCode,
  RPS_CHOICES,
  sanitizeNickname,
  type RpsChoice,
  type RpsMatchFormat,
  type RpsOnlineStats,
  type RpsPublicRoomState,
  type RpsRoundHistoryEntry,
} from "@/lib/rps-multiplayer/protocol";
import {
  getRpsSocket,
  getStoredRpsNickname,
  getStoredRpsSessionToken,
  setStoredRpsNickname,
  setStoredRpsSessionToken,
} from "@/lib/rps-multiplayer/client";
import { getMultiplayerServerUrl } from "@/lib/multiplayer/client";
import { useGameAudio } from "@/hooks/useGameAudio";
import { useFullscreen } from "@/hooks/useFullscreen";
import { CelebrationConfetti } from "@/components/three/CelebrationConfetti";
import { RpsHandStage3D, type RpsStageVisualState } from "./RpsHandStage3D";

type ConnectionState =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "unconfigured";

const CHOICE_META: Record<
  RpsChoice,
  { label: string; keyHint: string; beats: string }
> = {
  rock: { label: "Rock", keyHint: "1", beats: "Crushes Scissors" },
  paper: { label: "Paper", keyHint: "2", beats: "Covers Rock" },
  scissors: { label: "Scissors", keyHint: "3", beats: "Cuts Paper" },
};

function RpsChoiceIcon({
  choice,
  className = "h-9 w-9",
}: {
  choice: RpsChoice;
  className?: string;
}) {
  if (choice === "rock") {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <polygon
          points="24,6 40,16 37,35 23,42 10,33 12,16"
          fill="currentColor"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (choice === "paper") {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <rect
          x="12"
          y="7"
          width="24"
          height="34"
          rx="4"
          fill="currentColor"
          fillOpacity="0.14"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <line
          x1="17"
          y1="18"
          x2="31"
          y2="18"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1="17"
          y1="26"
          x2="31"
          y2="26"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle
        cx="16"
        cy="34"
        r="5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <circle
        cx="32"
        cy="34"
        r="5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <line
        x1="19"
        y1="29"
        x2="34"
        y2="9"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <line
        x1="29"
        y1="29"
        x2="14"
        y2="9"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function RpsMultiplayerClient() {
  const searchParams = useSearchParams();
  const inviteCodeParam = normalizeRoomCode(searchParams.get("room") ?? "");
  const audio = useGameAudio("rock-paper-scissors");

  const fullscreenContainerRef = useRef<HTMLDivElement>(null);
  const {
    isFullscreen,
    enter: enterFullscreen,
    toggle: toggleFullscreen,
  } = useFullscreen(fullscreenContainerRef);
  const enterFullscreenRef = useRef(enterFullscreen);
  useEffect(() => {
    enterFullscreenRef.current = enterFullscreen;
  }, [enterFullscreen]);

  const [connState, setConnState] = useState<ConnectionState>("connecting");
  const [serverStats, setServerStats] = useState<RpsOnlineStats | null>(null);
  const [playerId, setPlayerId] = useState<string>("");
  const [nickname, setNickname] = useState<string>("");
  const [preferredFormat, setPreferredFormat] = useState<RpsMatchFormat>("bo3");
  const [joinCodeInput, setJoinCodeInput] = useState<string>(inviteCodeParam);

  const [room, setRoom] = useState<RpsPublicRoomState | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [queuedCount, setQueuedCount] = useState(0);

  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [mySubmittedChoice, setMySubmittedChoice] = useState<RpsChoice | null>(
    null
  );
  const [submittingChoice, setSubmittingChoice] = useState(false);
  const [lastRoundResult, setLastRoundResult] =
    useState<RpsRoundHistoryEntry | null>(null);
  const [burstKey, setBurstKey] = useState(0);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);

  const playerIdRef = useRef<string>("");
  const roomRef = useRef<RpsPublicRoomState | null>(null);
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

  // Load saved convenience nickname & detect Web Share API on mount
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const saved = getStoredRpsNickname();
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

  // Socket.IO /rps connection & real-time event listeners
  useEffect(() => {
    const serverUrl = getMultiplayerServerUrl();
    const socket = getRpsSocket();
    if (!serverUrl || !socket) {
      const id = window.requestAnimationFrame(() => setConnState("unconfigured"));
      return () => window.cancelAnimationFrame(id);
    }

    const registerSession = () => {
      hadConnectedRef.current = true;
      setConnState("connected");
      const token = getStoredRpsSessionToken();
      const savedNick = sanitizeNickname(getStoredRpsNickname());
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
      setSubmittingChoice(false);
      setConnState(hadConnectedRef.current ? "reconnecting" : "disconnected");
    };

    const onConnectError = () => {
      setSubmittingChoice(false);
      setConnState(hadConnectedRef.current ? "reconnecting" : "disconnected");
    };

    const onRegistered = (payload: {
      playerId: string;
      sessionToken: string;
      nickname: string;
      activeRoomCode: string | null;
      mySubmittedChoice?: RpsChoice | null;
    }) => {
      playerIdRef.current = payload.playerId;
      setPlayerId(payload.playerId);
      setStoredRpsSessionToken(payload.sessionToken);
      setNickname((curr) => (curr.trim().length >= 2 ? curr : payload.nickname));
      if (payload.mySubmittedChoice !== undefined) {
        setMySubmittedChoice(payload.mySubmittedChoice);
      }
    };

    const onStats = (stats: RpsOnlineStats) => {
      setServerStats(stats);
    };

    const onRoomCreated = ({ room: nextRoom }: { room: RpsPublicRoomState }) => {
      setRoom(nextRoom);
      setIsSearching(false);
      setLastRoundResult(null);
      setMySubmittedChoice(null);
      setCountdownSeconds(null);
      setErrorMsg(null);
    };

    const onRoomJoined = ({
      room: nextRoom,
      playerId: joinedId,
    }: {
      room: RpsPublicRoomState;
      playerId: string;
    }) => {
      setRoom(nextRoom);
      setIsSearching(false);
      setErrorMsg(null);
      if (joinedId !== playerIdRef.current) {
        const joinedPlayer = nextRoom.players.find(
          (p) => p.playerId === joinedId
        );
        audio.play("opponentJoined");
        if (joinedPlayer) {
          showToast(`${joinedPlayer.nickname} joined the room!`);
        }
      }
    };

    const onRoomUpdated = ({ room: nextRoom }: { room: RpsPublicRoomState }) => {
      const prev = roomRef.current;
      // Clear submitted choice when entering a new round countdown or new choosing phase
      if (
        prev &&
        (nextRoom.currentRound !== prev.currentRound ||
          (nextRoom.status === "countdown" && prev.status !== "countdown"))
      ) {
        setMySubmittedChoice(null);
        setSubmittingChoice(false);
        if (nextRoom.currentRound === 1 && prev.status === "completed") {
          setLastRoundResult(null);
          audio.play("newRound");
        }
      }
      if (nextRoom.status === "choosing") {
        setCountdownSeconds(null);
      }
      setRoom(nextRoom);
    };

    const onRoomError = (payload: { code: string; message: string }) => {
      setErrorMsg(payload.message);
      setIsSearching(false);
      setSubmittingChoice(false);
    };

    const onMatchSearching = (payload: { queuedCount: number }) => {
      setIsSearching(true);
      setQueuedCount(payload.queuedCount);
      setErrorMsg(null);
    };

    const onMatchFound = ({ room: nextRoom }: { room: RpsPublicRoomState }) => {
      setIsSearching(false);
      setRoom(nextRoom);
      setLastRoundResult(null);
      setMySubmittedChoice(null);
      setErrorMsg(null);
      audio.play("opponentJoined");
      showToast("Opponent found! Starting match...");
    };

    const onMatchCancelled = () => {
      setIsSearching(false);
      setQueuedCount(0);
    };

    const onMatchCountdown = (payload: {
      roundNumber: number;
      secondsLeft: number;
    }) => {
      setCountdownSeconds(payload.secondsLeft);
      setMySubmittedChoice(null);
      setSubmittingChoice(false);
      void enterFullscreenRef.current();
      audio.play("countdown");
    };

    const onMatchStarted = ({ room: nextRoom }: { room: RpsPublicRoomState }) => {
      setRoom(nextRoom);
      setCountdownSeconds(null);
      setLastRoundResult(null);
      setMySubmittedChoice(null);
      setSubmittingChoice(false);
      audio.play("newRound");
    };

    const onChoiceAccepted = (payload: { choice: RpsChoice }) => {
      setMySubmittedChoice(payload.choice);
      setSubmittingChoice(false);
      audio.play("reveal");
    };

    const onOpponentSubmitted = () => {
      showToast("Opponent locked in their choice!");
    };

    const onRoundResult = (payload: {
      round: RpsRoundHistoryEntry;
      room: RpsPublicRoomState;
    }) => {
      setRoom(payload.room);
      setLastRoundResult(payload.round);
      setSubmittingChoice(false);
      setCountdownSeconds(null);
      setBurstKey((k) => k + 1);

      const myId = playerIdRef.current;
      if (payload.round.isDraw) {
        audio.play("draw");
      } else if (payload.round.winnerId === myId) {
        audio.play("win");
      } else {
        audio.play("loss");
      }
    };

    const onCompleted = (payload: {
      winnerId: string | null;
      reason: "wins" | "abandonment" | "draw_limit";
      room: RpsPublicRoomState;
    }) => {
      setRoom(payload.room);
      setCountdownSeconds(null);
      setSubmittingChoice(false);
      if (payload.reason === "abandonment") {
        showToast("Opponent left or disconnected — match ended.");
      }
      if (payload.winnerId === playerIdRef.current) {
        audio.play("win");
      } else if (payload.winnerId) {
        audio.play("loss");
      } else {
        audio.play("draw");
      }
    };

    const onRematchRequested = (payload: {
      requestedBy: string;
      requesterNickname: string;
    }) => {
      if (payload.requestedBy !== playerIdRef.current) {
        showToast(`${payload.requesterNickname} wants a rematch!`);
      }
    };

    const onRematchUpdated = (payload: {
      status: "pending" | "accepted" | "declined";
      room: RpsPublicRoomState;
    }) => {
      setRoom(payload.room);
      if (payload.status === "declined") {
        showToast("Rematch was declined.");
      } else if (payload.status === "accepted") {
        setLastRoundResult(null);
        setMySubmittedChoice(null);
        showToast("Rematch accepted! Starting fresh match...");
      }
    };

    const onPlayerDisconnected = (payload: {
      playerId: string;
      nickname: string;
    }) => {
      if (payload.playerId !== playerIdRef.current) {
        audio.play("opponentDisconnected");
        showToast(`${payload.nickname} disconnected — waiting for reconnect...`);
      }
    };

    const onPlayerReconnected = (payload: {
      playerId: string;
      nickname: string;
    }) => {
      if (payload.playerId !== playerIdRef.current) {
        audio.play("opponentJoined");
        showToast(`${payload.nickname} reconnected!`);
      }
    };

    const onMatchError = (payload: { message: string }) => {
      setErrorMsg(payload.message);
      setSubmittingChoice(false);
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
    socket.on("match:choice-accepted", onChoiceAccepted);
    socket.on("match:opponent-submitted", onOpponentSubmitted);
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
      socket.off("match:choice-accepted", onChoiceAccepted);
      socket.off("match:opponent-submitted", onOpponentSubmitted);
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
    setStoredRpsNickname(clean);
    setNickname(clean);
    setErrorMsg(null);
    return clean;
  };

  const handleCreateRoom = () => {
    const validNick = validateNickname();
    if (!validNick) return;
    const socket = getRpsSocket();
    if (!socket?.connected) {
      setErrorMsg("Not connected to the multiplayer server yet.");
      return;
    }
    socket.emit("room:create", {
      nickname: validNick,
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
    const socket = getRpsSocket();
    if (!socket?.connected) {
      setErrorMsg("Not connected to the multiplayer server yet.");
      return;
    }
    socket.emit("room:join", { roomCode: code, nickname: validNick });
  };

  const handleFindMatch = () => {
    const validNick = validateNickname();
    if (!validNick) return;
    const socket = getRpsSocket();
    if (!socket?.connected) {
      setErrorMsg("Not connected to the multiplayer server yet.");
      return;
    }
    setErrorMsg(null);
    socket.emit("match:find", { nickname: validNick });
  };

  const handleCancelSearch = () => {
    getRpsSocket()?.emit("match:cancel-search");
    setIsSearching(false);
  };

  const handleUpdateFormat = (fmt: RpsMatchFormat) => {
    setPreferredFormat(fmt);
    if (room && room.hostPlayerId === playerId) {
      getRpsSocket()?.emit("room:update-format", { format: fmt });
    }
  };

  const handleToggleReady = () => {
    const me = room?.players.find((p) => p.playerId === playerId);
    if (!me) return;
    getRpsSocket()?.emit("room:ready", { ready: !me.isReady });
  };

  const handleStartMatch = () => {
    setErrorMsg(null);
    getRpsSocket()?.emit("match:start");
  };

  const handleSubmitChoice = useCallback(
    (choice: RpsChoice) => {
      const currentRoom = roomRef.current;
      if (!currentRoom || currentRoom.status !== "choosing") return;
      if (mySubmittedChoice !== null || submittingChoice) return;
      const socket = getRpsSocket();
      if (!socket?.connected) {
        setErrorMsg("Connection lost — waiting to reconnect.");
        return;
      }
      setSubmittingChoice(true);
      setErrorMsg(null);
      socket.emit("match:submit-choice", {
        roundNumber: currentRoom.currentRound,
        choice,
      });
    },
    [mySubmittedChoice, submittingChoice]
  );

  // Keyboard shortcuts (1 = Rock, 2 = Paper, 3 = Scissors) during choosing phase
  useEffect(() => {
    if (!room || room.status !== "choosing") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      ) {
        return;
      }
      if (e.key === "1") handleSubmitChoice("rock");
      if (e.key === "2") handleSubmitChoice("paper");
      if (e.key === "3") handleSubmitChoice("scissors");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSubmitChoice, room]);

  const executeLeaveRoom = () => {
    getRpsSocket()?.emit("room:leave");
    setRoom(null);
    setLastRoundResult(null);
    setMySubmittedChoice(null);
    setCountdownSeconds(null);
    setConfirmLeaveOpen(false);
    setErrorMsg(null);
  };

  const handleLeaveClick = () => {
    if (
      room &&
      (room.status === "countdown" ||
        room.status === "choosing" ||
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
      ? `${window.location.origin}/games/rock-paper-scissors-multiplayer?room=${room.roomCode}`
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
        title: "Rock Paper Scissors Multiplayer — PlayGrid",
        text: `Join my Rock Paper Scissors match! Room code: ${room.roomCode}`,
        url: inviteUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const myPlayer = room?.players.find((p) => p.playerId === playerId) ?? null;
  const opponent = room?.players.find((p) => p.playerId !== playerId) ?? null;
  const isHost = Boolean(room && room.hostPlayerId === playerId);

  // ---------------------------------------------------------------------------
  // SHARED CONNECTION & LIVE SERVER STATUS BAR
  // ---------------------------------------------------------------------------
  const connectionBar = (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs">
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

      <Link
        href="/games/rock-paper-scissors"
        className="font-medium text-[var(--accent)] hover:underline"
      >
        Play Solo vs CPU
      </Link>
    </div>
  );

  const alertsBlock = (
    <>
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-700/50 dark:bg-rose-950/40 dark:text-rose-200"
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
          className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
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
    const isCompleted = room.status === "completed";
    const isChoosing = room.status === "choosing";
    const isPaused = room.status === "paused_disconnect";
    const isReveal = room.status === "round_result" || isCompleted;

    const latestRound =
      lastRoundResult ??
      (room.roundHistory.length > 0
        ? room.roundHistory[room.roundHistory.length - 1]
        : null);

    const revealedMyChoice =
      isReveal && latestRound && playerId
        ? latestRound.choices[playerId] ?? null
        : mySubmittedChoice;
    const revealedOppChoice =
      isReveal && latestRound && opponent
        ? latestRound.choices[opponent.playerId] ?? null
        : null;

    const myOutcome: "win" | "loss" | "draw" | null =
      isReveal && latestRound
        ? latestRound.isDraw
          ? "draw"
          : latestRound.winnerId === playerId
          ? "win"
          : "loss"
        : null;

    const visual: RpsStageVisualState = {
      phase:
        room.status === "countdown"
          ? "countdown"
          : isReveal && latestRound
          ? "revealed"
          : isChoosing
          ? "choosing"
          : "idle",
      myChoice: revealedMyChoice,
      opponentChoice: revealedOppChoice,
      mySubmitted: Boolean(myPlayer?.hasSubmittedChoice || mySubmittedChoice),
      opponentSubmitted: Boolean(opponent?.hasSubmittedChoice),
      outcome: myOutcome,
      burstKey,
    };

    const rematch = room.rematch;
    const iRequestedRematch = rematch.requestedBy === playerId;
    const oppRequestedRematch = Boolean(
      rematch.requestedBy && rematch.requestedBy !== playerId
    );
    const canRematch = Boolean(
      isCompleted && opponent && opponent.connected && myPlayer?.connected
    );

    return (
      <div
        ref={fullscreenContainerRef}
        className={`relative ${
          isFullscreen
            ? "fixed inset-0 z-50 flex h-screen w-screen flex-col justify-center overflow-y-auto bg-[var(--bg)] p-4 sm:p-6"
            : ""
        }`}
      >
        <div className="mb-2 flex justify-end">
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exit Fullscreen</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Fullscreen</span>
              </>
            )}
          </button>
        </div>
        <CelebrationConfetti
          active={Boolean(isCompleted && room.winnerId === playerId)}
        />
        {connectionBar}
        {alertsBlock}

        {/* Match Header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] sm:text-base">
              Rock Paper Scissors
            </h2>
            {room.mode === "private" && (
              <span className="rounded bg-[var(--surface)] px-2 py-0.5 font-mono text-xs font-semibold tracking-wider text-[var(--text-primary)] ring-1 ring-[var(--border)]">
                Room {room.roomCode}
              </span>
            )}
            <span className="rounded bg-[var(--accent)]/12 px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">
              {getFormatLabel(room.format)} (First to {room.targetWins})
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

        {/* Leave Confirmation Modal */}
        {confirmLeaveOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm leave active match"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-amber-300 bg-amber-50 px-4 py-3 text-xs dark:border-amber-700/50 dark:bg-amber-950/40"
          >
            <p className="font-medium text-amber-900 dark:text-amber-200">
              Leave this active match? Leaving early forfeits the match to your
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

        {/* Scoreboard */}
        <div className="mb-4 grid grid-cols-3 items-center gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3.5 sm:p-4">
          {/* Player 1 (You) */}
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-bold text-white">
              {getInitials(myPlayer?.nickname ?? nickname)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                {myPlayer?.nickname ?? "You"}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {!myPlayer?.connected
                  ? "Disconnected"
                  : myPlayer.hasSubmittedChoice || mySubmittedChoice
                  ? "Choice Locked"
                  : isChoosing
                  ? "Choosing..."
                  : "Ready"}
              </p>
            </div>
          </div>

          {/* Center Score & Round */}
          <div className="text-center">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Round {Math.max(1, room.currentRound)} · {room.drawCount}{" "}
              {room.drawCount === 1 ? "Draw" : "Draws"}
            </p>
            <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)] sm:text-3xl">
              {myPlayer?.wins ?? 0}
              <span className="mx-1.5 text-[var(--text-muted)]">–</span>
              {opponent?.wins ?? 0}
            </p>
          </div>

          {/* Player 2 (Opponent) */}
          <div className="flex items-center justify-end gap-2.5 text-right">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                {opponent?.nickname ?? "Opponent"}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {!opponent
                  ? "Left"
                  : !opponent.connected
                  ? "Disconnected..."
                  : opponent.hasSubmittedChoice
                  ? "Choice Locked"
                  : isChoosing
                  ? "Choosing..."
                  : "Ready"}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-600 text-xs font-bold text-white">
              {getInitials(opponent?.nickname ?? "?")}
            </span>
          </div>
        </div>

        {/* Disconnect Pause Banner */}
        {isPaused && (
          <div className="mb-4 flex items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200">
            <Loader2 className="h-4 w-4 animate-spin" />
            Match paused — waiting for disconnected player to reconnect...
          </div>
        )}

        {/* 3D Dual-Hand Arena */}
        <RpsHandStage3D
          visual={visual}
          myLabel={myPlayer?.nickname ?? "You"}
          opponentLabel={opponent?.nickname ?? "Opponent"}
          countdownSeconds={countdownSeconds}
        />

        {/* Round Result Banner */}
        {room.status === "round_result" && latestRound && (
          <div
            className={`mt-4 rounded-[10px] border p-4 text-center ${
              latestRound.isDraw
                ? "border-[var(--border)] bg-[var(--bg)]"
                : latestRound.winnerId === playerId
                ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-700/50 dark:bg-emerald-950/35"
                : "border-rose-300 bg-rose-50/70 dark:border-rose-700/50 dark:bg-rose-950/35"
            }`}
          >
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {latestRound.summary}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Next round starting automatically...
            </p>
          </div>
        )}

        {/* Choice Cards (Active Round) */}
        {!isCompleted && (
          <div className="mt-5">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-primary)]">
                {mySubmittedChoice
                  ? `You locked in ${CHOICE_META[mySubmittedChoice].label} — Waiting for opponent...`
                  : isChoosing
                  ? "Choose your move (hidden until both submit):"
                  : room.status === "countdown"
                  ? "Get ready for the round..."
                  : "Round revealed"}
              </span>
              <span className="hidden text-[11px] text-[var(--text-muted)] sm:inline">
                Keys 1 · 2 · 3
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {RPS_CHOICES.map((choice) => {
                const isSelected = mySubmittedChoice === choice;
                const isDisabled =
                  !isChoosing || mySubmittedChoice !== null || submittingChoice;
                return (
                  <button
                    key={choice}
                    type="button"
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    aria-label={`Choose ${CHOICE_META[choice].label} (key ${CHOICE_META[choice].keyHint})`}
                    onClick={() => handleSubmitChoice(choice)}
                    className={`tile-3d flex flex-col items-center justify-center rounded-[12px] border px-3 py-5 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed ${
                      isSelected
                        ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)] ring-2 ring-[var(--accent)]/35"
                        : isDisabled
                        ? "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] opacity-55"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:-translate-y-0.5 hover:border-[var(--accent)]"
                    }`}
                  >
                    <RpsChoiceIcon
                      choice={choice}
                      className="h-10 w-10 sm:h-12 sm:w-12"
                    />
                    <span className="mt-2 text-sm font-semibold sm:text-base">
                      {CHOICE_META[choice].label}
                    </span>
                    <span className="mt-0.5 hidden text-[11px] text-[var(--text-muted)] sm:block">
                      {CHOICE_META[choice].beats}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Match Completed Card + Two-Player Rematch Controls */}
        {isCompleted && (
          <div className="mt-5 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-5 text-center">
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
              Final Score: {myPlayer?.wins ?? 0} – {opponent?.wins ?? 0} ·{" "}
              {room.roundHistory.length} rounds played ({room.drawCount}{" "}
              {room.drawCount === 1 ? "draw" : "draws"})
              {room.completionReason === "abandonment"
                ? " · Opponent disconnected/left"
                : ""}
            </p>

            {/* Host can optionally change format before rematch */}
            {isHost && canRematch && (
              <div className="mt-4 flex items-center justify-center gap-2 text-xs">
                <span className="text-[var(--text-muted)]">Next Format:</span>
                {(["bo3", "bo5"] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => handleUpdateFormat(fmt)}
                    className={`rounded-md px-2.5 py-1 font-medium ${
                      room.format === fmt
                        ? "bg-[var(--accent)] text-white"
                        : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {getFormatLabel(fmt)}
                  </button>
                ))}
              </div>
            )}

            {/* Rematch Request / Accept / Decline Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {canRematch ? (
                oppRequestedRematch ? (
                  <>
                    <button
                      type="button"
                      onClick={() => getRpsSocket()?.emit("match:rematch-accept")}
                      className="tile-3d inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-medium text-white hover:bg-emerald-700"
                    >
                      <Check className="h-4 w-4" />
                      Accept Rematch
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        getRpsSocket()?.emit("match:rematch-decline")
                      }
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                    >
                      <X className="h-4 w-4" />
                      Decline
                    </button>
                  </>
                ) : iRequestedRematch ? (
                  <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--accent)]/40 bg-[var(--surface)] px-4 text-sm font-medium text-[var(--accent)]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Waiting for opponent to accept...
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => getRpsSocket()?.emit("match:rematch-request")}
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
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
              >
                <LogOut className="h-4 w-4" />
                Return to Game Menu
              </button>
            </div>
          </div>
        )}

        {/* Session Round History */}
        {room.roundHistory.length > 0 && (
          <div className="mt-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Match Round History
            </h3>
            <ul className="space-y-1.5 text-xs">
              {[...room.roundHistory].reverse().map((r) => {
                const mine = playerId ? r.choices[playerId] : undefined;
                const theirs = opponent ? r.choices[opponent.playerId] : undefined;
                return (
                  <li
                    key={r.roundNumber}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2"
                  >
                    <span className="font-mono font-semibold text-[var(--text-muted)]">
                      R{r.roundNumber}
                    </span>
                    <span className="text-[var(--text-primary)]">
                      <strong className="capitalize">{mine ?? "-"}</strong> vs{" "}
                      <strong className="capitalize">{theirs ?? "-"}</strong>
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
                        ? "You Won"
                        : `${r.winnerNickname ?? "Opponent"} Won`}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 2: 2-PLAYER WAITING LOBBY
  // ---------------------------------------------------------------------------
  if (room && room.status === "waiting") {
    const p1 = room.players[0] ?? null;
    const p2 = room.players[1] ?? null;
    const bothConnected = Boolean(p1?.connected && p2?.connected);

    return (
      <div>
        {connectionBar}
        {alertsBlock}

        {/* Room Code & Share Bar */}
        <div className="mb-5 flex flex-col justify-between gap-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {room.mode === "matchmaking"
                ? "Random Match Room"
                : "Private Room"}{" "}
              · {room.players.length}/2 Players · {getFormatLabel(room.format)}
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

        {/* Two Player Slots */}
        <div className="grid gap-4 sm:grid-cols-2">
          {[p1, p2].map((slot, idx) =>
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
                      Host
                    </span>
                  ) : (
                    <span className="text-[var(--text-muted)]">
                      Player {idx + 1}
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
                    idx === 0 ? "bg-[var(--accent)]" : "bg-amber-600"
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
                key={`empty-${idx}`}
                className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--bg)]/60 p-8 text-center"
              >
                <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
                <p className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">
                  Waiting for opponent...
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Share room code{" "}
                  <strong className="font-mono">{room.roomCode}</strong> or the
                  invite link above.
                </p>
              </div>
            )
          )}
        </div>

        {/* Format Selector + Start Controls */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Match Format:
            </span>
            {(["bo3", "bo5"] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                disabled={!isHost || room.mode === "matchmaking"}
                onClick={() => handleUpdateFormat(fmt)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-default ${
                  room.format === fmt
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60"
                }`}
              >
                {getFormatLabel(fmt)}
              </button>
            ))}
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
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 3: RPS MULTIPLAYER HOME SCREEN (Create Room / Find Match / Join Code)
  // ---------------------------------------------------------------------------
  return (
    <div className="space-y-6">
      {connectionBar}
      {alertsBlock}

      {/* Top Nickname & Quick Preview Bar */}
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Rock Paper Scissors Multiplayer
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Challenge a friend or find an opponent online. No registration
              required.
            </p>
          </div>

          <div className="w-full sm:w-64">
            <label
              htmlFor="rps-mp-nickname"
              className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
            >
              Player Nickname (2–16 chars)
            </label>
            <input
              id="rps-mp-nickname"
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

        {/* Visual Rock / Paper / Scissors Preview + Format Info */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3.5 text-xs text-[var(--text-secondary)]">
          <div className="flex flex-wrap items-center gap-3">
            {RPS_CHOICES.map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--surface)] px-2.5 py-1 font-medium text-[var(--text-primary)] ring-1 ring-[var(--border)]"
              >
                <RpsChoiceIcon choice={c} className="h-4 w-4 text-[var(--accent)]" />
                {CHOICE_META[c].label}
              </span>
            ))}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Best of 3 (first to 2) &amp; Best of 5 (first to 3) · Choices stay
            hidden until simultaneous reveal
          </span>
        </div>
      </div>

      {/* Searching State OR Two Main Mode Cards */}
      {isSearching ? (
        <div className="rounded-[12px] border border-[var(--accent)]/40 bg-[var(--bg)] p-8 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-[var(--accent)]" />
          <h3 className="mt-3 text-lg font-semibold text-[var(--text-primary)]">
            Finding an opponent...
          </h3>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {queuedCount <= 1
              ? "Waiting for another real player to enter the queue. Keep this tab open or invite a friend with a private room."
              : `${queuedCount} players in queue — pairing you now!`}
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
                Create a private room and invite a friend using a room code.
              </p>

              <div className="mt-4 flex items-center gap-2">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Format:
                </span>
                {(["bo3", "bo5"] as const).map((fmt) => (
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
                    {getFormatLabel(fmt)}
                  </button>
                ))}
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
                htmlFor="rps-join-code"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Or join a friend&apos;s room code:
              </label>
              <div className="flex gap-2">
                <input
                  id="rps-join-code"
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
                Find another available player and start a match automatically.
              </p>

              <ul className="mt-4 space-y-1.5 text-xs text-[var(--text-muted)]">
                <li>• Real live FIFO queue — zero bots or fake players.</li>
                <li>• Default Best of 3 match format (first to 2 wins).</li>
                <li>• Synchronized 3-2-1 countdown &amp; instant rematch option.</li>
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
  );
}
