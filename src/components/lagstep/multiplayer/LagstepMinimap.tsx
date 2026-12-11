"use client";

import React from "react";
import { getCharacterDefinition } from "@/lib/lagstep/characters";
import type { LagstepArena } from "@/lib/lagstep/maps";
import type {
  LagstepMatchSnapshot,
  LagstepPublicPlayer,
} from "@/lib/lagstep/protocol";

interface LagstepMinimapProps {
  arena: LagstepArena;
  snapshot: LagstepMatchSnapshot | null;
  playersMeta: LagstepPublicPlayer[];
  myPlayerId: string;
  colorblindMode: boolean;
}

export function LagstepMinimap({
  arena,
  snapshot,
  playersMeta,
  myPlayerId,
  colorblindMode,
}: LagstepMinimapProps) {
  const halfW = arena.width / 2;
  const halfH = arena.height / 2;
  const toSvgX = (x: number) => ((x + halfW) / arena.width) * 120;
  const toSvgY = (z: number) => ((z + halfH) / arena.height) * 120;
  const me = snapshot?.players.find((p) => p.id === myPlayerId);

  return (
    <div
      className="overflow-hidden rounded-xl border border-white/15 bg-[#0B0F1A]/90 p-1.5 shadow-xl backdrop-blur-md"
      aria-label="Arena minimap"
    >
      <svg viewBox="0 0 120 120" className="h-24 w-24 sm:h-28 sm:w-28">
        <rect width="120" height="120" fill="#141A2E" rx="4" />

        {/* Pillars & Crates */}
        {arena.walls.map((w) => (
          <rect
            key={w.id}
            x={toSvgX(w.x - w.w / 2)}
            y={toSvgY(w.z - w.d / 2)}
            width={(w.w / arena.width) * 120}
            height={(w.d / arena.height) * 120}
            fill="#334155"
          />
        ))}

        {/* Trap Pads */}
        {arena.trapPads.map((tp) => (
          <circle
            key={tp.id}
            cx={toSvgX(tp.x)}
            cy={toSvgY(tp.z)}
            r="3.2"
            fill="#FB7185"
            opacity="0.75"
          />
        ))}

        {/* Your Key */}
        {!me?.hasKey && (
          <circle
            cx={toSvgX(arena.keyPos.x)}
            cy={toSvgY(arena.keyPos.z)}
            r="3.6"
            fill="#FACC15"
            stroke="#0B0F1A"
            strokeWidth="1"
          />
        )}

        {/* Shared Exit */}
        <rect
          x={toSvgX(arena.exit.x) - 5}
          y={toSvgY(arena.exit.z) - 2.5}
          width="10"
          height="5"
          rx="1.5"
          fill={me?.hasKey ? "#22D39A" : "#EF4444"}
        />

        {/* Alive & Escaped Players */}
        {snapshot?.players.map((sp) => {
          if (sp.status === "eliminated") return null;
          const meta = playersMeta.find((m) => m.playerId === sp.id);
          const charDef = getCharacterDefinition(meta?.characterId);
          const color = colorblindMode ? charDef.colorblindAccent : charDef.accentColor;
          const isMe = sp.id === myPlayerId;
          return (
            <g key={sp.id}>
              <line
                x1={toSvgX(sp.rx)}
                y1={toSvgY(sp.rz)}
                x2={toSvgX(sp.ox)}
                y2={toSvgY(sp.oz)}
                stroke={color}
                strokeWidth="1"
                strokeDasharray="2 2"
                opacity="0.7"
              />
              <circle cx={toSvgX(sp.ox)} cy={toSvgY(sp.oz)} r={isMe ? "3.4" : "2.6"} fill="none" stroke={color} strokeWidth="1.4" />
              <circle cx={toSvgX(sp.rx)} cy={toSvgY(sp.rz)} r={isMe ? "3.2" : "2.4"} fill={color} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
