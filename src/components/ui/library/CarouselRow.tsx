"use client";

import React, { useRef, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

export interface CarouselRowProps {
  id?: string;
  title: string;
  subtitle?: string;
  seeAllHref?: string;
  seeAllLabel?: string;
  headerAction?: ReactNode;
  children: ReactNode;
}

/**
 * Roblox-style horizontal game shelf with smooth snap scrolling,
 * touch swipe support, and desktop left/right chevron controls.
 */
export function CarouselRow({
  id,
  title,
  subtitle,
  seeAllHref,
  seeAllLabel = "See All",
  headerAction,
  children,
}: CarouselRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollByPage = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(280, Math.floor(el.clientWidth * 0.82));
    el.scrollBy({ left: dir * distance, behavior: "smooth" });
  };

  return (
    <section id={id} aria-label={title} className="scroll-mt-20">
      <div className="mb-3.5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[clamp(1.2rem,1.6vw,1.4rem)] font-extrabold tracking-tight text-[#F8FAFC]">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-sm text-[#9AA8BE]">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {headerAction}
          {seeAllHref && (
            <Link
              href={seeAllHref}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#2C354B] bg-[#1C212E] px-3.5 text-sm font-bold text-[#C0CADB] transition-colors hover:border-[#10B981] hover:text-white"
            >
              <span>{seeAllLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollByPage(-1)}
              aria-label={`Scroll ${title} left`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2C354B] bg-[#1C212E] text-[#C0CADB] transition-colors hover:border-[#475577] hover:bg-[#252C3D] hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByPage(1)}
              aria-label={`Scroll ${title} right`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2C354B] bg-[#1C212E] text-[#C0CADB] transition-colors hover:border-[#475577] hover:bg-[#252C3D] hover:text-white"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="pg-no-scrollbar -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2 pt-1"
      >
        {children}
      </div>
    </section>
  );
}
