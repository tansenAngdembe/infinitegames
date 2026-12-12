import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { CREASE_LEVELS, CREASE_WORLDS, getCreaseWorld } from "@/lib/crease/levels";
import { buildBreadcrumbJsonLd, getSiteUrl } from "@/lib/seo";
import { CreaseLauncher } from "@/components/crease/CreaseLauncher";

export function generateStaticParams() {
  return CREASE_WORLDS.map((w) => ({ world: w.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ world: string }>;
}): Promise<Metadata> {
  const { world: worldSlug } = await params;
  const world = CREASE_WORLDS.find((w) => w.slug === worldSlug);
  if (!world) return { title: "World Not Found | Crease" };
  return {
    title: `${world.name} – Crease 3D Paper Folding World`,
    description: `${world.description} Play all 6 handcrafted ${world.name} puzzles free in your browser.`,
    alternates: { canonical: `${getSiteUrl()}/games/crease/worlds/${world.slug}` },
  };
}

export default async function CreaseWorldDetailPage({
  params,
}: {
  params: Promise<{ world: string }>;
}) {
  const { world: worldSlug } = await params;
  const world = CREASE_WORLDS.find((w) => w.slug === worldSlug);
  if (!world) notFound();

  const levels = CREASE_LEVELS.filter((l) => l.worldSlug === world.slug);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Games", path: "/games" },
    { name: "Crease", path: "/games/crease" },
    { name: "Worlds", path: "/games/crease/worlds" },
    { name: world.name, path: `/games/crease/worlds/${world.slug}` },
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
          className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
        >
          <Link href="/" className="hover:text-[var(--text-primary)]">Home</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <Link href="/games/crease" className="hover:text-[var(--text-primary)]">Crease</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <Link href="/games/crease/worlds" className="hover:text-[var(--text-primary)]">Worlds</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="font-semibold text-[var(--text-primary)]">{world.name}</span>
        </nav>

        <header className="mb-6 border-b border-[var(--border)] pb-5">
          <div className="flex items-center gap-2.5">
            <span
              className="h-4 w-4 rounded-full border border-black/15"
              style={{ backgroundColor: world.accentColor }}
            />
            <span className="text-xs font-extrabold tracking-wider text-amber-600 uppercase dark:text-amber-400">
              {world.mechanic}
            </span>
          </div>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-[var(--text-primary)]">
            {world.name} — Crease World
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-[var(--text-secondary)]">
            {world.description}
          </p>
        </header>

        <section className="mb-8">
          <CreaseLauncher initialMode="campaign" initialWorldSlug={world.slug} />
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="mb-4 text-lg font-extrabold text-[var(--text-primary)]">
            {world.name} Levels ({levels.length})
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {levels.map((lvl) => (
              <div
                key={lvl.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
                  <span>Level {lvl.worldLevelIndex}</span>
                  <span>Par {lvl.par} · Max {lvl.foldLimit} folds</span>
                </div>
                <div className="mt-1 text-sm font-extrabold text-[var(--text-primary)]">
                  {lvl.name}
                </div>
                {lvl.tutorialTip && (
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{lvl.tutorialTip}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
