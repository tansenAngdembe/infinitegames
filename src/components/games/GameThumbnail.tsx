import type { GameSlug } from "@/types/game";

interface GameThumbnailProps {
  slug: GameSlug;
  className?: string;
}

/**
 * Cohesive studio-lit 3D arcade thumbnails for all 10 PlayGrid games.
 * Uses soft directional highlights, extruded depth, and cast contact shadows
 * matching each game's upgraded 3D characters and materials.
 */
export function GameThumbnail({ slug, className = "" }: GameThumbnailProps) {
  switch (slug) {
    case "snake":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="3D Snake arcade arena preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <linearGradient id="snBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E6EFE9" />
              <stop offset="100%" stopColor="#F4F8F5" />
            </linearGradient>
            <radialGradient id="snSeg" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#58AE81" />
              <stop offset="65%" stopColor="#2A7550" />
              <stop offset="100%" stopColor="#1B5237" />
            </radialGradient>
            <radialGradient id="snHead" cx="35%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#42996C" />
              <stop offset="65%" stopColor="#1E6643" />
              <stop offset="100%" stopColor="#13452C" />
            </radialGradient>
            <radialGradient id="snApple" cx="32%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#F2726D" />
              <stop offset="60%" stopColor="#D63F3F" />
              <stop offset="100%" stopColor="#992424" />
            </radialGradient>
          </defs>
          <rect width="320" height="180" fill="url(#snBg)" />
          {/* 3D Angled Arena Slab */}
          <polygon points="36,144 284,144 260,34 60,34" fill="#EBF3EC" stroke="#4B6358" strokeWidth="5" strokeLinejoin="round" />
          <polygon points="36,144 284,144 284,156 36,156" fill="#3C5248" />
          {/* Subtle perspective grid */}
          <g stroke="#D5E3D8" strokeWidth="1">
            <line x1="88" y1="36" x2="72" y2="142" />
            <line x1="124" y1="36" x2="116" y2="142" />
            <line x1="160" y1="36" x2="160" y2="142" />
            <line x1="196" y1="36" x2="204" y2="142" />
            <line x1="232" y1="36" x2="248" y2="142" />
            <line x1="53" y1="68" x2="267" y2="68" />
            <line x1="45" y1="104" x2="275" y2="104" />
          </g>
          {/* Contact shadows under snake & apple */}
          <g fill="#1F3B2D" opacity="0.16">
            <ellipse cx="94" cy="122" rx="14" ry="6" />
            <ellipse cx="118" cy="116" rx="15" ry="6" />
            <ellipse cx="140" cy="100" rx="16" ry="7" />
            <ellipse cx="164" cy="88" rx="17" ry="7" />
            <ellipse cx="192" cy="86" rx="19" ry="8" />
            <ellipse cx="242" cy="88" rx="14" ry="6" />
          </g>
          {/* Rounded 3D body spheres */}
          <circle cx="94" cy="112" r="12" fill="url(#snSeg)" />
          <circle cx="118" cy="105" r="14" fill="url(#snSeg)" />
          <circle cx="140" cy="89" r="15" fill="url(#snSeg)" />
          <circle cx="164" cy="76" r="16" fill="url(#snSeg)" />
          {/* Sculpted 3D Snake Head with eyes & tongue */}
          <ellipse cx="192" cy="72" rx="19" ry="16" fill="url(#snHead)" />
          <path d="M210 74 L222 74 L226 70 M222 74 L226 78" stroke="#D94B5A" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <circle cx="196" cy="64" r="5" fill="#FFFFFF" />
          <circle cx="198" cy="64" r="2.6" fill="#181C24" />
          <circle cx="199" cy="62.6" r="1" fill="#FFFFFF" />
          <circle cx="204" cy="67" r="4.3" fill="#FFFFFF" />
          <circle cx="205.5" cy="67" r="2.2" fill="#181C24" />
          {/* 3D Glossy Apple */}
          <circle cx="242" cy="72" r="15" fill="url(#snApple)" />
          <ellipse cx="236" cy="66" rx="4" ry="2.4" fill="#FFFFFF" opacity="0.45" transform="rotate(-25 236 66)" />
          <path d="M242 56 L245 48" stroke="#6B4B32" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="250" cy="52" rx="6" ry="3" fill="#3B8C5A" transform="rotate(-20 250 52)" />
        </svg>
      );

    case "tic-tac-toe":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="3D Tic Tac Toe tabletop board preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <linearGradient id="tttBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E9EEF6" />
              <stop offset="100%" stopColor="#F5F7FB" />
            </linearGradient>
            <linearGradient id="tttX" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6583A8" />
              <stop offset="100%" stopColor="#375170" />
            </linearGradient>
            <linearGradient id="tttO" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E69A4C" />
              <stop offset="100%" stopColor="#B86820" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#tttBg)" />
          {/* Extruded 3D Board Base */}
          <rect x="68" y="30" width="184" height="122" rx="14" fill="#B9C5D6" />
          <rect x="68" y="22" width="184" height="122" rx="14" fill="#DCE4F0" stroke="#CBD6E6" strokeWidth="1.5" />
          {/* 9 recessed 3D pads */}
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={80 + c * 56}
                y={32 + r * 35}
                width="48"
                height="28"
                rx="6"
                fill={r === c ? "#FEF5E4" : "#FFFFFF"}
                stroke="#CFD8E6"
                strokeWidth="1.2"
              />
            ))
          )}
          {/* Golden 3D winning line */}
          <line x1="94" y1="43" x2="226" y2="122" stroke="#E5A432" strokeWidth="5.5" strokeLinecap="round" opacity="0.88" />
          {/* Sculpted 3D X pieces */}
          {[
            [104, 46],
            [160, 81],
            [216, 116],
          ].map(([cx, cy], i) => (
            <g key={i}>
              <g stroke="#202C3D" strokeOpacity="0.18" strokeWidth="6.5" strokeLinecap="round" transform="translate(0, 3)">
                <line x1={cx - 10} y1={cy - 8} x2={cx + 10} y2={cy + 8} />
                <line x1={cx + 10} y1={cy - 8} x2={cx - 10} y2={cy + 8} />
              </g>
              <g stroke="url(#tttX)" strokeWidth="6.5" strokeLinecap="round">
                <line x1={cx - 10} y1={cy - 8} x2={cx + 10} y2={cy + 8} />
                <line x1={cx + 10} y1={cy - 8} x2={cx - 10} y2={cy + 8} />
              </g>
            </g>
          ))}
          {/* Sculpted 3D O pieces */}
          {[
            [160, 46],
            [104, 116],
          ].map(([cx, cy], i) => (
            <g key={i}>
              <ellipse cx={cx} cy={cy + 3} rx="11" ry="9" fill="none" stroke="#6B3D12" strokeOpacity="0.18" strokeWidth="5.5" />
              <ellipse cx={cx} cy={cy} rx="11" ry="9" fill="none" stroke="url(#tttO)" strokeWidth="5.5" />
            </g>
          ))}
        </svg>
      );

    case "2048":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="3D 2048 glossy number cubes preview"
          className={`h-full w-full ${className}`}
        >
          <rect width="320" height="180" fill="#F3EDE4" />
          {/* 3D Tray Base */}
          <rect x="78" y="24" width="164" height="142" rx="14" fill="#BCAFA0" />
          <rect x="78" y="16" width="164" height="142" rx="14" fill="#D5C8B9" />
          {/* 3D Glossy Rounded Cubes */}
          {[
            { x: 90, y: 26, side: "#DEC7A4", top: "#F2E2CA", fg: "#4A4038", t: "4" },
            { x: 138, y: 26, side: "#CE7F45", top: "#EBAC78", fg: "#FFFFFF", t: "8" },
            { x: 186, y: 26, side: "#B85028", top: "#DF7447", fg: "#FFFFFF", t: "32" },
            { x: 90, y: 70, side: "#C46C34", top: "#E59056", fg: "#FFFFFF", t: "16" },
            { x: 138, y: 70, side: "#A63D20", top: "#D15938", fg: "#FFFFFF", t: "64" },
            { x: 186, y: 70, side: "#B8902C", top: "#DEC062", fg: "#FFFFFF", t: "128" },
            { x: 90, y: 114, side: "#DDD2C4", top: "#EFE7DC", fg: "#4A4038", t: "2" },
            { x: 138, y: 114, side: "#A37618", top: "#D4A338", fg: "#FFFFFF", t: "512" },
            { x: 186, y: 114, side: "#7D4F06", top: "#B87E14", fg: "#FFFFFF", t: "2048" },
          ].map((tile, i) => (
            <g key={i}>
              <rect x={tile.x} y={tile.y + 5} width="42" height="36" rx="7" fill={tile.side} />
              <rect x={tile.x} y={tile.y} width="42" height="35" rx="7" fill={tile.top} />
              <rect x={tile.x + 3} y={tile.y + 2} width="36" height="10" rx="4" fill="#FFFFFF" opacity="0.22" />
              <text
                x={tile.x + 21}
                y={tile.y + 22}
                textAnchor="middle"
                fill={tile.fg}
                fontSize={tile.t.length >= 4 ? "11" : "13"}
                fontWeight="700"
                fontFamily="sans-serif"
              >
                {tile.t}
              </text>
            </g>
          ))}
        </svg>
      );

    case "memory-match":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="3D Memory Card Match preview"
          className={`h-full w-full ${className}`}
        >
          <rect width="320" height="180" fill="#ECF3F6" />
          {/* 3D Tabletop Card Tray */}
          <rect x="48" y="20" width="224" height="142" rx="14" fill="#D5E3E8" />
          <rect x="48" y="15" width="224" height="142" rx="14" fill="#E3EDF1" />
          {/* 3D Thick Cards with shadows */}
          {[
            { x: 64, y: 26, open: true, bg: "#EDF5F7", accent: "#3D7A8A", kind: "diamond" },
            { x: 116, y: 26, open: false, bg: "#4E6888", accent: "#384E68", kind: "" },
            { x: 168, y: 26, open: false, bg: "#4E6888", accent: "#384E68", kind: "" },
            { x: 220, y: 26, open: true, bg: "#FDF4E7", accent: "#D4883A", kind: "sun" },
            { x: 64, y: 92, open: false, bg: "#4E6888", accent: "#384E68", kind: "" },
            { x: 116, y: 92, open: true, bg: "#EDF5F7", accent: "#3D7A8A", kind: "diamond" },
            { x: 168, y: 92, open: true, bg: "#FDF4E7", accent: "#D4883A", kind: "sun" },
            { x: 220, y: 92, open: false, bg: "#4E6888", accent: "#384E68", kind: "" },
          ].map((c, idx) => (
            <g key={idx}>
              <rect x={c.x} y={c.y + 5} width="42" height="54" rx="8" fill={c.open ? "#B8C7CE" : "#30445C"} />
              <rect x={c.x} y={c.y} width="42" height="54" rx="8" fill={c.bg} stroke={c.open ? c.accent : "#3E5673"} strokeWidth="1.6" />
              {c.open ? (
                <>
                  <circle cx={c.x + 21} cy={c.y + 27} r="13" fill="#FFFFFF" opacity="0.92" />
                  {c.kind === "diamond" ? (
                    <polygon points={`${c.x + 21},${c.y + 17} ${c.x + 29},${c.y + 27} ${c.x + 21},${c.y + 37} ${c.x + 13},${c.y + 27}`} fill={c.accent} />
                  ) : (
                    <circle cx={c.x + 21} cy={c.y + 27} r="8" fill={c.accent} />
                  )}
                </>
              ) : (
                <rect x={c.x + 6} y={c.y + 6} width="30" height="42" rx="4" fill="none" stroke="#FFFFFF" strokeOpacity="0.32" strokeWidth="1.5" />
              )}
            </g>
          ))}
        </svg>
      );

    case "rock-paper-scissors":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="3D Rock Paper Scissors hands arena preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <radialGradient id="handPorc" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FAF0E4" />
              <stop offset="70%" stopColor="#EAD6C1" />
              <stop offset="100%" stopColor="#CFB69B" />
            </radialGradient>
          </defs>
          <rect width="320" height="180" fill="#F4EFE9" />
          {/* Dual 3D Circular Pedestals */}
          <ellipse cx="98" cy="142" rx="48" ry="15" fill="#D4C9BC" />
          <ellipse cx="98" cy="136" rx="46" ry="13" fill="#FFFFFF" stroke="#466387" strokeWidth="3" />

          <ellipse cx="222" cy="142" rx="48" ry="15" fill="#D4C9BC" />
          <ellipse cx="222" cy="136" rx="46" ry="13" fill="#FFFFFF" stroke="#C77738" strokeWidth="3" />

          {/* Left 3D Stylized Hand (Paper) */}
          <rect x="85" y="106" width="26" height="26" rx="6" fill="#466387" />
          <ellipse cx="98" cy="84" rx="22" ry="24" fill="url(#handPorc)" />
          <rect x="78" y="42" width="9" height="34" rx="4.5" fill="url(#handPorc)" transform="rotate(-10 82 58)" />
          <rect x="89" y="36" width="9" height="38" rx="4.5" fill="url(#handPorc)" />
          <rect x="100" y="38" width="9" height="36" rx="4.5" fill="url(#handPorc)" />
          <rect x="110" y="46" width="8" height="30" rx="4" fill="url(#handPorc)" transform="rotate(10 114 60)" />

          {/* Right 3D Stylized Hand (Scissors) */}
          <rect x="209" y="106" width="26" height="26" rx="6" fill="#C77738" />
          <ellipse cx="222" cy="88" rx="22" ry="22" fill="url(#handPorc)" />
          <rect x="208" y="38" width="10" height="42" rx="5" fill="url(#handPorc)" transform="rotate(-14 213 58)" />
          <rect x="224" y="38" width="10" height="42" rx="5" fill="url(#handPorc)" transform="rotate(14 229 58)" />

          {/* Center VS badge */}
          <circle cx="160" cy="88" r="16" fill="#FFFFFF" stroke="#DDD4C9" strokeWidth="2" />
          <text x="160" y="92" textAnchor="middle" fill="#526B8A" fontSize="11" fontWeight="800" fontFamily="sans-serif">
            VS
          </text>
        </svg>
      );

    case "brick-breaker":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="3D Brick Breaker arcade arena preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <radialGradient id="bbBall" cx="32%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#66768A" />
              <stop offset="65%" stopColor="#2A3442" />
              <stop offset="100%" stopColor="#141922" />
            </radialGradient>
          </defs>
          <rect width="320" height="180" fill="#ECF1F7" />
          {/* 3D Angled Court Frame */}
          <polygon points="24,158 296,158 272,22 48,22" fill="#F8FAFD" stroke="#465D78" strokeWidth="6" strokeLinejoin="round" />
          {/* 3D Glossy Bricks with extruded thickness */}
          {[
            { y: 34, top: "#4A6FA5", side: "#34527E", skip: -1 },
            { y: 54, top: "#3E8E7E", side: "#2C6A5E", skip: 2 },
            { y: 74, top: "#D4883A", side: "#A66524", skip: 4 },
          ].map((row, r) =>
            [0, 1, 2, 3, 4].map((c) =>
              c === row.skip ? null : (
                <g key={`${r}-${c}`}>
                  <rect x={56 + c * 42} y={row.y + 4} width="37" height="13" rx="3.5" fill={row.side} />
                  <rect x={56 + c * 42} y={row.y} width="37" height="13" rx="3.5" fill={row.top} />
                  <rect x={59 + c * 42} y={row.y + 2} width="31" height="3.5" rx="1.5" fill="#FFFFFF" opacity="0.32" />
                </g>
              )
            )
          )}
          {/* Metallic Ball & contact shadow */}
          <ellipse cx="198" cy="119" rx="7" ry="3.5" fill="#1F2937" opacity="0.2" />
          <circle cx="198" cy="108" r="8.5" fill="url(#bbBall)" />
          <circle cx="195" cy="105" r="2.2" fill="#FFFFFF" opacity="0.7" />
          {/* Sculpted 3D Paddle with bronze caps */}
          <rect x="116" y="142" width="88" height="12" rx="6" fill="#2A3D55" />
          <rect x="116" y="137" width="88" height="12" rx="6" fill="#466387" />
          <circle cx="122" cy="143" r="6" fill="#D4883A" />
          <circle cx="198" cy="143" r="6" fill="#D4883A" />
        </svg>
      );

    case "sudoku":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="3D Sudoku board preview"
          className={`h-full w-full ${className}`}
        >
          <rect width="320" height="180" fill="#EEF2F7" />
          {/* Elevated 3D Sudoku Tray */}
          <rect x="82" y="20" width="156" height="148" rx="12" fill="#BFCAD8" />
          <rect x="82" y="14" width="156" height="148" rx="12" fill="#FFFFFF" stroke="#526B8A" strokeWidth="2.5" />
          <rect x="134" y="64" width="52" height="48" fill="#E6EEF7" />
          <g stroke="#526B8A" strokeWidth="2">
            <line x1="134" y1="14" x2="134" y2="162" />
            <line x1="186" y1="14" x2="186" y2="162" />
            <line x1="82" y1="64" x2="238" y2="64" />
            <line x1="82" y1="112" x2="238" y2="112" />
          </g>
          {/* Dimensional raised number tiles */}
          {[
            { x: 92, y: 24, n: "5", accent: false },
            { x: 196, y: 24, n: "8", accent: false },
            { x: 144, y: 72, n: "9", accent: true },
            { x: 92, y: 120, n: "3", accent: false },
            { x: 144, y: 120, n: "7", accent: false },
            { x: 196, y: 72, n: "2", accent: false },
          ].map((c, idx) => (
            <g key={idx}>
              <rect x={c.x} y={c.y + 3} width="32" height="32" rx="6" fill={c.accent ? "#3D5573" : "#D3DCE7"} />
              <rect x={c.x} y={c.y} width="32" height="32" rx="6" fill={c.accent ? "#526B8A" : "#F7F9FC"} />
              <text
                x={c.x + 16}
                y={c.y + 22}
                textAnchor="middle"
                fill={c.accent ? "#FFFFFF" : "#20242C"}
                fontSize="17"
                fontWeight="700"
                fontFamily="sans-serif"
              >
                {c.n}
              </text>
            </g>
          ))}
        </svg>
      );

    case "sliding-puzzle":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="3D Sliding Puzzle tiles preview"
          className={`h-full w-full ${className}`}
        >
          <rect width="320" height="180" fill="#ECF3EF" />
          {/* 3D Recessed Puzzle Frame */}
          <rect x="84" y="20" width="152" height="148" rx="14" fill="#B2C4BC" />
          <rect x="84" y="14" width="152" height="148" rx="14" fill="#D0DDD7" stroke="#BACAC3" strokeWidth="1.5" />
          {[
            { x: 94, y: 24, n: "1", ok: true },
            { x: 140, y: 24, n: "2", ok: true },
            { x: 186, y: 24, n: "3", ok: true },
            { x: 94, y: 69, n: "4", ok: true },
            { x: 140, y: 69, n: "5", ok: false },
            { x: 186, y: 69, n: "6", ok: false },
            { x: 94, y: 114, n: "7", ok: false },
            { x: 140, y: 114, n: "8", ok: false },
          ].map((tile) => (
            <g key={tile.n}>
              <rect x={tile.x} y={tile.y + 4} width="40" height="38" rx="7" fill={tile.ok ? "#365949" : "#BCC7C2"} />
              <rect x={tile.x} y={tile.y} width="40" height="38" rx="7" fill={tile.ok ? "#4E7D67" : "#FFFFFF"} />
              <text
                x={tile.x + 20}
                y={tile.y + 24}
                textAnchor="middle"
                fill={tile.ok ? "#FFFFFF" : "#20242C"}
                fontSize="16"
                fontWeight="700"
                fontFamily="sans-serif"
              >
                {tile.n}
              </text>
            </g>
          ))}
          <rect x="186" y="114" width="40" height="40" rx="7" fill="#BCCBC4" stroke="#99B0A6" strokeDasharray="4 3" />
        </svg>
      );

    case "word-guess":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="3D Word Guess letter blocks preview"
          className={`h-full w-full ${className}`}
        >
          <rect width="320" height="180" fill="#EFF1F7" />
          {/* 3D Tray */}
          <rect x="46" y="20" width="228" height="142" rx="14" fill="#D5DBE7" />
          <rect x="46" y="15" width="228" height="142" rx="14" fill="#E5E9F2" />
          {/* Row 1: 3D Extruded Letter Blocks */}
          {[
            { l: "C", top: "#717E92", side: "#4F5A6B" },
            { l: "R", top: "#CF9636", side: "#9B6B1D" },
            { l: "A", top: "#717E92", side: "#4F5A6B" },
            { l: "N", top: "#348A60", side: "#226142" },
            { l: "E", top: "#348A60", side: "#226142" },
          ].map((cell, i) => (
            <g key={`r1-${i}`}>
              <rect x={58 + i * 42} y="30" width="36" height="36" rx="7" fill={cell.side} />
              <rect x={58 + i * 42} y="26" width="36" height="35" rx="7" fill={cell.top} />
              <text x={76 + i * 42} y="49" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="700" fontFamily="sans-serif">
                {cell.l}
              </text>
            </g>
          ))}
          {/* Row 2: Solved Emerald 3D Blocks */}
          {["S", "T", "O", "N", "E"].map((l, i) => (
            <g key={`r2-${i}`}>
              <rect x={58 + i * 42} y="75" width="36" height="36" rx="7" fill="#226142" />
              <rect x={58 + i * 42} y="71" width="36" height="35" rx="7" fill="#348A60" />
              <text x={76 + i * 42} y="94" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="700" fontFamily="sans-serif">
                {l}
              </text>
            </g>
          ))}
          {/* Row 3: Recessed 3D Slots */}
          {[0, 1, 2, 3, 4].map((i) => (
            <rect
              key={`r3-${i}`}
              x={58 + i * 42}
              y="117"
              width="36"
              height="33"
              rx="7"
              fill="#FFFFFF"
              stroke="#C5CEDE"
              strokeWidth="1.8"
            />
          ))}
        </svg>
      );

    case "flappy-game":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="3D Sky Hopper songbird flight preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <linearGradient id="sky3d" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#CBE4F7" />
              <stop offset="100%" stopColor="#EDF6FC" />
            </linearGradient>
            <radialGradient id="bird3d" cx="38%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#F5B454" />
              <stop offset="65%" stopColor="#E08E2C" />
              <stop offset="100%" stopColor="#B66918" />
            </radialGradient>
            <linearGradient id="pil3d" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#5D87AA" />
              <stop offset="65%" stopColor="#456B8B" />
              <stop offset="100%" stopColor="#31516B" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#sky3d)" />
          {/* Parallax Hills */}
          <ellipse cx="75" cy="168" rx="95" ry="38" fill="#B6D6C7" />
          <ellipse cx="245" cy="172" rx="110" ry="42" fill="#9BC6B2" />
          {/* Puffy 3D Clouds */}
          <g fill="#FFFFFF" opacity="0.92">
            <circle cx="62" cy="40" r="14" />
            <circle cx="78" cy="42" r="11" />
            <circle cx="48" cy="44" r="10" />
            <circle cx="256" cy="34" r="12" />
            <circle cx="270" cy="36" r="9" />
          </g>
          {/* 3D Cylindrical-Shaded Sky Pillars */}
          <rect x="180" y="0" width="36" height="58" fill="url(#pil3d)" />
          <rect x="174" y="48" width="48" height="13" rx="4" fill="#355875" />
          <rect x="180" y="114" width="36" height="54" fill="url(#pil3d)" />
          <rect x="174" y="112" width="48" height="13" rx="4" fill="#355875" />
          {/* Original 3D Sculpted Songbird */}
          <g transform="translate(106, 86)">
            <ellipse cx="0" cy="0" rx="19" ry="15" fill="url(#bird3d)" />
            <ellipse cx="3" cy="6" rx="13" ry="7" fill="#FBF0D9" opacity="0.9" />
            {/* Crest */}
            <polygon points="-2,-14 4,-22 8,-13" fill="#C4731E" />
            {/* Flapping Wing */}
            <ellipse cx="-5" cy="0" rx="11" ry="6" fill="#C4731E" transform="rotate(-24 -5 0)" />
            {/* Beak */}
            <polygon points="17,-3 29,1 17,6" fill="#D9513F" />
            {/* Expressive Eye */}
            <circle cx="9" cy="-4" r="4.8" fill="#FFFFFF" />
            <circle cx="10.5" cy="-4" r="2.5" fill="#1B2029" />
            <circle cx="11.5" cy="-5.4" r="1" fill="#FFFFFF" />
          </g>
          {/* 3D Meadow Turf Band */}
          <rect x="0" y="164" width="320" height="5" fill="#6DA682" />
          <rect x="0" y="169" width="320" height="11" fill="#C1D6C5" />
        </svg>
      );

    case "echo-heist":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="Echo Heist 3D neo-noir stealth vault preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <linearGradient id="ehBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#060B18" />
              <stop offset="100%" stopColor="#101B38" />
            </linearGradient>
            <linearGradient id="ehCone1" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#A855F7" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#A855F7" stopOpacity="0.04" />
            </linearGradient>
            <linearGradient id="ehCone2" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F97316" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#F97316" stopOpacity="0.04" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#ehBg)" />
          {/* Isometric Vault Floor Grid */}
          <g stroke="#1E3059" strokeWidth="1">
            <line x1="20" y1="44" x2="300" y2="44" />
            <line x1="20" y1="90" x2="300" y2="90" />
            <line x1="20" y1="136" x2="300" y2="136" />
            <line x1="70" y1="16" x2="54" y2="164" />
            <line x1="130" y1="16" x2="124" y2="164" />
            <line x1="190" y1="16" x2="196" y2="164" />
            <line x1="250" y1="16" x2="266" y2="164" />
          </g>
          {/* Glowing Floor Circuit Line toward Exit */}
          <line x1="48" y1="90" x2="266" y2="90" stroke="#06B6D4" strokeWidth="2.5" strokeOpacity="0.45" />
          {/* Sweeping Echo Vision Cones */}
          <polygon points="104,54 188,24 196,76" fill="url(#ehCone1)" />
          <polygon points="222,124 138,148 164,96" fill="url(#ehCone2)" />
          {/* 3D Vault Cover Pillar */}
          <rect x="136" y="66" width="44" height="36" rx="4" fill="#1D2C4F" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="1.5" />
          <rect x="136" y="100" width="44" height="12" rx="2" fill="#111C36" />
          {/* Neon Echo #1 (Purple) + Trail */}
          <path d="M52,66 Q78,56 104,54" fill="none" stroke="#C084FC" strokeWidth="2.2" strokeDasharray="4 4" />
          <circle cx="104" cy="54" r="10" fill="#A855F7" fillOpacity="0.82" stroke="#E9D5FF" strokeWidth="1.5" />
          {/* Neon Echo #2 (Orange) + Trail */}
          <path d="M268,142 Q244,132 222,124" fill="none" stroke="#FB923C" strokeWidth="2.2" strokeDasharray="4 4" />
          <circle cx="222" cy="124" r="10" fill="#F97316" fillOpacity="0.82" stroke="#FED7AA" strokeWidth="1.5" />
          {/* Glowing Cyan Stealth Thief hiding behind pillar */}
          <ellipse cx="92" cy="134" rx="14" ry="5" fill="#020617" opacity="0.65" />
          <circle cx="92" cy="122" r="11" fill="#0B243A" stroke="#22D3EE" strokeWidth="2.4" />
          <rect x="86" y="118" width="12" height="4" rx="2" fill="#67E8F9" />
          {/* Floating Amber Loot Gem */}
          <polygon points="216,46 226,56 216,68 206,56" fill="#F59E0B" stroke="#FDE68A" strokeWidth="1.4" />
          {/* Unlocked Green Exit Portal */}
          <circle cx="272" cy="90" r="17" fill="#22C55E" fillOpacity="0.22" stroke="#4ADE80" strokeWidth="3" />
          <circle cx="272" cy="90" r="8" fill="#4ADE80" fillOpacity="0.55" />
        </svg>
      );

    case "shadow-puzzle":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="Shadow Puzzle 3D magical attic preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <linearGradient id="spThumbBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3B1D57" />
              <stop offset="60%" stopColor="#58307A" />
              <stop offset="100%" stopColor="#28123D" />
            </linearGradient>
            <radialGradient id="spThumbLight" cx="18%" cy="22%" r="60%">
              <stop offset="0%" stopColor="#FFC14D" stopOpacity="0.85" />
              <stop offset="55%" stopColor="#FF9E3D" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#3B1D57" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="320" height="180" fill="url(#spThumbBg)" />
          <rect width="320" height="180" fill="url(#spThumbLight)" />
          {/* Wooden floor & red rug */}
          <rect x="0" y="152" width="320" height="28" fill="#5D3824" />
          <rect x="34" y="158" width="252" height="22" rx="4" fill="#7A1C36" />
          {/* Glowing hanging lantern */}
          <line x1="56" y1="0" x2="56" y2="28" stroke="#3D2618" strokeWidth="2" />
          <rect x="46" y="26" width="20" height="24" rx="5" fill="#FFCA57" stroke="#5E3A1C" strokeWidth="2.5" />
          {/* Floating teal teapot & blue cube */}
          <ellipse cx="164" cy="48" rx="22" ry="15" fill="#1DA3AD" stroke="#F2B830" strokeWidth="1.8" />
          <circle cx="164" cy="31" r="4" fill="#F2B830" />
          <rect x="224" y="34" width="28" height="28" rx="5" fill="#4D82F3" stroke="#93C5FD" strokeWidth="1.5" />
          {/* Dark cast shadows on the purple wall */}
          <polygon points="32,134 104,134 156,102 156,116 104,144 32,144" fill="#1B0A2B" opacity="0.82" />
          <ellipse cx="192" cy="108" rx="26" ry="14" fill="#1B0A2B" opacity="0.8" />
          <rect x="224" y="96" width="34" height="20" rx="3" fill="#1B0A2B" opacity="0.8" />
          {/* Golden glowing exit door */}
          <path d="M262,102 L262,68 A16,16 0 0,1 294,68 L294,102 Z" fill="#FFCB45" stroke="#EFE0C6" strokeWidth="3.5" />
          {/* Glowing Cyan & Gold Cube-Head Character */}
          <g transform="translate(122, 106)">
            <rect x="-6" y="3" width="12" height="11" rx="3" fill="#1EA4E8" />
            <rect x="-9" y="-11" width="18" height="15" rx="4" fill="#38BDF8" />
            <rect x="-8" y="-11" width="16" height="5" rx="2" fill="#FFC857" />
            <rect x="-4" y="-5" width="2.5" height="4" rx="0.8" fill="#FFF4B0" />
            <rect x="2" y="-5" width="2.5" height="4" rx="0.8" fill="#FFF4B0" />
          </g>
        </svg>
      );

    case "halfsight":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="Halfsight 3D dual-perspective maze preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <linearGradient id="hsLeft" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#081630" />
              <stop offset="100%" stopColor="#132B52" />
            </linearGradient>
            <linearGradient id="hsRight" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#260A16" />
              <stop offset="100%" stopColor="#4A1122" />
            </linearGradient>
          </defs>
          {/* Split Architect (Left) vs Oracle (Right) */}
          <rect x="0" y="0" width="160" height="180" fill="url(#hsLeft)" />
          <rect x="160" y="0" width="160" height="180" fill="url(#hsRight)" />
          {/* Architect glowing blue walls */}
          <g fill="#1E3A5F" stroke="#38BDF8" strokeWidth="2.5">
            <rect x="24" y="38" width="54" height="22" rx="3" />
            <rect x="24" y="60" width="20" height="66" rx="3" />
            <rect x="86" y="76" width="54" height="22" rx="3" />
            <rect x="44" y="122" width="88" height="20" rx="3" />
          </g>
          {/* Oracle glowing crimson spikes & sweeping laser */}
          <g fill="#EF4444" stroke="#FCA5A5" strokeWidth="1.2">
            <polygon points="184,126 194,96 204,126" />
            <polygon points="204,126 214,96 224,126" />
            <polygon points="224,126 234,96 244,126" />
          </g>
          <line x1="184" y1="62" x2="292" y2="92" stroke="#FF2D55" strokeWidth="4" strokeLinecap="round" />
          <circle cx="184" cy="62" r="7" fill="#F43F5E" />
          {/* Golden Exit Portal */}
          <circle cx="272" cy="48" r="16" fill="none" stroke="#FACC15" strokeWidth="5" />
          <circle cx="272" cy="48" r="8" fill="#FDE047" opacity="0.7" />
          {/* Diagonal Reality Rift */}
          <line x1="176" y1="0" x2="144" y2="180" stroke="#FBBF24" strokeWidth="3.5" />
          {/* Explorer character on left */}
          <g transform="translate(80, 108)">
            <ellipse cx="0" cy="14" rx="14" ry="5" fill="#38BDF8" opacity="0.45" />
            <circle cx="0" cy="-6" r="11" fill="#F8FAFC" />
            <rect x="-7" y="-10" width="14" height="6" rx="3" fill="#0EA5E9" />
            <rect x="-8" y="4" width="16" height="10" rx="4" fill="#BAE6FD" />
          </g>
        </svg>
      );

    case "hollow-orbit":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="Hollow Orbit inside-out hollow planet preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <radialGradient id="hoSun" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFF6C4" />
              <stop offset="55%" stopColor="#FFD166" />
              <stop offset="100%" stopColor="#FF7B29" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="320" height="180" fill="#0E2224" />
          {/* Hollow Planet Outer Rock & Lush Inner Ring */}
          <circle cx="160" cy="90" r="82" fill="none" stroke="#3B312B" strokeWidth="14" />
          <circle cx="160" cy="90" r="74" fill="none" stroke="#2D7A52" strokeWidth="9" />
          {/* Central Glowing Sun + Heat Halo */}
          <circle cx="160" cy="90" r="32" fill="url(#hoSun)" opacity="0.55" />
          <circle cx="160" cy="90" r="15" fill="#FFD166" />
          {/* Dotted Gravity Flip Arc */}
          <path
            d="M 160 156 Q 214 90 164 24"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            strokeDasharray="5 5"
          />
          {/* Glowing Cyan Exit Gate on overhead curved shell */}
          <circle cx="164" cy="24" r="9" fill="none" stroke="#22D3EE" strokeWidth="3.5" />
          {/* Human Explorer standing on bottom inner curve */}
          <g transform="translate(160, 152)">
            <circle cx="0" cy="-10" r="4.5" fill="#DDA884" />
            <rect x="-4" y="-5" width="8" height="9" rx="2" fill="#1E535E" />
            <path d="M 3 -4 L 11 -2" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        </svg>
      );

    case "lagstep":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="Lagstep 3D isometric vault preview"
          className={`h-full w-full ${className}`}
        >
          <rect width="320" height="180" fill="#0B0F1A" />
          {/* Isometric Floor Diamond */}
          <polygon points="160,34 268,94 160,154 52,94" fill="#141A2E" stroke="#253152" strokeWidth="1.5" />
          {/* Back Walls */}
          <polygon points="52,94 160,34 160,12 52,72" fill="#182038" />
          <polygon points="160,34 268,94 268,72 160,12" fill="#1C243D" />
          {/* Green Exit Portal on Right Wall */}
          <polygon points="228,60 250,72 250,90 228,78" fill="#22D39A" stroke="#6EE7B7" strokeWidth="1.5" />
          {/* Active Red Laser Beam */}
          <line x1="108" y1="120" x2="216" y2="62" stroke="#FF3B4E" strokeWidth="3.5" strokeLinecap="round" />
          {/* Dashed Cyan 2.0s Trail */}
          <polyline
            points="154,116 178,104 166,90 192,76"
            fill="none"
            stroke="#32D9F5"
            strokeWidth="2.5"
            strokeDasharray="4 4"
          />
          {/* Gold Key */}
          <circle cx="116" cy="76" r="5" fill="none" stroke="#FACC15" strokeWidth="2.5" />
          <line x1="121" y1="76" x2="132" y2="76" stroke="#FACC15" strokeWidth="2.5" strokeLinecap="round" />
          {/* Spinning Blade */}
          <ellipse cx="102" cy="104" rx="11" ry="6" fill="#CBD5E1" stroke="#475569" strokeWidth="1.5" />
          {/* Glowing Cyan Orb */}
          <circle cx="192" cy="72" r="14" fill="#32D9F5" opacity="0.22" />
          <circle cx="192" cy="72" r="8" fill="#4EE8FF" stroke="#E0F2FE" strokeWidth="1.5" />
          {/* Orange Runner ("You") */}
          <g transform="translate(152, 108)">
            <ellipse cx="0" cy="12" rx="8" ry="3.5" fill="#050812" opacity="0.6" />
            <rect x="-5" y="-5" width="10" height="12" rx="3" fill="#EA7320" />
            <circle cx="0" cy="-10" r="4.5" fill="#F3C9A6" />
          </g>
        </svg>
      );

    case "last-spark":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="Last Spark 3D chibi robot adventure preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <radialGradient id="lsCore" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#67E8F9" />
              <stop offset="55%" stopColor="#22D3EE" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#080D1A" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="320" height="180" fill="#080D1A" />
          {/* Background Reactor Rings */}
          <circle cx="228" cy="72" r="52" fill="url(#lsCore)" />
          <circle cx="228" cy="72" r="34" fill="none" stroke="#38BDF8" strokeWidth="2.5" opacity="0.7" />
          <circle cx="228" cy="72" r="22" fill="none" stroke="#C084FC" strokeWidth="2" opacity="0.8" />
          <circle cx="228" cy="72" r="11" fill="#67E8F9" />
          {/* Station Floor */}
          <rect x="0" y="132" width="320" height="48" fill="#131D34" />
          <ellipse cx="122" cy="144" rx="36" ry="8" fill="none" stroke="#38BDF8" strokeWidth="2" opacity="0.7" />
          {/* Cute Chibi Robot SPARK */}
          <g transform="translate(122, 102)">
            {/* Antenna */}
            <line x1="0" y1="-44" x2="0" y2="-56" stroke="#94A3B8" strokeWidth="2.5" />
            <circle cx="0" cy="-58" r="4.5" fill="#67E8F9" />
            {/* Oversized Rounded Head */}
            <rect x="-26" y="-44" width="52" height="36" rx="16" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
            {/* Glossy Dark Visor */}
            <rect x="-20" y="-37" width="40" height="22" rx="10" fill="#0B1324" />
            {/* Glowing Cyan Eyes */}
            <ellipse cx="-8" cy="-26" rx="4.5" ry="6" fill="#67E8F9" />
            <ellipse cx="8" cy="-26" rx="4.5" ry="6" fill="#67E8F9" />
            <circle cx="-9.5" cy="-28" r="1.5" fill="#FFFFFF" />
            <circle cx="6.5" cy="-28" r="1.5" fill="#FFFFFF" />
            {/* Compact Torso + Chest Core */}
            <rect x="-15" y="-6" width="30" height="26" rx="9" fill="#E2E8F0" />
            <circle cx="0" cy="7" r="6" fill="#22D3EE" stroke="#334155" strokeWidth="2" />
            {/* Arms & Feet */}
            <rect x="-23" y="-2" width="7" height="18" rx="3.5" fill="#CBD5E1" />
            <rect x="16" y="-2" width="7" height="18" rx="3.5" fill="#CBD5E1" />
            <rect x="-12" y="20" width="9" height="14" rx="4.5" fill="#94A3B8" />
            <rect x="3" y="20" width="9" height="14" rx="4.5" fill="#94A3B8" />
          </g>
        </svg>
      );

    case "crease":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="Crease 3D paper folding puzzle preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <linearGradient id="crDesk" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6D4C30" />
              <stop offset="100%" stopColor="#4A321F" />
            </linearGradient>
            <linearGradient id="crFold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFDF7" />
              <stop offset="100%" stopColor="#E7DEC8" />
            </linearGradient>
          </defs>
          {/* Warm Wooden Desk */}
          <rect width="320" height="180" fill="url(#crDesk)" />
          <g stroke="#5B3F26" strokeWidth="2" opacity="0.45">
            <line x1="0" y1="28" x2="320" y2="28" />
            <line x1="0" y1="74" x2="320" y2="74" />
            <line x1="0" y1="126" x2="320" y2="126" />
            <line x1="0" y1="164" x2="320" y2="164" />
          </g>
          {/* Sheet Shadow */}
          <polygon points="56,144 268,144 252,42 74,42" fill="#2A1B0E" opacity="0.35" />
          {/* Notebook Paper Sheet */}
          <polygon points="50,138 262,138 246,36 68,36" fill="#FAF8F2" stroke="#D6CDB8" strokeWidth="2" />
          {/* Notebook ruled lines & red margin */}
          <g stroke="#93C5FD" strokeWidth="1" opacity="0.6">
            <line x1="64" y1="62" x2="250" y2="62" />
            <line x1="60" y1="86" x2="254" y2="86" />
            <line x1="56" y1="110" x2="258" y2="110" />
          </g>
          <line x1="96" y1="36" x2="84" y2="138" stroke="#FCA5A5" strokeWidth="1.5" opacity="0.7" />
          {/* Folded Corner Flap Lifting in 3D */}
          <polygon points="184,36 246,36 202,94" fill="#3B2616" opacity="0.2" />
          <polygon points="184,36 254,72 200,90" fill="url(#crFold)" stroke="#CBD5E1" strokeWidth="1.5" />
          {/* Always-Dotted Crease Guide Line */}
          <g fill="#F59E0B">
            <circle cx="164" cy="40" r="2.6" />
            <circle cx="163" cy="54" r="2.6" />
            <circle cx="162" cy="68" r="2.6" />
            <circle cx="161" cy="82" r="2.6" />
            <circle cx="160" cy="96" r="2.6" />
            <circle cx="159" cy="110" r="2.6" />
            <circle cx="158" cy="124" r="2.6" />
            <circle cx="157" cy="136" r="2.6" />
          </g>
          {/* Red Exit Flag */}
          <g transform="translate(222, 108)">
            <ellipse cx="0" cy="10" rx="8" ry="3" fill="#1E293B" opacity="0.25" />
            <line x1="0" y1="10" x2="0" y2="-22" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
            <polygon points="0,-22 22,-15 0,-8" fill="#EF4444" />
          </g>
          {/* Cute 3D Handheld-Console Robot Character */}
          <g transform="translate(114, 102)">
            <ellipse cx="0" cy="18" rx="13" ry="4.5" fill="#1E293B" opacity="0.26" />
            {/* Rounded White Shoes */}
            <rect x="-9" y="11" width="7" height="6" rx="3" fill="#FAF6EC" stroke="#D4CCC0" strokeWidth="1" />
            <rect x="2" y="11" width="7" height="6" rx="3" fill="#FAF6EC" stroke="#D4CCC0" strokeWidth="1" />
            {/* Short Arms & Rounded Hands */}
            <circle cx="-15" cy="1" r="4" fill="#FAF6EC" stroke="#D4CCC0" strokeWidth="1" />
            <circle cx="15" cy="1" r="4" fill="#FAF6EC" stroke="#D4CCC0" strokeWidth="1" />
            {/* Warm Ivory Console Body */}
            <rect x="-12" y="-18" width="24" height="30" rx="5" fill="#F4EFE4" stroke="#D6CEC0" strokeWidth="1.4" />
            {/* Recessed Face Panel */}
            <rect x="-9" y="-14.5" width="18" height="11" rx="2.5" fill="#FAF7F0" stroke="#E5DEC9" strokeWidth="1" />
            {/* Eyes & Smile */}
            <circle cx="-3.5" cy="-10" r="1.4" fill="#232127" />
            <circle cx="3.5" cy="-10" r="1.4" fill="#232127" />
            <path d="M-3 -6.5 Q0 -4.2 3 -6.5" fill="none" stroke="#232127" strokeWidth="1.2" strokeLinecap="round" />
            {/* D-Pad & Action Buttons */}
            <path d="M-6 2 v5 M-8.5 4.5 h5" stroke="#D4CCC0" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="4" cy="5.5" r="1.6" fill="#E0D8C8" />
            <circle cx="7.5" cy="3.5" r="1.6" fill="#93C5FD" />
          </g>
        </svg>
      );

    case "bounce-duel":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="Bounce Duel 3D neon arena ball battle preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <radialGradient id="bdRed" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FCA5A5" />
              <stop offset="55%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#991B1B" />
            </radialGradient>
            <radialGradient id="bdBlue" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#93C5FD" />
              <stop offset="55%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </radialGradient>
          </defs>
          <rect width="320" height="180" fill="#070B16" />
          {/* Dark Grid Floor */}
          <g stroke="#172554" strokeWidth="1">
            {[40, 80, 120, 160, 200, 240, 280].map((x) => (
              <line key={x} x1={x} y1="0" x2={x} y2="180" />
            ))}
            {[36, 72, 108, 144].map((y) => (
              <line key={y} x1="0" y1={y} x2="320" y2={y} />
            ))}
          </g>
          {/* Glowing Neon Arena Ring */}
          <ellipse cx="160" cy="108" rx="112" ry="52" fill="#0D162C" stroke="#38BDF8" strokeWidth="4" />
          <ellipse cx="160" cy="108" rx="112" ry="52" fill="none" stroke="#E0F2FE" strokeWidth="1.5" />
          {/* Stacked 10-Heart Mini HUD Bars */}
          <g transform="translate(18, 14)">
            <circle cx="6" cy="6" r="5" fill="#EF4444" />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <circle key={i} cx={18 + i * 9} cy="6" r="3" fill={i < 6 ? "#EF4444" : "#334155"} />
            ))}
          </g>
          <g transform="translate(18, 28)">
            <circle cx="6" cy="6" r="5" fill="#3B82F6" />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <circle key={i} cx={18 + i * 9} cy="6" r="3" fill={i < 7 ? "#3B82F6" : "#334155"} />
            ))}
          </g>
          {/* Dotted Aim Line & Laser Sparks */}
          <line x1="128" y1="106" x2="192" y2="104" stroke="#38BDF8" strokeWidth="2.5" strokeDasharray="4 5" />
          <circle cx="162" cy="105" r="4.5" fill="#FACC15" />
          {/* Red Metallic Robotic Ball with Headphones & Minigun */}
          <g transform="translate(110, 106)">
            <ellipse cx="0" cy="24" rx="20" ry="6" fill="#020617" opacity="0.65" />
            {/* Headphones Arch & Side Cups */}
            <path d="M-24 0 A24 24 0 0 1 24 0" fill="none" stroke="#1E293B" strokeWidth="4" />
            <rect x="-27" y="-8" width="7" height="16" rx="3" fill="#DC2626" stroke="#FB7185" strokeWidth="1.2" />
            <rect x="20" y="-8" width="7" height="16" rx="3" fill="#DC2626" stroke="#FB7185" strokeWidth="1.2" />
            {/* Glossy Metallic Sphere */}
            <circle cx="0" cy="0" r="22" fill="url(#bdRed)" />
            <ellipse cx="-7" cy="-10" rx="7" ry="3.5" fill="#FFFFFF" opacity="0.32" transform="rotate(-25 -7 -10)" />
            {/* Dark Visor & Expressive Eyes + Angry Brows */}
            <ellipse cx="0" cy="0" rx="15" ry="9" fill="#090D16" />
            <circle cx="-6" cy="0" r="4.2" fill="#FFFFFF" />
            <circle cx="-5.5" cy="0" r="2" fill="#FB7185" />
            <circle cx="6" cy="0" r="4.2" fill="#FFFFFF" />
            <circle cx="6.5" cy="0" r="2" fill="#FB7185" />
            <line x1="-12" y1="-7" x2="-2" y2="-4" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="12" y1="-7" x2="2" y2="-4" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
            {/* Side Mounted Sci-Fi Minigun */}
            <rect x="18" y="4" width="14" height="7" rx="2" fill="#1E293B" stroke="#FB7185" strokeWidth="1" />
          </g>
          {/* Blue Metallic Robotic Ball with Headphones, Shield & Minigun */}
          <g transform="translate(210, 102)">
            <ellipse cx="0" cy="24" rx="20" ry="6" fill="#020617" opacity="0.65" />
            <circle cx="0" cy="0" r="30" fill="#38BDF8" opacity="0.14" stroke="#38BDF8" strokeWidth="2" strokeDasharray="5 3" />
            {/* Headphones Arch & Side Cups */}
            <path d="M-24 0 A24 24 0 0 1 24 0" fill="none" stroke="#1E293B" strokeWidth="4" />
            <rect x="-27" y="-8" width="7" height="16" rx="3" fill="#2563EB" stroke="#38BDF8" strokeWidth="1.2" />
            <rect x="20" y="-8" width="7" height="16" rx="3" fill="#2563EB" stroke="#38BDF8" strokeWidth="1.2" />
            {/* Glossy Metallic Sphere */}
            <circle cx="0" cy="0" r="22" fill="url(#bdBlue)" />
            <ellipse cx="-7" cy="-10" rx="7" ry="3.5" fill="#FFFFFF" opacity="0.34" transform="rotate(-25 -7 -10)" />
            {/* Dark Visor & Expressive Eyes + Angry Brows */}
            <ellipse cx="0" cy="0" rx="15" ry="9" fill="#090D16" />
            <circle cx="-6" cy="0" r="4.2" fill="#FFFFFF" />
            <circle cx="-6.5" cy="0" r="2" fill="#38BDF8" />
            <circle cx="6" cy="0" r="4.2" fill="#FFFFFF" />
            <circle cx="5.5" cy="0" r="2" fill="#38BDF8" />
            <line x1="-12" y1="-7" x2="-2" y2="-4" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="12" y1="-7" x2="2" y2="-4" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
            {/* Side Mounted Sci-Fi Minigun */}
            <rect x="-32" y="4" width="14" height="7" rx="2" fill="#1E293B" stroke="#38BDF8" strokeWidth="1" />
          </g>
        </svg>
      );

    case "bagh-chal":
      return (
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label="Bagh-Chal 3D Nepali Tigers and Goats wooden board preview"
          className={`h-full w-full ${className}`}
        >
          <defs>
            <linearGradient id="bcWood" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7C4D2B" />
              <stop offset="100%" stopColor="#4A2B16" />
            </linearGradient>
            <radialGradient id="bcGlow" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#3B2314" />
              <stop offset="100%" stopColor="#120B07" />
            </radialGradient>
          </defs>
          <rect width="320" height="180" fill="url(#bcGlow)" />

          {/* Perspective Carved Nepali Walnut Bagh-Chal Board */}
          <polygon
            points="72,34 248,34 286,154 34,154"
            fill="#9A6238"
            stroke="#D4AF37"
            strokeWidth="2"
          />
          <polygon
            points="82,42 238,42 270,144 50,144"
            fill="url(#bcWood)"
            stroke="#271409"
            strokeWidth="2"
          />

          {/* Carved 5x5 Grid & Traditional Bagh-Chal Diagonals */}
          <g stroke="#241207" strokeWidth="2" opacity="0.9">
            {/* Horizontal lines */}
            <line x1="74" y1="66" x2="246" y2="66" />
            <line x1="66" y1="92" x2="254" y2="92" />
            <line x1="58" y1="118" x2="262" y2="118" />
            {/* Vertical lines */}
            <line x1="121" y1="42" x2="105" y2="144" />
            <line x1="160" y1="42" x2="160" y2="144" />
            <line x1="199" y1="42" x2="215" y2="144" />
            {/* Corner-to-corner & Diamond Diagonals */}
            <line x1="82" y1="42" x2="270" y2="144" />
            <line x1="238" y1="42" x2="50" y2="144" />
            <line x1="160" y1="42" x2="254" y2="92" />
            <line x1="254" y1="92" x2="160" y2="144" />
            <line x1="160" y1="144" x2="66" y2="92" />
            <line x1="66" y1="92" x2="160" y2="42" />
          </g>

          {/* Gold Hub Medallions */}
          {[
            [82, 42],
            [160, 42],
            [238, 42],
            [160, 92],
            [50, 144],
            [160, 144],
            [270, 144],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="3.6" fill="#EAB308" stroke="#241207" strokeWidth="1" />
          ))}

          {/* Red Capture Target Ring */}
          <ellipse cx="160" cy="92" rx="14" ry="7" fill="rgba(244,63,94,0.28)" stroke="#F43F5E" strokeWidth="2" />

          {/* 3D Stylized Bengal Tiger (Left Foreground) */}
          <g transform="translate(106, 102)">
            <ellipse cx="0" cy="18" rx="22" ry="7" fill="#120904" opacity="0.65" />
            {/* Curving Striped Tail */}
            <path d="M-18 4 Q-30 -8 -24 -18" fill="none" stroke="#EA580C" strokeWidth="5" strokeLinecap="round" />
            {/* Legs */}
            <rect x="-14" y="6" width="6" height="12" rx="3" fill="#D97706" />
            <rect x="6" y="6" width="6" height="12" rx="3" fill="#EA580C" />
            {/* Muscular Orange Torso + Stripes */}
            <rect x="-18" y="-8" width="34" height="18" rx="9" fill="#EA580C" stroke="#FDBA74" strokeWidth="1" />
            <path d="M-8 -7 L-6 6 M0 -8 L2 6 M8 -7 L9 5" stroke="#1C1917" strokeWidth="2.4" strokeLinecap="round" />
            {/* Tiger Head, Ears, White Muzzle & Glowing Amber Eyes */}
            <circle cx="17" cy="-9" r="11" fill="#F97316" />
            <circle cx="11" cy="-18" r="4" fill="#EA580C" />
            <circle cx="22" cy="-18" r="4" fill="#EA580C" />
            <ellipse cx="21" cy="-5" rx="6" ry="4.5" fill="#FEF3C7" />
            <circle cx="16" cy="-11" r="2" fill="#FDE047" />
            <circle cx="23" cy="-11" r="2" fill="#FDE047" />
          </g>

          {/* 3D Himalayan Goats (Center & Right Formation) */}
          {[
            { x: 198, y: 84, sc: 0.92 },
            { x: 222, y: 112, sc: 1.02 },
          ].map((g, idx) => (
            <g key={idx} transform={`translate(${g.x}, ${g.y}) scale(${g.sc})`}>
              <ellipse cx="0" cy="16" rx="16" ry="5.5" fill="#120904" opacity="0.55" />
              <rect x="-9" y="5" width="4.5" height="10" rx="2" fill="#CBD5E1" />
              <rect x="5" y="5" width="4.5" height="10" rx="2" fill="#E2E8F0" />
              {/* Woolly Cream Body */}
              <rect x="-12" y="-7" width="25" height="15" rx="7.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
              {/* Head + Curved Slate Horns */}
              <circle cx="-13" cy="-10" r="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
              <path d="M-13 -16 Q-5 -25 2 -18" fill="none" stroke="#475569" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M-10 -17 Q-2 -23 4 -16" fill="none" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="-16" cy="-11" r="1.6" fill="#0F172A" />
            </g>
          ))}
        </svg>
      );
  }
}
