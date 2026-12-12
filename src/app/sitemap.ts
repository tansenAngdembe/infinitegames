import type { MetadataRoute } from "next";
import { GAMES } from "@/data/games";
import { WORLDS } from "@/lib/hollowOrbit/core";
import { CREASE_WORLDS } from "@/lib/crease/levels";
import { getSiteUrl } from "@/lib/seo";

const LAST_MODIFIED = "2026-04-01";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteUrl();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/games`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/multiplayer`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/comics`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/comics/echo-heist`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/games/hollow-orbit/how-to-play`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.75,
    },
    {
      url: `${baseUrl}/games/hollow-orbit/worlds`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/games/hollow-orbit/daily-orbit`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "daily",
      priority: 0.85,
    },
    ...WORLDS.map((w) => ({
      url: `${baseUrl}/games/hollow-orbit/worlds/${w.id}`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly" as const,
      priority: 0.72,
    })),
    {
      url: `${baseUrl}/games/crease/how-to-play`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.78,
    },
    {
      url: `${baseUrl}/games/crease/worlds`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.82,
    },
    {
      url: `${baseUrl}/games/crease/daily-crease`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "daily",
      priority: 0.85,
    },
    ...CREASE_WORLDS.map((w) => ({
      url: `${baseUrl}/games/crease/worlds/${w.slug}`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly" as const,
      priority: 0.75,
    })),
    {
      url: `${baseUrl}/games/bounce-duel/how-to-play`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.78,
    },
    {
      url: `${baseUrl}/games/bounce-duel/weapons`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/games/bounce-duel/characters`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/games/bounce-duel/duel-of-the-day`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/games/bounce-duel/multiplayer`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/games/flappy-multiplayer`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/games/rock-paper-scissors-multiplayer`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/games/tic-tac-toe-multiplayer`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/games/lagstep/multiplayer`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/games/lagstep/characters`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/games/lagstep/arenas`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/games/lagstep/maps`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/privacy-policy`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  const gameRoutes: MetadataRoute.Sitemap = GAMES.map((game) => ({
    url: `${baseUrl}/games/${game.slug}`,
    lastModified: LAST_MODIFIED,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  return [...staticRoutes, ...gameRoutes];
}
