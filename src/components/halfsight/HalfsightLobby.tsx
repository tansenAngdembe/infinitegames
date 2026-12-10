"use client";

import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Eye,
  Link2,
  Play,
  Shield,
  Users,
  UserX,
  Zap,
} from "lucide-react";
import type { DifficultyTier, MpGameMode, MpRoomSnapshot } from "@/lib/halfsight/core";
import { halfsightAudio } from "@/lib/halfsight/audio";

interface HalfsightLobbyProps {
  nickname: string;
  onNicknameChange: (name: string) => void;
  initialRoomCode: string;
  connected: boolean;
  playerId: string | null;
  room: MpRoomSnapshot | null;
  error: string | null;
  onClearError: () => void;
  onCreateRoom: (opts: {
    mode: MpGameMode;
    tier: DifficultyTier;
    ropeEnabled: boolean;
    useDailySeed: boolean;
  }) => void;
  onJoinRoom: (roomCode: string) => void;
  onQuickMatch: (mode: MpGameMode) => void;
  onLeaveRoom: () => void;
  onToggleReady: (ready: boolean) => void;
  onUpdateSettings: (patch: {
    mode?: MpGameMode;
    tier?: DifficultyTier;
    ropeEnabled?: boolean;
    useDailySeed?: boolean;
  }) => void;
  onKickPlayer: (targetId: string) => void;
  onStartMatch: () => void;
  onBackToMenu: () => void;
}

export function HalfsightLobby({
  nickname,
  onNicknameChange,
  initialRoomCode,
  connected,
  playerId,
  room,
  error,
  onClearError,
  onCreateRoom,
  onJoinRoom,
  onQuickMatch,
  onLeaveRoom,
  onToggleReady,
  onUpdateSettings,
  onKickPlayer,
  onStartMatch,
  onBackToMenu,
}: HalfsightLobbyProps) {
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [selectedMode, setSelectedMode] = useState<MpGameMode>("coop");
  const [selectedTier, setSelectedTier] = useState<DifficultyTier>("medium");
  const [ropeEnabled, setRopeEnabled] = useState(true);
  const [useDailySeed, setUseDailySeed] = useState(false);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);

  const me = room?.players.find((p) => p.playerId === playerId);
  const isHost = Boolean(room && playerId && room.hostPlayerId === playerId);

  const copyText = (text: string, kind: "code" | "link") => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(kind);
      setTimeout(() => setCopied(null), 1800);
    });
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#080D1C]/94 p-4 backdrop-blur-md">
      <div className="w-full max-w-2xl rounded-2xl border border-sky-400/25 bg-[#0F172A]/95 p-5 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                halfsightAudio.play("click");
                if (room) onLeaveRoom();
                onBackToMenu();
              }}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Menu</span>
            </button>
            <h2 className="text-lg font-extrabold tracking-tight text-white">
              Halfsight Multiplayer
            </h2>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
              connected
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-amber-500/20 text-amber-300"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? "bg-emerald-400" : "animate-pulse bg-amber-400"
              }`}
            />
            {connected ? "Server Online" : "Connecting..."}
          </span>
        </div>

        {error && (
          <div className="mb-3 flex items-center justify-between rounded-xl border border-red-400/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
            <span>{error}</span>
            <button
              type="button"
              onClick={onClearError}
              className="ml-2 font-bold text-red-100 underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {!room ? (
          <div className="space-y-4">
            {/* Nickname */}
            <div>
              <label
                htmlFor="hs-nickname"
                className="mb-1 block text-xs font-bold uppercase tracking-wider text-sky-300"
              >
                Explorer Nickname (No Account Needed)
              </label>
              <input
                id="hs-nickname"
                type="text"
                maxLength={16}
                value={nickname}
                onChange={(e) => onNicknameChange(e.target.value)}
                placeholder="Enter 2–16 character nickname"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm font-semibold text-white outline-none focus:border-sky-400"
              />
            </div>

            {/* Mode selector */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSelectedMode("coop")}
                className={`rounded-xl border p-3 text-left transition ${
                  selectedMode === "coop"
                    ? "border-sky-400 bg-sky-500/15"
                    : "border-slate-700/80 bg-slate-900/70 hover:border-slate-500"
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-extrabold text-sky-300">
                  <Users className="h-4 w-4" />
                  <span>Co-op (2–4 Players)</span>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  Alternating Architect &amp; Oracle lenses, shared 5 lives, ping wheel, and physics rope tether.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMode("versus")}
                className={`rounded-xl border p-3 text-left transition ${
                  selectedMode === "versus"
                    ? "border-fuchsia-400 bg-fuchsia-500/15"
                    : "border-slate-700/80 bg-slate-900/70 hover:border-slate-500"
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-extrabold text-fuchsia-300">
                  <Eye className="h-4 w-4" />
                  <span>Versus · Misdirection (2–6p)</span>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  1 Omniscient Guide sees everything and can LIE with pings. Runners earn points escaping; Guide scores on deception!
                </p>
              </button>
            </div>

            {/* Quick Options */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:grid-cols-3">
              <div>
                <span className="block text-[11px] font-bold text-slate-400">
                  Maze Tier
                </span>
                <select
                  aria-label="Maze difficulty tier"
                  value={selectedTier}
                  onChange={(e) => setSelectedTier(e.target.value as DifficultyTier)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
                >
                  <option value="small">Small (11×11)</option>
                  <option value="medium">Medium (15×15)</option>
                  <option value="large">Large (19×19)</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={ropeEnabled}
                  disabled={selectedMode !== "coop"}
                  onChange={(e) => setRopeEnabled(e.target.checked)}
                  className="h-4 w-4 accent-amber-400"
                />
                <span>Co-op Physics Rope</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={useDailySeed}
                  onChange={(e) => setUseDailySeed(e.target.checked)}
                  className="h-4 w-4 accent-sky-400"
                />
                <span>Use Daily UTC Seed</span>
              </label>
            </div>

            {/* Create / Quick Match / Join */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={!connected}
                onClick={() => {
                  halfsightAudio.play("click");
                  onCreateRoom({
                    mode: selectedMode,
                    tier: selectedTier,
                    ropeEnabled,
                    useDailySeed,
                  });
                }}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2.5 text-sm font-extrabold text-white shadow hover:brightness-110 disabled:opacity-45"
              >
                <Play className="h-4 w-4" />
                <span>Create Private Room</span>
              </button>

              <button
                type="button"
                disabled={!connected}
                onClick={() => {
                  halfsightAudio.play("click");
                  onQuickMatch(selectedMode);
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-sm font-extrabold text-amber-200 hover:bg-amber-500/25 disabled:opacity-45"
              >
                <Zap className="h-4 w-4" />
                <span>Quick Match</span>
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Enter Room Code (e.g. AB3K9P)"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm font-mono font-bold uppercase tracking-widest text-white outline-none focus:border-sky-400"
              />
              <button
                type="button"
                disabled={!connected || joinCode.trim().length < 4}
                onClick={() => {
                  halfsightAudio.play("click");
                  onJoinRoom(joinCode.trim());
                }}
                className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-white hover:bg-slate-700 disabled:opacity-45"
              >
                Join Room
              </button>
            </div>
          </div>
        ) : (
          /* ACTIVE ROOM LOBBY */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/30 bg-slate-950/75 p-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Room Code
                </div>
                <div className="font-mono text-2xl font-black tracking-[0.2em] text-sky-300">
                  {room.roomCode}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => copyText(room.roomCode, "code")}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  {copied === "code" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied === "code" ? "Copied" : "Copy Code"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const url =
                      typeof window !== "undefined"
                        ? `${window.location.origin}/games/halfsight?room=${room.roomCode}`
                        : room.roomCode;
                    copyText(url, "link");
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
                >
                  {copied === "link" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  <span>{copied === "link" ? "Link Copied" : "Invite Link"}</span>
                </button>
              </div>
            </div>

            {/* Host Room Settings */}
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs">
              <span className="font-bold text-slate-300">
                Mode:{" "}
                <strong className="uppercase text-sky-300">{room.mode}</strong>
              </span>
              <span className="font-bold text-slate-300">
                Tier:{" "}
                <strong className="uppercase text-amber-300">{room.tier}</strong>
              </span>
              <span className="font-bold text-slate-300">
                Seed: <strong className="font-mono text-white">{room.seed}</strong>
              </span>
              {room.mode === "coop" && (
                <span className="font-bold text-slate-300">
                  Rope:{" "}
                  <strong className="text-emerald-300">
                    {room.ropeEnabled ? "ON" : "OFF"}
                  </strong>
                </span>
              )}
              {isHost && (
                <div className="ml-auto flex items-center gap-2">
                  <select
                    aria-label="Room mode"
                    value={room.mode}
                    onChange={(e) =>
                      onUpdateSettings({ mode: e.target.value as MpGameMode })
                    }
                    className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-white"
                  >
                    <option value="coop">Co-op</option>
                    <option value="versus">Versus</option>
                  </select>
                  <select
                    aria-label="Room tier"
                    value={room.tier}
                    onChange={(e) =>
                      onUpdateSettings({ tier: e.target.value as DifficultyTier })
                    }
                    className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-white"
                  >
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                  {room.mode === "coop" && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ ropeEnabled: !room.ropeEnabled })
                      }
                      className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-200"
                    >
                      Rope: {room.ropeEnabled ? "ON" : "OFF"}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Player List with Role & Lens Preview */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Explorers ({room.players.length}/{room.maxPlayers})
              </div>
              {room.players.map((p) => (
                <div
                  key={p.playerId}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-black ${
                        p.lens === "omniscient"
                          ? "bg-fuchsia-500/25 text-fuchsia-300"
                          : p.lens === "oracle"
                            ? "bg-red-500/25 text-red-300"
                            : "bg-sky-500/25 text-sky-300"
                      }`}
                    >
                      {p.lens === "omniscient" ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <Shield className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                        <span>{p.nickname}</span>
                        {p.isHost && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                        {p.playerId === playerId && (
                          <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-400">
                        Role:{" "}
                        <span className="uppercase text-slate-200">{p.role}</span> ·
                        Lens:{" "}
                        <span className="uppercase text-sky-300">{p.lens}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        p.ready
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {p.ready ? "Ready" : "Waiting"}
                    </span>
                    {isHost && p.playerId !== playerId && (
                      <button
                        type="button"
                        onClick={() => onKickPlayer(p.playerId)}
                        title="Kick player"
                        className="rounded-lg border border-red-500/40 bg-red-950/60 p-1 text-red-300 hover:bg-red-900"
                      >
                        <UserX className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Lobby Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800"
              >
                Leave Room
              </button>

              <div className="flex items-center gap-2">
                {!isHost && me && (
                  <button
                    type="button"
                    onClick={() => onToggleReady(!me.ready)}
                    className={`rounded-xl px-4 py-2 text-sm font-extrabold ${
                      me.ready
                        ? "bg-slate-800 text-slate-200"
                        : "bg-emerald-500 text-slate-950"
                    }`}
                  >
                    {me.ready ? "Unready" : "Ready Up"}
                  </button>
                )}

                {isHost && (
                  <button
                    type="button"
                    disabled={room.players.length < 2}
                    onClick={onStartMatch}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2 text-sm font-black text-slate-950 shadow hover:brightness-110 disabled:opacity-45"
                  >
                    <Play className="h-4 w-4" />
                    <span>
                      {room.players.length < 2
                        ? "Waiting for 2nd Player..."
                        : "Start Match"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
