import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/games/flappy-multiplayer/room/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
