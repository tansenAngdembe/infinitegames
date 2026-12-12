"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { io, type Socket } from "socket.io-client";
import {
  Activity,
  Check,
  Copy,
  Crown,
  Heart,
  LogOut,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { BALL_CHARACTERS, type BallId, getBallDef } from "@/lib/bounceduel/characters";
import { createDuelState, type DuelState } from "@/lib/bounceduel/core";
import { BounceDuelNetEngine, type NetworkDiagnostics } from "@/lib/bounceduel/netcode";
import { getWeaponDef } from "@/lib/bounceduel/weapons";
import type {
  BounceDuelClientToServerEvents,
  BounceDuelRoomState,
  BounceDuelServerToClientEvents,
} from "@/lib/bounceduel/protocol";

const BounceDuelScene = dynamic(
  () => import("./BounceDuelScene").then((m) => m.BounceDuelScene),
  { ssr: false }
);

const RECONNECT_KEY = "bounceduel_online_reconnect_v1";

function getServerUrl(): string {
  if (typeof window === "undefined") return "http://localhost:4001";
  return (
    process.env.NEXT_PUBLIC_MP_SERVER_URL ||
    process.env.NEXT_PUBLIC_MULTIPLAYER_URL ||
    `${window.location.protocol}//${window.location.hostname}:4001`
  );
}

export function BounceDuelOnlineClient() {
  const socketRef = useRef<Socket<
    BounceDuelServerToClientEvents,
    BounceDuelClientToServerEvents
  > | null>(null);
  const [connected, setConnected] = useState(false);
  const [nickname, setNickname] = useState("Ace");
  const [joinCode, setJoinCode] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("room")?.toUpperCase() ?? "";
  });
  const [room, setRoom] = useState<BounceDuelRoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const playerIdRef = useRef<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const stateRef = useRef<DuelState>(
    createDuelState({
      seed: 1234,
      hearts: 10,
      arenaSize: "standard",
      itemRate: "normal",
      startingWeapon: "none",
      fighters: [
        { id: "p1", ballId: "red", name: "Red", isAi: true },
        { id: "p2", ballId: "blue", name: "Blue", isAi: true },
      ],
    })
  );
  const netEngineRef = useRef<BounceDuelNetEngine>(new BounceDuelNetEngine());
  const [, setHudRefresh] = useState(0);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diag, setDiag] = useState<NetworkDiagnostics>(() =>
    netEngineRef.current.getDiagnostics()
  );
  const keysRef = useRef<Set<string>>(new Set());
  const seqRef = useRef(0);
  const lastHudSigRef = useRef("");

  useEffect(() => {
    playerIdRef.current = playerId;
    netEngineRef.current.setLocalPlayerId(playerId);
  }, [playerId]);

  useEffect(() => {
    const socket: Socket<BounceDuelServerToClientEvents, BounceDuelClientToServerEvents> = io(
      `${getServerUrl()}/bounceduel`,
      { transports: ["websocket", "polling"], reconnectionAttempts: 8 }
    );
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      setErrorMsg(null);
      try {
        const saved = window.sessionStorage.getItem(RECONNECT_KEY);
        if (saved) {
          const { roomCode, reconnectToken } = JSON.parse(saved) as {
            roomCode: string;
            reconnectToken: string;
          };
          socket.emit("bounceduel:reconnect", { roomCode, reconnectToken }, (res) => {
            if (res.ok) {
              setPlayerId(res.playerId);
              netEngineRef.current.reset(res.playerId);
              setRoom(res.room);
              if (res.snapshot) {
                netEngineRef.current.pushSnapshot(
                  res.snapshot,
                  Date.now(),
                  res.snapshot.tick,
                  {}
                );
                netEngineRef.current.buildRenderState(stateRef.current, 0.016);
                setHudRefresh((t) => t + 1);
              }
            } else {
              window.sessionStorage.removeItem(RECONNECT_KEY);
            }
          });
        }
      } catch {
        // Ignore storage errors
      }
    });

    socket.on("disconnect", () => setConnected(false));

    socket.on("bounceduel:room_updated", ({ room: nextRoom }) => {
      setRoom((prev) => {
        if (prev?.phase !== "playing" && nextRoom.phase === "playing") {
          netEngineRef.current.reset(playerIdRef.current);
        }
        return nextRoom;
      });
    });

    socket.on("bounceduel:ball_locks", ({ ballLocks }) => {
      setRoom((cur) => (cur ? { ...cur, ballLocks } : cur));
    });

    // Zero React re-render on packet arrival: push directly into timestamped snapshot buffer!
    socket.on("bounceduel:snapshot", ({ state, serverTime, tick, ackedSeqByPlayer }) => {
      netEngineRef.current.pushSnapshot(state, serverTime, tick, ackedSeqByPlayer);
    });

    socket.on("bounceduel:error", ({ message }) => {
      setErrorMsg(message);
    });

    // Periodic RTT Ping every 1.5s for adaptive interpolation & diagnostics
    const pingTimer = window.setInterval(() => {
      if (!socket.connected) return;
      const sent = performance.now();
      socket.emit("bounceduel:ping", { clientTime: sent }, (res) => {
        if (res) netEngineRef.current.recordPing(performance.now() - res.clientTime);
      });
    }, 1500);

    return () => {
      window.clearInterval(pingTimer);
      socket.disconnect();
    };
  }, []);

  // Smooth rAF prediction + interpolation loop + 30 Hz input streaming (decoupled from React!)
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        if (room?.phase === "playing") e.preventDefault();
      }
      keysRef.current.add(e.code);
    };
    const onUp = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    const onBlur = () => keysRef.current.clear();
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);

    let rafId = 0;
    let lastFrameMs = performance.now();
    let lastSendMs = 0;
    let lastDiagMs = 0;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - lastFrameMs) / 1000);
      lastFrameMs = now;

      if (room?.phase === "playing") {
        const k = keysRef.current;
        const moveX =
          (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) -
          (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
        const moveZ =
          (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) -
          (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0);
        const fire = k.has("Space") || k.has("Enter");
        const shield = k.has("ShiftLeft") || k.has("ShiftRight");

        // Send input at 30 Hz AND apply immediately to local prediction!
        if (now - lastSendMs >= 33 && socketRef.current?.connected) {
          const sendDt = lastSendMs === 0 ? 0.033 : Math.min(0.06, (now - lastSendMs) / 1000);
          lastSendMs = now;
          seqRef.current += 1;
          netEngineRef.current.recordLocalInput(seqRef.current, moveX, moveZ, sendDt);
          socketRef.current.emit("bounceduel:input", {
            seq: seqRef.current,
            moveX,
            moveZ,
            fire,
            shield,
          });
        }

        // Advance smooth interpolated + predicted state IN-PLACE for Three.js (zero React re-render!)
        const updated = netEngineRef.current.buildRenderState(stateRef.current, dt, now);
        if (updated) {
          // Only refresh React HUD when HUD-visible fields actually change!
          const s = stateRef.current;
          const sig = `${s.phase}|${s.pickups.length}|${s.balls
            .map(
              (b) =>
                `${b.id}:${b.hearts}:${b.weapon ?? ""}:${b.weaponAmmo}:${Math.ceil(b.shieldActiveTimer * 2)}:${Math.ceil(b.shieldCooldown)}:${b.shieldCharges}`
            )
            .join(",")}`;
          if (sig !== lastHudSigRef.current) {
            lastHudSigRef.current = sig;
            setHudRefresh((v) => v + 1);
          }
        }
      }

      if (now - lastDiagMs >= 350) {
        lastDiagMs = now;
        setDiag(netEngineRef.current.getDiagnostics(now));
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [room?.phase]);

  const handleCreate = () => {
    setErrorMsg(null);
    socketRef.current?.emit("bounceduel:create_room", { nickname, isPublic: false }, (res) => {
      if (res.ok) {
        setPlayerId(res.playerId);
        setRoom(res.room);
        window.sessionStorage.setItem(
          RECONNECT_KEY,
          JSON.stringify({ roomCode: res.roomCode, reconnectToken: res.reconnectToken })
        );
      } else {
        setErrorMsg(res.message);
      }
    });
  };

  const handleJoin = () => {
    setErrorMsg(null);
    socketRef.current?.emit("bounceduel:join_room", { roomCode: joinCode, nickname }, (res) => {
      if (res.ok) {
        setPlayerId(res.playerId);
        setRoom(res.room);
        window.sessionStorage.setItem(
          RECONNECT_KEY,
          JSON.stringify({ roomCode: res.roomCode, reconnectToken: res.reconnectToken })
        );
      } else {
        setErrorMsg(res.message);
      }
    });
  };

  const handleQuickMatch = () => {
    setErrorMsg(null);
    socketRef.current?.emit("bounceduel:quick_match", { nickname }, (res) => {
      if (res.ok) {
        setPlayerId(res.playerId);
        setRoom(res.room);
        window.sessionStorage.setItem(
          RECONNECT_KEY,
          JSON.stringify({ roomCode: res.roomCode, reconnectToken: res.reconnectToken })
        );
      } else {
        setErrorMsg(res.message);
      }
    });
  };

  const handleSelectBall = (ballId: BallId) => {
    socketRef.current?.emit("bounceduel:select_ball", { ballId }, (res) => {
      if (!res.ok) setErrorMsg(res.message);
      else setErrorMsg(null);
    });
  };

  const handleLeave = () => {
    socketRef.current?.emit("bounceduel:leave_room");
    window.sessionStorage.removeItem(RECONNECT_KEY);
    setRoom(null);
    setPlayerId(null);
  };

  const isHost = Boolean(room && playerId && room.hostPlayerId === playerId);
  const sim = stateRef.current;

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#070B16] p-5 text-white shadow-xl">
      {/* Connection Status Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2 text-xs font-bold">
          {connected ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <Wifi className="h-4 w-4" /> Online ({diag.pingMs}ms)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-400">
              <WifiOff className="h-4 w-4" /> Server Offline — start `npm run dev:server` or play Solo Mode
            </span>
          )}
          {connected && (diag.pingMs > 180 || (room?.phase === "playing" && diag.stalledMs > 450)) && (
            <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-black text-amber-300">
              High Latency
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowDiagnostics((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
              showDiagnostics
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                : "border-slate-700 bg-slate-900 text-slate-300"
            }`}
          >
            <Activity className="h-3.5 w-3.5" /> Net Diagnostics
          </button>
        </div>
        <Link
          href="/games/bounce-duel"
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-bold text-slate-200 hover:bg-slate-800"
        >
          ← Back to Solo &amp; Watch Mode
        </Link>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200">
          {errorMsg}
        </div>
      )}

      {showDiagnostics && (
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-cyan-500/30 bg-slate-950/90 p-3 text-[11px] font-mono text-cyan-200 sm:grid-cols-4">
          <div>FPS: <strong>{diag.fps}</strong></div>
          <div>Ping / RTT: <strong>{diag.pingMs} ms</strong></div>
          <div>Snapshots: <strong>{diag.snapshotRateHz} Hz</strong></div>
          <div>Buffer: <strong>{diag.bufferSize} snaps</strong></div>
          <div>Server Tick: <strong>{diag.serverTickRate} Hz</strong></div>
          <div>Interp Delay: <strong>{diag.interpolationDelayMs} ms</strong></div>
          <div>Corrections: <strong>{diag.predictionCorrections}</strong></div>
          <div>Dropped Stale: <strong>{diag.droppedOutOfOrder}</strong></div>
        </div>
      )}

      {/* 1. ENTRY LOBBY */}
      {!room && (
        <div className="mx-auto max-w-xl space-y-5 py-4">
          <div>
            <label className="text-xs font-bold text-slate-300">Player Nickname (2–16 chars)</label>
            <input
              type="text"
              maxLength={16}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm font-bold text-white focus:border-cyan-400 focus:outline-none"
              placeholder="Enter nickname…"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={!connected}
              onClick={handleCreate}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-black text-slate-950 disabled:opacity-40"
            >
              <Users className="h-4 w-4" /> Create Private Room
            </button>
            <button
              type="button"
              disabled={!connected}
              onClick={handleQuickMatch}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-purple-500 px-4 py-3 text-sm font-black text-white disabled:opacity-40"
            >
              <Play className="h-4 w-4" /> Quick Match
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="6-CHAR ROOM CODE"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm font-black tracking-widest uppercase"
            />
            <button
              type="button"
              disabled={!connected || joinCode.length < 4}
              onClick={handleJoin}
              className="rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-black text-slate-950 disabled:opacity-40"
            >
              Join
            </button>
          </div>
        </div>
      )}

      {/* 2. ROOM LOBBY (Unique Ball Picker + Host Settings) */}
      {room && room.phase === "lobby" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-4">
            <div>
              <div className="text-xs font-bold text-slate-400">Room Code</div>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-black tracking-widest text-cyan-300">
                  {room.roomCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/games/bounce-duel/multiplayer?room=${room.roomCode}`;
                    navigator.clipboard?.writeText(url);
                    setCopiedCode(true);
                    window.setTimeout(() => setCopiedCode(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedCode ? "Link Copied!" : "Copy Invite"}</span>
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLeave}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" /> Leave
            </button>
          </div>

          {/* Players List */}
          <div>
            <h3 className="mb-2 text-xs font-extrabold tracking-wider text-slate-400 uppercase">
              Players ({room.players.length}/4)
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {room.players.map((p) => {
                const b = getBallDef(p.ballId);
                return (
                  <div
                    key={p.playerId}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-black text-slate-950"
                        style={{ backgroundColor: b.color }}
                      >
                        {b.icon}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-black">
                          <span>{p.nickname}</span>
                          {p.isHost && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {b.name} · {p.connected ? "Connected" : "Reconnecting…"}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Atomic Unique Ball Selector */}
          <div>
            <h3 className="mb-2 text-xs font-extrabold tracking-wider text-slate-400 uppercase">
              Select Your Unique Ball (No Duplicates)
            </h3>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {BALL_CHARACTERS.map((b) => {
                const holderId = room.ballLocks[b.id];
                const isMine = holderId === playerId;
                const takenByOther = Boolean(holderId && holderId !== playerId);
                const holderName = room.players.find((p) => p.playerId === holderId)?.nickname;
                return (
                  <button
                    key={b.id}
                    type="button"
                    disabled={takenByOther}
                    onClick={() => handleSelectBall(b.id)}
                    className={`flex flex-col items-center rounded-xl border p-3 text-center transition ${
                      isMine
                        ? "border-cyan-400 bg-cyan-500/20"
                        : takenByOther
                          ? "cursor-not-allowed border-slate-800 bg-slate-900/40 opacity-45"
                          : "border-slate-700 bg-slate-900 hover:border-slate-500"
                    }`}
                  >
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full text-base font-black text-slate-950"
                      style={{ backgroundColor: b.color }}
                    >
                      {b.icon}
                    </span>
                    <span className="mt-1.5 text-xs font-black">{b.name}</span>
                    <span className="text-[10px] text-slate-400">
                      {isMine ? "Your Ball" : takenByOther ? `In Use (${holderName ?? ""})` : "Available"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Host Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-300">
              <span>Hearts:</span>
              {([5, 10, 20] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  disabled={!isHost}
                  onClick={() =>
                    socketRef.current?.emit("bounceduel:update_settings", {
                      ...room.settings,
                      hearts: h,
                    })
                  }
                  className={`rounded-lg px-2.5 py-1 ${
                    room.settings.hearts === h
                      ? "bg-cyan-400 text-slate-950"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>

            {isHost ? (
              <button
                type="button"
                disabled={room.players.length < 2}
                onClick={() =>
                  socketRef.current?.emit("bounceduel:start_match", (res) => {
                    if (!res.ok) setErrorMsg(res.message);
                  })
                }
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-6 py-2.5 text-sm font-black text-slate-950 disabled:opacity-40"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Free-For-All ({room.players.length} Players)</span>
              </button>
            ) : (
              <span className="text-xs font-bold text-cyan-300">
                Waiting for host to start the duel…
              </span>
            )}
          </div>
        </div>
      )}

      {/* 3. LIVE ONLINE 3D ARENA */}
      {room && (room.phase === "playing" || room.phase === "results") && (
        <div className="relative h-[580px] w-full overflow-hidden rounded-xl border border-slate-800">
          <BounceDuelScene
            stateRef={stateRef}
            quality="high"
            colorblind={false}
            reducedMotion={false}
            calmMode={false}
          />

          {/* Stacked Hearts HUD */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-1 p-3">
            {sim.balls.map((b) => {
              const def = getBallDef(b.ballId);
              const wDef = b.weapon ? getWeaponDef(b.weapon) : null;
              return (
                <div
                  key={b.id}
                  className="flex w-fit items-center gap-2 rounded-xl border border-white/10 bg-slate-950/75 px-2.5 py-1"
                >
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-slate-950"
                    style={{ backgroundColor: def.color }}
                  >
                    {def.icon}
                  </span>
                  <span className="w-20 truncate text-xs font-black">{b.name}</span>
                  <div className="flex gap-0.5">
                    {Array.from({ length: Math.min(20, b.maxHearts) }).map((_, i) => (
                      <Heart
                        key={i}
                        className={`h-3 w-3 ${i < b.hearts ? "fill-current" : "text-slate-700"}`}
                        style={{ color: i < b.hearts ? def.color : undefined }}
                      />
                    ))}
                  </div>
                  {wDef ? (
                    <span
                      className="rounded px-1.5 py-0.5 text-[10px] font-black text-slate-950"
                      style={{ backgroundColor: wDef.color }}
                    >
                      {wDef.name.toUpperCase()} · AMMO {b.weaponAmmo}/{b.weaponMaxAmmo}
                    </span>
                  ) : (
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-400">
                      EMPTY
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-black ${
                      b.shieldActiveTimer > 0
                        ? "bg-sky-400 text-slate-950"
                        : b.shieldCharges > 0 && b.shieldCooldown <= 0
                          ? "bg-sky-500/25 text-sky-300"
                          : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    <Shield className="h-3 w-3" />
                    {b.shieldActiveTimer > 0
                      ? `ACTIVE ${b.shieldActiveTimer.toFixed(1)}s`
                      : b.shieldCooldown > 0
                        ? `CD ${b.shieldCooldown.toFixed(1)}s`
                        : b.shieldCharges > 0
                          ? `READY`
                          : "NO SHIELD"}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Results Overlay */}
          {room.phase === "results" && (
            <div className="absolute inset-x-0 bottom-5 mx-auto w-[90%] max-w-md rounded-2xl border border-cyan-400/40 bg-slate-950/92 p-5 text-center shadow-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300 uppercase">
                <Trophy className="h-4 w-4" /> Last Ball Standing
              </div>
              <h3 className="mt-1 text-2xl font-black">
                {room.winnerName} won with {room.winnerHeartsLeft} hearts left!
              </h3>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => socketRef.current?.emit("bounceduel:rematch")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-5 py-2 text-xs font-black text-slate-950"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Rematch
                </button>
                <button
                  type="button"
                  onClick={handleLeave}
                  className="rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold"
                >
                  Leave Room
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
