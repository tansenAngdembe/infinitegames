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
  Flame,
  Heart,
  HelpCircle,
  KeyRound,
  LogOut,
  Map as MapIcon,
  MessageSquare,
  Play,
  RotateCcw,
  Share2,
  ShieldAlert,
  Skull,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  getCharacterDefinition,
  type LagstepCharacterId,
} from "@/lib/lagstep/characters";
import { ARENA_METADATA, getMultiplayerArena } from "@/lib/lagstep/maps";
import type {
  HazardIntensity,
  LagDelaySeconds,
  LagstepClientToServerEvents,
  LagstepMapId,
  LagstepMatchResults,
  LagstepMatchSnapshot,
  LagstepRoomState,
  LagstepServerToClientEvents,
  QuickEmote,
  SeriesLength,
} from "@/lib/lagstep/protocol";
import { CharacterTurntableGrid } from "./CharacterTurntableGrid";
import { LagstepMinimap } from "./LagstepMinimap";
import { LagstepPodium3D } from "./LagstepPodium3D";

const BigRoomScene = dynamic(
  () => import("./BigRoomScene").then((m) => m.BigRoomScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#0B0F1A] text-sm text-cyan-300">
        Loading 3D Last Runner Standing Arena...
      </div>
    ),
  }
);

const QUICK_EMOTES: readonly QuickEmote[] = [
  "Nice!",
  "Watch out!",
  "Wait!",
  "Go!",
  "Clutch!",
  "GG!",
];

const RECONNECT_STORAGE_KEY = "lagstep_lrs_reconnect_v1";
const NICKNAME_STORAGE_KEY = "lagstep_mp_nickname_v1";
const TUTORIAL_STORAGE_KEY = "lagstep_lrs_tutorial_seen_v1";

function getMultiplayerServerUrl(): string {
  if (typeof window === "undefined") return "http://localhost:4001";
  return (
    process.env.NEXT_PUBLIC_MP_SERVER_URL ||
    process.env.NEXT_PUBLIC_MULTIPLAYER_URL ||
    process.env.NEXT_PUBLIC_SOCKET_URL ||
    `${window.location.protocol}//${window.location.hostname}:4001`
  );
}

function formatClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function LagstepMultiplayerClient() {
  const socketRef = useRef<Socket<LagstepServerToClientEvents, LagstepClientToServerEvents> | null>(
    null
  );
  const snapshotRef = useRef<LagstepMatchSnapshot | null>(null);
  const clockOffsetMsRef = useRef<number>(0);
  const seqRef = useRef<number>(0);
  const keysHeldRef = useRef<Set<string>>(new Set());
  const touchDirRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const prevLivesRef = useRef<number | null>(null);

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
  const [hitShake, setHitShake] = useState(false);

  // Accessibility, Spectator & UX toggles
  const [zoomOutMap, setZoomOutMap] = useState(false);
  const [colorblindMode, setColorblindMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [spectatePlayerId, setSpectatePlayerId] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) !== "1";
    } catch {
      return false;
    }
  });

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
      const sent = Date.now();
      sock.emit("lagstep:clock_ping", { clientSentMs: sent }, (res) => {
        if (!res) return;
        const rtt = Date.now() - res.clientSentMs;
        clockOffsetMsRef.current = res.serverReceivedMs - (res.clientSentMs + rtt / 2);
      });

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
        setSpectatePlayerId(null);
        prevLivesRef.current = null;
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
      setSpectatePlayerId(null);
      prevLivesRef.current = null;
      seqRef.current = 0;
    });

    sock.on("lagstep:snapshot", (snap) => {
      snapshotRef.current = snap;
      setSnapshot(snap);
    });

    sock.on("lagstep:results", (res) => {
      setResults(res);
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

  // Screen shake when local player loses a life (respecting reducedMotion)
  const mySnap = snapshot?.players.find((p) => p.id === myPlayerId) ?? null;
  useEffect(() => {
    if (!mySnap) return;
    if (prevLivesRef.current !== null && mySnap.lives < prevLivesRef.current && !reducedMotion) {
      setHitShake(true);
      const t = window.setTimeout(() => setHitShake(false), 320);
      prevLivesRef.current = mySnap.lives;
      return () => window.clearTimeout(t);
    }
    prevLivesRef.current = mySnap.lives;
  }, [mySnap?.lives, reducedMotion, mySnap]);

  // 30 Hz Input Sender + Spectator cycling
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
      // Number keys 1-6 for quick emotes
      if (e.key >= "1" && e.key <= "6") {
        const em = QUICK_EMOTES[Number(e.key) - 1];
        if (em) socketRef.current?.emit("lagstep:emote", { emote: em });
        return;
      }
      if (e.code === "Space" && mySnap?.status !== "alive") {
        // Cycle spectator camera among alive runners
        const alive = (snapshotRef.current?.players ?? []).filter((p) => p.status === "alive");
        if (alive.length > 0) {
          setSpectatePlayerId((cur) => {
            const idx = alive.findIndex((a) => a.id === cur);
            return alive[(idx + 1) % alive.length].id;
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
  }, [mySnap?.status, room]);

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

  const createRoom = (isPublic: boolean) => {
    const clean = nickname.trim();
    if (clean.length < 2) {
      setErrorMsg("Enter a nickname (2–16 characters) first.");
      return;
    }
    socketRef.current?.emit(
      "lagstep:create_room",
      { nickname: clean, settings: { isPublic } },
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

  const quickMatch = () => {
    const clean = nickname.trim();
    if (clean.length < 2) {
      setErrorMsg("Enter a nickname (2–16 characters) first.");
      return;
    }
    socketRef.current?.emit("lagstep:quick_match", { nickname: clean }, (res) => {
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
    setSpectatePlayerId(null);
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
  const activeArena = useMemo(
    () =>
      room
        ? getMultiplayerArena(room.settings.resolvedMapId, room.settings.seed)
        : getMultiplayerArena("neon-vault", 104729),
    [room]
  );

  const ownerNames = useMemo(() => {
    const m: Record<string, string> = {};
    room?.players.forEach((p) => {
      m[p.playerId] = p.nickname;
    });
    return m;
  }, [room]);

  // 1. LANDING / ROOM ENTRY SCREEN
  if (!room) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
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
                ? "Last Runner Standing server connected (port 4001 • 30 Hz authoritative)"
                : serverOffline
                  ? "Multiplayer server offline — start `npm run dev:server` or play Solo Mode."
                  : "Connecting to Lagstep server..."}
            </span>
          </div>
          <Link
            href="/games/lagstep"
            className="rounded-lg border border-white/15 bg-white/10 px-3 py-1 text-white hover:bg-white/20"
          >
            Play Solo Mode →
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#121A30] p-5 shadow-xl">
          <label
            htmlFor="lagstep-nickname"
            className="block text-xs font-bold uppercase tracking-wider text-cyan-300"
          >
            Runner Nickname (No Account Required)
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
              onClick={quickMatch}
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

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#121A30] p-5">
            <h2 className="text-lg font-bold text-white">Create Last Runner Standing Room</h2>
            <p className="mt-1 text-xs text-slate-400">
              2–4 players, 3 lives each, orb-triggered Trap Pads, Sudden Death at 3:30, and Best of
              1 / 3 / 5 series scoring.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!connected}
                onClick={() => createRoom(false)}
                className="flex-1 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-40"
              >
                Create Private Room
              </button>
              <button
                type="button"
                disabled={!connected}
                onClick={() => createRoom(true)}
                className="flex-1 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-sm font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
              >
                Create Public Room
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#121A30] p-5">
            <h2 className="text-lg font-bold text-white">Join by Room Code</h2>
            <p className="mt-1 text-xs text-slate-400">
              Enter your friend&apos;s 6-character code or open their invite link.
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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/25 bg-[#121A30] p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                Room Code • Round {room.roundNumber}/{room.settings.seriesLength}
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
              <Share2 className="h-3.5 w-3.5" /> Share Link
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

        <div className="rounded-2xl border border-white/10 bg-[#0E1426] p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                Pick Your Unique Runner (Server-Locked)
              </h2>
              <p className="text-xs text-slate-400">
                No duplicates allowed. Characters taken by rivals lock immediately.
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
                      {room.settings.seriesLength > 1 && (
                        <span className="text-[10px] font-bold text-amber-300">
                          {p.seriesPoints} pts
                        </span>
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
              Last Runner Standing Settings {!myPlayer?.isHost && "(Host Controlled)"}
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block text-slate-400">Arena</label>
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
                  {ARENA_METADATA.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.sizeLabel})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Starting Lives</label>
                <select
                  disabled={!myPlayer?.isHost}
                  value={room.settings.startingLives}
                  onChange={(e) =>
                    socketRef.current?.emit("lagstep:update_settings", {
                      startingLives: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#0B0F1A] px-2.5 py-2 text-white disabled:opacity-60"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "Life (Sudden)" : "Lives"}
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
                  <option value={1.5}>1.5 s</option>
                  <option value={2.0}>2.0 s (Classic)</option>
                  <option value={2.5}>2.5 s</option>
                  <option value={3.0}>3.0 s</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Intensity & Series</label>
                <div className="flex gap-1.5">
                  <select
                    disabled={!myPlayer?.isHost}
                    value={room.settings.intensity}
                    onChange={(e) =>
                      socketRef.current?.emit("lagstep:update_settings", {
                        intensity: e.target.value as HazardIntensity,
                      })
                    }
                    className="flex-1 rounded-lg border border-white/15 bg-[#0B0F1A] px-2 py-2 text-white disabled:opacity-60"
                  >
                    <option value="chill">Chill</option>
                    <option value="normal">Normal</option>
                    <option value="hard">Hard</option>
                  </select>
                  <select
                    disabled={!myPlayer?.isHost}
                    value={room.settings.seriesLength}
                    onChange={(e) =>
                      socketRef.current?.emit("lagstep:update_settings", {
                        seriesLength: Number(e.target.value) as SeriesLength,
                      })
                    }
                    className="w-20 rounded-lg border border-white/15 bg-[#0B0F1A] px-2 py-2 text-white disabled:opacity-60"
                  >
                    <option value={1}>Bo1</option>
                    <option value={3}>Bo3</option>
                    <option value={5}>Bo5</option>
                  </select>
                </div>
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
                {myPlayer?.ready ? "Ready! (Unready)" : "Ready Up"}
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

        {room.phase === "countdown" && (
          <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080C17]/80 backdrop-blur-sm">
            <div className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-300">
              {activeArena.name} • {room.settings.startingLives} Lives • {room.settings.lagDelay}s Lag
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
              Last Runner Standing • Round {results.roundNumber} of {results.seriesLength}
            </div>
            <h2 className="flex items-center gap-2 text-2xl font-extrabold text-white">
              <Trophy className="h-6 w-6 text-amber-400" />
              {results.seriesComplete && results.seriesWinnerName
                ? `${results.seriesWinnerName} Wins the Series!`
                : `${results.rankings[0]?.nickname ?? "Runner"} Takes 1st Place!`}
            </h2>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => socketRef.current?.emit("lagstep:rematch")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-300"
            >
              <RotateCcw className="h-4 w-4" />
              {results.seriesComplete ? "Rematch (Keep Characters)" : "Next Round"}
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
                <th className="px-3 py-2">Status / Cause</th>
                <th className="px-3 py-2">Lives</th>
                <th className="px-3 py-2 text-right">Points</th>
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
                    <td className="px-3 py-2.5">
                      {row.status === "escaped"
                        ? `Escaped (${row.escapeTimeSec?.toFixed(1)}s)`
                        : row.status === "alive"
                          ? "Last Survivor"
                          : `Eliminated (${row.eliminatedCause ?? "Hazard"})`}
                    </td>
                    <td className="px-3 py-2.5">{row.livesRemaining} left ({row.livesLost} lost)</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-cyan-300">
                      +{row.roundPoints} ({row.seriesPoints} total)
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

  // 4. ACTIVE LAST RUNNER STANDING 3D ARENA
  const aliveSurvivors = (snapshot?.players ?? []).filter((p) => p.status === "alive");
  const isSpectating = mySnap?.status === "eliminated";

  return (
    <div
      className={`relative flex h-[min(86dvh,760px)] min-h-[540px] w-full flex-col overflow-hidden rounded-2xl border border-[#1E293B] bg-[#0B0F1A] text-slate-100 shadow-2xl transition-transform ${
        hitShake ? "translate-x-1 -translate-y-0.5 border-rose-500" : ""
      }`}
    >
      {/* Top HUD: Arena + Timer + Hearts for All Players */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0B0F1A]/95 px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-bold text-white">{activeArena.name}</span>
          <span className="font-mono font-bold text-amber-400">
            Time {formatClock(snapshot?.matchElapsedSec ?? 0)}
          </span>
          {snapshot?.suddenDeath && (
            <span className="inline-flex animate-pulse items-center gap-1 rounded-full bg-rose-500/25 px-2.5 py-0.5 text-[11px] font-black text-rose-300">
              <Flame className="h-3.5 w-3.5" /> SUDDEN DEATH
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-semibold ${
              mySnap?.hasKey
                ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                : "border-amber-400/30 bg-amber-400/10 text-amber-300"
            }`}
          >
            <KeyRound className="h-3 w-3" />
            {mySnap?.hasKey ? "Key Held — Escape!" : "Find Key"}
          </span>
        </div>

        {/* All Players' Hearts & Status */}
        <div className="flex flex-wrap items-center gap-2">
          {snapshot?.players.map((sp) => {
            const meta = room.players.find((m) => m.playerId === sp.id);
            const charDef = getCharacterDefinition(meta?.characterId);
            return (
              <div
                key={sp.id}
                className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] ${
                  sp.status === "eliminated"
                    ? "border-white/5 bg-white/5 opacity-50"
                    : sp.status === "escaped"
                      ? "border-emerald-400/40 bg-emerald-500/15"
                      : "border-white/10 bg-white/5"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: charDef.accentColor }}
                />
                <span className="max-w-[68px] truncate font-bold text-white">
                  {meta?.nickname ?? "Runner"}
                </span>
                {sp.status === "escaped" ? (
                  <span className="font-bold text-emerald-300">#{sp.escapePlace}</span>
                ) : sp.status === "eliminated" ? (
                  <Skull className="h-3.5 w-3.5 text-rose-400" />
                ) : (
                  <span className="flex items-center gap-0.5">
                    {Array.from({ length: sp.maxLives }).map((_, i) => (
                      <Heart
                        key={i}
                        className={`h-3 w-3 ${
                          i < sp.lives
                            ? "fill-rose-500 text-rose-500"
                            : "text-slate-600"
                        }`}
                      />
                    ))}
                  </span>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setZoomOutMap((z) => !z)}
            className="rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/15"
            title="Zoom Toggle (M)"
          >
            <MapIcon className="inline h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowTutorial(true)}
            className="rounded-lg border border-white/15 bg-white/5 p-1 text-slate-300 hover:bg-white/15"
            aria-label="Help"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 3D Isometric Single-Mode-Style Arena */}
      <div className="relative flex-1">
        <BigRoomScene
          arena={activeArena}
          intensity={room.settings.intensity}
          myPlayerId={myPlayerId}
          spectatePlayerId={spectatePlayerId}
          playersMeta={room.players}
          snapshotRef={snapshotRef}
          clockOffsetMsRef={clockOffsetMsRef}
          matchStartedAtMs={room.matchStartedAtMs}
          zoomOutMap={zoomOutMap}
          colorblindMode={colorblindMode}
          reducedMotion={reducedMotion}
        />

        {/* Top-Right Compact Minimap */}
        <div className="pointer-events-none absolute right-3 top-3 z-20">
          <LagstepMinimap
            arena={activeArena}
            snapshot={snapshot}
            playersMeta={room.players}
            myPlayerId={myPlayerId}
            colorblindMode={colorblindMode}
          />
        </div>

        {/* Top-Left Kill Feed & Emotes */}
        <div className="pointer-events-none absolute left-3 top-3 z-20 flex max-w-xs flex-col gap-1">
          {(snapshot?.events ?? []).slice(-4).map((ev) => (
            <div
              key={ev.id}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold shadow backdrop-blur-md ${
                ev.kind === "eliminated"
                  ? "border-rose-500/40 bg-rose-950/85 text-rose-200"
                  : ev.kind === "escaped"
                    ? "border-emerald-400/40 bg-emerald-950/85 text-emerald-200"
                    : ev.kind === "trap"
                      ? "border-amber-400/40 bg-amber-950/85 text-amber-200"
                      : ev.kind === "sudden_death"
                        ? "border-rose-500 bg-rose-900/90 text-white"
                        : "border-white/15 bg-[#0B0F1A]/85 text-slate-200"
              }`}
            >
              {ev.text}
            </div>
          ))}
          {emoteFeed.map((e) => (
            <div
              key={e.id}
              className="rounded-lg border border-cyan-400/30 bg-[#0B0F1A]/85 px-2.5 py-1 text-[11px] text-white"
            >
              <span className="font-bold text-cyan-300">{e.nickname}:</span> {e.emote}
            </div>
          ))}
        </div>

        {/* Plain-Language Hit Reason Banner */}
        {mySnap?.hitReason && (
          <div className="pointer-events-none absolute inset-x-0 top-4 z-30 flex justify-center px-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/60 bg-rose-950/90 px-4 py-2 text-xs font-bold text-rose-200 shadow-lg">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              <span>-1 Life • {mySnap.hitReason}</span>
            </div>
          </div>
        )}

        {/* Spectator Mode Bar when Eliminated */}
        {isSpectating && (
          <div className="absolute inset-x-0 bottom-16 z-30 flex justify-center px-3">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-500/40 bg-[#0E1528]/95 px-4 py-2 text-xs shadow-2xl">
              <Skull className="h-4 w-4 text-rose-400" />
              <span className="font-bold text-rose-200">
                Eliminated ({mySnap.eliminatedCause}) — Spectating:
              </span>
              <button
                type="button"
                onClick={() => setSpectatePlayerId(null)}
                className={`rounded-lg px-2 py-1 font-semibold ${
                  spectatePlayerId === null
                    ? "bg-cyan-400 text-slate-950"
                    : "bg-white/10 text-slate-200"
                }`}
              >
                Full Room
              </button>
              {aliveSurvivors.map((a) => {
                const m = room.players.find((p) => p.playerId === a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setSpectatePlayerId(a.id)}
                    className={`rounded-lg px-2 py-1 font-semibold ${
                      spectatePlayerId === a.id
                        ? "bg-cyan-400 text-slate-950"
                        : "bg-white/10 text-slate-200"
                    }`}
                  >
                    {m?.nickname ?? "Runner"}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={leaveRoom}
                className="ml-1 rounded-lg border border-rose-500/30 px-2 py-1 text-rose-300 hover:bg-rose-500/20"
              >
                Leave
              </button>
            </div>
          </div>
        )}

        {/* Bottom Controls: Touch D-Pad + Quick Emotes */}
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-3">
          {!isSpectating && (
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
          )}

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
              onClick={() => setReducedMotion((r) => !r)}
              className="rounded-lg border border-white/10 px-2 py-1 text-[10px] text-slate-400"
            >
              {reducedMotion ? "Reduced Motion" : "Full Motion"}
            </button>
          </div>
        </div>

        {/* Tab Scoreboard */}
        {showScoreboard && snapshot && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0E1528]/95 p-4 shadow-2xl">
              <h3 className="mb-2 text-sm font-bold text-white">Last Runner Standing — Live</h3>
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
                        {sp.status === "escaped"
                          ? `Escaped #${sp.escapePlace}`
                          : sp.status === "eliminated"
                            ? `Eliminated (${sp.eliminatedCause})`
                            : `${sp.lives}/${sp.maxLives} ♥ • ${sp.hasKey ? "Key" : "No Key"}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* First-Time LRS Tutorial */}
        {showTutorial && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#080C17]/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-cyan-400/35 bg-[#121A30] p-5 text-sm shadow-2xl">
              <h3 className="text-lg font-extrabold text-white">Last Runner Standing</h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-300">
                <li>• <strong className="text-cyan-300">Your runner follows your orb {room.settings.lagDelay} seconds later.</strong></li>
                <li>• <strong className="text-rose-300">Lasers, blades, and moving obstacles hurt your runner: you have {room.settings.startingLives} lives.</strong></li>
                <li>• <strong className="text-amber-300">Grab your gold key, then escape through the exit door</strong> (glows green once you hold your key).</li>
                <li>• <strong className="text-emerald-300">Last one standing wins!</strong> Orbs can trigger Trap Pads to boost hazards for everyone.</li>
              </ul>
              <button
                type="button"
                onClick={dismissTutorial}
                className="mt-4 w-full rounded-xl bg-cyan-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300"
              >
                Got It — Survive!
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
