"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  PING_LIFETIME_MS,
  type DifficultyTier,
  type MpGameMode,
  type PingKind,
} from "@/lib/halfsight/core";
import { halfsightAudio } from "@/lib/halfsight/audio";
import {
  getHalfsightSocket,
  getStoredHalfsightToken,
  setStoredHalfsightToken,
} from "@/lib/halfsight/client";
import { useHalfsightStore } from "@/lib/halfsight/store";
import { useArcadeStorage } from "@/hooks/useArcadeStorage";
import { useFullscreen } from "@/hooks/useFullscreen";
import { CountdownOverlay } from "@/components/ui/GameFullscreenStage";
import { TouchControlsLayer } from "@/components/ui/TouchControlsLayer";
import { WebGLGuard } from "@/components/ui/WebGLGuard";
import { HalfsightScene, type HalfsightInputRef } from "./HalfsightScene";
import { HalfsightHUD } from "./HalfsightHUD";
import { HalfsightLobby } from "./HalfsightLobby";

export interface HalfsightGameProps {
  initialRoomCode?: string;
}

export default function HalfsightGame({ initialRoomCode = "" }: HalfsightGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    isFullscreen,
    isSupported,
    enter: enterFullscreen,
    toggle: toggleFullscreen,
  } = useFullscreen(containerRef);
  const { recordPlayed, recordBestScore } = useArcadeStorage();

  const [startCountdown, setStartCountdown] = useState<number | null>(null);
  const [fps, setFps] = useState<number | null>(null);
  const lastRunNonceRef = useRef<number>(0);

  const screen = useHalfsightStore((s) => s.screen);
  const mode = useHalfsightStore((s) => s.mode);
  const level = useHalfsightStore((s) => s.level);
  const runNonce = useHalfsightStore((s) => s.runNonce);
  const save = useHalfsightStore((s) => s.save);
  const mpConnected = useHalfsightStore((s) => s.mpConnected);
  const mpPlayerId = useHalfsightStore((s) => s.mpPlayerId);
  const mpRoom = useHalfsightStore((s) => s.mpRoom);
  const mpError = useHalfsightStore((s) => s.mpError);

  const hydrate = useHalfsightStore((s) => s.hydrate);
  const setScreen = useHalfsightStore((s) => s.setScreen);
  const setNickname = useHalfsightStore((s) => s.setNickname);
  const trySwapLens = useHalfsightStore((s) => s.trySwapLens);
  const setPingWheelOpen = useHalfsightStore((s) => s.setPingWheelOpen);
  const addLocalPing = useHalfsightStore((s) => s.addLocalPing);
  const pushChatToast = useHalfsightStore((s) => s.pushChatToast);
  const showToast = useHalfsightStore((s) => s.showToast);
  const updateSettings = useHalfsightStore((s) => s.updateSettings);
  const setMpConnection = useHalfsightStore((s) => s.setMpConnection);
  const setMpError = useHalfsightStore((s) => s.setMpError);
  const applyMpRoomSnapshot = useHalfsightStore((s) => s.applyMpRoomSnapshot);

  const inputRef = useRef<HalfsightInputRef>({
    forward: false,
    back: false,
    left: false,
    right: false,
    sprint: false,
    jumpQueued: false,
    cameraYaw: 0,
    cameraPitch: 0.25,
  });

  const playerPosRef = useRef({ x: 0, y: 0, z: 0, yaw: 0 });
  const swapGestureRef = useRef(0);
  const pingGestureRef = useRef(0);
  const serverCorrectionRef = useRef<{ x: number; y: number; z: number } | null>(
    null
  );
  const draggingLookRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });

  // Hydrate save & open lobby directly if invited via ?room=CODE
  useEffect(() => {
    hydrate();
    recordPlayed("halfsight");
    if (initialRoomCode) {
      setScreen("lobby");
    }
  }, [hydrate, recordPlayed, initialRoomCode, setScreen]);

  // Sync earned campaign stars to PlayGrid arcade shelf
  useEffect(() => {
    const totalStars = Object.values(save.campaignBests).reduce(
      (sum, r) => sum + (r?.stars ?? 0),
      0
    );
    if (totalStars > 0) {
      recordBestScore("halfsight", totalStars);
    }
  }, [save.campaignBests, recordBestScore]);

  // Sync Web Audio settings & dispose cleanly on unmount
  useEffect(() => {
    halfsightAudio.applySettings(
      save.settings.masterVolume,
      save.settings.sfxVolume,
      save.settings.muted
    );
  }, [save.settings.masterVolume, save.settings.sfxVolume, save.settings.muted]);

  useEffect(() => {
    return () => {
      halfsightAudio.dispose();
    };
  }, []);

  // Auto-enter fullscreen + 3-2-1 countdown on Solo/Campaign/Tutorial/Daily start
  useEffect(() => {
    const isSolo = mode !== "coop" && mode !== "versus";
    if (isSolo && screen === "playing" && runNonce !== lastRunNonceRef.current) {
      lastRunNonceRef.current = runNonce;
      void enterFullscreen();
      const id = window.requestAnimationFrame(() => {
        setScreen("paused");
        setStartCountdown(3);
      });
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, [mode, screen, runNonce, enterFullscreen, setScreen]);

  useEffect(() => {
    if (startCountdown === null) return;
    if (startCountdown <= 0) {
      const id = window.requestAnimationFrame(() => {
        setStartCountdown(null);
        setScreen("playing");
      });
      return () => window.cancelAnimationFrame(id);
    }
    const t = window.setTimeout(() => {
      setStartCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 600);
    return () => window.clearTimeout(t);
  }, [startCountdown, setScreen]);

  // Thin Socket.IO adapter for /halfsight multiplayer
  useEffect(() => {
    if (screen !== "lobby" && mode !== "coop" && mode !== "versus") return;
    const socket = getHalfsightSocket();
    if (!socket) {
      setMpError("Multiplayer server URL is not configured.");
      return;
    }

    const onConnect = () => {
      setMpConnection(true);
      setMpError(null);
      const token = getStoredHalfsightToken() ?? undefined;
      const nick = useHalfsightStore.getState().save.nickname.trim() || undefined;
      socket.emit("hs:init", { nickname: nick, sessionToken: token });
    };

    const onDisconnect = () => {
      setMpConnection(false);
    };

    const onConnectError = () => {
      setMpConnection(false);
      setMpError(
        "Could not reach the multiplayer server. Make sure `npm run dev:server` is running on port 4000."
      );
    };

    const onInitialized = (p: {
      playerId: string;
      sessionToken: string;
      nickname: string;
      activeRoomCode: string | null;
    }) => {
      setStoredHalfsightToken(p.sessionToken);
      setMpConnection(true, p.playerId);
    };

    const onRoomState = (p: { room: NonNullable<typeof mpRoom> }) => {
      applyMpRoomSnapshot(p.room);
    };

    const onRoomLeft = (p: { reason: string }) => {
      applyMpRoomSnapshot(null);
      setScreen("lobby");
      if (p.reason) showToast(p.reason);
    };

    const onCorrection = (p: { x: number; y: number; z: number }) => {
      serverCorrectionRef.current = { x: p.x, y: p.y, z: p.z };
    };

    const onPlayerDied = (p: {
      nickname: string;
      hazardKind: string;
      fromGuideLie?: boolean;
    }) => {
      halfsightAudio.play("death");
      showToast(
        p.fromGuideLie
          ? `${p.nickname} fell for the Guide's LIE (${p.hazardKind})!`
          : `${p.nickname} hit a ${p.hazardKind}!`
      );
    };

    const onCheckpoint = (p: { index: number; playerName: string }) => {
      halfsightAudio.play("checkpoint");
      showToast(`Checkpoint ${p.index} unlocked by ${p.playerName}!`);
    };

    const onPingSpawned = () => {
      halfsightAudio.play("ping");
    };

    const onQuickChat = (p: {
      id: string;
      playerName: string;
      text: string;
      createdAt: number;
    }) => {
      halfsightAudio.play("ping");
      pushChatToast(p);
    };

    const onError = (p: { message: string }) => {
      halfsightAudio.play("error");
      setMpError(p.message);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("hs:initialized", onInitialized);
    socket.on("hs:room:state", onRoomState);
    socket.on("hs:room:left", onRoomLeft);
    socket.on("hs:player:correction", onCorrection);
    socket.on("hs:player:died", onPlayerDied);
    socket.on("hs:checkpoint", onCheckpoint);
    socket.on("hs:ping:spawned", onPingSpawned);
    socket.on("hs:chat:quick", onQuickChat);
    socket.on("hs:error", onError);

    if (!socket.connected) {
      socket.connect();
    } else {
      onConnect();
    }

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("hs:initialized", onInitialized);
      socket.off("hs:room:state", onRoomState);
      socket.off("hs:room:left", onRoomLeft);
      socket.off("hs:player:correction", onCorrection);
      socket.off("hs:player:died", onPlayerDied);
      socket.off("hs:checkpoint", onCheckpoint);
      socket.off("hs:ping:spawned", onPingSpawned);
      socket.off("hs:chat:quick", onQuickChat);
      socket.off("hs:error", onError);
    };
  }, [
    screen,
    mode,
    setMpConnection,
    setMpError,
    applyMpRoomSnapshot,
    setScreen,
    showToast,
    pushChatToast,
  ]);

  const handleSwapLens = useCallback(() => {
    halfsightAudio.unlock();
    const ok = trySwapLens();
    if (ok) swapGestureRef.current = 0.55;
    halfsightAudio.play(ok ? "swap" : "error");
  }, [trySwapLens]);

  const handleSendPing = useCallback(
    (kind: PingKind) => {
      halfsightAudio.unlock();
      halfsightAudio.play("ping");
      pingGestureRef.current = 0.6;
      const pos = playerPosRef.current;
      const st = useHalfsightStore.getState();
      if (st.mode === "coop" || st.mode === "versus") {
        getHalfsightSocket()?.emit("hs:ping:send", {
          kind,
          x: pos.x,
          y: 0.2,
          z: pos.z,
        });
      } else {
        const now = Date.now();
        addLocalPing({
          id: `local_${now}`,
          playerId: "solo",
          playerName: "You",
          role: "solo",
          kind,
          x: pos.x,
          y: 0.2,
          z: pos.z,
          createdAt: now,
          expiresAt: now + PING_LIFETIME_MS,
        });
      }
    },
    [addLocalPing]
  );

  const handleSendMove = useCallback(
    (payload: {
      seq: number;
      x: number;
      y: number;
      z: number;
      vx: number;
      vz: number;
      yaw: number;
    }) => {
      getHalfsightSocket()?.emit("hs:player:move", payload);
    },
    []
  );

  // Desktop keyboard controls
  useEffect(() => {
    const blocked = new Set([
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "Space",
      "Tab",
    ]);

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.tagName === "TEXTAREA")
      ) {
        return;
      }

      const st = useHalfsightStore.getState();
      if (st.screen === "playing" && blocked.has(e.code)) {
        e.preventDefault();
      }
      halfsightAudio.unlock();

      if (e.code === "KeyW" || e.code === "ArrowUp") inputRef.current.forward = true;
      else if (e.code === "KeyS" || e.code === "ArrowDown") inputRef.current.back = true;
      else if (e.code === "KeyA" || e.code === "ArrowLeft") inputRef.current.left = true;
      else if (e.code === "KeyD" || e.code === "ArrowRight") inputRef.current.right = true;
      else if (e.code === "ShiftLeft" || e.code === "ShiftRight") inputRef.current.sprint = true;
      else if (e.code === "Space" && !e.repeat) inputRef.current.jumpQueued = true;
      else if ((e.code === "KeyQ" || e.code === "Tab") && !e.repeat && st.screen === "playing") {
        handleSwapLens();
      } else if (e.code === "KeyC" && !e.repeat && st.screen === "playing") {
        setPingWheelOpen(true);
      } else if (e.code === "KeyV" && !e.repeat && st.screen === "playing") {
        updateSettings({ firstPerson: !st.save.settings.firstPerson });
      } else if ((e.code === "Escape" || e.code === "KeyP") && !e.repeat) {
        if (st.screen === "playing") setScreen("paused");
        else if (st.screen === "paused") setScreen("playing");
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "KeyW" || e.code === "ArrowUp") inputRef.current.forward = false;
      else if (e.code === "KeyS" || e.code === "ArrowDown") inputRef.current.back = false;
      else if (e.code === "KeyA" || e.code === "ArrowLeft") inputRef.current.left = false;
      else if (e.code === "KeyD" || e.code === "ArrowRight") inputRef.current.right = false;
      else if (e.code === "ShiftLeft" || e.code === "ShiftRight") inputRef.current.sprint = false;
      else if (e.code === "KeyC") setPingWheelOpen(false);
    };

    const onBlur = () => {
      inputRef.current.forward = false;
      inputRef.current.back = false;
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.sprint = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [handleSwapLens, setPingWheelOpen, setScreen, updateSettings]);

  const effectiveNickname =
    save.nickname.trim().length >= 2 ? save.nickname.trim() : "Explorer";

  return (
    <WebGLGuard gameTitle="Halfsight">
    <div
      ref={containerRef}
      onContextMenu={screen === "playing" ? (e) => e.preventDefault() : undefined}
      onPointerDown={(e) => {
        if (screen !== "playing") return;
        halfsightAudio.unlock();
        draggingLookRef.current = true;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!draggingLookRef.current || screen !== "playing") return;
        const dx = e.clientX - lastMouseRef.current.x;
        const dy = e.clientY - lastMouseRef.current.y;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
        const sens = 0.0055 * save.settings.mouseSensitivity;
        inputRef.current.cameraYaw -= dx * sens;
        const ySign = save.settings.invertY ? -1 : 1;
        inputRef.current.cameraPitch = Math.max(
          -0.35,
          Math.min(0.65, inputRef.current.cameraPitch + dy * sens * ySign)
        );
      }}
      onPointerUp={() => {
        draggingLookRef.current = false;
      }}
      onPointerLeave={() => {
        draggingLookRef.current = false;
      }}
      className={`relative w-full overflow-hidden rounded-xl border border-sky-500/30 bg-[#080D1C] shadow-2xl ${
        screen === "playing" ? "game-surface-lock" : ""
      } ${
        isFullscreen
          ? "fixed inset-0 z-50 h-[100dvh] w-screen rounded-none border-none"
          : "aspect-[16/10] min-h-[min(420px,72dvh)] max-h-[82dvh] sm:aspect-[16/9]"
      }`}
    >
      <HalfsightScene
        inputRef={inputRef}
        playerPosRef={playerPosRef}
        swapGestureRef={swapGestureRef}
        pingGestureRef={pingGestureRef}
        onFpsSample={setFps}
        onSendMove={handleSendMove}
        serverCorrectionRef={serverCorrectionRef}
      />

      {startCountdown === null && (
        <HalfsightHUD
          playerPosRef={playerPosRef}
          fps={fps}
          isFullscreen={isFullscreen}
          fullscreenSupported={isSupported}
          onToggleFullscreen={toggleFullscreen}
          onSwapLens={handleSwapLens}
          onSendPing={handleSendPing}
          onSendQuickChat={(phraseId) =>
            getHalfsightSocket()?.emit("hs:chat:quick", { phraseId })
          }
          onMpNextRound={() => getHalfsightSocket()?.emit("hs:room:next-round")}
          onMpRetry={() => getHalfsightSocket()?.emit("hs:room:retry")}
          onMpLeave={() => {
            getHalfsightSocket()?.emit("hs:room:leave");
            applyMpRoomSnapshot(null);
            setScreen("menu");
          }}
        />
      )}

      {screen === "lobby" && (
        <HalfsightLobby
          nickname={save.nickname}
          onNicknameChange={setNickname}
          initialRoomCode={initialRoomCode}
          connected={mpConnected}
          playerId={mpPlayerId}
          room={mpRoom}
          error={mpError}
          onClearError={() => setMpError(null)}
          onCreateRoom={(opts: {
            mode: MpGameMode;
            tier: DifficultyTier;
            ropeEnabled: boolean;
            useDailySeed: boolean;
          }) => {
            getHalfsightSocket()?.emit("hs:room:create", {
              nickname: effectiveNickname,
              ...opts,
            });
          }}
          onJoinRoom={(roomCode: string) => {
            getHalfsightSocket()?.emit("hs:room:join", {
              roomCode,
              nickname: effectiveNickname,
            });
          }}
          onQuickMatch={(mpMode: MpGameMode) => {
            getHalfsightSocket()?.emit("hs:room:quick-match", {
              nickname: effectiveNickname,
              mode: mpMode,
            });
          }}
          onLeaveRoom={() => {
            getHalfsightSocket()?.emit("hs:room:leave");
            applyMpRoomSnapshot(null);
          }}
          onToggleReady={(ready) =>
            getHalfsightSocket()?.emit("hs:room:ready", { ready })
          }
          onUpdateSettings={(patch) =>
            getHalfsightSocket()?.emit("hs:room:settings", patch)
          }
          onKickPlayer={(targetPlayerId) =>
            getHalfsightSocket()?.emit("hs:room:kick", { targetPlayerId })
          }
          onStartMatch={() => {
            void enterFullscreen();
            getHalfsightSocket()?.emit("hs:room:start");
          }}
          onBackToMenu={() => setScreen("menu")}
        />
      )}

      {screen === "playing" && startCountdown === null && (
        <TouchControlsLayer
          onJoystickMove={({ x, y }) => {
            inputRef.current.left = x < -0.25;
            inputRef.current.right = x > 0.25;
            inputRef.current.forward = y > 0.25;
            inputRef.current.back = y < -0.25;
            inputRef.current.sprint = Math.hypot(x, y) > 0.85;
          }}
          actions={[
            ...(mode !== "coop" && mode !== "versus" && !level.lockedLens
              ? [
                  {
                    id: "swap",
                    label: "Lens",
                    ariaLabel: "Swap Architect and Oracle lens",
                    tone: "accent" as const,
                    onPress: handleSwapLens,
                  },
                ]
              : []),
            {
              id: "jump",
              label: "Jump",
              ariaLabel: "Jump",
              tone: "primary",
              onPress: () => {
                inputRef.current.jumpQueued = true;
              },
            },
            {
              id: "ping",
              label: "Ping",
              ariaLabel: "Open Ping Wheel",
              tone: "neutral",
              onPress: () => setPingWheelOpen(true),
            },
          ]}
        />
      )}

      {startCountdown !== null && startCountdown > 0 && (
        <CountdownOverlay count={startCountdown} title={level.name} />
      )}
    </div>
    </WebGLGuard>
  );
}
