# PlayGrid – Modern Online Mini Games Arcade (10 Games)

PlayGrid is a production-ready, responsive online mini-games arcade built with **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, **HTML5 Canvas**, and **Lucide React**. Visitors can play 10 complete browser-based games for free with no login required, with scores, favorites, and progress persisted in `LocalStorage`.

---

## Included Playable Games

1. **Snake** (`/games/snake`) — HTML5 Canvas grid arcade with progressive speed, golden bonus fruit, arrow/WASD keys, touch swipe, and on-screen D-pad.
2. **Tic Tac Toe** (`/games/tic-tac-toe`) — Local 2-Player mode and AI mode with Easy, Medium, and unbeatable Minimax Hard difficulties plus persistent scoreboard.
3. **2048** (`/games/2048`) — 4×4 merge puzzle with keyboard + swipe controls, Undo, auto-saved board progress, and 2048 victory + endless mode.
4. **Memory Card Match** (`/games/memory-match`) — 3D flip animations, live timer, move counter, and Easy (4×3), Medium (4×4), and Hard (6×4) decks.
5. **Rock Paper Scissors** (`/games/rock-paper-scissors`) — Endless and Best-of-5 modes, original vector artwork, keyboard shortcuts (`1`/`2`/`3`), streaks, and round history.
6. **Brick Breaker** (`/games/brick-breaker`) — Smooth 60 FPS Canvas paddle arcade with 4 handcrafted levels, reinforced 2-HP bricks, 3 lives, and mouse/touch/keyboard steering.
7. **Sudoku** (`/games/sudoku`) — Randomly generated unique-solution 9×9 puzzles (Easy/Medium/Hard), Pencil Notes mode, conflict highlighting, Hint, Validate, timer, and autosave.
8. **Sliding Puzzle** (`/games/sliding-puzzle`) — Classic 3×3 and 4×4 numbered tile grids with guaranteed solvable shuffles, move counter, timer, and keyboard/tap controls.
9. **Word Guess** (`/games/word-guess`) — Original 5-letter English dictionary, deterministic Daily Word challenge + Unlimited Practice mode, 6 attempts, on-screen + physical keyboard, and streak stats.
10. **Sky Hopper** (`/games/flappy-game`) — Original geometric tap-to-fly HTML5 Canvas arcade game with progressive difficulty and instant restarts.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4 (clean light theme default + optional dark theme toggle)
- **Icons:** Lucide React
- **Persistence:** Browser `LocalStorage` (favorites, recently played, best scores, active boards)
- **SEO:** Dynamic metadata, canonical URLs, Open Graph, `sitemap.xml`, `robots.txt`, and JSON-LD (`WebSite`, `VideoGame`, `BreadcrumbList`)

---

## Local Installation & Running

### Prerequisites
- Node.js 20+ and npm 10+

### Setup
```bash
# 1. Install dependencies
npm install

# 2. Copy the environment variable template
cp .env.example .env.local

# 3. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build
```bash
npm run build
npm run start
```

---

## Project Structure

```text
src/
  app/
    page.tsx                  # Homepage
    games/
      page.tsx                # Full searchable & filterable directory
      snake/page.tsx
      tic-tac-toe/page.tsx
      2048/page.tsx
      memory-match/page.tsx
      rock-paper-scissors/page.tsx
      brick-breaker/page.tsx
      sudoku/page.tsx
      sliding-puzzle/page.tsx
      word-guess/page.tsx
      flappy-game/page.tsx
    about/page.tsx
    contact/page.tsx
    privacy-policy/page.tsx
    sitemap.ts
    robots.ts
  components/
    ads/                      # AdBanner & AdSenseScript
    games/                    # All 10 game UIs, GameCard, GamePageShell, GameThumbnail
    home/                     # HomeClient
    layout/                   # Header, Footer, ThemeProvider, ContactForm
  data/
    games.ts                  # Game catalog metadata, instructions, tips, FAQ
    words.ts                  # Original 5-letter English dictionary
  hooks/
    useArcadeStorage.ts       # LocalStorage state sync for favorites, history, best scores
  lib/
    seo.ts                    # Metadata & JSON-LD builders
    games/                    # Pure game logic separated from UI components
  types/
    game.ts
```

---

## Connecting a Real Google AdSense Account

PlayGrid is built so **no fake ads are ever shown** and **no AdSense scripts load until valid IDs are configured**:
- In **development** (`NODE_ENV=development`), unconfigured slots display a clearly labeled neutral development placeholder so you can inspect page spacing.
- In **production** (`NODE_ENV=production`), unconfigured slots automatically collapse and render nothing.

### Step-by-Step Activation

1. **Deploy your site on a custom domain** (e.g., via Vercel, Netlify, or Cloudflare) and set `NEXT_PUBLIC_SITE_URL=https://yourdomain.com`.
2. **Apply to Google AdSense** at [https://www.google.com/adsense](https://www.google.com/adsense) and verify your domain ownership.
3. **Add `public/ads.txt`** using your real publisher ID from AdSense:
   ```text
   google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
   ```
4. **Create responsive Display Ad Units** in AdSense (*Ads → By ad unit → Display ads → Responsive*) for each placement:
   - Homepage Top Banner (`home-top`)
   - Homepage Mid Banner (`home-mid`)
   - Game Page Top Banner (`game-top`)
   - Game Page Bottom Banner (`game-bottom`)
   - Catalog Page Banner (`catalog-mid`)
5. **Configure environment variables** in `.env.local` (or your hosting provider's Environment Variables panel):
   ```env
   NEXT_PUBLIC_SITE_URL=https://yourdomain.com
   NEXT_PUBLIC_ADSENSE_PUBLISHER_ID=ca-pub-XXXXXXXXXXXXXXXX
   NEXT_PUBLIC_ADSENSE_SLOT_HOME_TOP=1234567890
   NEXT_PUBLIC_ADSENSE_SLOT_HOME_MID=2345678901
   NEXT_PUBLIC_ADSENSE_SLOT_GAME_TOP=3456789012
   NEXT_PUBLIC_ADSENSE_SLOT_GAME_BOTTOM=4567890123
   NEXT_PUBLIC_ADSENSE_SLOT_CATALOG_MID=5678901234
   ```
6. **Rebuild & redeploy.** Once `NEXT_PUBLIC_ADSENSE_PUBLISHER_ID` matches `ca-pub-...` and a numeric slot ID is present, `AdSenseScript` loads `adsbygoogle.js` and `AdBanner` activates real responsive units.
7. **Consent Management (EEA/UK/US):** If you serve traffic in regions requiring a CMP (such as GDPR in the EEA/UK), enable Google's built-in Privacy & Messaging consent dialog in your AdSense dashboard before enabling personalized ads.

---

## Deployment (Vercel Recommended)

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Add `NEXT_PUBLIC_SITE_URL` (and your AdSense variables once approved) in **Project Settings → Environment Variables**.
4. Deploy — Vercel automatically builds with `next build` and serves `sitemap.xml`, `robots.txt`, and all game routes at the edge.

---

## Echo Heist — Architecture, Replays & Extensibility

**Echo Heist** (`/games/echo-heist`) is a 100% client-side 3D solo stealth-heist game with zero backend, zero database, and LocalStorage-only persistence. It is gated by `FEATURE_FLAGS.echoHeist` in `src/lib/featureFlags.ts` (disable via `NEXT_PUBLIC_ENABLE_ECHO_HEIST=false`).

### Architecture

- **`src/lib/echoheist/core/` (Pure, framework-free TypeScript — zero React / Three.js imports)**
  - `prng.ts` — Deterministic Mulberry32 seeded PRNG & FNV-1a date hashing for **Daily Vault**.
  - `replay.ts` — Quantized input packing (`-7..7` axes + sneak + gadget), live Run-Length Encoding (RLE), and ASCII serialize/deserialize.
  - `vaultGenerator.ts` — Procedural grid vault generator with BFS solvability validator & difficulty scaling.
  - `vision.ts` — Amanatides-Woo 2D grid DDA raycasting, wall line-of-sight, and allocation-free vision cone polygon generation.
  - `scoring.ts` — Score breakdown (`loot × 100 + rounds × 250 + timeBonus + noPowerUpBonus`) & plain-language catch hints.
  - `simulation.ts` — Fixed 60 Hz deterministic simulation engine (`EchoHeistSimulation`).
- **`src/lib/echoheist/` (State, Storage, i18n, Web Audio)**
  - `store.ts` (Zustand UI/HUD store), `storage.ts` (versioned `try/catch` LocalStorage), `i18n.ts` (English string catalog), `audio.ts` (procedural Web Audio API synthesizer with low-pass slow-motion filter).
- **`src/components/echoheist/` (3D Visuals & UI)**
  - `EchoHeistLauncher.tsx` — Static `next/image` poster in a reserved aspect-ratio frame that lazy-loads `EchoHeistGame` via `next/dynamic(..., { ssr: false })` only after clicking Play.
  - `EchoHeistCanvas.tsx`, `VaultEnvironment.tsx`, `ThiefCharacter.tsx`, `EchoCharacter.tsx`, `VaultItemsAndEffects.tsx`, `EchoHeistOverlays.tsx`, `MobileTouchControls.tsx`, `CatchReplayMiniCanvas.tsx`.
- **`src/app/games/echo-heist/` (SSR SEO Route & Dynamic OG Image)**
  - `page.tsx` (Server Component with H1, How to Play, Modes, Controls Table, FAQ, and `VideoGame` + `FAQPage` + `BreadcrumbList` JSON-LD) and `opengraph-image.tsx`.

### How Deterministic Replays Work

1. Every 60 Hz simulation tick quantizes the player's merged input (WASD/Arrows, touch joystick, or Gamepad) into signed integers (`ix, iy ∈ [-7, 7]`) plus `sneak` and `usePowerUp` flags, packed into a single 10-bit integer.
2. `ReplayRecorder` compresses identical consecutive ticks on the fly via Run-Length Encoding (`{ code, count }[]`).
3. When the round clears, the recording is converted into a new patrolling **Echo** (up to 6 active; the oldest fades out).
4. `simulateReplayTrajectory()` decodes the RLE stream and steps every tick through the **exact same `stepActorMovement()`** physics integrator used by the live player—guaranteeing 1:1 identical paths, pauses, and sneak stances across 60 Hz and 144 Hz monitors.

### How to Add a New Power-Up

1. Add the new ID to `PowerUpType` in `src/lib/echoheist/core/types.ts` and include it in `POWERUP_ROTATION` in `vaultGenerator.ts`.
2. Handle its activation inside `EchoHeistSimulation.step()` (`src/lib/echoheist/core/simulation.ts`) and emit a `powerup_used` event.
3. Add its 3D pickup geometry & active VFX in `src/components/echoheist/VaultItemsAndEffects.tsx`, its synthesized sound in `src/lib/echoheist/audio.ts`, and its strings in `src/lib/echoheist/i18n.ts`.

### How to Add a New Vault Theme

1. Add the theme ID to `VaultThemeId` in `src/lib/echoheist/core/types.ts` and `VAULT_THEMES` in `src/lib/echoheist/core/vaultGenerator.ts`.
2. Add the corresponding floor, wall, light-strip, and security-lamp color palette entry in `THEME_COLORS` inside `src/components/echoheist/VaultEnvironment.tsx`.

### Running Echo Heist Tests

```bash
npx tsx scripts/test-echoheist-core.ts
```


---

## Halfsight (3D Dual-Perspective Puzzle-Survival)

- **Route:** `/games/halfsight` (also featured on `/` and `/multiplayer`)
- **Running locally:**
  - Frontend: `npm run dev` (starts Next.js on `http://localhost:8000`)
  - Multiplayer server (for Co-op & Versus): `npm run dev:server` (starts Socket.IO server on `http://localhost:4000`, `/halfsight` namespace)
- **Modes:**
  - **Solo "Flicker":** 3-lesson guided Tutorial, 12-sector Campaign, Endless mode, and deterministic UTC **Daily Challenge** with localStorage bests & copyable share string.
  - **Co-op (2–4 players):** Alternating permanent Architect (walls) & Oracle (traps) lenses, 3D Ping Wheel, quick-chat, shared team lives (5), checkpoints, and toggleable physics rope tether.
  - **Versus "Misdirection" (2–6 players):** Rotating Omniscient Guide (can send truthful or lying pings) vs Runners with automatic lie detection and round-end summary.
- **Controls:** `WASD` / Arrows move, Mouse Drag look, `Shift` sprint, `Space` jump, `Q` / `Tab` swap lens (Solo), hold `C` Ping Wheel, `V` 1st/3rd-person camera, `Esc`/`P` pause.
- **Architecture:** Shared framework-free deterministic generator, hazard timing, physics, and scoring in `src/lib/halfsight/core/` reused identically by the React Three Fiber client (`src/components/halfsight/`) and the authoritative Socket.IO server (`server/src/halfsight/`).
- **Tests:** `npx tsx scripts/test-halfsight-core.ts` (PRNG, 500-seed solvability, <50ms gen, hazards, physics, anti-cheat) and `npx tsx scripts/test-halfsight-mp.ts` (live 2-client Co-op + Versus integration).

### Halfsight Graphics, Biomes & Quality Presets

- **PBR Surfaces & PMREM IBL:** Procedural 512×512 concrete panel, worn tile, and warning chevron PBR maps (`map`, `bumpMap`, `roughnessMap`) lit by a real-time procedural PMREM Image-Based Lighting probe (`src/lib/halfsight/visuals/pbrTextures.ts`) with ACES Filmic tone mapping.
- **3 Deterministic Biomes:** *Industrial Lab* (concrete), *Flooded Archive* (reflective wet tiles), and *Glass & Steel Vault* (brushed metal), selected deterministically from `(seed, tier)` alongside modular lamps, pipes, ceiling fans, and decals (`src/lib/halfsight/core/biomes.ts`).
- **Articulated Character Rig:** Velocity-driven humanoid explorer (`HalfsightCharacter3D.tsx`) with idle breathing, walk/run blend, airborne tuck, landing squash, sprint lean, secondary spring scarf, lens-swap visor gesture, ping gesture, and collapse/materialize animations — animated on remote players purely from synced velocity.
- **Quality Presets** (persisted in `localStorage`, plus resolution scale, shadows, post-processing, bloom, FPS counter, colorblind palette, and reduced-motion/reduce-effects toggles):
  - **Low:** 1× DPR, no dynamic shadows, no post-processing, no dust particles (targets 60 FPS on integrated GPUs).
  - **Medium:** 1.25× DPR, 512px PCF shadows, PMREM IBL, Bloom + Vignette, 45 dust motes.
  - **High:** 1.5× DPR, 1024px PCF shadows, PMREM IBL, volumetric lamp cones, subtle film grain, chromatic aberration on swap/damage, 90 dust motes.
  - **Ultra:** 2× DPR, 2048px PCF shadows, full Bloom + Grain + volumetric cones, 140 dust motes.
- See [CREDITS.md](./CREDITS.md) for asset and library licenses.


---

## Hollow Orbit (3D Inside-Out Hollow Planet Game)

- **Routes:** `/games/hollow-orbit`, `/games/hollow-orbit/how-to-play`, `/games/hollow-orbit/worlds`, `/games/hollow-orbit/worlds/[world]` (8 worlds), `/games/hollow-orbit/daily-orbit`.
- **Feature Flag:** `NEXT_PUBLIC_ENABLE_HOLLOW_ORBIT` (defaults to enabled unless set to `"false"`).
- **Architecture:**
  - Pure 60 Hz deterministic vector simulation, gravity flipping, landing classification, ghost RLE tape, scoring, and bot solver in `src/lib/hollowOrbit/core/`.
  - 40 Zod-validated JSON campaign levels (8 worlds × 5 levels) in `src/lib/hollowOrbit/levels/levels.json`, regenerated & solver-verified via `npx tsx scripts/generate-hollow-orbit-levels.ts`.
  - Blender 5.3.0 headless character pipeline in `tools/blender/build_explorer.py` exporting `public/models/hollow-orbit/explorer.glb` (`2,132 tris`, `105.6 KB`), paired with the articulated PBR Explorer rig & Verlet scarf in `src/components/hollowOrbit/ExplorerCharacter3D.tsx`.
  - Blender-style **Inspect Mode** (`I` key) with OrbitControls, Material/Clay/Wireframe toggles, Depth-of-Field slider, and PNG screenshot download.
- **Tests:**
  - Core + 40-level bot solver: `npx tsx scripts/test-hollow-orbit-core.ts`
  - Playwright E2E smoke test: `npx tsx scripts/test-hollow-orbit-smoke.ts`
