"use client";

import { useEffect, useRef } from "react";
import type { AdFormat, AdPlacement } from "@/types/game";

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdBannerProps {
  placement: AdPlacement;
  format?: AdFormat;
  className?: string;
}

const SLOT_BY_PLACEMENT: Record<AdPlacement, string | undefined> = {
  "home-top": process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME_TOP,
  "home-mid": process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME_MID,
  "game-top": process.env.NEXT_PUBLIC_ADSENSE_SLOT_GAME_TOP,
  "game-bottom": process.env.NEXT_PUBLIC_ADSENSE_SLOT_GAME_BOTTOM,
  "catalog-mid": process.env.NEXT_PUBLIC_ADSENSE_SLOT_CATALOG_MID,
};

const FORMAT_DIMENSIONS: Record<
  AdFormat,
  { minHeightClass: string; label: string; dataFormat: string }
> = {
  horizontal: {
    minHeightClass: "min-h-[90px] sm:min-h-[100px]",
    label: "Responsive Leaderboard (728x90 / 320x100)",
    dataFormat: "horizontal",
  },
  rectangle: {
    minHeightClass: "min-h-[250px]",
    label: "Responsive Rectangle (336x280 / 300x250)",
    dataFormat: "rectangle",
  },
  auto: {
    minHeightClass: "min-h-[90px] sm:min-h-[110px]",
    label: "Responsive Auto Display Unit",
    dataFormat: "auto",
  },
};

const PUBLISHER_ID = process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID?.trim() ?? "";
const IS_VALID_PUBLISHER = /^ca-pub-\d{10,20}$/.test(PUBLISHER_ID);
const IS_DEV = process.env.NODE_ENV === "development";

export function AdBanner({
  placement,
  format = "horizontal",
  className = "",
}: AdBannerProps) {
  const pushedRef = useRef(false);
  const slotId = SLOT_BY_PLACEMENT[placement]?.trim() ?? "";
  const isLiveAdReady = IS_VALID_PUBLISHER && /^\d{6,20}$/.test(slotId);
  void format;
  void className;
  void FORMAT_DIMENSIONS;
  void IS_DEV;

  useEffect(() => {
    if (!isLiveAdReady || pushedRef.current) return;
    // Advertisement rendering temporarily commented out
  }, [isLiveAdReady]);

  // All advertisement segments/divs are commented out for now.
  return null;

  /*
  const spec = FORMAT_DIMENSIONS[format];

  // In production without a verified publisher ID & approved slot ID,
  // render nothing so no placeholder or broken ad container is shown.
  if (!isLiveAdReady && !IS_DEV) {
    return null;
  }

  return (
    <aside
      aria-label="Advertisement"
      data-ad-placement={placement}
      className={`w-full my-6 ${className}`}
    >
      <div className="mx-auto w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-subtle)]/70 px-3 py-2.5">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
          <span>Advertisement</span>
          {!isLiveAdReady && (
            <span className="font-mono normal-case tracking-normal text-[11px]">
              Dev placeholder · {placement}
            </span>
          )}
        </div>

        {isLiveAdReady ? (
          <div className={`w-full overflow-hidden ${spec.minHeightClass}`}>
            <ins
              className="adsbygoogle block w-full"
              style={{ display: "block" }}
              data-ad-client={PUBLISHER_ID}
              data-ad-slot={slotId}
              data-ad-format={spec.dataFormat}
              data-full-width-responsive="true"
            />
          </div>
        ) : (
          <div
            className={`flex flex-col items-center justify-center rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/60 px-4 py-4 text-center ${spec.minHeightClass}`}
          >
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Google AdSense Slot Reserved — Development Placeholder
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              {spec.label}. Set{" "}
              <code className="rounded bg-[var(--surface-subtle)] px-1 py-0.5 font-mono text-[10px]">
                NEXT_PUBLIC_ADSENSE_PUBLISHER_ID
              </code>{" "}
              and slot IDs in{" "}
              <code className="rounded bg-[var(--surface-subtle)] px-1 py-0.5 font-mono text-[10px]">
                .env.local
              </code>{" "}
              to activate.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
  */
}
