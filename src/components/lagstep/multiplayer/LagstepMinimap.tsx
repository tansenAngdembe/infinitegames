"use client";

import React from "react";
import { getCharacterDefinition } from "@/lib/lagstep/characters";
import type { LagstepBigMap } from "@/lib/lagstep/maps";
import type {
  LagstepMatchSnapshot,
  LagstepPublicPlayer,
} from "@/lib/lagstep/protocol";

interface LagstepMinimapProps {
  map: LagstepBigMap;
  snapshot: LagstepMatchSnapshot | null;
  playersMeta: LagstepPublicPlayer[];
  myPlayerId: string;
  colorblindMode: boolean;
}

export function LagstepMinimap({
  map,
  snapshot,
  playersMeta,
  myPlayerId,
  colorblindMode,
}: LagstepMinimapProps) {
  const halfW = map.width / 2;
  const halfH = map.height / 2;

  const toSvgX = (x: number) => ((x + halfW) / map.width) * 140;
  const toSvgY = (z: number) => ((z + halfH) / map.height) * 140;

  return (
    <div
      className="overflow-hidden rounded-xl border border-white/15 bg-[#090D19]/90 p-1.5 shadow-xl backdrop-blur-md"
      aria-label="Top-down room minimap"
    >
      <svg viewBox="0 0 140 140" className="h-28 w-28 sm:h-36 sm:w-36">
        <rect width="140" height="140" fill="#0F1526" rx="4" />

        {/* Walls */}
        {map.walls.map((w) => (
          <rect
            key={w.id}
            x={toSvgX(w.x - w.w / 2)}
            y={toSvgY(w.z - w.d / 2)}
            width={(w.w / map.width) * 140}
            height={(w.d / map.height) * 140}
            fill="#334155"
          />
        ))}

        {/* Pressure Plates */}
        {map.plates.map((pl) => (
          <circle
            key={pl.id}
            cx={toSvgX(pl.x)}
            cy={toSvgY(pl.z)}
            r="3"
            fill={pl.color}
            opacity="0.7"
          />
        ))}

        {/* Keys */}
        {map.keys.map((k) => {
          const taken = snapshot?.sharedKeys.includes(k.id);
          if (taken) return null;
          return (
            <circle
              key={k.id}
              cx={toSvgX(k.x)}
              cy={toSvgY(k.z)}
              r="3.2"
              fill="#FACC15"
              stroke="#0B0F1A"
              strokeWidth="1"
            />
          );
        })}

        {/* Exit */}
        <rect
          x={toSvgX(map.exit.x) - 5}
          y={toSvgY(map.exit.z) - 2.5}
          width="10"
          height="5"
          rx="1.5"
          fill="#22D39A"
        />

        {/* Players (Orb + Runner + Link) */}
        {snapshot?.players.map((sp) => {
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
              <circle
                cx={toSvgX(sp.ox)}
                cy={toSvgY(sp.oz)}
                r={isMe ? "3.6" : "2.8"}
                fill="none"
                stroke={color}
                strokeWidth="1.4"
              />
              <circle
                cx={toSvgX(sp.rx)}
                cy={toSvgY(sp.rz)}
                r={isMe ? "3.2" : "2.5"}
                fill={color}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
