export interface ServerConfig {
  port: number;
  host: string;
  allowedOrigins: string[];
  reconnectGraceMs: number;
  roomIdleTtlMs: number;
  finishedMatchTtlMs: number;
  sessionIdleTtlMs: number;
  matchmakingPartialWaitMs: number;
  matchmakingMaxWaitMs: number;
  flapMinIntervalMs: number;
  simTickHz: number;
  broadcastHz: number;
  countdownSeconds: number;
  recoveryInvulnMs: number;
}

function parseIntEnv(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS?.trim();
  if (!raw) {
    return [
      "http://localhost:8000",
      "http://127.0.0.1:8000",
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:3001",
    ];
  }
  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

export function loadServerConfig(): ServerConfig {
  return {
    port: parseIntEnv("MP_SERVER_PORT", parseIntEnv("PORT", 4001)),
    host: process.env.MP_SERVER_HOST?.trim() || "0.0.0.0",
    allowedOrigins: parseAllowedOrigins(),
    reconnectGraceMs: parseIntEnv("MP_RECONNECT_GRACE_MS", 10_000),
    roomIdleTtlMs: parseIntEnv("MP_ROOM_IDLE_TTL_MS", 15 * 60 * 1000),
    finishedMatchTtlMs: parseIntEnv("MP_FINISHED_MATCH_TTL_MS", 5 * 60 * 1000),
    sessionIdleTtlMs: parseIntEnv("MP_SESSION_IDLE_TTL_MS", 20 * 60 * 1000),
    matchmakingPartialWaitMs: parseIntEnv("MP_MATCHMAKING_PARTIAL_WAIT_MS", 5_000),
    matchmakingMaxWaitMs: parseIntEnv("MP_MATCHMAKING_MAX_WAIT_MS", 45_000),
    flapMinIntervalMs: parseIntEnv("MP_FLAP_MIN_INTERVAL_MS", 80),
    simTickHz: 30,
    broadcastHz: 20,
    countdownSeconds: parseIntEnv("MP_COUNTDOWN_SECONDS", 3),
    recoveryInvulnMs: parseIntEnv("MP_RECOVERY_INVULN_MS", 1800),
  };
}
