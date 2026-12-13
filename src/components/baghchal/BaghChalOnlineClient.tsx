"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { io, type Socket } from "socket.io-client";
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  Copy,
  Eye,
  Link2,
  Loader2,
  LogOut,
  RotateCcw,
  Settings,
  Shield,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import {
  CAPTURES_TO_WIN,
  countTrappedTigers,
  getLegalMoves,
  getLegalMovesFromNode,
  TOTAL_GOATS,
  type BaghChalMove,
  type BaghChalSide,
} from "@/lib/baghchal/engine";
import { getBaghChalLevel } from "@/lib/baghchal/levels";
import { CAPTURE_TOTAL_SEC } from "@/lib/baghchal/animation";
import { nodeToRowCol } from "@/lib/baghchal/board";
import { baghChalAudio } from "@/lib/baghchal/audio";
import { loadBaghChalSave, writeBaghChalSave } from "@/lib/baghchal/storage";
import type {
  BaghChalClientToServerEvents,
  BaghChalRoomState,
  BaghChalServerToClientEvents,
} from "@/lib/baghchal/protocol";
import { BaghChalRulesModal } from "./BaghChalTutorial";

const BaghChalScene = dynamic(
  () => import("./BaghChalScene").then((m) => m.BaghChalScene),
  { ssr: false }
);

const RECONNECT_STORAGE_KEY = "baghchal_online_reconnect_v1";

function getServerUrl(): string {
  if (typeof window === "undefined") return "http://localhost:4001";
  return (
    process.env.NEXT_PUBLIC_MP_SERVER_URL ||
    process.env.NEXT_PUBLIC_MULTIPLAYER_URL ||
    `${window.location.protocol}//${window.location.hostname}:4001`
  );
}

export function BaghChalOnlineClient() {
  const rootRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket<
    BaghChalServerToClientEvents,
    BaghChalClientToServerEvents
  > | null>(null);

  const [connected, setConnected] = useState(false);
  const [nickname, setNickname] = useState("Himalayan");
  const [preferredSide, setPreferredSide] = useState<BaghChalSide>("goat");
  const [joinCode, setJoinCode] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("room")?.toUpperCase() ?? "";
  });

  const [room, setRoom] = useState<BaghChalRoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [searchingQuickMatch, setSearchingQuickMatch] = useState(false);
  const [selectedNode, setSelectedNode] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [muted, setMuted] = useState(false);
  const [masterVol, setMasterVol] = useState(0.8);
  const [movementVol, setMovementVol] = useState(0.78);
  const [captureVol, setCaptureVol] = useState(0.85);
  const [showAudioSettings, setShowAudioSettings] = useState(false);
  const [animBusy, setAnimBusy] = useState(false);
  const [topDown, setTopDown] = useState(false);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);
  const [showRules, setShowRules] = useState(false);

  const prevMoveCountRef = useRef<number>(-1);
  const animTimerRef = useRef<number | null>(null);

  // Sync saved audio preferences on mount
  useEffect(() => {
    const saved = loadBaghChalSave();
    setMuted(saved.settings.muted);
    setMasterVol(saved.settings.masterVolume);
    setMovementVol(saved.settings.movementVolume);
    setCaptureVol(saved.settings.captureVolume);
    baghChalAudio.configure({
      muted: saved.settings.muted,
      masterVolume: saved.settings.masterVolume,
      movementVolume: saved.settings.movementVolume,
      captureVolume: saved.settings.captureVolume,
    });
    return () => {
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  const persistAudioPatch = useCallback(
    (patch: {
      muted?: boolean;
      masterVolume?: number;
      movementVolume?: number;
      captureVolume?: number;
    }) => {
      baghChalAudio.configure(patch);
      const current = loadBaghChalSave();
      writeBaghChalSave({
        ...current,
        settings: {
          ...current.settings,
          ...patch,
          sfxVolume: patch.masterVolume ?? current.settings.masterVolume,
        },
      });
    },
    []
  );

  // Establish Socket.IO connection to /baghchal namespace
  useEffect(() => {
    const socket: Socket<BaghChalServerToClientEvents, BaghChalClientToServerEvents> = io(
      `${getServerUrl()}/baghchal`,
      {
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionAttempts: 12,
      }
    );
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      setErrorMsg(null);

      // Attempt automatic 30s grace-period session recovery
      try {
        const saved = window.sessionStorage.getItem(RECONNECT_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as { roomCode: string; reconnectToken: string };
          if (parsed.roomCode && parsed.reconnectToken) {
            socket.emit("baghchal:reconnect", parsed, (res) => {
              if (res.ok) {
                setPlayerId(res.playerId);
                setRoom(res.room);
              } else {
                window.sessionStorage.removeItem(RECONNECT_STORAGE_KEY);
              }
            });
          }
        }
      } catch {
        // Ignore malformed sessionStorage
      }
    });

    socket.on("disconnect", () => {
      setConnected(false);
      setSearchingQuickMatch(false);
    });

    socket.on("baghchal:room_updated", ({ room: updated }) => {
      setRoom(updated);
      setSelectedNode(null);
    });

    socket.on("baghchal:matched", (payload) => {
      setSearchingQuickMatch(false);
      setPlayerId(payload.playerId);
      setRoom(payload.room);
      setSelectedNode(null);
      try {
        window.sessionStorage.setItem(
          RECONNECT_STORAGE_KEY,
          JSON.stringify({
            roomCode: payload.roomCode,
            reconnectToken: payload.reconnectToken,
          })
        );
      } catch {}
      baghChalAudio.playTurn();
    });

    socket.on("baghchal:error", (payload) => {
      setErrorMsg(payload.message);
      baghChalAudio.playInvalid();
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Synchronized audio & animation-lock feedback when validated moves arrive from server
  useEffect(() => {
    if (!room) {
      prevMoveCountRef.current = -1;
      setAnimBusy(false);
      return;
    }
    const gs = room.gameState;
    if (gs.moveCount === 0) {
      baghChalAudio.resetMatchEventCache();
      prevMoveCountRef.current = 0;
      setAnimBusy(false);
      return;
    }

    // Play synchronized audio ONLY on single-ply authoritative transitions (skips mid-game reconnect bursts)
    if (prevMoveCountRef.current >= 0 && gs.moveCount === prevMoveCountRef.current + 1 && gs.lastMove) {
      const lm = gs.lastMove;
      const eventKey = `${room.roomCode}_m${gs.moveCount}`;
      const actingSide: BaghChalSide = gs.turn === "goat" ? "tiger" : "goat";
      let lockMs = 0;

      if (lm.type === "place") {
        baghChalAudio.playPlaceWood(eventKey);
        lockMs = 180;
      } else if (lm.type === "capture") {
        baghChalAudio.playTigerCaptureSequence(eventKey);
        lockMs = Math.round(CAPTURE_TOTAL_SEC * 1000) + 40;
      } else {
        const a = nodeToRowCol(lm.from);
        const b = nodeToRowCol(lm.to);
        const isDiag = Math.abs(b.row - a.row) === 1 && Math.abs(b.col - a.col) === 1;
        if (actingSide === "tiger") {
          baghChalAudio.playTigerWalk(eventKey, isDiag);
          lockMs = isDiag ? 660 : 540;
        } else {
          baghChalAudio.playGoatWalk(eventKey, isDiag);
          lockMs = isDiag ? 600 : 500;
        }
      }

      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      if (lockMs > 0) {
        setAnimBusy(true);
        animTimerRef.current = window.setTimeout(() => {
          setAnimBusy(false);
          animTimerRef.current = null;
        }, lockMs);
      }
    }
    prevMoveCountRef.current = gs.moveCount;
  }, [room]);

  const me = useMemo(
    () => room?.players.find((p) => p.playerId === playerId) ?? null,
    [room, playerId]
  );
  const opponent = useMemo(
    () => room?.players.find((p) => p.playerId !== playerId) ?? null,
    [room, playerId]
  );

  const handleCreateRoom = () => {
    if (!socketRef.current || !connected) return;
    setErrorMsg(null);
    socketRef.current.emit(
      "baghchal:create_room",
      { nickname: nickname.trim() || "Player", side: preferredSide },
      (res) => {
        if (!res.ok) {
          setErrorMsg(res.message);
          return;
        }
        setPlayerId(res.playerId);
        setRoom(res.room);
        try {
          window.sessionStorage.setItem(
            RECONNECT_STORAGE_KEY,
            JSON.stringify({ roomCode: res.roomCode, reconnectToken: res.reconnectToken })
          );
        } catch {}
      }
    );
  };

  const handleJoinRoom = () => {
    if (!socketRef.current || !connected) return;
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setErrorMsg("Enter a 6-character room code.");
      return;
    }
    setErrorMsg(null);
    socketRef.current.emit(
      "baghchal:join_room",
      { roomCode: code, nickname: nickname.trim() || "Player" },
      (res) => {
        if (!res.ok) {
          setErrorMsg(res.message);
          return;
        }
        setPlayerId(res.playerId);
        setRoom(res.room);
        try {
          window.sessionStorage.setItem(
            RECONNECT_STORAGE_KEY,
            JSON.stringify({ roomCode: res.roomCode, reconnectToken: res.reconnectToken })
          );
        } catch {}
        if (rootRef.current && !document.fullscreenElement) {
          rootRef.current.requestFullscreen?.().catch(() => {});
        }
      }
    );
  };

  const handleQuickMatch = () => {
    if (!socketRef.current || !connected) return;
    setErrorMsg(null);
    setSearchingQuickMatch(true);
    socketRef.current.emit(
      "baghchal:quick_match",
      { nickname: nickname.trim() || "Player" },
      (res) => {
        if (!res.ok) {
          setSearchingQuickMatch(false);
          setErrorMsg(res.message);
          return;
        }
        if (res.status === "matched") {
          setSearchingQuickMatch(false);
          setPlayerId(res.playerId);
          setRoom(res.room);
          try {
            window.sessionStorage.setItem(
              RECONNECT_STORAGE_KEY,
              JSON.stringify({ roomCode: res.roomCode, reconnectToken: res.reconnectToken })
            );
          } catch {}
        }
      }
    );
  };

  const handleCancelQuickMatch = () => {
    socketRef.current?.emit("baghchal:cancel_match");
    setSearchingQuickMatch(false);
  };

  const handleLeaveRoom = () => {
    socketRef.current?.emit("baghchal:leave_room");
    window.sessionStorage.removeItem(RECONNECT_STORAGE_KEY);
    setRoom(null);
    setPlayerId(null);
    setSelectedNode(null);
  };

  const submitMove = useCallback(
    (move: BaghChalMove) => {
      if (!socketRef.current || !room) return;
      socketRef.current.emit(
        "baghchal:move",
        { move, expectedMoveCount: room.gameState.moveCount },
        (res) => {
          if (!res.ok) {
            setErrorMsg(res.message);
            baghChalAudio.playInvalid();
          } else {
            setErrorMsg(null);
          }
        }
      );
    },
    [room]
  );

  const isMyTurn = Boolean(
    room &&
      room.phase === "playing" &&
      me &&
      room.gameState.winner === null &&
      room.gameState.turn === me.side
  );

  const legalTargetMoves = useMemo<BaghChalMove[]>(() => {
    if (!room || !me || !isMyTurn) return [];
    const gs = room.gameState;
    if (me.side === "goat" && gs.phase === "placement") {
      return getLegalMoves(gs);
    }
    if (selectedNode !== null) {
      return getLegalMovesFromNode(gs, selectedNode);
    }
    return [];
  }, [isMyTurn, me, room, selectedNode]);

  const handleSelectIntersection = useCallback(
    (node: number) => {
      if (!room || !me) return;
      if (room.phase !== "playing" || room.gameState.winner !== null) return;
      if (animBusy) return;
      baghChalAudio.preload();
      if (room.gameState.turn !== me.side) {
        baghChalAudio.playInvalid();
        setErrorMsg("Wait for your opponent's turn.");
        return;
      }

      const gs = room.gameState;
      const cell = gs.board[node];

      if (me.side === "goat" && gs.phase === "placement") {
        if (cell !== null) {
          baghChalAudio.playInvalid();
          setErrorMsg("Choose an empty intersection to place a Goat.");
          return;
        }
        submitMove({ type: "place", to: node });
        return;
      }

      const myCode = me.side === "tiger" ? "T" : "G";
      if (cell === myCode) {
        if (selectedNode === node) {
          setSelectedNode(null);
          return;
        }
        const moves = getLegalMovesFromNode(gs, node);
        if (moves.length === 0) {
          baghChalAudio.playInvalid();
          setErrorMsg("That piece has no legal moves.");
          return;
        }
        setSelectedNode(node);
        baghChalAudio.playTurn();
        return;
      }

      if (selectedNode !== null) {
        const chosen = legalTargetMoves.find((m) => m.to === node);
        if (!chosen) {
          baghChalAudio.playInvalid();
          setErrorMsg("Illegal move — follow the carved board lines.");
          return;
        }
        setSelectedNode(null);
        submitMove(chosen);
      }
    },
    [animBusy, legalTargetMoves, me, room, selectedNode, submitMove]
  );

  const copyRoomCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.roomCode);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyInviteLink = () => {
    if (!room || typeof window === "undefined") return;
    const url = `${window.location.origin}/games/bagh-chal/multiplayer?room=${room.roomCode}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const theme = useMemo(() => getBaghChalLevel(4), []); // Royal Patan Durbar Carved Ebony theme

  return (
    <div
      ref={rootRef}
      className="w-full overflow-hidden rounded-2xl border border-amber-500/25 bg-[#130E0B] text-amber-50 shadow-2xl"
    >
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 bg-[#1B140F] px-5 py-3.5">
        <div className="flex items-center gap-3">
          <Link
            href="/games/bagh-chal"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Solo Bagh-Chal
          </Link>
          <div>
            <h1 className="text-base font-extrabold text-white sm:text-lg">
              Bagh-Chal Online Multiplayer
            </h1>
            <p className="text-xs text-amber-200/70">
              2-Player Authoritative Real-Time Tigers & Goats
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              connected
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-rose-500/40 bg-rose-500/15 text-rose-300"
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? "Server Live" : "Server Offline"}
          </span>

          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-white/10"
          >
            <BookOpen className="h-3.5 w-3.5" /> Rules
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between border-b border-rose-500/30 bg-rose-950/60 px-5 py-2.5 text-xs text-rose-200">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-300 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ======================= LOBBY ======================= */}
      {!room && (
        <div className="p-5 sm:p-7">
          {!connected && (
            <div className="mb-5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200 sm:text-sm">
              Multiplayer server offline — start <code className="rounded bg-black/40 px-1.5 py-0.5">npm run dev:server</code> (port 4001) or{" "}
              <Link href="/games/bagh-chal" className="font-bold text-amber-300 underline">
                play Solo vs 4-Tier AI
              </Link>
              .
            </div>
          )}

          {/* Nickname Bar */}
          <div className="mb-6 max-w-md">
            <label className="block text-xs font-bold tracking-wider text-amber-300 uppercase">
              Your Player Nickname (No Account Needed)
            </label>
            <input
              type="text"
              value={nickname}
              maxLength={16}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Enter nickname..."
              className="mt-1.5 w-full rounded-xl border border-amber-500/30 bg-black/40 px-4 py-2.5 text-sm font-semibold text-white outline-none focus:border-amber-400"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Card 1: Create Private Room */}
            <div className="flex flex-col justify-between rounded-2xl border border-amber-500/25 bg-[#1B1410] p-5">
              <div>
                <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                  PRIVATE INVITE
                </span>
                <h2 className="mt-2.5 text-lg font-bold text-white">Create Room</h2>
                <p className="mt-1 text-xs text-amber-100/70">
                  Choose whether to command the 4 Tigers or 20 Goats and invite a friend with a
                  6-character room code.
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPreferredSide("goat")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                      preferredSide === "goat"
                        ? "border-sky-400 bg-sky-500/20 text-sky-200"
                        : "border-white/10 bg-white/5 text-amber-100/70"
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5" /> Play Goats
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreferredSide("tiger")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                      preferredSide === "tiger"
                        ? "border-orange-400 bg-orange-500/20 text-orange-200"
                        : "border-white/10 bg-white/5 text-amber-100/70"
                    }`}
                  >
                    <Swords className="h-3.5 w-3.5" /> Play Tigers
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={!connected}
                onClick={handleCreateRoom}
                className="mt-5 w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-stone-950 transition hover:bg-amber-400 disabled:opacity-40"
              >
                Create Room
              </button>
            </div>

            {/* Card 2: Join Room */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-[#1B1410] p-5">
              <div>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-amber-200">
                  HAVE A CODE?
                </span>
                <h2 className="mt-2.5 text-lg font-bold text-white">Join Friend&apos;s Room</h2>
                <p className="mt-1 text-xs text-amber-100/70">
                  Enter your friend&apos;s 6-character code to take the opposing side immediately.
                </p>

                <input
                  type="text"
                  value={joinCode}
                  maxLength={8}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ROOM CODE (e.g. K7P4M2)"
                  className="mt-4 w-full rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-center font-mono text-sm font-bold tracking-widest text-amber-200 uppercase outline-none focus:border-amber-400"
                />
              </div>

              <button
                type="button"
                disabled={!connected || joinCode.trim().length < 4}
                onClick={handleJoinRoom}
                className="mt-5 w-full rounded-xl border border-amber-400/50 bg-amber-500/20 py-2.5 text-sm font-bold text-amber-200 transition hover:bg-amber-500/30 disabled:opacity-40"
              >
                Join Room
              </button>
            </div>

            {/* Card 3: Quick Match */}
            <div className="flex flex-col justify-between rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-cyan-950/40 to-[#1B1410] p-5">
              <div>
                <span className="rounded-full bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-300">
                  INSTANT MATCHMAKING
                </span>
                <h2 className="mt-2.5 text-lg font-bold text-white">Quick Match</h2>
                <p className="mt-1 text-xs text-amber-100/70">
                  Automatically pair with another waiting Bagh-Chal strategist online. Sides are
                  assigned fairly upon match start.
                </p>

                {searchingQuickMatch && (
                  <div className="mt-4 flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-3 text-xs text-cyan-200">
                    <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                    <span>Searching for an online opponent...</span>
                  </div>
                )}
              </div>

              {!searchingQuickMatch ? (
                <button
                  type="button"
                  disabled={!connected}
                  onClick={handleQuickMatch}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-40"
                >
                  <Users className="h-4 w-4" /> Find Opponent
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCancelQuickMatch}
                  className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/20 py-2.5 text-sm font-bold text-rose-200 hover:bg-rose-500/30"
                >
                  <XCircle className="h-4 w-4" /> Cancel Search
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================= WAITING FOR FRIEND ROOM ======================= */}
      {room && room.phase === "waiting" && (
        <div className="flex flex-col items-center justify-center p-8 text-center">
          <span className="rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-300">
            WAITING FOR OPPONENT (1 / 2)
          </span>
          <h2 className="mt-3 text-2xl font-extrabold text-white">Share Your Room Code</h2>
          <p className="mt-1 text-xs text-amber-100/75 sm:text-sm">
            You are playing as <strong className="capitalize text-amber-300">{me?.side}s</strong>.
            Your opponent will automatically take{" "}
            <strong className="text-amber-300">{me?.side === "tiger" ? "Goats" : "Tigers"}</strong>.
          </p>

          <div className="mt-5 rounded-2xl border-2 border-amber-400/50 bg-black/50 px-8 py-4 font-mono text-3xl font-black tracking-[0.28em] text-amber-300">
            {room.roomCode}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={copyRoomCode}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
            >
              {copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedCode ? "Code Copied!" : "Copy Code"}
            </button>

            <button
              type="button"
              onClick={copyInviteLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
            >
              {copiedLink ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
              {copiedLink ? "Invite Link Copied!" : "Copy Invite Link"}
            </button>

            <button
              type="button"
              onClick={handleLeaveRoom}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-amber-100 hover:bg-white/10"
            >
              <LogOut className="h-4 w-4" /> Cancel Room
            </button>
          </div>
        </div>
      )}

      {/* ======================= LIVE 2-PLAYER 3D MATCH ======================= */}
      {room && (room.phase === "playing" || room.phase === "finished") && (
        <div className="relative flex h-[82vh] min-h-[580px] w-full flex-col lg:flex-row">
          <div className="relative flex-1 overflow-hidden bg-[#16100C]">
            <BaghChalScene
              state={room.gameState}
              theme={theme}
              selectedNode={selectedNode}
              legalTargetMoves={legalTargetMoves}
              quality="high"
              topDown={topDown}
              cameraResetSignal={cameraResetSignal}
              canInteract={isMyTurn && !animBusy}
              onSelectIntersection={handleSelectIntersection}
            />

            {/* Floating Online Match Header */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-black/80 via-black/40 to-transparent p-3">
              <div className="pointer-events-auto rounded-xl border border-amber-500/30 bg-black/65 px-3 py-1.5 text-xs backdrop-blur">
                Room <strong className="font-mono text-amber-300">{room.roomCode}</strong> • You:{" "}
                <strong className="capitalize">{me?.side}s</strong>
              </div>

              <div className="pointer-events-auto rounded-full border border-amber-400/40 bg-black/75 px-4 py-1.5 text-xs font-bold shadow backdrop-blur">
                {room.gameState.winner
                  ? "Match Finished"
                  : isMyTurn
                    ? `Your Turn (${me?.side === "tiger" ? "Tigers" : "Goats"})`
                    : `${opponent?.nickname ?? "Opponent"}'s Turn`}
                <span className="mx-2 text-white/30">|</span>
                <span className="text-amber-300 capitalize">{room.gameState.phase} Phase</span>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTopDown((v) => !v)}
                  title="Toggle Top-Down Camera"
                  className="rounded-xl border border-white/15 bg-black/60 p-2 text-amber-100 backdrop-blur hover:bg-black/80"
                >
                  <Eye className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCameraResetSignal((n) => n + 1)}
                  title="Reset Camera"
                  className="rounded-xl border border-white/15 bg-black/60 p-2 text-amber-100 backdrop-blur hover:bg-black/80"
                >
                  <Camera className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !muted;
                    setMuted(next);
                    persistAudioPatch({ muted: next });
                  }}
                  title={muted ? "Unmute Audio" : "Mute Audio"}
                  className="rounded-xl border border-white/15 bg-black/60 p-2 text-amber-100 backdrop-blur hover:bg-black/80"
                >
                  {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAudioSettings((s) => !s)}
                  title="Audio Volume Settings"
                  className="rounded-xl border border-white/15 bg-black/60 p-2 text-amber-100 backdrop-blur hover:bg-black/80"
                >
                  <Settings className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  title="Leave Room"
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-950/70 px-2.5 py-1.5 text-xs font-semibold text-rose-200 backdrop-blur hover:bg-rose-900/80"
                >
                  <LogOut className="h-3.5 w-3.5" /> Leave
                </button>
              </div>
            </div>

            {showAudioSettings && (
              <div className="absolute top-14 right-3 z-20 w-64 rounded-xl border border-amber-500/30 bg-[#1B140F]/95 p-3.5 text-xs shadow-2xl backdrop-blur">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-bold text-amber-300">Audio & Foley Settings</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !muted;
                      setMuted(next);
                      persistAudioPatch({ muted: next });
                    }}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      muted
                        ? "bg-rose-500/20 text-rose-300"
                        : "bg-emerald-500/20 text-emerald-300"
                    }`}
                  >
                    {muted ? "Sound OFF" : "Sound ON"}
                  </button>
                </div>

                <label className="mt-2 block">
                  <div className="flex justify-between text-[11px] text-amber-100/80">
                    <span>Master Volume</span>
                    <span>{Math.round(masterVol * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(masterVol * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      setMasterVol(val);
                      persistAudioPatch({ masterVolume: val });
                    }}
                    className="mt-1 w-full accent-amber-500"
                  />
                </label>

                <label className="mt-2 block">
                  <div className="flex justify-between text-[11px] text-amber-100/80">
                    <span>Movement (Hooves & Paws)</span>
                    <span>{Math.round(movementVol * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(movementVol * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      setMovementVol(val);
                      persistAudioPatch({ movementVolume: val });
                    }}
                    className="mt-1 w-full accent-amber-500"
                  />
                </label>

                <label className="mt-2 block">
                  <div className="flex justify-between text-[11px] text-amber-100/80">
                    <span>Capture (Pounce & Impact)</span>
                    <span>{Math.round(captureVol * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(captureVol * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      setCaptureVol(val);
                      persistAudioPatch({ captureVolume: val });
                    }}
                    className="mt-1 w-full accent-amber-500"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Right Player & Counter Sidebar */}
          <aside className="flex w-full shrink-0 flex-col justify-between border-t border-amber-500/20 bg-[#18120E] p-3.5 lg:w-72 lg:border-t-0 lg:border-l">
            <div className="space-y-3">
              {room.players.map((p) => {
                const active = room.gameState.turn === p.side && room.gameState.winner === null;
                return (
                  <div
                    key={p.playerId}
                    className={`rounded-xl border p-3 ${
                      active
                        ? "border-amber-400 bg-amber-500/15"
                        : "border-white/10 bg-white/[0.03]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">
                        {p.nickname} {p.playerId === playerId ? "(You)" : ""}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          p.connected ? "text-emerald-300" : "text-amber-300"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            p.connected ? "bg-emerald-400" : "bg-amber-400 animate-pulse"
                          }`}
                        />
                        {p.connected ? "Online" : "Reconnecting (30s)"}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-amber-200/80 capitalize">
                      {p.side === "tiger" ? (
                        <Swords className="h-3.5 w-3.5 text-orange-400" />
                      ) : (
                        <Shield className="h-3.5 w-3.5 text-sky-300" />
                      )}
                      Playing {p.side}s
                    </div>
                  </div>
                );
              })}

              <div className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-amber-100/70">Goats Placed</span>
                  <strong className="text-white">
                    {room.gameState.goatsPlaced} / {TOTAL_GOATS}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-100/70">Goats Captured</span>
                  <strong className="text-orange-300">
                    {room.gameState.goatsCaptured} / {CAPTURES_TO_WIN}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-100/70">Trapped Tigers</span>
                  <strong className="text-sky-300">
                    {countTrappedTigers(room.gameState.board)} / 4
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-100/70">Total Moves</span>
                  <strong className="text-amber-200">{room.gameState.moveCount}</strong>
                </div>
              </div>
            </div>
          </aside>

          {/* Online Result & Rematch Overlay (waits for winning capture animation to finish!) */}
          {room.gameState.winner !== null && !animBusy && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
              <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#1B130E] p-6 text-center shadow-2xl">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
                  <Trophy className="h-8 w-8" />
                </div>
                <h3 className="mt-3 text-2xl font-extrabold text-white">
                  {room.gameState.winner === "draw"
                    ? "Match Drawn"
                    : room.gameState.winner === me?.side
                      ? "You Won!"
                      : "Opponent Won"}
                </h3>
                <p className="mt-1 text-xs text-amber-200">{room.gameState.winReason}</p>

                <div className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => socketRef.current?.emit("baghchal:rematch")}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {me?.wantsRematch
                      ? "Waiting for Opponent Rematch..."
                      : opponent?.wantsRematch
                        ? "Accept Rematch (Swap Sides)"
                        : "Request Rematch (Swap Sides)"}
                  </button>
                  <button
                    type="button"
                    onClick={handleLeaveRoom}
                    className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-amber-100 hover:bg-white/10"
                  >
                    Return to Online Lobby
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {showRules && <BaghChalRulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
