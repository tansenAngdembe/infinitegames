"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Layers,
  Maximize2,
  Rows3,
  Sparkles,
  X,
} from "lucide-react";
import type { ComicChapter, GameComicSeries } from "@/data/comics";

interface ComicReaderProps {
  comic: GameComicSeries;
}

export function ComicReader({ comic }: ComicReaderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewMode, setViewMode] = useState<"chapter" | "all">("chapter");
  const [lightboxChapter, setLightboxChapter] = useState<ComicChapter | null>(
    null
  );

  const chapters = comic.chapters;
  const current = chapters[activeIndex] ?? chapters[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxChapter) {
        if (e.key === "Escape") setLightboxChapter(null);
        return;
      }
      if (viewMode !== "chapter") return;
      if (e.key === "ArrowRight") {
        setActiveIndex((i) => Math.min(chapters.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [chapters.length, viewMode, lightboxChapter]);

  if (!current) return null;

  const renderChapterCard = (chapter: ComicChapter, isStandalone: boolean) => {
    const encodedSrc = encodeURI(chapter.image);
    return (
      <article
        key={chapter.number}
        id={`chapter-${chapter.number}`}
        className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm"
      >
        {/* Chapter Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-subtle)]/70 px-4 py-3 sm:px-6">
          <div>
            {chapter.badge && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {chapter.badge}
              </span>
            )}
            <h2 className="mt-1 text-lg font-extrabold tracking-tight text-[var(--text-primary)] sm:text-xl">
              {comic.title} — Chapter {chapter.number}: {chapter.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setLightboxChapter(chapter)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Zoom</span>
          </button>
        </div>

        {/* Comic Artwork */}
        <div className="bg-[#070B16] p-2 sm:p-4">
          <button
            type="button"
            onClick={() => setLightboxChapter(chapter)}
            aria-label={`Zoom Chapter ${chapter.number}: ${chapter.title}`}
            className="group relative mx-auto block w-full max-w-4xl overflow-hidden rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={encodedSrc}
              alt={chapter.imageAlt}
              loading={chapter.number === 1 ? "eager" : "lazy"}
              className="mx-auto h-auto max-h-[82vh] w-full object-contain transition-transform duration-300 group-hover:scale-[1.008]"
            />
          </button>
        </div>

        {/* Story Narration & Teasers */}
        <div className="space-y-3 px-4 py-4 sm:px-6 sm:py-5">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            {chapter.summary}
          </p>

          {chapter.closingQuote && (
            <blockquote className="rounded-xl border-l-4 border-[var(--accent)] bg-[var(--surface-subtle)] px-4 py-3 text-sm font-black tracking-wide text-[var(--text-primary)] sm:text-base">
              &ldquo;{chapter.closingQuote}&rdquo;
            </blockquote>
          )}

          {chapter.epilogueNote && (
            <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
              {chapter.epilogueNote}
            </p>
          )}

          {chapter.nextTeaser && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/70 px-4 py-2.5">
              <span className="text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                {chapter.nextTeaser}
              </span>
              {isStandalone && activeIndex < chapters.length - 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveIndex((i) => Math.min(chapters.length - 1, i + 1));
                    window.scrollTo({ top: 140, behavior: "smooth" });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-[var(--accent-foreground)] transition-opacity hover:opacity-90"
                >
                  <span>Read Chapter {chapter.number + 1}</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Reader Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs">
        {/* Reading Mode Toggle */}
        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("chapter")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              viewMode === "chapter"
                ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chapter View</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("all")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              viewMode === "all"
                ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Rows3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Read All ({chapters.length})</span>
          </button>
        </div>

        {/* Chapter Quick-Select Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {chapters.map((ch, idx) => {
            const isSelected = viewMode === "chapter" && idx === activeIndex;
            return (
              <button
                key={ch.number}
                type="button"
                onClick={() => {
                  if (viewMode === "all") {
                    document
                      .getElementById(`chapter-${ch.number}`)
                      ?.scrollIntoView({ behavior: "smooth" });
                  } else {
                    setActiveIndex(idx);
                  }
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  isSelected
                    ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                    : "border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Ch. {ch.number}
              </button>
            );
          })}
        </div>

        {/* Play Game CTA */}
        <Link
          href={`/games/${comic.gameSlug}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-foreground)] transition-opacity hover:opacity-90"
        >
          <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Play {comic.title}</span>
        </Link>
      </div>

      {/* Main Comic Content */}
      {viewMode === "chapter" ? (
        <>
          {renderChapterCard(current, true)}

          {/* Previous / Next Footer Bar */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => {
                setActiveIndex((i) => Math.max(0, i - 1));
                window.scrollTo({ top: 140, behavior: "smooth" });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--border)] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous Chapter</span>
            </button>

            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Chapter {current.number} of {chapters.length}
            </span>

            <button
              type="button"
              disabled={activeIndex === chapters.length - 1}
              onClick={() => {
                setActiveIndex((i) => Math.min(chapters.length - 1, i + 1));
                window.scrollTo({ top: 140, behavior: "smooth" });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-bold text-[var(--accent-foreground)] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <span>Next Chapter</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-6">
          {chapters.map((ch) => renderChapterCard(ch, false))}
        </div>
      )}

      {/* Fullscreen Zoom Lightbox */}
      {lightboxChapter && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Zoomed view of Chapter ${lightboxChapter.number}`}
          onClick={() => setLightboxChapter(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setLightboxChapter(null)}
            aria-label="Close zoom view"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-slate-900/90 text-white hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={encodeURI(lightboxChapter.image)}
            alt={lightboxChapter.imageAlt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] max-w-[95vw] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
