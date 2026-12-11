"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { io, type Socket } from "socket.io-client";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Crown,
  Eye,
  HelpCircle,
  LogOut,
  Map as MapIcon,
  MessageSquare,
  Play,
  Radio,
  RotateCcw,
  Share2,
  ShieldAlert,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  getCharacterDefinition,
  type LagstepCharacterId,
} from "@/lib/lagstep/characters";
import { getMultiplayerMap, MAP_METADATA } from "@/lib/lagstep/maps";
import type {
  HazardIntensity,
  LagDelaySeconds,
  LagstepClientToServerEvents,
  LagstepMapId,
  LagstepMatchResults,
  LagstepMatchSnapshot,
  LagstepMultiplayerMode,
  LagstepRoomState,
  LagstepServerToClientEvents,
  QuickEmote,
} from "@/lib/lagstep/protocol";
import { CharacterTurntableGrid } from "./CharacterTurntableGrid";
import { LagstepMinimap } from "./LagstepMinimap";
import { LagstepPodium3D } from "./LagstepPodium3D";
import type { MapPingVisual } from "./BigRoomScene";

const BigRoomScene = dynamic(
  () => import("./BigRoomScene").then((m) => m.BigRoomScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#080C17] text-sm text-cyan-300">
        Loading 3D Multiplayer Arena...
      </div>
    ),
  }
);

const QUICK_EMOTES: readonly QuickEmote[] = [
  "Nice!",
  "Wait!",
  "Go!",
  "Watch laser!",
  "Hold plate!",
  "GG!",
];

const RECONNECT_STORAGE_KEY = "lagstep_mp_reconnect_v1";
const NICKNAME_STORAGE_KEY = "lagstep_mp_nickname_v1";
const TUTORIAL_STORAGE_KEY = "lagstep_mp_tutorial_seen_v1";

function getMultiplayerServerUrl(): string {
  if (typeof window === "undefined") return "http://localhost:4001";
  return (
    process.env.NEXT_PUBLIC_MP_SERVER_URL ||
    process.env.NEXT_PUBLIC_MULTIPLAYER_URL ||
    process.env.NEXT_PUBLIC_SOCKET_URL ||
    `${window.location.protocol}//${window.location.hostname}:4001`
  );
}

interface LagstepMultiplayerClientProps {
  initialRoomCode?: string;
}

export function LagstepMultiplayerClient({
  initialRoomCode = "",
}: LagstepMultiplayerClientProps) {
  const socketRef = useRef<Socket<LagstepServerToClientEvents, LagstepClientToServerEvents> | null>(
    null
  );
  const snapshotRef = useRef<LagstepMatchSnapshot | null>(null);
  const clockOffsetMsRef = useRef<number>(0);
  const seqRef = useRef<number>(0);
  const keysHeldRef = useRef<Set<string>>(new Set());
  const touchDirRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });

  const [connected, setConnected] = useState(false);
  const [serverOffline, setServerOffline] = useState(false);
  const [nickname, setNickname] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.localStorage.getItem(NICKNAME_STORAGE_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [joinCode, setJoinCode] = useState(() => {
    if (initialRoomCode) return initialRoomCode.toUpperCase();
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return (params.get("room") ?? "").trim().toUpperCase();
  });
  const [myPlayerId, setMyPlayerId] = useState<string>("");
  const [room, setRoom] = useState<LagstepRoomState | null>(null);
  const [snapshot, setSnapshot] = useState<LagstepMatchSnapshot | null>(null);
  const [results, setResults] = useState<LagstepMatchResults | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);
  const [countdownSec, setCountdownSec] = useState<number>(0);

  // Accessibility & UX toggles
  const [zoomOutMap, setZoomOutMap] = useState(false);
  const [colorblindMode, setColorblindMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [showTutorial, setShowTutorial] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) !== "1";
    } catch {
      return false;
    }
  });

  // Live pings & emotes
  const [pings, setPings] = useState<MapPingVisual[]>([]);
  const [emoteFeed, setEmoteFeed] = useState<
    Array<{ id: string; nickname: string; emote: QuickEmote }>
  >([]);

  const dismissTutorial = useCallback(() => {
    setShowTutorial(false);
    try {
      window.localStorage.setItem(TUTORIAL_STORAGE_KEY, "1");
    } catch {}
  }, []);

  // Connect Socket.IO /lagstep namespace
  useEffect(() => {
    const url = `${getMultiplayerServerUrl()}/lagstep`;
    const sock: Socket<LagstepServerToClientEvents, LagstepClientToServerEvents> = io(url, {
      transports: ["websocket", "polling"],
      reconnectionAttempts: 6,
      timeout: 5000,
    });
    socketRef.current = sock;

    sock.on("connect", () => {
      setConnected(true);
      setServerOffline(false);
      // Clock sync handshake
      const sent = Date.now();
      sock.emit("lagstep:clock_ping", { clientSentMs: sent }, (res) => {
        if (!res) return;
        const rtt = Date.now() - res.clientSentMs;
        clockOffsetMsRef.current = res.serverReceivedMs - (res.clientSentMs + rtt / 2);
      });

      // Attempt automatic sessionStorage reconnect if token exists
      try {
        const saved = window.sessionStorage.getItem(RECONNECT_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as { roomCode: string; reconnectToken: string };
          if (parsed.roomCode && parsed.reconnectToken) {
            sock.emit("lagstep:reconnect", parsed, (res) => {
              if (res?.ok) {
                setMyPlayerId(res.playerId);
                setRoom(res.room);
                if (res.snapshot) {
                  snapshotRef.current = res.snapshot;
                  setSnapshot(res.snapshot);
                }
              } else {
                window.sessionStorage.removeItem(RECONNECT_STORAGE_KEY);
              }
            });
          }
        }
      } catch {}
    });

    sock.on("connect_error", () => {
      setConnected(false);
      setServerOffline(true);
    });

    sock.on("disconnect", () => {
      setConnected(false);
    });

    sock.on("lagstep:room_updated", ({ room: nextRoom }) => {
      setRoom(nextRoom);
      if (nextRoom.phase === "lobby") {
        setResults(null);
      }
    });

    sock.on("lagstep:character_locks", ({ characterLocks }) => {
      setRoom((prev) => (prev ? { ...prev, characterLocks } : prev));
    });

    sock.on("lagstep:countdown", ({ secondsLeft }) => {
      setCountdownSec(secondsLeft);
    });

    sock.on("lagstep:match_started", ({ snapshot: initSnap }) => {
      snapshotRef.current = initSnap;
      setSnapshot(initSnap);
      setResults(null);
      seqRef.current = 0;
    });

    sock.on("lagstep:snapshot", (snap) => {
      snapshotRef.current = snap;
      setSnapshot(snap);
    });

    sock.on("lagstep:results", (res) => {
      setResults(res);
    });

    sock.on("lagstep:map_ping", (p) => {
      const id = `${Date.now()}_${Math.random()}`;
      setPings((prev) => [...prev.slice(-5), { ...p, id, expiresAt: Date.now() + 4500 }]);
      window.setTimeout(() => {
        setPings((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    });

    sock.on("lagstep:emote_broadcast", (ev) => {
      const id = `${Date.now()}_${Math.random()}`;
      setEmoteFeed((prev) => [...prev.slice(-3), { id, nickname: ev.nickname, emote: ev.emote }]);
      window.setTimeout(() => {
        setEmoteFeed((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    });

    sock.on("lagstep:error", ({ message }) => {
      setErrorMsg(message);
    });

    const pingInterval = window.setInterval(() => {
      if (!sock.connected) return;
      const sent = Date.now();
      sock.emit("lagstep:clock_ping", { clientSentMs: sent }, (res) => {
        if (!res) return;
        const rtt = Date.now() - res.clientSentMs;
        clockOffsetMsRef.current = res.serverReceivedMs - (res.clientSentMs + rtt / 2);
      });
    }, 5000);

    return () => {
      window.clearInterval(pingInterval);
      sock.disconnect();
    };
  }, []);

  // 30 Hz Input Sender (Keyboard + Touch + Gamepad) during playing phase
  useEffect(() => {
    if (!room || room.phase !== "playing") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === "KeyM") {
        setZoomOutMap((z) => !z);
        return;
      }
      if (e.code === "Tab") {
        setShowScoreboard(true);
        return;
      }
      if (e.code === "Space") {
        const me = snapshotRef.current?.players.find((p) => p.id === myPlayerId);
        if (me) {
          socketRef.current?.emit("lagstep:ping_map", {
            x: me.ox,
            z: me.oz,
            label: "Go here",
          });
        }
        return;
      }
      keysHeldRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Tab") {
        setShowScoreboard(false);
        return;
      }
      keysHeldRef.current.delete(e.code);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const sendLoop = window.setInterval(() => {
      const sock = socketRef.current;
      if (!sock?.connected) return;
      let sx = 0;
      let sz = 0;
      const keys = keysHeldRef.current;
      if (keys.has("KeyW") || keys.has("ArrowUp")) sz -= 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) sz += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) sx -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) sx += 1;

      if (Math.abs(touchDirRef.current.x) > 0.05 || Math.abs(touchDirRef.current.z) > 0.05) {
        sx = touchDirRef.current.x;
        sz = touchDirRef.current.z;
      } else if (typeof navigator !== "undefined" && navigator.getGamepads) {
        const gp = navigator.getGamepads()[0];
        if (gp && (Math.abs(gp.axes[0]) > 0.2 || Math.abs(gp.axes[1]) > 0.2)) {
          sx = gp.axes[0];
          sz = gp.axes[1];
        }
      }

      // Rotate screen input 45° to align with isometric camera
      const cos45 = Math.SQRT1_2;
      const ix = sx * cos45 + sz * cos45;
      const iz = -sx * cos45 + sz * cos45;

      seqRef.current += 1;
      sock.emit("lagstep:input", {
        seq: seqRef.current,
        ix: Math.max(-1, Math.min(1, ix)),
        iz: Math.max(-1, Math.min(1, iz)),
        clientTimeMs: Date.now(),
      });
    }, 33);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.clearInterval(sendLoop);
      keysHeldRef.current.clear();
    };
  }, [myPlayerId, room]);

  const persistNickname = (name: string) => {
    setNickname(name);
    try {
      window.localStorage.setItem(NICKNAME_STORAGE_KEY, name);
    } catch {}
  };

  const handleRoomJoined = (res: {
    roomCode: string;
    playerId: string;
    reconnectToken: string;
    room: LagstepRoomState;
  }) => {
    setErrorMsg(null);
    setMyPlayerId(res.playerId);
    setRoom(res.room);
    try {
      window.sessionStorage.setItem(
        RECONNECT_STORAGE_KEY,
        JSON.stringify({ roomCode: res.roomCode, reconnectToken: res.reconnectToken })
      );
    } catch {}
  };

  const createRoom = (mode: LagstepMultiplayerMode = "race") => {
    const clean = nickname.trim();
    if (clean.length < 2) {
      setErrorMsg("Enter a nickname (2–16 characters) first.");
      return;
    }
    socketRef.current?.emit(
      "lagstep:create_room",
      { nickname: clean, settings: { mode } },
      (res) => {
        if (!res?.ok) setErrorMsg(res?.message ?? "Could not create room.");
        else handleRoomJoined(res);
      }
    );
  };

  const joinRoomByCode = () => {
    const clean = nickname.trim();
    if (clean.length < 2) {
      setErrorMsg("Enter a nickname (2–16 characters) first.");
      return;
    }
    if (joinCode.trim().length < 4) {
      setErrorMsg("Enter a valid room code.");
      return;
    }
    socketRef.current?.emit(
      "lagstep:join_room",
      { roomCode: joinCode.trim().toUpperCase(), nickname: clean },
      (res) => {
        if (!res?.ok) setErrorMsg(res?.message ?? "Could not join room.");
        else handleRoomJoined(res);
      }
    );
  };

  const quickMatch = (mode?: LagstepMultiplayerMode) => {
    const clean = nickname.trim();
    if (clean.length < 2) {
      setErrorMsg("Enter a nickname (2–16 characters) first.");
      return;
    }
    socketRef.current?.emit("lagstep:quick_match", { nickname: clean, mode }, (res) => {
      if (!res?.ok) setErrorMsg(res?.message ?? "Quick match failed.");
      else handleRoomJoined(res);
    });
  };

  const selectCharacter = (characterId: LagstepCharacterId) => {
    setErrorMsg(null);
    socketRef.current?.emit("lagstep:select_character", { characterId }, (res) => {
      if (!res?.ok) {
        setErrorMsg(res?.message ?? "Character unavailable.");
        if (res?.characterLocks) {
          setRoom((prev) => (prev ? { ...prev, characterLocks: res.characterLocks } : prev));
        }
      }
    });
  };

  const leaveRoom = () => {
    socketRef.current?.emit("lagstep:leave_room");
    setRoom(null);
    setSnapshot(null);
    setResults(null);
    try {
      window.sessionStorage.removeItem(RECONNECT_STORAGE_KEY);
    } catch {}
  };

  const copyInvite = (type: "code" | "link") => {
    if (!room) return;
    const text =
      type === "code"
        ? room.roomCode
        : `${window.location.origin}/games/lagstep/multiplayer?room=${room.roomCode}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedLabel(type === "code" ? "Code copied!" : "Invite link copied!");
    window.setTimeout(() => setCopiedLabel(null), 2000);
  };

  const myPlayer = room?.players.find((p) => p.playerId === myPlayerId) ?? null;
  const activeMap = useMemo(
    () =>
      room
        ? getMultiplayerMap(room.settings.mapId, room.settings.seed)
        : getMultiplayerMap("neon-courtyard", 104729),
    [room]
  );

  const ownerNames = useMemo(() => {
    const m: Record<string, string> = {};
    room?.players.forEach((p) => {
      m[p.playerId] = p.nickname;
    });
    return m;
  }, [room]);

  const mySnap = snapshot?.players.find((p) => p.id === myPlayerId) ?? null;

  // 1. LANDING / ROOM ENTRY SCREEN
  if (!room) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Connection Status Banner */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            connected
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-amber-500/30 bg-amber-500/10 text-amber-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {connected ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            <span>
              {connected
                ? "Multiplayer server connected (30 Hz authoritative sync)"
                : serverOffline
                  ? "Multiplayer server offline — start `npm run dev:server` or play Solo Mode."
                  : "Connecting to Lagstep multiplayer server..."}
            </span>
          </div>
          <Link
            href="/games/lagstep"
            className="rounded-lg border border-white/15 bg-white/10 px-3 py-1 text-white hover:bg-white/20"
          >
            Play Solo Mode →
          </Link>
        </div>

        {/* Nickname Input */}
        <div className="rounded-2xl border border-white/10 bg-[#121A30] p-5 shadow-xl">
          <label
            htmlFor="lagstep-nickname"
            className="block text-xs font-bold uppercase tracking-wider text-cyan-300"
          >
            Your Nickname (No Account Required)
          </label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <input
              id="lagstep-nickname"
              type="text"
              maxLength={16}
              value={nickname}
              onChange={(e) => persistNickname(e.target.value)}
              placeholder="e.g. NeonRunner"
              className="flex-1 rounded-xl border border-white/15 bg-[#0B0F1A] px-4 py-3 text-sm font-semibold text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={!connected}
              onClick={() => quickMatch()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#32D9F5] to-[#7C5CFC] px-6 py-3 text-sm font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-40"
            >
              <Play className="h-4 w-4 fill-current" />
              Quick Match
            </button>
          </div>
          {errorMsg && (
            <p className="mt-2.5 text-xs font-semibold text-rose-400" role="alert">
              {errorMsg}
            </p>
          )}
        </div>

        {/* Create vs Join Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#121A30] p-5">
            <h2 className="text-lg font-bold text-white">Create Private or Public Room</h2>
            <p className="mt-1 text-xs text-slate-400">
              Host a 2–4 player room, pick a 42×42–48×48 vault, tune lag delay (1.5 s–3.0 s), and
              invite friends with a 6-character code.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!connected}
                onClick={() => createRoom("race")}
                className="flex-1 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-40"
              >
                Create Race Room
              </button>
              <button
                type="button"
                disabled={!connected}
                onClick={() => createRoom("coop")}
                className="flex-1 rounded-xl border border-purple-400/50 bg-purple-500/20 px-4 py-2.5 text-sm font-bold text-purple-200 hover:bg-purple-500/30 disabled:opacity-40"
              >
                Create Co-op Room
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#121A30] p-5">
            <h2 className="text-lg font-bold text-white">Join by Room Code</h2>
            <p className="mt-1 text-xs text-slate-400">
              Enter your friend&apos;s 6-character room code or open their shared invite link.
            </p>
            <div className="mt-4 flex gap-2">
              <input
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                aria-label="Room code"
                className="w-36 rounded-xl border border-white/15 bg-[#0B0F1A] px-3 py-2.5 font-mono text-sm font-bold uppercase tracking-widest text-cyan-300 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={!connected}
                onClick={joinRoomByCode}
                className="flex-1 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20 disabled:opacity-40"
              >
                Join Room
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. LOBBY & UNIQUE CHARACTER SELECTION
  if (room.phase === "lobby" || room.phase === "countdown") {
    const connectedPlayers = room.players.filter((p) => p.connected);
    const canHostStart =
      Boolean(myPlayer?.isHost) &&
      connectedPlayers.length >= 2 &&
      connectedPlayers.every((p) => p.ready && p.characterId !== null);

    return (
      <div className="space-y-5">
        {/* Room Header + Share Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/25 bg-[#121A30] p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                Room Code
              </div>
              <div className="font-mono text-2xl font-black tracking-widest text-cyan-300">
                {room.roomCode}
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyInvite("code")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15"
            >
              <Copy className="h-3.5 w-3.5" /> Copy Code
            </button>
            <button
              type="button"
              onClick={() => copyInvite("link")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              <Share2 className="h-3.5 w-3.5" /> Copy Invite Link
            </button>
            {copiedLabel && (
              <span className="text-xs font-semibold text-emerald-400">{copiedLabel}</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setColorblindMode((c) => !c)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                colorblindMode
                  ? "border-amber-400 bg-amber-400/20 text-amber-200"
                  : "border-white/15 bg-white/5 text-slate-300"
              }`}
            >
              <Eye className="mr-1 inline h-3.5 w-3.5" />
              Colorblind {colorblindMode ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={leaveRoom}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" /> Leave
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Unique 3D Character Turntable Selection */}
        <div className="rounded-2xl border border-white/10 bg-[#0E1426] p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                Pick Your Unique Runner (Server-Locked)
              </h2>
              <p className="text-xs text-slate-400">
                Each player must hold a unique character. Taken characters are locked in real time.
              </p>
            </div>
            <span className="rounded-full bg-white/5 px-3 py-1 text-xs font-semibold text-cyan-300">
              {room.players.length}/4 Players
            </span>
          </div>

          <CharacterTurntableGrid
            myPlayerId={myPlayerId}
            myCharacterId={myPlayer?.characterId ?? null}
            characterLocks={room.characterLocks}
            ownerNames={ownerNames}
            disabled={Boolean(myPlayer?.ready) || room.phase === "countdown"}
            colorblindMode={colorblindMode}
            onSelect={selectCharacter}
          />
        </div>

        {/* Player Roster + Host Match Settings */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#121A30] p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
              <Users className="h-4 w-4 text-cyan-300" /> Players in Room
            </h3>
            <div className="space-y-2">
              {room.players.map((p) => {
                const charDef = p.characterId ? getCharacterDefinition(p.characterId) : null;
                return (
                  <div
                    key={p.playerId}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B0F1A] px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      {p.isHost && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                      <span className="font-bold text-white">{p.nickname}</span>
                      {charDef ? (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold text-slate-950"
                          style={{ backgroundColor: charDef.accentColor }}
                        >
                          {charDef.name}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">Picking...</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400">{p.pingMs} ms</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          !p.connected
                            ? "bg-amber-500/20 text-amber-300"
                            : p.ready
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-white/10 text-slate-400"
                        }`}
                      >
                        {!p.connected ? "Reconnecting (30s)" : p.ready ? "Ready" : "Not Ready"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#121A30] p-4">
            <h3 className="mb-3 text-sm font-bold text-white">
              Match Settings {!myPlayer?.isHost && "(Host Controlled)"}
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block text-slate-400">Mode</label>
                <select
                  disabled={!myPlayer?.isHost}
                  value={room.settings.mode}
                  onChange={(e) =>
                    socketRef.current?.emit("lagstep:update_settings", {
                      mode: e.target.value as LagstepMultiplayerMode,
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#0B0F1A] px-2.5 py-2 text-white disabled:opacity-60"
                >
                  <option value="race">Race (First to Exit)</option>
                  <option value="coop">Co-op (Shared Plates & Keys)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Big Map</label>
                <select
                  disabled={!myPlayer?.isHost}
                  value={room.settings.mapId}
                  onChange={(e) =>
                    socketRef.current?.emit("lagstep:update_settings", {
                      mapId: e.target.value as LagstepMapId,
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#0B0F1A] px-2.5 py-2 text-white disabled:opacity-60"
                >
                  {MAP_METADATA.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.sizeLabel})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Lag Delay</label>
                <select
                  disabled={!myPlayer?.isHost}
                  value={room.settings.lagDelay}
                  onChange={(e) =>
                    socketRef.current?.emit("lagstep:update_settings", {
                      lagDelay: Number(e.target.value) as LagDelaySeconds,
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#0B0F1A] px-2.5 py-2 text-white disabled:opacity-60"
                >
                  <option value={1.5}>1.5 s (Fast)</option>
                  <option value={2.0}>2.0 s (Classic)</option>
                  <option value={2.5}>2.5 s (Deep)</option>
                  <option value={3.0}>3.0 s (Master)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Hazard Intensity</label>
                <select
                  disabled={!myPlayer?.isHost}
                  value={room.settings.intensity}
                  onChange={(e) =>
                    socketRef.current?.emit("lagstep:update_settings", {
                      intensity: e.target.value as HazardIntensity,
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#0B0F1A] px-2.5 py-2 text-white disabled:opacity-60"
                >
                  <option value="chill">Chill</option>
                  <option value="normal">Normal</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!myPlayer?.characterId || room.phase === "countdown"}
                onClick={() =>
                  socketRef.current?.emit("lagstep:set_ready", { ready: !myPlayer?.ready })
                }
                className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:opacity-40 ${
                  myPlayer?.ready
                    ? "bg-emerald-400 text-slate-950"
                    : "bg-cyan-400 text-slate-950 hover:bg-cyan-300"
                }`}
              >
                <Check className="mr-1 inline h-4 w-4" />
                {myPlayer?.ready ? "Ready! (Click to Unready)" : "Ready Up"}
              </button>

              {myPlayer?.isHost && (
                <button
                  type="button"
                  disabled={!canHostStart}
                  onClick={() => socketRef.current?.emit("lagstep:start_match")}
                  className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-40"
                >
                  Start Match
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Countdown Overlay */}
        {room.phase === "countdown" && (
          <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080C17]/80 backdrop-blur-sm">
            <div className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-300">
              {activeMap.name} • {room.settings.mode.toUpperCase()} • {room.settings.lagDelay}s Lag
            </div>
            <div className="mt-2 text-8xl font-black text-white drop-shadow-[0_0_25px_rgba(50,217,245,0.8)]">
              {countdownSec > 0 ? countdownSec : "GO!"}
            </div>
          </div>
        )}
      </div>
    );
  }

  // 3. RESULTS & 3D PODIUM
  if (room.phase === "results" && results) {
    return (
      <div className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-white/10 bg-[#111829] p-5 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-cyan-300">
              {results.mode === "coop" ? "Co-op Vault Complete" : "Race Results"}
            </div>
            <h2 className="flex items-center gap-2 text-2xl font-extrabold text-white">
              <Trophy className="h-6 w-6 text-amber-400" />
              {results.mode === "coop"
                ? results.teamWon && results.teamTimeSec !== null
                  ? `Team Time: ${results.teamTimeSec.toFixed(1)}s`
                  : "Vault Timed Out"
                : `${results.rankings[0]?.nickname ?? "Runner"} Wins!`}
            </h2>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => socketRef.current?.emit("lagstep:rematch")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-300"
            >
              <RotateCcw className="h-4 w-4" /> Rematch (Keep Characters)
            </button>
            <button
              type="button"
              onClick={leaveRoom}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
            >
              <LogOut className="h-4 w-4" /> Leave
            </button>
          </div>
        </div>

        <LagstepPodium3D rankings={results.rankings} />

        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/5 text-slate-400">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Player</th>
                <th className="px-3 py-2">Runner</th>
                <th className="px-3 py-2">Penalties</th>
                <th className="px-3 py-2 text-right">Final Time</th>
              </tr>
            </thead>
            <tbody>
              {results.rankings.map((row) => {
                const def = getCharacterDefinition(row.characterId);
                return (
                  <tr key={row.playerId} className="border-t border-white/10 text-slate-200">
                    <td className="px-3 py-2.5 font-bold text-amber-300">#{row.rank}</td>
                    <td className="px-3 py-2.5 font-semibold text-white">{row.nickname}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold text-slate-950"
                        style={{ backgroundColor: def.accentColor }}
                      >
                        {def.name}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">{row.penalties} (+{row.penalties * 3}s)</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-cyan-300">
                      {row.finished ? `${row.effectiveTimeSec.toFixed(1)}s` : "DNF"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 4. ACTIVE 3D MULTIPLAYER MATCH ARENA
  return (
    <div className="relative flex h-[min(85dvh,760px)] min-h-[540px] w-full flex-col overflow-hidden rounded-2xl border border-[#1E293B] bg-[#080C17] text-slate-100 shadow-2xl">
      {/* Top Match HUD */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0B0F1A]/90 px-3 py-2 text-xs backdrop-blur-md">
        <div className="flex items-center gap-3">
          <span className="font-bold text-white">{activeMap.name}</span>
          <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 font-semibold text-cyan-300">
            {room.settings.lagDelay}s Lag • {room.settings.mode.toUpperCase()}
          </span>
          <span className="font-mono font-bold text-amber-400">
            {(snapshot?.matchElapsedSec ?? 0).toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 font-semibold text-amber-300">
            Keys:{" "}
            {room.settings.mode === "coop"
              ? `${snapshot?.sharedKeys.length ?? 0}/${activeMap.keys.length}`
              : `${mySnap?.keys.length ?? 0}/1`}
          </span>
          <button
            type="button"
            onClick={() => setZoomOutMap((z) => !z)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold ${
              zoomOutMap
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                : "border-white/15 bg-white/5 text-slate-300"
            }`}
            title="Toggle Map Zoom (M)"
          >
            <MapIcon className="h-3.5 w-3.5" /> Map (M)
          </button>
          <button
            type="button"
            onClick={() => setShowTutorial(true)}
            className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-300 hover:bg-white/15"
            aria-label="Help"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setReducedMotion((r) => !r)}
            className="rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-slate-300"
          >
            {reducedMotion ? "Motion: Low" : "Motion: Full"}
          </button>
        </div>
      </div>

      {/* 3D Big-Room Arena */}
      <div className="relative flex-1">
        <BigRoomScene
          map={activeMap}
          intensity={room.settings.intensity}
          myPlayerId={myPlayerId}
          playersMeta={room.players}
          snapshotRef={snapshotRef}
          clockOffsetMsRef={clockOffsetMsRef}
          matchStartedAtMs={room.matchStartedAtMs}
          zoomOutMap={zoomOutMap}
          colorblindMode={colorblindMode}
          reducedMotion={reducedMotion}
          pings={pings}
        />

        {/* Top-Right Minimap */}
        <div className="pointer-events-none absolute right-3 top-3 z-20">
          <LagstepMinimap
            map={activeMap}
            snapshot={snapshot}
            playersMeta={room.players}
            myPlayerId={myPlayerId}
            colorblindMode={colorblindMode}
          />
        </div>

        {/* Plain-Language Hit Reason Toast */}
        {mySnap?.hitReason && (
          <div className="pointer-events-none absolute inset-x-0 top-4 z-30 flex justify-center px-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/60 bg-rose-950/90 px-4 py-2 text-xs font-bold text-rose-200 shadow-lg">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              <span>{mySnap.hitReason} (+3.0 s penalty)</span>
            </div>
          </div>
        )}

        {/* Emote Feed */}
        {emoteFeed.length > 0 && (
          <div className="pointer-events-none absolute left-3 top-3 z-20 space-y-1">
            {emoteFeed.map((e) => (
              <div
                key={e.id}
                className="rounded-lg border border-white/15 bg-[#0B0F1A]/85 px-2.5 py-1 text-xs text-white shadow"
              >
                <span className="font-bold text-cyan-300">{e.nickname}:</span> {e.emote}
              </div>
            ))}
          </div>
        )}

        {/* Bottom Controls: Touch D-Pad + Quick Emotes + Ping */}
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-3">
          {/* Touch D-Pad (mobile/tablet) */}
          <div className="pointer-events-auto grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-[#0B0F1A]/80 p-2 backdrop-blur-md lg:hidden">
            <div />
            <button
              type="button"
              aria-label="Up"
              onPointerDown={() => (touchDirRef.current = { x: 0, z: -1 })}
              onPointerUp={() => (touchDirRef.current = { x: 0, z: 0 })}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Left"
              onPointerDown={() => (touchDirRef.current = { x: -1, z: 0 })}
              onPointerUp={() => (touchDirRef.current = { x: 0, z: 0 })}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Down"
              onPointerDown={() => (touchDirRef.current = { x: 0, z: 1 })}
              onPointerUp={() => (touchDirRef.current = { x: 0, z: 0 })}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300"
            >
              <ArrowDown className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Right"
              onPointerDown={() => (touchDirRef.current = { x: 1, z: 0 })}
              onPointerUp={() => (touchDirRef.current = { x: 0, z: 0 })}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-cyan-300"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>

          {/* Quick Emotes & Ping Bar */}
          <div className="pointer-events-auto ml-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0F1A]/85 p-1.5 backdrop-blur-md">
            <MessageSquare className="ml-1 h-3.5 w-3.5 text-slate-400" />
            {QUICK_EMOTES.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => socketRef.current?.emit("lagstep:emote", { emote: em })}
                className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-cyan-500/25 hover:text-cyan-200"
              >
                {em}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                if (!mySnap) return;
                socketRef.current?.emit("lagstep:ping_map", {
                  x: mySnap.ox,
                  z: mySnap.oz,
                  label: "Go here",
                });
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[11px] font-bold text-cyan-300 hover:bg-cyan-500/35"
            >
              <Radio className="h-3 w-3" /> Ping (Space)
            </button>
          </div>
        </div>

        {/* Live Tab Scoreboard Overlay */}
        {showScoreboard && snapshot && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0E1528]/95 p-4 shadow-2xl">
              <h3 className="mb-2 text-sm font-bold text-white">Live Standings</h3>
              <div className="space-y-1.5 text-xs">
                {snapshot.players.map((sp) => {
                  const meta = room.players.find((p) => p.playerId === sp.id);
                  return (
                    <div
                      key={sp.id}
                      className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5"
                    >
                      <span className="font-semibold text-white">{meta?.nickname ?? sp.id}</span>
                      <span className="text-slate-300">
                        Keys: {sp.keys.length} • Penalties: {sp.penalties} •{" "}
                        {sp.finished ? "FINISHED" : "Running"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* First-Time Multiplayer Tutorial Overlay */}
        {showTutorial && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#080C17]/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-cyan-400/35 bg-[#121A30] p-5 text-sm shadow-2xl">
              <h3 className="text-lg font-extrabold text-white">How Lagstep Multiplayer Works</h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-300">
                <li>
                  • <strong className="text-cyan-300">2-Second Lag:</strong> Steer your glowing Orb
                  with WASD/Arrows. Your Chibi Runner follows that exact path {room.settings.lagDelay}s later.
                </li>
                <li>
                  • <strong className="text-amber-300">Keys & Exit:</strong> Guide your Runner over
                  a Key, then into the green Exit Portal. In Co-op, hold Pressure Plates with Orbs!
                </li>
                <li>
                  • <strong className="text-emerald-300">Controls:</strong> Press{" "}
                  <kbd className="rounded bg-white/10 px-1.5 py-0.5">M</kbd> for Map Zoom,{" "}
                  <kbd className="rounded bg-white/10 px-1.5 py-0.5">Space</kbd> to Ping, and{" "}
                  <kbd className="rounded bg-white/10 px-1.5 py-0.5">Tab</kbd> for Standings.
                </li>
              </ul>
              <button
                type="button"
                onClick={dismissTutorial}
                className="mt-4 w-full rounded-xl bg-cyan-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300"
              >
                Got It — Let&apos;s Play!
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
