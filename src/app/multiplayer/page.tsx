import type { Metadata } from "next";
import { buildBreadcrumbJsonLd, buildPageMetadata, SITE_NAME } from "@/lib/seo";
import { MultiplayerHubClient } from "@/components/multiplayer/MultiplayerHubClient";

export const metadata: Metadata = buildPageMetadata({
  title: `Multiplayer Games – Play Online with Friends | ${SITE_NAME}`,
  description:
    "Browse and play free multiplayer browser games on PlayGrid. Create private rooms, invite friends with a link, join random matchmaking, or duel locally with zero registration.",
  path: "/multiplayer",
  keywords: [
    "free multiplayer browser games",
    "play online games with friends",
    "flappy multiplayer",
    "no login multiplayer games",
    "browser party games",
  ],
});

export default function MultiplayerHubPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Multiplayer Games", path: "/multiplayer" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <MultiplayerHubClient />
    </>
  );
}
