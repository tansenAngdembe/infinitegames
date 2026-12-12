import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SITE_NAME } from "@/lib/seo";
import { SoundToggle } from "@/components/audio/SoundToggle";
import { AudioSettingsPanel } from "@/components/audio/AudioSettingsPanel";
import { FlappyMultiplayerClient } from "@/components/flappy-multiplayer/FlappyMultiplayerClient";

/**
 * Private multiplayer room pages MUST NOT be indexed and MUST NOT expose room
 * codes, player names, or session data in metadata or Open Graph previews.
 */
export const metadata: Metadata = {
  title: {
    absolute: `Private Multiplayer Room | ${SITE_NAME}`,
  },
  description: "Join a private live Flappy Multiplayer room on PlayGrid.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

async function RoomClientBoundary({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  return <FlappyMultiplayerClient initialRoomCode={roomId} />;
}

export default function FlappyMultiplayerRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/games/flappy-multiplayer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Lobby
          </Link>
          <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-xl">
            Flappy Multiplayer Room
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <SoundToggle gameSlug="flappy-game" showLabel />
          <AudioSettingsPanel activeGame="flappy-game" triggerLabel="Audio" />
        </div>
      </div>

      <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6">
        <Suspense
          fallback={
            <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
              Loading private multiplayer room...
            </div>
          }
        >
          <RoomClientBoundary params={params} />
        </Suspense>
      </section>
    </div>
  );
}
