# Production VPS Deployment Guide – PlayGrid & Flappy Multiplayer

Flappy Multiplayer uses a **split frontend + persistent Node.js multiplayer backend** architecture:
- **Frontend (`Next.js`)**: Hosted on your main domain (e.g., `https://playgrid.games`) via Vercel, Docker, or the same VPS.
- **Multiplayer Server (`server/`)**: Dedicated persistent Node.js + Socket.IO process hosted on a VPS subdomain (e.g., `https://game-server.playgrid.games` / `wss://game-server.playgrid.games`).

> **Important In-Memory Limitation:** Rooms, matchmaking queues, and temporary session tokens live strictly in server memory (no database, no Redis). Always run **exactly 1 instance** (`instances: 1` in PM2). Restarting the Node.js process clears active temporary rooms cleanly.

---

## 1. Local Development

Open two terminals:

```bash
# Terminal 1 – Multiplayer Socket.IO server (http://localhost:4001)
npm run dev:server

# Terminal 2 – Next.js website (http://localhost:8000)
npm run dev
```

Check server health anytime:
```bash
curl http://localhost:4001/health
```

---

## 2. Production Environment Variables

### Next.js Frontend (`.env.local` or hosting dashboard)
```env
NEXT_PUBLIC_SITE_URL=https://playgrid.games
NEXT_PUBLIC_MULTIPLAYER_SERVER_URL=https://game-server.playgrid.games
```

### Multiplayer Node.js Server (VPS `.env` or PM2 `ecosystem.config.cjs`)
```env
NODE_ENV=production
MP_SERVER_PORT=4001
MP_SERVER_HOST=127.0.0.1
ALLOWED_ORIGINS=https://playgrid.games,https://www.playgrid.games
MP_RECONNECT_GRACE_MS=10000
MP_ROOM_IDLE_TTL_MS=900000
MP_FINISHED_MATCH_TTL_MS=300000
MP_MATCHMAKING_PARTIAL_WAIT_MS=5000
MP_MATCHMAKING_MAX_WAIT_MS=45000
MP_FLAP_MIN_INTERVAL_MS=80
MP_COUNTDOWN_SECONDS=3
```

---

## 3. Deploying the Multiplayer Server to an Ubuntu/Debian VPS

```bash
# 1. Install Node.js 20+, PM2, and Nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs nginx certbot python3-certbot-nginx
sudo npm install -g pm2

# 2. Clone & build the multiplayer server
git clone <your-repo-url> /var/www/playgrid
cd /var/www/playgrid
npm ci
npm run build:server

# 3. Start with PM2 (single persistent instance)
pm2 start deploy/ecosystem.config.cjs --env production
pm2 save
pm2 startup
```

---

## 4. Configuring Nginx Reverse Proxy & HTTPS (WSS)

1. Point DNS `A` record for `game-server.playgrid.games` to your VPS IP.
2. Copy and edit `deploy/nginx-game-server.conf` with your actual domain:
   ```bash
   sudo cp deploy/nginx-game-server.conf /etc/nginx/sites-available/game-server.playgrid.games
   sudo ln -s /etc/nginx/sites-available/game-server.playgrid.games /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```
3. Provision free HTTPS/WSS certificates via Certbot:
   ```bash
   sudo certbot --nginx -d game-server.playgrid.games
   ```
4. Verify live HTTPS health check:
   ```bash
   curl https://game-server.playgrid.games/health
   ```

---

## 5. Deploying the Next.js Website

Set `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_MULTIPLAYER_SERVER_URL=https://game-server.playgrid.games`, then run:

```bash
npm run build
npm run start
```
(Or deploy the Next.js frontend directly to Vercel while pointing `NEXT_PUBLIC_MULTIPLAYER_SERVER_URL` at your VPS `https://game-server.playgrid.games`.)

---

## 6. Socket.IO Event Reference

### Client → Server
| Event | Payload | Purpose |
|---|---|---|
| `player:initialize` | `{ nickname?, birdId?, sessionToken? }` | Create or reconnect temporary session |
| `player:update-profile` | `{ nickname?, birdId? }` | Update name or 3D bird before match starts |
| `room:create` | `{ nickname, birdId }` | Create a 4-slot private room with 6-char code |
| `room:join` | `{ roomCode, nickname, birdId }` | Join a waiting room by code/invite URL |
| `room:leave` | *(none)* | Leave current room |
| `room:ready` | `{ ready: boolean }` | Toggle ready status in waiting room |
| `room:start` | *(none)* | Host starts match (requires ≥ 2 connected players) |
| `matchmaking:join` | `{ nickname, birdId }` | Enter live matchmaking queue |
| `matchmaking:cancel` | *(none)* | Leave matchmaking queue |
| `game:flap` | `{ seq, clientTime? }` | Validated, rate-limited flap input |
| `game:request-state` | *(none)* | Request current room + authoritative match snapshot |
| `player:reconnect` | `{ sessionToken, roomCode? }` | Explicit token-validated reconnection |
| `match:rematch` | *(none)* | Reset finished room for a rematch |

### Server → Client (Flappy — default `/` namespace)
`player:initialized`, `player:profile-updated`, `room:created`, `room:updated`, `room:player-joined`, `room:player-left`, `room:error`, `matchmaking:searching`, `matchmaking:player-found`, `matchmaking:matched`, `game:countdown`, `game:started`, `game:state`, `game:player-scored`, `game:player-hit`, `game:player-eliminated`, `game:player-disconnected`, `game:player-reconnected`, `match:finished`, `match:leaderboard`, `match:error`.

---

## 7. Rock Paper Scissors Multiplayer (`/rps` Namespace)

Rock Paper Scissors Multiplayer runs on the **same persistent Node.js Socket.IO server** under the `/rps` namespace (`wss://game-server.playgrid.games/rps`), requiring no additional ports, reverse-proxy rules, databases, or Redis.

- **Optional env vars**: `MP_RPS_COUNTDOWN_SECONDS=3`, `MP_RPS_ROUND_DELAY_MS=2400`.
- **Health check**: `GET /health` includes live `rps: { connectedPlayers, searchingPlayers, activeRooms }`.
- **Client → Server (`/rps`)**: `player:register`, `player:reconnect`, `room:create`, `room:join`, `room:leave`, `room:ready`, `room:update-format`, `match:find`, `match:cancel-search`, `match:start`, `match:submit-choice`, `match:rematch-request`, `match:rematch-accept`, `match:rematch-decline`.
- **Server → Client (`/rps`)**: `player:registered`, `server:stats`, `room:created`, `room:joined`, `room:updated`, `room:error`, `match:searching`, `match:found`, `match:cancelled`, `match:countdown`, `match:started`, `match:choice-accepted`, `match:opponent-submitted`, `match:round-result`, `match:score-updated`, `match:completed`, `match:rematch-requested`, `match:rematch-updated`, `player:disconnected`, `player:reconnected`, `match:error`.

---

## 8. Tic Tac Toe Multiplayer (`/ttt` Namespace)

Tic Tac Toe Multiplayer runs on the **same persistent Node.js Socket.IO server** under the `/ttt` namespace (`wss://game-server.playgrid.games/ttt`), supporting 3×3, 4×4, and 5×5 boards with zero external database or Redis.

- **Optional env vars**: `MP_TTT_COUNTDOWN_SECONDS=3`, `MP_TTT_ROUND_DELAY_MS=2200`.
- **Health check**: `GET /health` includes live `ttt: { connectedPlayers, searchingPlayers, activeRooms }`.
- **Client → Server (`/ttt`)**: `player:register`, `player:reconnect`, `room:create`, `room:join`, `room:leave`, `room:ready`, `room:update-settings`, `match:find`, `match:cancel-search`, `match:start`, `match:make-move`, `match:rematch-request`, `match:rematch-accept`, `match:rematch-decline`.
- **Server → Client (`/ttt`)**: `player:registered`, `server:stats`, `room:created`, `room:joined`, `room:updated`, `room:error`, `match:searching`, `match:found`, `match:cancelled`, `match:countdown`, `match:started`, `match:board-updated`, `match:turn-updated`, `match:round-result`, `match:score-updated`, `match:completed`, `match:rematch-requested`, `match:rematch-updated`, `player:disconnected`, `player:reconnected`, `match:error`.
