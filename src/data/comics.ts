import type { GameSlug } from "@/types/game";

export interface ComicChapter {
  number: number;
  title: string;
  image: string;
  imageAlt: string;
  summary: string;
  badge?: string;
  nextTeaser?: string;
  closingQuote?: string;
  epilogueNote?: string;
}

export interface GameComicSeries {
  slug: string;
  title: string;
  subtitle: string;
  issueLabel: string;
  status: "available" | "coming-soon";
  gameSlug: GameSlug;
  genre: string;
  coverImage?: string;
  tagline: string;
  description: string;
  chapters: ComicChapter[];
}

export const ECHO_HEIST_COMIC: GameComicSeries = {
  slug: "echo-heist",
  title: "ECHO HEIST",
  subtitle: "Issue #1 · Season 1 Complete",
  issueLabel: "Issue #1 · 6 Chapters",
  status: "available",
  gameSlug: "echo-heist",
  genre: "Neo-Noir Sci-Fi Stealth",
  coverImage: "/images/echoheist/Echo Heist_ The First Vault.png",
  tagline: "Your past never forgets. And it never lets you go.",
  description:
    "Follow Kael into the mysterious Vault where every heist leaves behind a ghostly Echo that remembers every step, every escape route, and every mistake.",
  chapters: [
    {
      number: 1,
      title: "The First Heist",
      image: "/images/echoheist/Echo Heist_ The First Vault.png",
      imageAlt: "ECHO HEIST Chapter 1 — The First Heist comic panel",
      summary:
        "Chapter 1 introduces Kael, the mysterious Vault, and the first clue that his past is waiting for him. The final panel leads directly into Chapter 2: The First Echo.",
      badge: "CHAPTER 1",
      nextTeaser: "Next: Chapter 2 — THE FIRST ECHO.",
    },
    {
      number: 2,
      title: "THE FIRST ECHO",
      image: "/images/echoheist/Echo Heist_ The First Echo.png",
      imageAlt: "ECHO HEIST Chapter 2 — The First Echo comic panel",
      summary:
        "The first Echo has appeared. Kael discovers that the purple ghost isn't randomly hunting him — it remembers his previous movements.",
      badge: "CHAPTER 2",
      nextTeaser:
        "Next: Chapter 3 — THE SIN OF YESTERDAY. Two Echoes. One vault. No safe hiding place.",
    },
    {
      number: 3,
      title: "THE SIN OF YESTERDAY",
      image: "/images/echoheist/Echo Heist_ The Sin of Yesterday.png",
      imageAlt: "ECHO HEIST Chapter 3 — The Sin of Yesterday comic panel",
      summary:
        "Kael faces two Echoes for the first time. He discovers that even his escape strategies are remembered by his past selves.",
      badge: "CLIFFHANGER: CAUGHT!",
      nextTeaser:
        "Next chapter: Chapter 4 — THE MEMORY CORE. The truth about Kael's past is finally revealed.",
    },
    {
      number: 4,
      title: "THE MEMORY CORE",
      image: "/images/echoheist/Echo Heist_ The Memory Core.png",
      imageAlt: "ECHO HEIST Chapter 4 — The Memory Core comic panel",
      summary:
        "Kael discovers the truth: he was the engineer who created the Echo system. The ghosts aren't ordinary recordings anymore. They have learned every movement, every weakness, and every escape route.",
      badge: "THE CREATOR BECOMES THE PREY",
      nextTeaser:
        "Next: Chapter 5 — WHY HIS PAST KILLED HIM. The final Echo is coming.",
    },
    {
      number: 5,
      title: "WHY HIS PAST KILLED HIM",
      image: "/images/echoheist/Neon Echo Heist_ Final Confrontation.png",
      imageAlt: "ECHO HEIST Chapter 5 — Why His Past Killed Him comic panel",
      summary:
        "Kael finally meets the Final Echo: a version of himself containing every recorded memory, mistake, and escape route. The Final Echo reveals the terrifying truth: Kael created the system that would eventually trap him.",
      badge: "FINAL ECHO: RUN TERMINATED",
      nextTeaser:
        "Next: Chapter 6 — THE NEXT PLAYER. The Vault is waiting for its next victim.",
    },
    {
      number: 6,
      title: "THE NEXT PLAYER",
      image: "/images/echoheist/Echo Heist_ The Next Player.png",
      imageAlt: "ECHO HEIST Chapter 6 — The Next Player comic panel",
      summary:
        "Kael is gone, but the Memory Core is still running. A new thief enters the Vault, unaware that the Echoes are waiting for him.",
      badge: "SEASON 1 — COMPLETE · END OF ISSUE #1",
      closingQuote: "YOUR PAST NEVER FORGETS. AND IT NEVER LETS YOU GO.",
      epilogueNote:
        "The ending leaves room for Issue #2, where the new thief discovers that Kael's consciousness may still exist inside the Memory Core.",
    },
  ],
};

export const GAME_COMICS: readonly GameComicSeries[] = [
  ECHO_HEIST_COMIC,
  {
    slug: "halfsight",
    title: "HALFSIGHT",
    subtitle: "Two Lenses, One Labyrinth",
    issueLabel: "Issue #1 · In Production",
    status: "coming-soon",
    gameSlug: "halfsight",
    genre: "Sci-Fi Psychological Thriller",
    tagline: "One sees the walls. One sees the traps. Neither sees the whole truth.",
    description:
      "Two tethered explorers enter the Obsidian Grid with split vision—until an Omniscient Guide starts whispering lies.",
    chapters: [],
  },
  {
    slug: "shadow-puzzle",
    title: "SHADOW PUZZLE 3D",
    subtitle: "The Lantern Keeper's Attic",
    issueLabel: "Issue #1 · Planned",
    status: "coming-soon",
    gameSlug: "shadow-puzzle",
    genre: "Fantasy Adventure",
    tagline: "When the lantern fades, the shadows become the only bridge home.",
    description:
      "Discover how a tiny glowing cube-spirit awoke inside a forgotten magical attic and learned to bend light and shadow.",
    chapters: [],
  },
  {
    slug: "sky-hopper",
    title: "SKY HOPPER",
    subtitle: "Wings Across Eight Realms",
    issueLabel: "Issue #1 · Planned",
    status: "coming-soon",
    gameSlug: "flappy-game",
    genre: "Lighthearted Adventure",
    tagline: "Ten fearless birds, eight world skies, and the legend of the Flame Pillars.",
    description:
      "Follow Sunny, Sky, Ruby, and Shadow as they race from the Dragon Temple to the Northern Lights.",
    chapters: [],
  },
];

export function getComicBySlug(slug: string): GameComicSeries | undefined {
  return GAME_COMICS.find((c) => c.slug === slug);
}
