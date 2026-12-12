import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { WEAPONS } from "@/lib/bounceduel/weapons";
import { buildBreadcrumbJsonLd, getSiteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Bounce Duel Weapons & Items – Complete 11-Item Arsenal Guide",
  description:
    "Explore all 11 weapons and arena items in Bounce Duel: Spin Minigun, Scatter Shotgun, Rail Sniper, Plasma Blade, Arc Boomerang, Bomb Launcher, Charge Laser, Hex Shield, Flux Magnet, and Turbo Boots.",
  alternates: { canonical: `${getSiteUrl()}/games/bounce-duel/weapons` },
};

export default function BounceDuelWeaponsPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Bounce Duel", path: "/games/bounce-duel" },
    { name: "Weapons", path: "/games/bounce-duel/weapons" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
        >
          <Link href="/" className="hover:text-[var(--text-primary)]">Home</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <Link href="/games/bounce-duel" className="hover:text-[var(--text-primary)]">Bounce Duel</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="font-semibold text-[var(--text-primary)]">Weapons</span>
        </nav>

        <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">
              Bounce Duel Arsenal (11 Weapons &amp; Utilities)
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
              Every weapon has unique recoil, damage, ricochet count, and visual flair. Pickups drop dynamically inside the ring during every match.
            </p>
          </div>
          <Link
            href="/games/bounce-duel"
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-black text-slate-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Play Bounce Duel
          </Link>
        </header>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WEAPONS.map((w) => (
            <div
              key={w.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span
                  className="rounded-lg px-2.5 py-1 text-xs font-black text-slate-950"
                  style={{ backgroundColor: w.color }}
                >
                  {w.name}
                </span>
                <span className="text-xs font-bold uppercase text-[var(--text-muted)]">
                  {w.kind}
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                {w.shortDesc}
              </p>
              {!w.isPickupUtility && (
                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--border)] pt-3 text-center text-xs">
                  <div>
                    <div className="font-black text-[var(--text-primary)]">{w.damage} ♥</div>
                    <div className="text-[10px] text-[var(--text-muted)]">Damage</div>
                  </div>
                  <div>
                    <div className="font-black text-[var(--text-primary)]">{w.cooldown}s</div>
                    <div className="text-[10px] text-[var(--text-muted)]">Cooldown</div>
                  </div>
                  <div>
                    <div className="font-black text-[var(--text-primary)]">{w.ricochets}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">Ricochets</div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
