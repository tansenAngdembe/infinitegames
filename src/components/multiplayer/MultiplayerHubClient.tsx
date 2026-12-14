"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Clock, Play, Radio, Users } from "lucide-react";
import { MULTIPLAYER_GAMES } from "@/data/multiplayerGames";
import { GameThumbnail } from "@/components/games/GameThumbnail";
import { AdBanner } from "@/components/ads/AdBanner";
import { LibraryBadge, LibraryCard } from "@/components/ui/library/LibraryUI";

export function MultiplayerHubClient() {
  const playableGames = MULTIPLAYER_GAMES.filter((g) => g.status !== "coming-soon");
  const upcomingGames = MULTIPLAYER_GAMES.filter((g) => g.status === "coming-soon");

  return (
    <div className="space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      {/* Hero Banner */}
      <LibraryCard level={2} className="p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <LibraryBadge variant="live">
                <Radio className="h-3 w-3" aria-hidden="true" />
                Live Online Rooms
              </LibraryBadge>
              <LibraryBadge variant="neutral">No Sign-Up Required</LibraryBadge>
            </div>
            <h1 className="mt-3 text-[clamp(1.7rem,2.5vw,2.2rem)] font-black tracking-tight text-white">
              Multiplayer Browser Games
            </h1>
            <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-[#C0CADB]">
              Pick any multiplayer experience below to open its lobby. Create private
              6-character room codes, share instant invite links, or enter live matchmaking.
            </p>
          </div>

          <Link
            href="/games"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start rounded-full border border-[#303A52] bg-[#242B3D] px-5 text-sm font-extrabold text-white transition-colors hover:border-[#10B981] md:self-auto"
          >
            <span>Browse All Games</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </LibraryCard>

      <AdBanner placement="home-top" format="horizontal" />

      {/* Playable Multiplayer Tiles */}
      <section aria-label="Available multiplayer games">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-black text-white">Live Multiplayer Lobbies</h2>
            <p className="mt-0.5 text-sm text-[#9AA8BE]">
              Select any experience tile to create a room or find an opponent online.
            </p>
          </div>
          <LibraryBadge variant="accent">{playableGames.length} Live</LibraryBadge>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {playableGames.map((game) => {
            const isOnline = game.status === "live-online";
            return (
              <article
                key={game.id}
                className="group flex flex-col overflow-hidden rounded-[16px] border border-[#283044] bg-[#1C212E] shadow-[0_6px_18px_-6px_rgba(0,0,0,0.55)] transition-all duration-150 hover:-translate-y-1 hover:border-[#10B981] hover:shadow-[0_12px_28px_-6px_rgba(16,185,129,0.34)]"
              >
                <Link
                  href={game.href}
                  className="relative block aspect-[16/9] w-full overflow-hidden bg-[#12151E]"
                >
                  <div className="h-full w-full transition-transform duration-200 group-hover:scale-[1.04] motion-reduce:transition-none">
                    <GameThumbnail slug={game.thumbnailSlug} />
                  </div>
                  <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold shadow ${
                        isOnline
                          ? "bg-[#059669] text-white"
                          : "bg-[#252C3D] text-[#F8FAFC]"
                      }`}
                    >
                      {isOnline ? (
                        <Radio className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Users className="h-3 w-3" aria-hidden="true" />
                      )}
                      {game.playersLabel}
                    </span>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#34D399]">
                      {game.modeTag}
                    </span>
                    <h3 className="mt-1 text-lg font-black text-white">
                      <Link href={game.href} className="hover:text-[#34D399]">
                        {game.title}
                      </Link>
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#C0CADB]">
                      {game.description}
                    </p>

                    <ul className="mt-3.5 space-y-1.5 text-xs font-semibold text-[#9AA8BE]">
                      {game.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 pt-2">
                    <Link
                      href={game.href}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#10B981] px-4 text-sm font-black text-[#04150F] shadow-[0_3px_0_0_#059669] transition-colors hover:bg-[#34D399]"
                    >
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>
                        {isOnline ? "Open Multiplayer Lobby" : "Play 2-Player Game"}
                      </span>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Upcoming Multiplayer Slots */}
      <section aria-label="Upcoming multiplayer games">
        <div className="mb-4">
          <h2 className="text-lg font-black text-white">
            Upcoming Online Modes (Solo Playable Now)
          </h2>
          <p className="mt-0.5 text-sm text-[#9AA8BE]">
            Practice the solo experience while online rooms are in development.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {upcomingGames.map((game) => (
            <article
              key={game.id}
              className="flex flex-col overflow-hidden rounded-[16px] border border-dashed border-[#36415C] bg-[#181C27]"
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#12151E] opacity-85">
                <GameThumbnail slug={game.thumbnailSlug} />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#161922]/95 px-3 py-1 text-xs font-extrabold text-[#C0CADB] ring-1 ring-[#2F3952]">
                  <Clock className="h-3 w-3 text-[#F59E0B]" aria-hidden="true" />
                  Online Coming Soon
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#8E9CB2]">
                    {game.playersLabel} · {game.modeTag}
                  </p>
                  <h3 className="mt-1 text-base font-black text-white">{game.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#C0CADB]">
                    {game.description}
                  </p>
                </div>

                <div className="mt-4">
                  <Link
                    href={game.href}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[12px] border border-[#303A52] bg-[#222838] px-3 text-xs font-extrabold text-white transition-colors hover:border-[#10B981]"
                  >
                    <span>Play Solo Version Now</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
