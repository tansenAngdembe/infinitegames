"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  FlipHorizontal2,
  Lock,
  LogOut,
  Play,
  RotateCcw,
  Timer,
  Trophy,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  CREASE_CHARACTERS,
  type CreaseCharacterId,
  getCreaseCharacter,
} from "@/lib/crease/characters";
import { getCandidateFolds } from "@/lib/crease/core";
import { CREASE_WORLDS } from "@/lib/crease/levels";
import type {
  CreaseClientToServerEvents,
  CreaseServerToClientEvents,
  FoldWarRoomState,
} from "@/lib/crease/protocol";

const CreaseScene = dynamic(
  () => import("./CreaseScene").then((m) => m.CreaseScene),
  { ssr: false }
);

const RECONNECT_KEY = "crease_foldwar_reconnect_v1";

function getServerUrl(): string {
  if (typeof window === "undefined") return "http://localhost:4001";
  return (
    process.env.NEXT_PUBLIC_MP_SERVER_URL ||
    process.env.NEXT_PUBLIC_MULTIPLAYER_URL ||
    `${window.location.protocol}//${window.location.hostname}:4001`
  );
}

export function FoldWarClient() {
  const socketRef = useRef<Socket<CreaseServerToClientEvents, CreaseClientToServerEvents> | null>(
    null
  );
  const [connected, setConnected] = useState(false);
  const [nickname, setNickname] = useState("");
  const [joinCode, setJoinCode] = useState(() => {
    if (typeof window === "undefined") return "";
    return (new URLSearchParams(window.location.search).get("room") ?? "").toUpperCase();
  });
  const [myPlayerId, setMyPlayerId] = useState("");
  const [room, setRoom] = useState<FoldWarRoomState | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [creaseIdx, setCreaseIdx] = useState(0);

  useEffect(() => {
    const sock: Socket<CreaseServerToClientEvents, CreaseClientToServerEvents> = io(
      `${getServerUrl()}/crease`,
      { transports: ["websocket", "polling"], timeout: 5000 }
    );
    socketRef.current = sock;

    sock.on("connect", () => {
      setConnected(true);
      try {
        const saved = window.sessionStorage.getItem(RECONNECT_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as { roomCode: string; reconnectToken: string };
          sock.emit("crease:reconnect", parsed, (res) => {
            if (res?.ok) {
              setMyPlayerId(res.playerId);
              setRoom(res.room);
            } else {
              window.sessionStorage.removeItem(RECONNECT_KEY);
            }
          });
        }
      } catch {}
    });
    sock.on("connect_error", () => setConnected(false));
    sock.on("disconnect", () => setConnected(false));
    sock.on("crease:room_updated", ({ room: next }) => setRoom(next));
    sock.on("crease:character_locks", ({ characterLocks }) =>
      setRoom((prev) => (prev ? { ...prev, characterLocks } : prev))
    );
    sock.on("crease:fold_applied", ({ room: next }) => setRoom(next));
    sock.on("crease:error", ({ message }) => setErrorMsg(message));

    return () => {
      sock.disconnect();
    };
  }, []);

  const onJoined = (res: {
    roomCode: string;
    playerId: string;
    reconnectToken: string;
    room: FoldWarRoomState;
  }) => {
    setErrorMsg(null);
    setMyPlayerId(res.playerId);
    setRoom(res.room);
    try {
      window.sessionStorage.setItem(
        RECONNECT_KEY,
        JSON.stringify({ roomCode: res.roomCode, reconnectToken: res.reconnectToken })
      );
    } catch {}
  };

  const candidates = useMemo(
    () => (room?.sheet ? getCandidateFolds(room.sheet, false) : []),
    [room?.sheet]
  );
  const previewFold = candidates[creaseIdx % Math.max(1, candidates.length)] ?? null;
  const myPlayer = room?.players.find((p) => p.playerId === myPlayerId) ?? null;

  if (!room) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            connected
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-amber-500/30 bg-amber-500/10 text-amber-200"
          }`}
        >
          <span className="flex items-center gap-2">
            {connected ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            {connected
              ? "Fold War server connected (port 4001)"
              : "Server offline — start `npm run dev:server` or play Solo Campaign."}
          </span>
          <Link href="/games/crease" className="rounded-lg bg-white/10 px-3 py-1 text-white">
            Play Solo →
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#1B1510] p-5">
          <label className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Nickname (2–16 chars)
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              maxLength={16}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="OrigamiAce"
              className="flex-1 rounded-xl border border-white/15 bg-black/40 px-4 py-2.5 text-sm text-white"
            />
            <button
              type="button"
              disabled={!connected}
              onClick={() =>
                socketRef.current?.emit("crease:quick_match", { nickname: nickname.trim() }, (r) =>
                  r?.ok ? onJoined(r) : setErrorMsg(r?.message ?? "Failed")
                )
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-black text-slate-950 disabled:opacity-40"
            >
              <Play className="h-4 w-4 fill-current" /> Quick Match
            </button>
          </div>
          {errorMsg && <p className="mt-2 text-xs font-semibold text-rose-400">{errorMsg}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#1B1510] p-5">
            <h2 className="text-base font-bold text-white">Create Fold War Room</h2>
            <p className="mt-1 text-xs text-slate-400">
              Share one sheet of paper. Take 10-second turns folding—first explorer to the flag wins!
            </p>
            <button
              type="button"
              disabled={!connected}
              onClick={() =>
                socketRef.current?.emit("crease:create_room", { nickname: nickname.trim() }, (r) =>
                  r?.ok ? onJoined(r) : setErrorMsg(r?.message ?? "Failed")
                )
              }
              className="mt-4 w-full rounded-xl bg-cyan-400 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-40"
            >
              Create Room
            </button>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#1B1510] p-5">
            <h2 className="text-base font-bold text-white">Join by Code</h2>
            <div className="mt-4 flex gap-2">
              <input
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                className="w-32 rounded-xl border border-white/15 bg-black/40 px-3 py-2 font-mono text-sm uppercase text-amber-300"
              />
              <button
                type="button"
                disabled={!connected}
                onClick={() =>
                  socketRef.current?.emit(
                    "crease:join_room",
                    { roomCode: joinCode.trim(), nickname: nickname.trim() },
                    (r) => (r?.ok ? onJoined(r) : setErrorMsg(r?.message ?? "Failed"))
                  )
                }
                className="flex-1 rounded-xl bg-white/15 py-2 text-sm font-bold text-white disabled:opacity-40"
              >
                Join
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Lobby & Atomic Unique Character Select
  if (room.phase === "lobby") {
    return (
      <div className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-white/10 bg-[#1B1510] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-400">Fold War Room Code</div>
            <div className="font-mono text-2xl font-black text-amber-300">{room.roomCode}</div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                navigator.clipboard
                  ?.writeText(`${window.location.origin}/games/crease/fold-war?room=${room.roomCode}`)
                  .catch(() => {})
              }
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white"
            >
              <Copy className="h-3.5 w-3.5" /> Copy Invite
            </button>
            <button
              type="button"
              onClick={() => {
                socketRef.current?.emit("crease:leave_room");
                setRoom(null);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" /> Leave
            </button>
          </div>
        </div>

        {errorMsg && <p className="text-xs font-semibold text-rose-400">{errorMsg}</p>}

        <div>
          <h3 className="mb-2 text-sm font-bold text-white">Pick Your Unique Character</h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {CREASE_CHARACTERS.map((c) => {
              const owner = room.characterLocks[c.id];
              const isMine = owner === myPlayerId;
              const taken = Boolean(owner && owner !== myPlayerId);
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={taken || Boolean(myPlayer?.ready)}
                  onClick={() =>
                    socketRef.current?.emit(
                      "crease:select_character",
                      { characterId: c.id as CreaseCharacterId },
                      (res) => {
                        if (!res?.ok) setErrorMsg(res?.message ?? "Taken");
                      }
                    )
                  }
                  className={`rounded-xl border p-3 text-left text-xs transition ${
                    isMine
                      ? "border-amber-400 bg-amber-400/20"
                      : taken
                        ? "cursor-not-allowed border-white/10 bg-black/30 opacity-50"
                        : "border-white/15 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{c.name}</span>
                    {isMine ? (
                      <Check className="h-3.5 w-3.5 text-amber-300" />
                    ) : taken ? (
                      <Lock className="h-3.5 w-3.5 text-rose-400" />
                    ) : null}
                  </div>
                  <p className="mt-1 text-[10px] text-slate-400">{c.tagline}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-4">
          <div className="text-xs text-slate-300">
            Players ({room.players.length}/2):{" "}
            {room.players.map((p) => `${p.nickname} (${p.ready ? "Ready" : "Waiting"})`).join(" vs ")}
          </div>
          <button
            type="button"
            disabled={!myPlayer?.characterId}
            onClick={() =>
              socketRef.current?.emit("crease:set_ready", { ready: !myPlayer?.ready })
            }
            className="rounded-xl bg-emerald-400 px-5 py-2 text-xs font-black text-slate-950 disabled:opacity-40"
          >
            {myPlayer?.ready ? "Unready" : "Ready Up"}
          </button>
        </div>
      </div>
    );
  }

  // Results
  if (room.phase === "results") {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-emerald-400/40 bg-[#1B1510] p-6 text-center">
        <Trophy className="mx-auto h-10 w-10 text-amber-400" />
        <h2 className="text-2xl font-black text-white">{room.winnerNickname} Wins Fold War!</h2>
        <p className="text-xs text-slate-300">{room.winReason}</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => socketRef.current?.emit("crease:rematch")}
            className="flex-1 rounded-xl bg-emerald-400 py-2.5 text-xs font-black text-slate-950"
          >
            <RotateCcw className="mr-1 inline h-3.5 w-3.5" /> Rematch
          </button>
          <button
            type="button"
            onClick={() => {
              socketRef.current?.emit("crease:leave_room");
              setRoom(null);
            }}
            className="flex-1 rounded-xl border border-white/15 bg-white/10 py-2.5 text-xs font-bold text-white"
          >
            Leave
          </button>
        </div>
      </div>
    );
  }

  // Active Fold War Match
  const isMyTurn = room.activeTurnPlayerId === myPlayerId;
  const p1Char = getCreaseCharacter(room.players[0]?.characterId);
  const p2Char = getCreaseCharacter(room.players[1]?.characterId);

  return (
    <div className="relative flex h-[min(82dvh,680px)] min-h-[500px] flex-col overflow-hidden rounded-2xl border border-amber-400/30 bg-[#1B1510]">
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/50 px-4 py-2 text-xs">
        <span className="font-bold text-white">
          {isMyTurn ? "YOUR FOLD TURN!" : "Opponent's Fold Turn"}
        </span>
        <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-300">
          <Timer className="h-3.5 w-3.5" /> {room.turnSecondsLeft}s
        </span>
      </div>

      {errorMsg && (
        <div className="bg-rose-950/90 px-4 py-1.5 text-center text-xs font-bold text-rose-200">
          {errorMsg}
        </div>
      )}

      <div className="relative flex-1">
        {room.sheet && (
          <CreaseScene
            sheet={room.sheet}
            world={CREASE_WORLDS[0]}
            character={p1Char}
            character2={p2Char}
            previewFold={isMyTurn ? previewFold : null}
            animatingFold={null}
            explorerAnim="idle"
            colorblind={false}
            reducedMotion={false}
            quality="high"
          />
        )}

        <div className="absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-3">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/75 p-1.5">
            <div />
            <button
              type="button"
              onClick={() => socketRef.current?.emit("crease:move", { dx: 0, dy: -1 })}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <div />
            <button
              type="button"
              onClick={() => socketRef.current?.emit("crease:move", { dx: -1, dy: 0 })}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => socketRef.current?.emit("crease:move", { dx: 0, dy: 1 })}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => socketRef.current?.emit("crease:move", { dx: 1, dy: 0 })}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex gap-2 rounded-xl bg-black/80 p-2">
            <button
              type="button"
              disabled={!isMyTurn}
              onClick={() => setCreaseIdx((i) => (i + 1) % Math.max(1, candidates.length))}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              <FlipHorizontal2 className="h-4 w-4" /> Aim Crease
            </button>
            <button
              type="button"
              disabled={!isMyTurn || !previewFold}
              onClick={() =>
                previewFold &&
                socketRef.current?.emit("crease:fold", previewFold, (res) => {
                  if (!res?.ok) setErrorMsg(res?.message ?? "Fold rejected");
                  else setErrorMsg(null);
                })
              }
              className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-40"
            >
              Fold!
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
