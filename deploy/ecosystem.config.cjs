/**
 * PM2 Process Manager Configuration for PlayGrid Multiplayer Backend.
 * IMPORTANT: Keep `instances: 1` because rooms, sessions, and matchmaking
 * are intentionally stored in memory (no database / no Redis).
 */
module.exports = {
  apps: [
    {
      name: "playgrid-flappy-server",
      script: "dist-server/server/src/index.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      kill_timeout: 5000,
      env_production: {
        NODE_ENV: "production",
        MP_SERVER_PORT: 4001,
        MP_SERVER_HOST: "127.0.0.1",
        ALLOWED_ORIGINS: "https://playgrid.games,https://www.playgrid.games",
        MP_RECONNECT_GRACE_MS: 10000,
        MP_ROOM_IDLE_TTL_MS: 900000,
        MP_FINISHED_MATCH_TTL_MS: 300000,
        MP_MATCHMAKING_PARTIAL_WAIT_MS: 5000,
      },
    },
  ],
};
