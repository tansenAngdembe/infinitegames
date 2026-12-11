"use client";

import React from "react";
import dynamic from "next/dynamic";

const CharacterViewer = dynamic(
  () => import("./CharacterViewer").then((m) => m.CharacterViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] w-full items-center justify-center rounded-2xl border border-white/10 bg-[#17191F] text-sm text-slate-400 sm:h-[520px]">
        Loading 3D Character Studio...
      </div>
    ),
  }
);

export function CharacterViewerClient() {
  return <CharacterViewer />;
}
