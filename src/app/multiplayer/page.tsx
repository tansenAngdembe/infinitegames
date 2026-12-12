import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight, Clock, Radio, Users } from "lucide-react";
import { MULTIPLAYER_GAMES } from "@/data/multiplayerGames";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  SITE_NAME,
} from "@/lib/seo";
import { GameThumbnail } from "@/components/games/GameThumbnail";
import { AdBanner } from "@/components/ads/AdBanner";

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

  const playableGames = MULTIPLAYER_GAMES.filter(
    (g) => g.status !== "coming-soon"
  );
  const upcomingGames = MULTIPLAYER_GAMES.filter(
    (g) => g.status === "coming-soon"
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]"
        >
          <Link href="/" className="hover:text-[var(--text-primary)]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="font-medium text-[var(--text-primary)]">
            Multiplayer
          </span>
        </nav>

        {/* Hero Header */}
        <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Users className="h-3.5 w-3.5" />
                Multiplayer Arcade · No Sign-Up Required
              </span>
              <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                Multiplayer Browser Games
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                Pick a multiplayer game below to open its dedicated lobby.
                Create private rooms with shareable invite links, jump into live
                random matchmaking, or duel locally on one screen.
              </p>
            </div>

            <Link
              href="/games"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 self-start rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)] md:self-auto"
            >
              Browse Solo Games
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <AdBanner placement="home-top" format="horizontal" className="my-6" />

        {/* Playable Multiplayer Games */}
        <section aria-label="Available multiplayer games" className="mt-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)] sm:text-xl">
                Play Now
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Select any game card to launch its multiplayer page.
              </p>
            </div>
            <span className="rounded-md bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
              {playableGames.length} playable
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {playableGames.map((game) => {
              const isOnline = game.status === "live-online";
              return (
                <article
                  key={game.id}
                  className="group flex flex-col overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)] transition-all hover:border-[var(--accent)] hover:shadow-sm"
                >
                  <Link
                    href={game.href}
                    className="relative block aspect-[16/9] w-full overflow-hidden border-b border-[var(--border)] bg-[var(--surface-subtle)]"
                  >
                    <GameThumbnail slug={game.thumbnailSlug} />
                    <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold shadow-xs ${
                          isOnline
                            ? "bg-emerald-600 text-white"
                            : "bg-[var(--surface)]/95 text-[var(--text-primary)] ring-1 ring-[var(--border)]"
                        }`}
                      >
                        {isOnline ? (
                          <Radio className="h-3 w-3" />
                        ) : (
                          <Users className="h-3 w-3" />
                        )}
                        {game.playersLabel}
                      </span>
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                          {game.modeTag}
                        </span>
                      </div>
                      <h3 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
                        <Link
                          href={game.href}
                          className="hover:text-[var(--accent)]"
                        >
                          {game.title}
                        </Link>
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {game.description}
                      </p>

                      <ul className="mt-3.5 space-y-1 text-xs text-[var(--text-muted)]">
                        {game.highlights.map((item) => (
                          <li key={item} className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-5 border-t border-[var(--border)] pt-4">
                      <Link
                        href={game.href}
                        className="tile-3d inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)]"
                      >
                        <span>
                          {isOnline
                            ? "Open Multiplayer Lobby"
                            : "Play 2-Player Game"}
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Upcoming Multiplayer Slots (Scalable Roadmap Space) */}
        <section aria-label="Upcoming multiplayer games" className="mt-12">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)] sm:text-xl">
                More Multiplayer Games Coming Soon
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                New real-time multiplayer rooms are being added here — practice
                their solo modes anytime.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {upcomingGames.map((game) => (
              <article
                key={game.id}
                className="flex flex-col overflow-hidden rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/80"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--border)] bg-[var(--surface-subtle)] opacity-85">
                  <GameThumbnail slug={game.thumbnailSlug} />
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-md bg-[var(--surface)]/95 px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] ring-1 ring-[var(--border)]">
                    <Clock className="h-3 w-3" />
                    Online Mode Coming Soon
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                      {game.playersLabel} · {game.modeTag}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-[var(--text-primary)]">
                      {game.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {game.description}
                    </p>
                  </div>

                  <div className="mt-4">
                    <Link
                      href={game.href}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
                    >
                      Play Solo Version Now
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
