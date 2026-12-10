"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { BIRDS_BY_ID, type BirdId } from "@/lib/multiplayer/birds";
import {
  ENVIRONMENTS_BY_ID,
  LEVELS_BY_ID,
  pickRandomEnvironment,
  type CountryEnvironmentId,
  type FlappyGameMode,
  type FlappyLevelId,
} from "@/lib/multiplayer/gameConfig";
import {
  getMultiplayerServerUrl,
  getMultiplayerSocket,
  getStoredBirdId,
  getStoredGameMode,
  getStoredLevel,
  getStoredNickname,
  getStoredSessionToken,
  setStoredBirdId,
  setStoredGameMode,
  setStoredLevel,
  setStoredNickname,
  setStoredSessionToken,
} from "@/lib/multiplayer/client";
import {
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS,
  normalizeRoomCode,
  sanitizeNickname,
  type GameStateSnapshot,
  type MatchFinishedPayload,
  type MatchPlayerSnapshot,
  type PublicRoomState,
} from "@/lib/multiplayer/protocol";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useMultiplayerAudio } from "@/hooks/useMultiplayerAudio";
import { BirdBadgeSvg } from "./BirdBadgeSvg";
import { BirdPreview3D } from "./BirdPreview3D";
import { BirdSelector } from "./BirdSelector";
import { FlappyMultiplayerArena } from "./FlappyMultiplayerArena";
import { MatchSettingsSelector } from "./MatchSettingsSelector";
import { CelebrationConfetti } from "@/components/three/CelebrationConfetti";

interface FlappyMultiplayerClientProps {
  /** When set (e.g. /games/flappy-multiplayer/room/ABC123), opens room flow directly */
  initialRoomCode?: string;
}

type ConnectionState =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "unconfigured";

function computeHudSignature(players: MatchPlayerSnapshot[]): string {
  return players
    .map(
      (p) =>
        `${p.playerId}:${p.birdId}:${p.nickname}:${p.score}:${p.lives}:${
          p.invulnerable ? 1 : 0
        }:${p.alive ? 1 : 0}:${p.connected ? 1 : 0}:${p.rank}`
    )
    .join("|");
}

export function FlappyMultiplayerClient({
  initialRoomCode,
}: FlappyMultiplayerClientProps) {
  const router = useRouter();
  const { play: playAudio } = useMultiplayerAudio();
  const routerRef = useRef(router);
  const initialRoomCodeRef = useRef(initialRoomCode);

  // Fullscreen container ref & browser Fullscreen API controller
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

  useEffect(() => {
    routerRef.current = router;
    initialRoomCodeRef.current = initialRoomCode;
  }, [router, initialRoomCode]);

  const [connState, setConnState] = useState<ConnectionState>("connecting");
  const [playerId, setPlayerId] = useState<string>("");
  const [nickname, setNickname] = useState<string>("");
  const [selectedBird, setSelectedBird] = useState<BirdId>("sunny");
  const [selectedLevel, setSelectedLevel] = useState<FlappyLevelId>(1);
  const [selectedGameMode, setSelectedGameMode] =
    useState<FlappyGameMode>("classic");
  const [previewEnvId, setPreviewEnvId] =
    useState<CountryEnvironmentId>("china");
  const [pendingBirdId, setPendingBirdId] = useState<BirdId | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState<string>(
    initialRoomCode ? normalizeRoomCode(initialRoomCode) : ""
  );

  const [room, setRoom] = useState<PublicRoomState | null>(null);
  const [matchmakingState, setMatchmakingState] = useState<{
    active: boolean;
    queuedCount: number;
    maxPlayers: number;
  }>({ active: false, queuedCount: 0, maxPlayers: MAX_ROOM_PLAYERS });

  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [hudPlayers, setHudPlayers] = useState<MatchPlayerSnapshot[]>([]);
  const [matchResult, setMatchResult] = useState<MatchFinishedPayload | null>(
    null
  );

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);

  // High-frequency mutable refs (never trigger 20Hz React re-renders!)
  const gameStateRef = useRef<GameStateSnapshot | null>(null);
  const hudSignatureRef = useRef<string>("");
  const pendingScoreBurstRef = useRef<string | null>(null);
  const pendingHitBurstRef = useRef<string | null>(null);
  const pendingElimBurstRef = useRef<string | null>(null);
  const flapSeqRef = useRef<number>(0);
  const playerIdRef = useRef<string>("");
  const roomRef = useRef<PublicRoomState | null>(null);
  const hadConnectedOnceRef = useRef<boolean>(false);
  const pendingBirdTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    playerIdRef.current = playerId;
  }, [playerId]);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  const clearPendingBird = useCallback(() => {
    if (pendingBirdTimeoutRef.current !== null) {
      window.clearTimeout(pendingBirdTimeoutRef.current);
      pendingBirdTimeoutRef.current = null;
    }
    setPendingBirdId(null);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Load per-tab session bird choice, saved nickname, level, mode & preview environment on mount
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const savedNick = getStoredNickname();
      const savedBird = getStoredBirdId();
      if (savedNick) setNickname(savedNick);
      setSelectedBird(savedBird);
      setSelectedLevel(getStoredLevel());
      setSelectedGameMode(getStoredGameMode());
      setPreviewEnvId(pickRandomEnvironment());
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Socket.IO connection & real-time event listeners
  useEffect(() => {
    const serverUrl = getMultiplayerServerUrl();
    const socket = getMultiplayerSocket();
    if (!serverUrl || !socket) {
      const id = window.requestAnimationFrame(() => setConnState("unconfigured"));
      return () => window.cancelAnimationFrame(id);
    }

    const syncLocalBirdFromRoom = (nextRoom: PublicRoomState) => {
      const myId = playerIdRef.current;
      if (!myId) return;
      const mySlot = nextRoom.players.find((p) => p.playerId === myId);
      if (mySlot) {
        setSelectedBird(mySlot.birdId);
        setStoredBirdId(mySlot.birdId);
      }
    };

    const applyGameSnapshot = (snapshot: GameStateSnapshot) => {
      gameStateRef.current = snapshot;
      const nextSig = computeHudSignature(snapshot.players);
      if (nextSig !== hudSignatureRef.current) {
        hudSignatureRef.current = nextSig;
        setHudPlayers(snapshot.players);
      }
    };

    const initializeSession = () => {
      hadConnectedOnceRef.current = true;
      setConnState("connected");
      const token = getStoredSessionToken();
      const savedNick = sanitizeNickname(getStoredNickname());
      const savedBird = getStoredBirdId();
      socket.emit("player:initialize", {
        sessionToken: token ?? undefined,
        nickname: savedNick.length >= 2 ? savedNick : undefined,
        birdId: savedBird,
      });
    };

    const onConnect = () => {
      setErrorMsg(null);
      initializeSession();
    };

    const onDisconnect = () => {
      clearPendingBird();
      setConnState(hadConnectedOnceRef.current ? "reconnecting" : "disconnected");
    };

    const onConnectError = () => {
      clearPendingBird();
      setConnState(hadConnectedOnceRef.current ? "reconnecting" : "disconnected");
    };

    const onPlayerInitialized = (payload: {
      playerId: string;
      sessionToken: string;
      nickname: string;
      birdId: BirdId;
      activeRoomCode: string | null;
    }) => {
      playerIdRef.current = payload.playerId;
      setPlayerId(payload.playerId);
      setStoredSessionToken(payload.sessionToken);
      setNickname((curr) => (curr.trim().length >= 2 ? curr : payload.nickname));
      setSelectedBird(payload.birdId);
      setStoredBirdId(payload.birdId);

      if (payload.activeRoomCode) {
        socket.emit("game:request-state");
      }
    };

    const onProfileUpdated = (payload: {
      playerId: string;
      nickname: string;
      birdId: BirdId;
    }) => {
      if (payload.playerId === playerIdRef.current) {
        clearPendingBird();
        setSelectedBird(payload.birdId);
        setStoredBirdId(payload.birdId);
        setErrorMsg(null);
        if (roomRef.current?.status === "waiting") {
          showToast(`Selected ${BIRDS_BY_ID[payload.birdId].name}!`);
        }
      }
    };

    const onRoomCreated = ({ room: nextRoom }: { room: PublicRoomState }) => {
      clearPendingBird();
      gameStateRef.current = null;
      hudSignatureRef.current = "";
      setHudPlayers([]);
      setRoom(nextRoom);
      syncLocalBirdFromRoom(nextRoom);
      setMatchResult(null);
      setCountdownSeconds(null);
      setMatchmakingState((m) => ({ ...m, active: false }));
      setErrorMsg(null);
      playAudio("roomCreated");
      if (!initialRoomCodeRef.current) {
        routerRef.current.push(
          `/games/flappy-multiplayer/room/${nextRoom.roomCode}`
        );
      }
    };

    const onRoomUpdated = ({ room: nextRoom }: { room: PublicRoomState }) => {
      const prev = roomRef.current;
      // Play ready sound when another player toggles ready
      if (
        prev &&
        prev.roomCode === nextRoom.roomCode &&
        nextRoom.status === "waiting"
      ) {
        const newlyReady = nextRoom.players.some((p) => {
          if (p.playerId === playerIdRef.current) return false;
          const old = prev.players.find((o) => o.playerId === p.playerId);
          return p.isReady && old && !old.isReady;
        });
        if (newlyReady) {
          playAudio("opponentReady");
        }
      }
      // Clear finished screen when room resets for rematch
      if (prev?.status === "finished" && nextRoom.status === "waiting") {
        gameStateRef.current = null;
        hudSignatureRef.current = "";
        setHudPlayers([]);
        setMatchResult(null);
        setCountdownSeconds(null);
        playAudio("rematch");
      }
      setRoom(nextRoom);
      syncLocalBirdFromRoom(nextRoom);
      setMatchmakingState((m) => ({ ...m, active: false }));
    };

    const onPlayerJoined = ({
      player,
      room: nextRoom,
      reassignedFromBirdId,
    }: {
      roomCode: string;
      player: PublicRoomState["players"][number];
      room: PublicRoomState;
      reassignedFromBirdId?: BirdId;
    }) => {
      setRoom(nextRoom);
      syncLocalBirdFromRoom(nextRoom);
      if (player.playerId === playerIdRef.current) {
        if (reassignedFromBirdId) {
          const oldName = BIRDS_BY_ID[reassignedFromBirdId].name;
          const newName = BIRDS_BY_ID[player.birdId].name;
          showToast(
            `${oldName} was already taken in this room — assigned ${newName}. You can switch birds below.`
          );
        }
      } else {
        playAudio("playerJoined");
        showToast(
          `${player.nickname} joined with ${BIRDS_BY_ID[player.birdId].name}.`
        );
      }
    };

    const onPlayerLeft = ({
      nickname: leftNick,
      playerId: leftId,
      room: nextRoom,
    }: {
      roomCode: string;
      playerId: string;
      nickname: string;
      room: PublicRoomState | null;
    }) => {
      if (leftId === playerIdRef.current) {
        gameStateRef.current = null;
        hudSignatureRef.current = "";
        setHudPlayers([]);
        setRoom(null);
        setMatchResult(null);
      } else {
        setRoom(nextRoom);
        showToast(`${leftNick} left the room.`);
      }
    };

    const onRoomError = (payload: { code: string; message: string }) => {
      clearPendingBird();
      setErrorMsg(payload.message);
      setMatchmakingState((m) => ({ ...m, active: false }));
    };

    const onMatchmakingSearching = (payload: {
      queuedCount: number;
      maxPlayers: number;
    }) => {
      setMatchmakingState({
        active: true,
        queuedCount: payload.queuedCount,
        maxPlayers: payload.maxPlayers,
      });
    };

    const onMatchmakingFound = (payload: {
      queuedCount: number;
      maxPlayers: number;
    }) => {
      setMatchmakingState({
        active: true,
        queuedCount: payload.queuedCount,
        maxPlayers: payload.maxPlayers,
      });
      playAudio("playerJoined");
    };

    const onMatchmakingMatched = ({
      room: matchedRoom,
    }: {
      room: PublicRoomState;
    }) => {
      clearPendingBird();
      gameStateRef.current = null;
      hudSignatureRef.current = "";
      setHudPlayers([]);
      setMatchmakingState({
        active: false,
        queuedCount: 0,
        maxPlayers: MAX_ROOM_PLAYERS,
      });
      setRoom(matchedRoom);
      syncLocalBirdFromRoom(matchedRoom);
      setMatchResult(null);
      playAudio("roomCreated");
      if (!initialRoomCodeRef.current) {
        routerRef.current.push(
          `/games/flappy-multiplayer/room/${matchedRoom.roomCode}`
        );
      }
    };

    const onCountdown = (payload: { secondsLeft: number }) => {
      clearPendingBird();
      setMatchResult(null);
      setCountdownSeconds(payload.secondsLeft);
      void enterFullscreenRef.current();
      playAudio("countdown");
    };

    const onGameStarted = (payload: { initialState: GameStateSnapshot }) => {
      flapSeqRef.current = 0;
      setCountdownSeconds(null);
      setMatchResult(null);
      applyGameSnapshot(payload.initialState);
      playAudio("matchStart");
    };

    const onGameState = (snapshot: GameStateSnapshot) => {
      applyGameSnapshot(snapshot);
    };

    const onPlayerScored = (payload: { playerId: string }) => {
      pendingScoreBurstRef.current = payload.playerId;
      if (payload.playerId === playerIdRef.current) {
        playAudio("score");
      }
    };

    const onPlayerHit = (payload: {
      playerId: string;
      nickname: string;
      livesRemaining: number;
      maxLives: number;
    }) => {
      pendingHitBurstRef.current = payload.playerId;
      if (payload.playerId === playerIdRef.current) {
        playAudio("collision");
        showToast(
          `Lost 1 life — ${payload.livesRemaining}/${payload.maxLives} remaining (brief recovery shield)`
        );
      } else {
        showToast(
          `${payload.nickname} lost a life (${payload.livesRemaining}/${payload.maxLives} left)`
        );
      }
    };

    const onPlayerEliminated = (payload: {
      playerId: string;
      nickname: string;
      finalScore: number;
    }) => {
      pendingElimBurstRef.current = payload.playerId;
      if (payload.playerId === playerIdRef.current) {
        playAudio("collision");
      } else {
        playAudio("elimination");
        showToast(`${payload.nickname} eliminated (${payload.finalScore} pts)`);
      }
    };

    const onPlayerDisconnected = (payload: {
      playerId: string;
      nickname: string;
    }) => {
      if (payload.playerId !== playerIdRef.current) {
        playAudio("opponentDisconnected");
        showToast(
          `${payload.nickname} disconnected — bird reserved during grace window...`
        );
      }
    };

    const onPlayerReconnected = (payload: {
      playerId: string;
      nickname: string;
    }) => {
      if (payload.playerId !== playerIdRef.current) {
        playAudio("opponentReconnected");
        showToast(`${payload.nickname} reconnected!`);
      }
    };

    const onMatchFinished = (payload: MatchFinishedPayload) => {
      setCountdownSeconds(null);
      setMatchResult(payload);
      const myId = playerIdRef.current;
      if (payload.isDraw && payload.winnerIds.includes(myId)) {
        playAudio("draw");
      } else if (payload.winnerIds.includes(myId)) {
        playAudio("victory");
      } else {
        playAudio("defeat");
      }
    };

    const onMatchError = (payload: { message: string }) => {
      clearPendingBird();
      setErrorMsg(payload.message);
      setMatchmakingState((m) => ({ ...m, active: false }));
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("player:initialized", onPlayerInitialized);
    socket.on("player:profile-updated", onProfileUpdated);
    socket.on("room:created", onRoomCreated);
    socket.on("room:updated", onRoomUpdated);
    socket.on("room:player-joined", onPlayerJoined);
    socket.on("room:player-left", onPlayerLeft);
    socket.on("room:error", onRoomError);
    socket.on("matchmaking:searching", onMatchmakingSearching);
    socket.on("matchmaking:player-found", onMatchmakingFound);
    socket.on("matchmaking:matched", onMatchmakingMatched);
    socket.on("game:countdown", onCountdown);
    socket.on("game:started", onGameStarted);
    socket.on("game:state", onGameState);
    socket.on("game:player-scored", onPlayerScored);
    socket.on("game:player-hit", onPlayerHit);
    socket.on("game:player-eliminated", onPlayerEliminated);
    socket.on("game:player-disconnected", onPlayerDisconnected);
    socket.on("game:player-reconnected", onPlayerReconnected);
    socket.on("match:finished", onMatchFinished);
    socket.on("match:error", onMatchError);

    if (socket.connected) {
      initializeSession();
    } else {
      socket.connect();
    }

    return () => {
      clearPendingBird();
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("player:initialized", onPlayerInitialized);
      socket.off("player:profile-updated", onProfileUpdated);
      socket.off("room:created", onRoomCreated);
      socket.off("room:updated", onRoomUpdated);
      socket.off("room:player-joined", onPlayerJoined);
      socket.off("room:player-left", onPlayerLeft);
      socket.off("room:error", onRoomError);
      socket.off("matchmaking:searching", onMatchmakingSearching);
      socket.off("matchmaking:player-found", onMatchmakingFound);
      socket.off("matchmaking:matched", onMatchmakingMatched);
      socket.off("game:countdown", onCountdown);
      socket.off("game:started", onGameStarted);
      socket.off("game:state", onGameState);
      socket.off("game:player-scored", onPlayerScored);
      socket.off("game:player-hit", onPlayerHit);
      socket.off("game:player-eliminated", onPlayerEliminated);
      socket.off("game:player-disconnected", onPlayerDisconnected);
      socket.off("game:player-reconnected", onPlayerReconnected);
      socket.off("match:finished", onMatchFinished);
      socket.off("match:error", onMatchError);
    };
  }, [clearPendingBird, playAudio, showToast]);

  const validateNicknameInput = (): string | null => {
    const clean = sanitizeNickname(nickname);
    if (clean.length < 2) {
      setErrorMsg("Please enter a nickname with at least 2 characters.");
      return null;
    }
    if (clean.length > 16) {
      setErrorMsg("Nickname must be 16 characters or fewer.");
      return null;
    }
    setStoredNickname(clean);
    setNickname(clean);
    setErrorMsg(null);
    return clean;
  };

  /**
   * Authoritative bird selection:
   * - Outside a room (lobby): updates per-tab local preference immediately.
   * - Inside a waiting room: sends a single server-validated request and waits for
   *   server confirmation (never overwrites other players or allows duplicate selections).
   */
  const handleSelectBird = (birdId: BirdId) => {
    if (room && room.status !== "waiting") return;
    if (pendingBirdId !== null) return;

    if (room && room.status === "waiting") {
      const owner = room.birdSelections?.[birdId];
      if (owner && owner.playerId !== playerId) {
        setErrorMsg(
          `${BIRDS_BY_ID[birdId].name} is currently in use by ${owner.nickname}. Please choose another available bird.`
        );
        return;
      }
      if (birdId === selectedBird) return;

      const socket = getMultiplayerSocket();
      if (!socket?.connected) {
        setErrorMsg("Reconnecting to server — please wait before switching birds.");
        return;
      }

      setErrorMsg(null);
      setPendingBirdId(birdId);
      if (pendingBirdTimeoutRef.current !== null) {
        window.clearTimeout(pendingBirdTimeoutRef.current);
      }
      pendingBirdTimeoutRef.current = window.setTimeout(() => {
        setPendingBirdId(null);
      }, 5000);

      socket.emit("player:update-profile", { birdId });
      return;
    }

    // Lobby pre-selection (scoped per browser tab via sessionStorage)
    setSelectedBird(birdId);
    setStoredBirdId(birdId);
    setErrorMsg(null);
  };

  const handleUnavailableBirdClick = (
    birdId: BirdId,
    ownerNickname: string
  ) => {
    setErrorMsg(
      `${BIRDS_BY_ID[birdId].name} is already selected by ${ownerNickname}. Pick any other available bird!`
    );
  };

  const handleChangeLevel = (nextLevel: FlappyLevelId) => {
    setSelectedLevel(nextLevel);
    setStoredLevel(nextLevel);
    if (room && room.status === "waiting" && room.hostPlayerId === playerId) {
      const socket = getMultiplayerSocket();
      socket?.emit("room:update-settings", { level: nextLevel });
    }
  };

  const handleChangeGameMode = (nextMode: FlappyGameMode) => {
    setSelectedGameMode(nextMode);
    setStoredGameMode(nextMode);
    if (room && room.status === "waiting" && room.hostPlayerId === playerId) {
      const socket = getMultiplayerSocket();
      socket?.emit("room:update-settings", { gameMode: nextMode });
    }
  };

  const handleCreateRoom = () => {
    const validNick = validateNicknameInput();
    if (!validNick) return;
    const socket = getMultiplayerSocket();
    if (!socket?.connected) {
      setErrorMsg("Not connected to the multiplayer game server yet.");
      return;
    }
    socket.emit("room:create", {
      nickname: validNick,
      birdId: selectedBird,
      level: selectedLevel,
      gameMode: selectedGameMode,
    });
  };

  const handleJoinRoom = (codeOverride?: string) => {
    const validNick = validateNicknameInput();
    if (!validNick) return;
    const cleanCode = normalizeRoomCode(codeOverride ?? joinCodeInput);
    if (cleanCode.length !== 6) {
      setErrorMsg("Please enter a valid 6-character room code.");
      return;
    }
    const socket = getMultiplayerSocket();
    if (!socket?.connected) {
      setErrorMsg("Not connected to the multiplayer game server yet.");
      return;
    }
    socket.emit("room:join", {
      roomCode: cleanCode,
      nickname: validNick,
      birdId: selectedBird,
    });
  };

  const handleStartMatchmaking = () => {
    const validNick = validateNicknameInput();
    if (!validNick) return;
    const socket = getMultiplayerSocket();
    if (!socket?.connected) {
      setErrorMsg("Not connected to the multiplayer game server yet.");
      return;
    }
    setErrorMsg(null);
    socket.emit("matchmaking:join", {
      nickname: validNick,
      birdId: selectedBird,
      level: selectedLevel,
      gameMode: selectedGameMode,
    });
  };

  const handleCancelMatchmaking = () => {
    const socket = getMultiplayerSocket();
    socket?.emit("matchmaking:cancel");
    setMatchmakingState({
      active: false,
      queuedCount: 0,
      maxPlayers: MAX_ROOM_PLAYERS,
    });
  };

  const handleToggleReady = () => {
    const socket = getMultiplayerSocket();
    const mySlot = room?.players.find((p) => p.playerId === playerId);
    if (!socket?.connected || !mySlot) return;
    socket.emit("room:ready", { ready: !mySlot.isReady });
  };

  const handleStartMatch = () => {
    const socket = getMultiplayerSocket();
    if (!socket?.connected) return;
    setErrorMsg(null);
    socket.emit("room:start");
  };

  const handleLeaveRoom = () => {
    const socket = getMultiplayerSocket();
    socket?.emit("room:leave");
    clearPendingBird();
    gameStateRef.current = null;
    hudSignatureRef.current = "";
    setHudPlayers([]);
    setRoom(null);
    setMatchResult(null);
    setCountdownSeconds(null);
    if (initialRoomCode) {
      router.push("/games/flappy-multiplayer");
    }
  };

  const handleFlap = useCallback(() => {
    const socket = getMultiplayerSocket();
    if (!socket?.connected) return;
    flapSeqRef.current += 1;
    playAudio("flap");
    socket.emit("game:flap", {
      seq: flapSeqRef.current,
      clientTime: Date.now(),
    });
  }, [playAudio]);

  const handleRematch = () => {
    const socket = getMultiplayerSocket();
    if (!socket?.connected) return;
    socket.emit("match:rematch");
  };

  const copyToClipboard = async (text: string, type: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {
      showToast("Copy failed — select and copy manually.");
    }
  };

  const normalizedRouteCode = initialRoomCode
    ? normalizeRoomCode(initialRoomCode)
    : null;
  const inThisRoom = Boolean(
    room && (!normalizedRouteCode || room.roomCode === normalizedRouteCode)
  );
  const mySlot = room?.players.find((p) => p.playerId === playerId) ?? null;
  const isHost = Boolean(room && room.hostPlayerId === playerId);
  const connectedPlayersCount =
    room?.players.filter((p) => p.connected).length ?? 0;
  const allBirdsUnique = room
    ? new Set(room.players.map((p) => p.birdId)).size === room.players.length
    : true;

  const inviteUrl =
    room && typeof window !== "undefined"
      ? `${window.location.origin}/games/flappy-multiplayer/room/${room.roomCode}`
      : room
      ? `/games/flappy-multiplayer/room/${room.roomCode}`
      : "";

  // ---------------------------------------------------------------------------
  // SHARED TOP GAME BAR (Connection Status + Fullscreen Toggle + Solo Link)
  // ---------------------------------------------------------------------------
  const topControlBar = (
    <div
      className={`${
        isFullscreen ? "mb-3 shrink-0" : "mb-5"
      } flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs`}
    >
      <div className="flex items-center gap-2">
        {connState === "connected" ? (
          <>
            <Wifi className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="font-medium text-[var(--text-primary)]">
              Multiplayer Server Connected
            </span>
          </>
        ) : connState === "connecting" || connState === "reconnecting" ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
            <span className="font-medium text-amber-700 dark:text-amber-300">
              {connState === "reconnecting"
                ? "Reconnecting to live match server..."
                : "Connecting to live game server..."}
            </span>
          </>
        ) : (
          <>
            <WifiOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span className="text-[var(--text-secondary)]">
              {connState === "unconfigured"
                ? "Multiplayer server URL not configured (set NEXT_PUBLIC_MULTIPLAYER_SERVER_URL)."
                : "Game server offline — start `npm run dev:server` locally or verify your VPS WebSocket URL."}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-pressed={isFullscreen}
          aria-label={
            isFullscreen ? "Exit fullscreen mode" : "Enter fullscreen mode"
          }
          title={
            isFullscreen
              ? "Exit Fullscreen (Esc)"
              : "Enter Fullscreen Mode"
          }
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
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
            href="/games/flappy-game"
            className="font-medium text-[var(--accent)] hover:underline"
          >
            Play Solo Mode
          </Link>
        )}
      </div>
    </div>
  );

  const fullscreenNotice = fullscreenError ? (
    <div
      role="status"
      className="mb-3 flex shrink-0 items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200"
    >
      <span className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" />
        {fullscreenError}
      </span>
      <button
        type="button"
        onClick={clearFullscreenError}
        aria-label="Dismiss fullscreen notice"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  ) : null;

  const wrapperClassName = isFullscreen
    ? "fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-[var(--bg)] p-3 sm:p-4"
    : "relative";

  // ---------------------------------------------------------------------------
  // VIEW 1: MATCH FINISHED / FINAL LEADERBOARD & REMATCH
  // ---------------------------------------------------------------------------
  if (inThisRoom && room && matchResult) {
    const primaryWinner = matchResult.leaderboard[0];
    return (
      <div ref={fullscreenContainerRef} className={wrapperClassName}>
        <CelebrationConfetti
          active={matchResult.winnerIds.includes(playerId)}
        />
        {topControlBar}
        {fullscreenNotice}

        <div
          className={`mx-auto w-full max-w-2xl rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 ${
            isFullscreen ? "my-auto overflow-y-auto" : ""
          }`}
        >
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-900/50 dark:text-amber-200">
              <Trophy className="h-3.5 w-3.5" />
              {matchResult.isDraw ? "Match Tied!" : "Match Complete"}
            </span>
            <h2 className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
              {matchResult.isDraw
                ? "Shared Victory!"
                : `${primaryWinner?.nickname ?? "Champion"} Wins!`}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Room {room.roomCode} · {LEVELS_BY_ID[matchResult.level].name} (
              {LEVELS_BY_ID[matchResult.level].difficultyLabel}) ·{" "}
              {matchResult.gameMode === "fire"
                ? "Fire Flame Mode"
                : "Classic Mode"}{" "}
              · {ENVIRONMENTS_BY_ID[matchResult.environmentId].country} (
              {ENVIRONMENTS_BY_ID[matchResult.environmentId].title})
            </p>
          </div>

          {primaryWinner && (
            <div className="mx-auto mt-5 max-w-[260px]">
              <BirdPreview3D
                birdId={primaryWinner.birdId}
                className="aspect-[4/3] w-full"
              />
            </div>
          )}

          {/* Ranked Leaderboard */}
          <ol className="mt-6 space-y-2.5">
            {matchResult.leaderboard.map((entry) => {
              const isMe = entry.playerId === playerId;
              return (
                <li
                  key={entry.playerId}
                  className={`flex items-center justify-between gap-3 rounded-[10px] border p-3 ${
                    entry.isWinner
                      ? "border-amber-300 bg-amber-50/70 dark:border-amber-700/50 dark:bg-amber-950/30"
                      : "border-[var(--border)] bg-[var(--bg)]"
                  } ${isMe ? "ring-1 ring-[var(--accent)]" : ""}`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg font-mono text-sm font-bold ${
                        entry.rank === 1
                          ? "bg-amber-500 text-white"
                          : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      #{entry.rank}
                    </span>
                    <BirdBadgeSvg birdId={entry.birdId} className="h-10 w-10" />
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {entry.nickname}
                        {isMe && (
                          <span className="ml-1.5 text-xs font-medium text-[var(--accent)]">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {BIRDS_BY_ID[entry.birdId].name}
                        {entry.isTie ? " · Tied" : ""}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
                      {entry.score}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      points
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleRematch}
              className="tile-3d inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again (Rematch)
            </button>
            <button
              type="button"
              onClick={handleLeaveRoom}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <LogOut className="h-4 w-4" />
              Return to Lobby
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 2: ACTIVE LIVE MATCH / COUNTDOWN
  // ---------------------------------------------------------------------------
  if (
    inThisRoom &&
    room &&
    (room.status === "countdown" || room.status === "playing")
  ) {
    return (
      <div ref={fullscreenContainerRef} className={wrapperClassName}>
        {topControlBar}
        {fullscreenNotice}
        {toastMsg && (
          <div className="mb-2.5 shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)]">
            {toastMsg}
          </div>
        )}
        <FlappyMultiplayerArena
          localPlayerId={playerId}
          level={room.level}
          gameMode={room.gameMode}
          environmentId={room.environmentId}
          gameStateRef={gameStateRef}
          hudPlayers={hudPlayers}
          countdownSeconds={countdownSeconds}
          onFlap={handleFlap}
          pendingScoreBurstRef={pendingScoreBurstRef}
          pendingHitBurstRef={pendingHitBurstRef}
          pendingElimBurstRef={pendingElimBurstRef}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => void toggleFullscreen()}
        />
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 3: 4-SLOT 3D WAITING ROOM
  // ---------------------------------------------------------------------------
  if (inThisRoom && room && room.status === "waiting") {
    const slots = Array.from(
      { length: MAX_ROOM_PLAYERS },
      (_, i) => room.players[i] ?? null
    );
    const availableSlots = MAX_ROOM_PLAYERS - room.players.length;

    return (
      <div ref={fullscreenContainerRef} className={wrapperClassName}>
        {topControlBar}
        {fullscreenNotice}

        <div className={isFullscreen ? "min-h-0 flex-1 overflow-y-auto" : ""}>
          {errorMsg && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-700/50 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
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

          {/* Room Code & Invite Header */}
          <div className="mb-6 flex flex-col justify-between gap-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {room.mode === "matchmaking"
                  ? "Matchmaking Room"
                  : "Private Room"}{" "}
                · {room.players.length}/{MAX_ROOM_PLAYERS} Players (
                {availableSlots} {availableSlots === 1 ? "slot" : "slots"} open)
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-2xl font-bold tracking-widest text-[var(--text-primary)]">
                  {room.roomCode}
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(room.roomCode, "code")}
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
                  onClick={() => copyToClipboard(inviteUrl, "link")}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  {copiedType === "link" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  {copiedType === "link" ? "Link Copied" : "Share Invite Link"}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLeaveRoom}
              className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:self-auto"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave Room
            </button>
          </div>

          {/* 4 Player Slots */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {slots.map((slot, idx) =>
              slot ? (
                <div
                  key={slot.playerId}
                  className={`flex flex-col items-center rounded-[12px] border p-4 text-center ${
                    slot.playerId === playerId
                      ? "border-[var(--accent)] bg-[var(--surface)] ring-1 ring-[var(--accent)]/25"
                      : "border-[var(--border)] bg-[var(--surface)]"
                  }`}
                >
                  <div className="mb-2 flex w-full items-center justify-between text-[11px]">
                    {slot.isHost ? (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                        <Crown className="h-3 w-3" />
                        Host
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">
                        Player {idx + 1}
                      </span>
                    )}
                    <span
                      className={`h-2 w-2 rounded-full ${
                        slot.connected ? "bg-emerald-500" : "bg-amber-500"
                      }`}
                      title={slot.connected ? "Connected" : "Reconnecting"}
                    />
                  </div>

                  <BirdBadgeSvg birdId={slot.birdId} className="h-16 w-16" />

                  <p className="mt-2 max-w-full truncate text-sm font-semibold text-[var(--text-primary)]">
                    {slot.nickname}
                    {slot.playerId === playerId && (
                      <span className="ml-1 text-xs font-medium text-[var(--accent)]">
                        (You)
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {BIRDS_BY_ID[slot.birdId].name}
                  </p>

                  <span
                    className={`mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      !slot.connected
                        ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                        : slot.isReady || slot.isHost
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : "bg-[var(--surface-subtle)] text-[var(--text-muted)]"
                    }`}
                  >
                    {!slot.connected
                      ? "Reconnecting..."
                      : slot.isHost
                      ? "Room Host"
                      : slot.isReady
                      ? "Ready"
                      : "Waiting"}
                  </span>
                </div>
              ) : (
                <div
                  key={`empty-${idx}`}
                  className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--bg)]/60 p-6 text-center"
                >
                  <Users className="h-6 w-6 text-[var(--text-muted)]/60" />
                  <p className="mt-2 text-xs font-medium text-[var(--text-muted)]">
                    Open Slot {idx + 1}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]/80">
                    Share invite link to fill
                  </p>
                </div>
              )
            )}
          </div>

          {/* Waiting Room Controls */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
            <div className="text-xs text-[var(--text-secondary)]">
              {connectedPlayersCount < MIN_ROOM_PLAYERS ? (
                <span>
                  Waiting for at least{" "}
                  <strong>
                    {MIN_ROOM_PLAYERS - connectedPlayersCount} more player
                  </strong>{" "}
                  to join before starting.
                </span>
              ) : !allBirdsUnique ? (
                <span className="text-rose-600 dark:text-rose-400">
                  Every player must have a unique bird before starting.
                </span>
              ) : isHost ? (
                <span>
                  {connectedPlayersCount} players connected with unique birds.
                  Start the match when everyone is ready!
                </span>
              ) : (
                <span>Waiting for the host to start the match...</span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {!isHost && mySlot && (
                <button
                  type="button"
                  onClick={handleToggleReady}
                  className={`tile-3d inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium ${
                    mySlot.isReady
                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                  }`}
                >
                  <Check className="h-4 w-4" />
                  {mySlot.isReady ? "Ready!" : "Mark Ready"}
                </button>
              )}

              {isHost && (
                <button
                  type="button"
                  disabled={
                    connectedPlayersCount < MIN_ROOM_PLAYERS || !allBirdsUnique
                  }
                  onClick={handleStartMatch}
                  className="tile-3d inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Play className="h-4 w-4" />
                  Start Match ({connectedPlayersCount}P)
                </button>
              )}
            </div>
          </div>

          {/* Host Match Settings: 5 Levels, Classic vs Fire Flame Mode & Server Country Environment */}
          <div className="mt-6 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
            <MatchSettingsSelector
              level={room.level}
              gameMode={room.gameMode}
              environmentId={room.environmentId}
              onChangeLevel={handleChangeLevel}
              onChangeGameMode={handleChangeGameMode}
              readOnly={!isHost}
              readOnlyReason="Host chooses level & mode"
              compact
            />
          </div>

          {/* Allow Unique Bird Switching Before Match Starts (real-time availability) */}
          <div className="mt-6 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Switch Your 3D Bird Before Match Starts
              </h3>
              <span className="text-[11px] text-[var(--text-muted)]">
                Each bird is unique per room · Updates live
              </span>
            </div>
            <BirdSelector
              selectedBird={mySlot?.birdId ?? selectedBird}
              onSelect={handleSelectBird}
              takenBirds={room.birdSelections}
              currentPlayerId={playerId}
              pendingBirdId={pendingBirdId}
              onUnavailableClick={handleUnavailableBirdClick}
              compact
            />
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 4: MAIN MULTIPLAYER LOBBY (OR DIRECT INVITE JOIN GATE)
  // ---------------------------------------------------------------------------
  return (
    <div ref={fullscreenContainerRef} className={wrapperClassName}>
      {topControlBar}
      {fullscreenNotice}

      <div
        className={`space-y-6 ${
          isFullscreen ? "min-h-0 flex-1 overflow-y-auto" : ""
        }`}
      >
        {errorMsg && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-700/50 dark:bg-rose-950/40 dark:text-rose-200"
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

        {/* TOP SECTION: Nickname + Instant Play Actions (Create Room, Find Match, Join Code) */}
        <div className="space-y-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-3 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-3">
              <BirdBadgeSvg birdId={selectedBird} className="h-11 w-11 shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)] sm:text-lg">
                  Play Live 4-Player Multiplayer
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Selected: <strong>{BIRDS_BY_ID[selectedBird].name}</strong> ·{" "}
                  <strong>
                    {LEVELS_BY_ID[selectedLevel].name} (
                    {LEVELS_BY_ID[selectedLevel].difficultyLabel})
                  </strong>{" "}
                  · {selectedGameMode === "fire" ? "Fire Flame Mode" : "Classic Mode"}
                </p>
              </div>
            </div>

            <div className="w-full sm:w-64">
              <label
                htmlFor="mp-nickname"
                className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
              >
                Player Nickname (2–16 chars)
              </label>
              <input
                id="mp-nickname"
                type="text"
                minLength={2}
                maxLength={16}
                value={nickname}
                onChange={(e) => {
                  setNickname(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="Enter nickname..."
                className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
              />
            </div>
          </div>

          {normalizedRouteCode ? (
            <div className="rounded-[12px] border border-[var(--accent)]/40 bg-[var(--bg)] p-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                Room Invitation
              </p>
              <h3 className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
                Join Private Room{" "}
                <span className="font-mono tracking-widest">
                  {normalizedRouteCode}
                </span>
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Confirm your nickname above (you can also pick your 3D bird
                below or inside the waiting room).
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={connState !== "connected"}
                  onClick={() => handleJoinRoom(normalizedRouteCode)}
                  className="tile-3d inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-6 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  <DoorOpen className="h-4 w-4" />
                  Join Room {normalizedRouteCode}
                </button>
                <Link
                  href="/games/flappy-multiplayer"
                  className="inline-flex h-10 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  Back to Main Lobby
                </Link>
              </div>
            </div>
          ) : matchmakingState.active ? (
            <div className="rounded-[12px] border border-[var(--accent)]/40 bg-[var(--bg)] p-5 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-[var(--accent)]" />
              <h3 className="mt-3 text-lg font-semibold text-[var(--text-primary)]">
                Searching for Online Opponents...
              </h3>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Players in queue:{" "}
                <strong className="font-mono text-[var(--text-primary)]">
                  {matchmakingState.queuedCount} / {matchmakingState.maxPlayers}
                </strong>
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Matches start automatically at 4 players or after a short wait
                once at least 2 players are found.
              </p>
              <button
                type="button"
                onClick={handleCancelMatchmaking}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
              >
                <X className="h-3.5 w-3.5" />
                Cancel Search
              </button>
            </div>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-3">
              {/* Option A: Create Private Room */}
              <div className="flex flex-col justify-between rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
                <div>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent)]/12 text-[var(--accent)]">
                    <PlusCircle className="h-5 w-5" />
                  </span>
                  <h3 className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">
                    Create Private Room
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Get a 6-character code &amp; invite link for up to 4 friends.
                  </p>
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

              {/* Option B: Join Random Match */}
              <div className="flex flex-col justify-between rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
                <div>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-400">
                    <Search className="h-5 w-5" />
                  </span>
                  <h3 className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">
                    Join Random Match
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Match live against 2–4 real online players automatically.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={connState !== "connected"}
                  onClick={handleStartMatchmaking}
                  className="tile-3d mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2F7D57] px-4 text-sm font-medium text-white hover:bg-[#256747] disabled:opacity-50"
                >
                  Find Match
                </button>
              </div>

              {/* Option C: Join Using Room Code */}
              <div className="flex flex-col justify-between rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
                <div>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400">
                    <DoorOpen className="h-5 w-5" />
                  </span>
                  <h3 className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">
                    Join Using Room Code
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Enter a friend&apos;s 6-character code to join right away.
                  </p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleJoinRoom();
                  }}
                  className="mt-4 flex gap-2"
                >
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCodeInput}
                    onChange={(e) =>
                      setJoinCodeInput(normalizeRoomCode(e.target.value))
                    }
                    placeholder="ABC123"
                    aria-label="Six-character room code"
                    className="h-10 min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm font-semibold uppercase tracking-widest text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={
                      connState !== "connected" || joinCodeInput.length < 6
                    }
                    className="tile-3d inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-45"
                  >
                    Join
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>

        {/* Customize 3D Bird Character (10 Unique Sculpted 3D Birds) */}
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
          <div className="mb-4 border-b border-[var(--border)] pb-3">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Choose Your 3D Bird
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Pick any of the 10 sculpted 3D birds — you can also switch inside
              the waiting room before the match starts.
            </p>
          </div>

          <BirdSelector
            selectedBird={selectedBird}
            onSelect={handleSelectBird}
            disabled={matchmakingState.active}
          />
        </div>

        {/* Customize Default Level & Game Mode (applied when creating room or matchmaking) */}
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
          <div className="mb-4 border-b border-[var(--border)] pb-3">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Choose Level &amp; Game Mode
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Pick from 5 difficulty levels and Classic or Fire Flame Mode. Each
              match randomly visits one of 8 3D country worlds with 3 lives.
            </p>
          </div>
          <MatchSettingsSelector
            level={selectedLevel}
            gameMode={selectedGameMode}
            environmentId={previewEnvId}
            onChangeLevel={handleChangeLevel}
            onChangeGameMode={handleChangeGameMode}
            readOnly={matchmakingState.active}
            readOnlyReason="Locked while searching"
          />
        </div>
      </div>
    </div>
  );
}
