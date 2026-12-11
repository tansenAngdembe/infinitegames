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
    id: "lagstep-multiplayer",
    title: "Lagstep Online (Race & Co-op)",
    subtitle: "3D 2-Second Delay Vaults • 5 Unique Characters",
    description:
      "Steer your glowing Orb while your Chibi Runner follows 2 seconds behind. Pick a unique character (Ember, Frost, Moss, Volt, or Shade) and compete in Race or team up in Co-op across 42×42–48×48 obstacle vaults.",
    href: "/games/lagstep/multiplayer",
    thumbnailSlug: "lagstep",
    playersLabel: "2–4 Players Online",
    modeTag: "Race · Co-op · Unique Characters",
    status: "live-online",
    highlights: [
      "Server-authoritative unique character locking (5 3D characters)",
      "42×42–48×48 maps: lasers, blades, conveyors, plates & guard bots",
      "Private 6-char rooms, Quick Match, 30 s reconnect & 3D podium",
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
