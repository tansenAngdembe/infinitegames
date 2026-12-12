import { BIRDS_BY_ID, type BirdId } from "@/lib/multiplayer/birds";

interface BirdBadgeSvgProps {
  birdId: BirdId;
  className?: string;
}

/**
 * Lightweight 3D-shaded portrait icon matched to each of the 10 sculpted 3D bird
 * characters (used in selection cards, waiting room slots, and leaderboards
 * without allocating extra WebGL contexts).
 */
export function BirdBadgeSvg({ birdId, className = "h-12 w-12" }: BirdBadgeSvgProps) {
  const b = BIRDS_BY_ID[birdId];
  const gradId = `bird-grad-${birdId}`;

  return (
    <svg
      viewBox="0 0 64 64"
      role="img"
      aria-label={`${b.name} 3D bird`}
      className={className}
    >
      <defs>
        <radialGradient id={gradId} cx="36%" cy="28%" r="72%">
          <stop offset="0%" stopColor={b.accentHex} />
          <stop offset="52%" stopColor={b.bodyHex} />
          <stop offset="100%" stopColor={b.wingHex} />
        </radialGradient>
      </defs>

      {/* Soft contact shadow */}
      <ellipse cx="31" cy="54" rx="15" ry="4" fill="#1E293B" opacity="0.14" />

      {/* Tail */}
      <polygon points="10,31 19,27 19,38 11,39" fill={b.wingHex} />

      {/* Small feet */}
      <line x1="28" y1="45" x2="28" y2="51" stroke={b.feetHex} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="35" y1="45" x2="35" y2="51" stroke={b.feetHex} strokeWidth="2.4" strokeLinecap="round" />

      {/* Unique signature crown per character */}
      {birdId === "sunny" && (
        <g fill={b.accentHex}>
          <polygon points="28,17 31,9 35,17" />
          <polygon points="23,19 25,12 29,18" />
        </g>
      )}
      {birdId === "ruby" && (
        <path d="M29 17 Q20 8 15 15 Q22 17 25 21 Z" fill={b.wingHex} />
      )}
      {birdId === "mint" && (
        <g>
          <line x1="31" y1="18" x2="29" y2="11" stroke={b.wingHex} strokeWidth="2" />
          <ellipse cx="26" cy="11" rx="6" ry="3" fill={b.accentHex} transform="rotate(-22 26 11)" />
        </g>
      )}
      {birdId === "coco" && (
        <g fill={b.wingHex}>
          <polygon points="22,20 20,12 28,17" />
          <polygon points="36,19 41,12 42,20" />
        </g>
      )}
      {birdId === "frost" && (
        <g fill={b.accentHex} stroke={b.wingHex} strokeWidth="0.9">
          <polygon points="28,17 31,8 34,17" />
          <polygon points="23,19 24,11 28,18" />
        </g>
      )}
      {birdId === "blaze" && (
        <g fill={b.accentHex}>
          <polygon points="24,18 28,8 32,17" />
          <polygon points="31,17 36,10 38,19" />
        </g>
      )}
      {birdId === "violet" && (
        <g>
          <line x1="28" y1="18" x2="25" y2="11" stroke={b.wingHex} strokeWidth="2" />
          <circle cx="24" cy="10" r="3" fill={b.accentHex} />
          <line x1="33" y1="17" x2="36" y2="11" stroke={b.wingHex} strokeWidth="2" />
          <circle cx="37" cy="10" r="2.7" fill={b.accentHex} />
        </g>
      )}
      {birdId === "pearl" && (
        <g>
          <path d="M30 17 Q26 10 21 12" fill="none" stroke={b.wingHex} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="20" cy="12" r="2.8" fill={b.accentHex} />
        </g>
      )}
      {birdId === "shadow" && (
        <polygon points="25,18 16,13 22,22" fill={b.wingHex} />
      )}

      {/* Main 3D rounded body */}
      <ellipse
        cx="31"
        cy="33"
        rx={birdId === "sky" || birdId === "pearl" ? 18 : 16.5}
        ry={birdId === "coco" || birdId === "mint" ? 15.5 : 14.5}
        fill={`url(#${gradId})`}
        stroke={birdId === "pearl" ? "#CBD5E1" : "none"}
        strokeWidth="1"
      />

      {/* Chest patch */}
      <ellipse cx="34" cy="39" rx="11" ry="7" fill={b.chestHex} opacity="0.92" />

      {/* Layered Wing */}
      <ellipse
        cx="26"
        cy="34"
        rx="9.5"
        ry="5.2"
        fill={b.wingHex}
        transform="rotate(-18 26 34)"
      />
      <ellipse
        cx="23"
        cy="35"
        rx="5.5"
        ry="3"
        fill={b.accentHex}
        opacity="0.85"
        transform="rotate(-18 23 35)"
      />

      {/* Beak */}
      <polygon points="45,30 57,33 45,37" fill={b.beakHex} />

      {/* Expressive Eye */}
      <circle
        cx="39"
        cy="28"
        r={birdId === "sunny" || birdId === "coco" ? 5.2 : 4.6}
        fill="#FFFFFF"
      />
      <circle cx="40.6" cy="28" r="2.6" fill="#161A22" />
      <circle cx="41.5" cy="26.7" r="1" fill="#FFFFFF" />

      {/* Shadow / Blaze sculpted eyebrow */}
      {(birdId === "shadow" || birdId === "blaze") && (
        <line
          x1="34"
          y1="22.5"
          x2="44"
          y2="24.8"
          stroke={birdId === "shadow" ? b.accentHex : b.wingHex}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
