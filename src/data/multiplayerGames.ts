import type { GameSlug } from "@/types/game";

export type MultiplayerGameStatus = "live-online" | "local-2p" | "coming-soon";

export interface MultiplayerGameEntry {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  href: string;
  thumbnailSlug: GameSlug;
  playersLabel: string;
  modeTag: string;
  status: MultiplayerGameStatus;
  highlights: string[];
}

/**
 * Central registry for PlayGrid's Multiplayer Hub (/multiplayer).
 * Add new live multiplayer games here to surface them automatically on the
 * Multiplayer selection page.
 */
export const MULTIPLAYER_GAMES: readonly MultiplayerGameEntry[] = [
  {
    id: "bagh-chal-multiplayer",
    title: "Bagh-Chal Online (Tigers & Goats)",
    subtitle: "2p Traditional Nepali 3D Strategy Board Game",
    description:
      "Play Nepal's iconic asymmetric strategy clash live online! Command 4 prowling 3D Tigers to capture 5 Goats, or unite 20 Himalayan Goats to surround and trap every Tiger.",
    href: "/games/bagh-chal/multiplayer",
    thumbnailSlug: "bagh-chal",
    playersLabel: "2 Players Online",
    modeTag: "Private Rooms · Quick Match",
    status: "live-online",
    highlights: [
      "Authoritative 25-point Nepali Bagh-Chal rule validation on server",
      "Create private room (choose Tigers or Goats) with 6-char code & invite link",
      "Instant Quick Match queue, 30s reconnect recovery & side-swap rematches",
    ],
  },
  {
    id: "bounce-duel-multiplayer",
    title: "Bounce Duel Online",
    subtitle: "2–4p Free-For-All 3D Neon Ball Arena",
    description:
      "Battle 2 to 4 players online inside a glowing neon ring! Pick a unique expressive ball character, grab 11 wild weapons & shields, and be the last ball standing.",
    href: "/games/bounce-duel/multiplayer",
    thumbnailSlug: "bounce-duel",
    playersLabel: "2–4 Players Online",
    modeTag: "Free-For-All · 11 Weapons",
    status: "live-online",
    highlights: [
      "Server-authoritative physics with 11 weapons, shields & Sudden Death",
      "Atomic unique ball selection (Red, Blue, Green, Yellow, Purple, Orange)",
      "Custom host hearts (5/10/20), private room codes & Quick Match",
    ],
  },
  {
    id: "lagstep-multiplayer",
    title: "Lagstep: Last Runner Standing",
    subtitle: "2–4p Survival Competition • 3 Lives • 5 Unique Characters",
    description:
      "Compete with 2–4 players in Last Runner Standing. Steer your glowing Orb while your Chibi Runner follows 2 seconds later—survive lasers, blades, and orb-triggered Trap Pads to escape first or be the last runner standing!",
    href: "/games/lagstep/multiplayer",
    thumbnailSlug: "lagstep",
    playersLabel: "2–4 Players Online",
    modeTag: "Last Runner Standing · 3 Lives",
    status: "live-online",
    highlights: [
      "3 lives each, 2 s invulnerability, Sudden Death at 3:30 & Spectator mode",
      "Server-authoritative unique character locking (Ember, Frost, Moss, Volt, Shade)",
      "Single-mode-style isometric arenas with Trap Pads & Best of 1/3/5 series",
    ],
  },
  {
    id: "halfsight-multiplayer",
    title: "Halfsight Online (Co-op & Versus)",
    subtitle: "3D Dual-Perspective Survival Maze",
    description:
      "Architect sees walls, Oracle sees traps. Play 2–4p Co-op with a live physics rope & 3D ping wheel, or 2–6p Versus Misdirection where the Omniscient Guide can lie!",
    href: "/games/halfsight",
    thumbnailSlug: "halfsight",
    playersLabel: "2–6 Players Online",
    modeTag: "Co-op Rope · Versus Misdirection",
    status: "live-online",
    highlights: [
      "2–4p Co-op with alternating lenses, ping wheel & physics rope",
      "2–6p Versus Misdirection with rotating lying Guide",
      "Deterministic shared mazes, checkpoints & quick-match",
    ],
  },
  {
    id: "flappy-multiplayer",
    title: "Sky Hopper Multiplayer",
    subtitle: "3D Online Bird Race",
    description:
      "Race up to 4 real players in real time across 8 random 3D country worlds. Pick from 10 unique 3D birds, choose from 5 levels, toggle Fire Flame Mode, and battle with 3 lives.",
    href: "/games/flappy-multiplayer",
    thumbnailSlug: "flappy-game",
    playersLabel: "2–4 Players Online",
    modeTag: "Real-Time Rooms & Matchmaking",
    status: "live-online",
    highlights: [
      "Private 6-char room codes & invite links",
      "Random online matchmaking queue",
      "10 unique 3D birds · 5 levels · Fire Flame Mode",
    ],
  },
  {
    id: "rps-multiplayer",
    title: "Rock Paper Scissors Live",
    subtitle: "3D Real-Time Hand Duel",
    description:
      "Challenge a friend with a 6-character room code or find an online opponent automatically. Hidden simultaneous reveals, Best of 3 & Best of 5, and instant rematches.",
    href: "/games/rock-paper-scissors-multiplayer",
    thumbnailSlug: "rock-paper-scissors",
    playersLabel: "2 Players Online",
    modeTag: "Real-Time Rooms & Matchmaking",
    status: "live-online",
    highlights: [
      "Private room codes & shareable invite links",
      "Real FIFO random matchmaking queue",
      "Hidden choices until simultaneous 3D reveal",
    ],
  },
  {
    id: "tic-tac-toe-duel",
    title: "Tic Tac Toe Multiplayer",
    subtitle: "3×3, 4×4 & 5×5 Real-Time Strategy",
    description:
      "Play live online Tic Tac Toe with friends via private room codes or random matchmaking. Supports 3×3 Classic, 4×4 Advanced, and 5×5 Expert grids, Best of 3/5, and fullscreen mode.",
    href: "/games/tic-tac-toe-multiplayer",
    thumbnailSlug: "tic-tac-toe",
    playersLabel: "2 Players Online",
    modeTag: "Real-Time Rooms & Matchmaking",
    status: "live-online",
    highlights: [
      "Private 6-char room codes & live FIFO matchmaking",
      "3×3 Classic, 4×4 Advanced & 5×5 Expert boards",
      "Single Round, Best of 3 & Best of 5 with fair rematches",
    ],
  },
  {
    id: "snake-multiplayer",
    title: "Snake Arena Online",
    subtitle: "Competitive 3D Serpent Battle",
    description:
      "Planned real-time arena where up to 4 snakes race for golden apples and outmaneuver rivals on a shared 3D board.",
    href: "/games/snake",
    thumbnailSlug: "snake",
    playersLabel: "2–4 Players",
    modeTag: "Online Arena",
    status: "coming-soon",
    highlights: [
      "Play Solo Snake right now while online rooms are in development",
    ],
  },
  {
    id: "memory-multiplayer",
    title: "Memory Match Versus",
    subtitle: "Turn-Based 3D Card Race",
    description:
      "Planned turn-based multiplayer card matching where players take turns flipping 3D cards to claim the most pairs.",
    href: "/games/memory-match",
    thumbnailSlug: "memory-match",
    playersLabel: "2–4 Players",
    modeTag: "Online Match",
    status: "coming-soon",
    highlights: [
      "Play Solo Memory Match right now while online rooms are in development",
    ],
  },
];
