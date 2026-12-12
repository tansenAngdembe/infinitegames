import type { Metadata } from "next";
import type { GameMeta } from "@/types/game";

export const SITE_NAME = "PlayGrid";
export const SITE_TAGLINE = "Free Online Mini Games Arcade";
export const SITE_DESCRIPTION =
  "Play 10 free browser-based mini games online without registration. Enjoy Snake, 2048, Sudoku, Word Guess, Brick Breaker, and more on desktop and mobile.";

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return "https://playgrid.games";
}

export function buildPageMetadata(options: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}): Metadata {
  const baseUrl = getSiteUrl();
  const canonicalUrl = `${baseUrl}${options.path.startsWith("/") ? options.path : `/${options.path}`}`;

  return {
    title: options.title,
    description: options.description,
    keywords: options.keywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: options.title,
      description: options.description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: options.title,
      description: options.description,
    },
  };
}

export function buildGameMetadata(game: GameMeta): Metadata {
  return buildPageMetadata({
    title: game.seoTitle,
    description: game.seoDescription,
    path: `/games/${game.slug}`,
    keywords: [
      ...game.keywords,
      "play free online games",
      "free browser games",
      "free mini games",
    ],
  });
}

export function buildWebsiteJsonLd() {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: siteUrl,
    description: SITE_DESCRIPTION,
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/games?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildGameJsonLd(game: GameMeta) {
  const siteUrl = getSiteUrl();
  const url = `${siteUrl}/games/${game.slug}`;

  return {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.seoDescription,
    url,
    genre: game.category,
    playMode: game.slug === "tic-tac-toe" ? ["SinglePlayer", "MultiPlayer"] : "SinglePlayer",
    applicationCategory: "Game",
    operatingSystem: "Any (Web Browser)",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: siteUrl,
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${siteUrl}${item.path}`,
    })),
  };
}
