import { z } from "zod";
import {
  type CellKind,
  type GridPos,
  mulberry32,
  type SheetState,
  solveCreaseLevel,
} from "./core";

export type CreaseWorldSlug =
  | "notebook"
  | "origami-garden"
  | "newspaper-city"
  | "treasure-map"
  | "blueprint"
  | "wrapping-paper"
  | "comic-book"
  | "gold-foil";

export interface CreaseWorldDef {
  id: number; // 1..8
  slug: CreaseWorldSlug;
  name: string;
  mechanic: string;
  starsToUnlock: number;
  paperColor: string;
  inkColor: string;
  accentColor: string;
  deskColor: string;
  pattern: "ruled" | "origami" | "newspaper" | "map" | "blueprint" | "wrapping" | "comic" | "gold";
  description: string;
  tip: string;
}

export const CREASE_WORLDS: readonly CreaseWorldDef[] = [
  {
    id: 1,
    slug: "notebook",
    name: "Notebook",
    mechanic: "Basic single-crease folds",
    starsToUnlock: 0,
    paperColor: "#FBF8F1",
    inkColor: "#93C5FD",
    accentColor: "#2563EB",
    deskColor: "#5C4033",
    pattern: "ruled",
    description: "Crisp college-ruled notebook sheets with red margins. Learn to bridge gaps and fold spikes underneath.",
    tip: "Drag a glowing edge across the gap—or press Tab to pick a crease and Enter to fold!",
  },
  {
    id: 2,
    slug: "origami-garden",
    name: "Origami Garden",
    mechanic: "Multi-crease folding & layer stacking",
    starsToUnlock: 6,
    paperColor: "#F7F1E5",
    inkColor: "#86EFAC",
    accentColor: "#16A34A",
    deskColor: "#4A3B32",
    pattern: "origami",
    description: "Textured washi origami paper with botanical ink motifs. Chain horizontal and vertical folds to climb across gaps.",
    tip: "Remember: whatever is on the TOP layer of a cell is what your explorer walks on.",
  },
  {
    id: 3,
    slug: "newspaper-city",
    name: "Newspaper City",
    mechanic: "Switches & locked paper doors",
    starsToUnlock: 12,
    paperColor: "#ECEAE2",
    inkColor: "#9CA3AF",
    accentColor: "#D97706",
    deskColor: "#3F352E",
    pattern: "newspaper",
    description: "Newsprint columns and city headlines. Fold your explorer onto switches to open locked doors across the page.",
    tip: "Step on a switch BEFORE folding it away—once activated, doors stay open!",
  },
  {
    id: 4,
    slug: "treasure-map",
    name: "Treasure Map",
    mechanic: "Perforated tear lines & keys",
    starsToUnlock: 18,
    paperColor: "#F3E4C6",
    inkColor: "#B45309",
    accentColor: "#B91C1C",
    deskColor: "#463125",
    pattern: "map",
    description: "Aged parchment sea charts with dotted compass lines, keys, and tearable seams.",
    tip: "Collect golden keys on the sheet to unlock sealed exit doors.",
  },
  {
    id: 5,
    slug: "blueprint",
    name: "Blueprint",
    mechanic: "Locked titanium paper & 45° diagonal creases",
    starsToUnlock: 24,
    paperColor: "#1D4ED8",
    inkColor: "#93C5FD",
    accentColor: "#38BDF8",
    deskColor: "#263042",
    pattern: "blueprint",
    description: "Architectural cyanotype drafting sheets with immovable locked regions and diagonal creases.",
    tip: "Locked cells cannot be on the moving side of a fold—fold the free side onto them instead!",
  },
  {
    id: 6,
    slug: "wrapping-paper",
    name: "Wrapping Paper",
    mechanic: "One-way directional colored paper",
    starsToUnlock: 30,
    paperColor: "#FDF2F8",
    inkColor: "#F472B6",
    accentColor: "#DB2777",
    deskColor: "#4E3442",
    pattern: "wrapping",
    description: "Festive patterned gift paper with directional arrows that only fold one way.",
    tip: "Watch the directional arrows on colored tiles—they restrict which side can fold over.",
  },
  {
    id: 7,
    slug: "comic-book",
    name: "Comic Book",
    mechanic: "Halftone panels & hazard avoidance",
    starsToUnlock: 36,
    paperColor: "#FEFCE8",
    inkColor: "#FACC15",
    accentColor: "#EF4444",
    deskColor: "#2E293A",
    pattern: "comic",
    description: "Bold comic-book halftone panels with ink gutters and dangerous hazard tiles to bury under clean paper.",
    tip: "Bury spikes and hazards beneath a clean folded layer to create a safe walkway.",
  },
  {
    id: 8,
    slug: "gold-foil",
    name: "Gold Foil",
    mechanic: "Master finale combining every fold rule",
    starsToUnlock: 42,
    paperColor: "#FEF3C7",
    inkColor: "#D97706",
    accentColor: "#F59E0B",
    deskColor: "#231B12",
    pattern: "gold",
    description: "Luxurious gilded stationery combining switches, locked titanium panels, spikes, keys, and multi-fold finales.",
    tip: "Plan your entire fold sequence from the exit backward before making your first crease.",
  },
] as const;

export const creaseLevelSchema = z.object({
  id: z.number().int().min(1),
  worldSlug: z.string(),
  worldLevelIndex: z.number().int().min(1).max(6),
  name: z.string(),
  grid: z.array(z.string().min(4)).min(3),
  foldLimit: z.number().int().min(1).max(8),
  par: z.number().int().min(1).max(6),
  allowDiagonal: z.boolean().optional(),
  tutorialTip: z.string().optional(),
  isFinale: z.boolean().optional(),
});

export type CreaseLevelDef = z.infer<typeof creaseLevelSchema>;

/**
 * Legend for compact deterministic level grids:
 * `.` = floor, ` ` = empty gap, `#` = wall, `^` = spike, `S` = start, `E` = exit,
 * `B` = switch, `D` = door, `K` = key, `L` = locked floor, `T` = tear line,
 * `>` = oneway_right, `<` = oneway_left, `*` = optional paper star, `!` = hazard
 */
const CHAR_MAP: Record<string, CellKind> = {
  ".": "floor",
  " ": "empty",
  "#": "wall",
  "^": "spike",
  S: "floor",
  E: "exit",
  B: "switch",
  D: "door",
  K: "key",
  L: "locked",
  T: "tear",
  ">": "oneway_right",
  "<": "oneway_left",
  "*": "star",
  "!": "hazard",
};

export function buildSheetFromLevel(level: CreaseLevelDef): SheetState {
  const height = level.grid.length;
  const width = level.grid[0].length;
  let player: GridPos = { x: 0, y: 0 };
  const layers: CellKind[][][] = [];

  for (let y = 0; y < height; y++) {
    const row: CellKind[][] = [];
    for (let x = 0; x < width; x++) {
      const ch = level.grid[y][x] ?? " ";
      if (ch === "S") player = { x, y };
      const kind = CHAR_MAP[ch] ?? "floor";
      row.push([kind]);
    }
    layers.push(row);
  }

  return {
    width,
    height,
    layers,
    player,
    foldsUsed: 0,
    foldLimit: level.foldLimit,
    switchesActivated: false,
    hasKey: false,
    starCollected: false,
    creases: [],
    tornLines: [],
  };
}

/**
 * Curated templates per world — 6 distinct handcrafted puzzles per world (48 total!).
 * Every single one is validated by `solveCreaseLevel` in our automated test suite.
 */
const WORLD_LEVEL_TEMPLATES: Record<
  CreaseWorldSlug,
  Array<{ name: string; grid: string[]; foldLimit: number; par: number; tip?: string; allowDiagonal?: boolean }>
> = {
  notebook: [
    {
      name: "First Fold",
      grid: [
        "......",
        "S.  *E",
        "......",
      ].map((r, i) => (i === 1 ? "S.  *E" : "..  ..")),
      foldLimit: 2,
      par: 1,
      tip: "Drag the edge across the gap (or click Fold Crease) so the two halves touch!",
    },
    {
      name: "Bridge Over Margin",
      grid: [
        "..  ..",
        "S.  .E",
        ".*  ..",
      ],
      foldLimit: 2,
      par: 1,
      tip: "Fold the right side over onto the left, then walk across to the exit flag.",
    },
    {
      name: "Bury the Spikes",
      grid: [
        "..^^..",
        "S.^^*E",
        "..^^..",
      ],
      foldLimit: 2,
      par: 1,
      tip: "Spikes hurt! Fold clean paper on top of the spikes to cover them safely.",
    },
    {
      name: "Up & Over",
      grid: [
        "....*E",
        "      ",
        "      ",
        "S.....",
      ],
      foldLimit: 2,
      par: 1,
      tip: "Try a horizontal fold to bring the top and bottom halves together!",
    },
    {
      name: "Margin Corner",
      grid: [
        "..  *E",
        "..  ..",
        "      ",
        "S.  ..",
      ],
      foldLimit: 3,
      par: 2,
      tip: "Combine one vertical fold and one horizontal fold to connect opposite corners.",
    },
    {
      name: "Notebook Finale",
      grid: [
        "S.^^..",
        "..^^..",
        "      ",
        "..^^*E",
      ],
      foldLimit: 3,
      par: 2,
      tip: "Fold horizontally and vertically to bury the spikes and bridge the chasm.",
    },
  ],
  "origami-garden": [
    {
      name: "Petal Step",
      grid: [
        "S.  ..",
        "..  ..",
        "      ",
        "..  *E",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Crane Wing",
      grid: [
        "..  *E",
        "S.  ..",
        "..  ..",
        "      ",
      ],
      foldLimit: 2,
      par: 1,
    },
    {
      name: "Bamboo Chasm",
      grid: [
        "S..   ..E",
        "...   .*.",
        "...   ...",
      ],
      foldLimit: 3,
      par: 1,
    },
    {
      name: "Lotus Fold",
      grid: [
        ".*  .E",
        "..  ..",
        "  ^^  ",
        "S.  ..",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Garden Pond",
      grid: [
        "S.    .E",
        "..    .*",
        ".. ^^ ..",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Origami Finale",
      grid: [
        "S.  ^^  .E",
        "..  ^^  .*",
        "..  ^^  ..",
      ],
      foldLimit: 3,
      par: 2,
    },
  ],
  "newspaper-city": [
    {
      name: "Front Page Switch",
      grid: [
        "S.B  D*E",
        "...  ...",
        "...  ...",
      ],
      foldLimit: 2,
      par: 1,
    },
    {
      name: "Headline Gate",
      grid: [
        "S..  D.E",
        ".B.  .*.",
        "...  ...",
      ],
      foldLimit: 2,
      par: 1,
    },
    {
      name: "Subway Fold",
      grid: [
        "D.E   ",
        ".*.   ",
        "      ",
        "S.B   ",
      ],
      foldLimit: 2,
      par: 1,
    },
    {
      name: "Classified Alley",
      grid: [
        "S.B ^^ D.E",
        "... ^^ .*.",
        "... ^^ ...",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Printing Press",
      grid: [
        "S..  ..B",
        "...  ...",
        "        ",
        "..*  D.E",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "City Edition Finale",
      grid: [
        "S.B  ^^  D*E",
        "...  ^^  ...",
        "...  ^^  ...",
      ],
      foldLimit: 3,
      par: 2,
    },
  ],
  "treasure-map": [
    {
      name: "X Marks the Fold",
      grid: [
        "S.K  D*E",
        "...  ...",
        "...  ...",
      ],
      foldLimit: 2,
      par: 1,
    },
    {
      name: "Perforated Strait",
      grid: [
        "S.T  .E",
        "..T  .*",
        "..T  ..",
      ],
      foldLimit: 2,
      par: 1,
    },
    {
      name: "Compass Rose",
      grid: [
        "..K  ..E",
        "S..  .*.",
        "...  ...",
      ],
      foldLimit: 2,
      par: 1,
    },
    {
      name: "Sunken Reef",
      grid: [
        "S.K ^^ D.E",
        "... ^^ .*.",
        "... ^^ ...",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Twin Islands",
      grid: [
        "S.K  ...",
        "...  ...",
        "        ",
        "..*  D.E",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Treasure Finale",
      grid: [
        "S.K  ^^  D*E",
        "...  ^^  ...",
        "...  ^^  ...",
      ],
      foldLimit: 3,
      par: 2,
    },
  ],
  blueprint: [
    {
      name: "Locked Anchor",
      grid: [
        "SL.  .*E",
        ".L.  ...",
        "...  ...",
      ],
      foldLimit: 2,
      par: 1,
      allowDiagonal: true,
    },
    {
      name: "Drafting Grid",
      grid: [
        "S..  .LE",
        "...  .*L",
        "...  ...",
      ],
      foldLimit: 2,
      par: 1,
      allowDiagonal: true,
    },
    {
      name: "Diagonal Seam",
      grid: [
        "S..  ",
        "...  ",
        "     ",
        "  .*E",
        "  ...",
      ],
      foldLimit: 3,
      par: 2,
      allowDiagonal: true,
    },
    {
      name: "Steel Strut",
      grid: [
        "SL. ^^ .*E",
        "... ^^ ...",
        "... ^^ ...",
      ],
      foldLimit: 3,
      par: 2,
      allowDiagonal: true,
    },
    {
      name: "Vault Schematic",
      grid: [
        "SLB  D*E",
        "...  ...",
        "...  ...",
      ],
      foldLimit: 2,
      par: 1,
      allowDiagonal: true,
    },
    {
      name: "Blueprint Finale",
      grid: [
        "SLK  ^^  D*E",
        "...  ^^  ...",
        "...  ^^  ...",
      ],
      foldLimit: 3,
      par: 2,
      allowDiagonal: true,
    },
  ],
  "wrapping-paper": [
    {
      name: "Ribbon Fold",
      grid: [
        "S>.  .*E",
        ">.   ...",
        "...  ...",
      ],
      foldLimit: 2,
      par: 1,
    },
    {
      name: "Gift Tag",
      grid: [
        "S..  .<E",
        "...  .*<",
        "...  ...",
      ],
      foldLimit: 2,
      par: 1,
    },
    {
      name: "Bow Knot",
      grid: [
        "S>.  ..",
        "...  ..",
        "       ",
        "..*  <E",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Confetti Gap",
      grid: [
        "S>. ^^ .*E",
        "... ^^ ...",
        "... ^^ ...",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Box Lid",
      grid: [
        "S>B  D*E",
        "...  ...",
        "...  ...",
      ],
      foldLimit: 2,
      par: 1,
    },
    {
      name: "Wrapping Finale",
      grid: [
        "S>K  ^^  D*E",
        "...  ^^  ...",
        "...  ^^  ...",
      ],
      foldLimit: 3,
      par: 2,
    },
  ],
  "comic-book": [
    {
      name: "Panel One",
      grid: [
        "S.  !!  *E",
        "..  !!  ..",
        "..  !!  ..",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Gutter Leap",
      grid: [
        "S..  !E",
        "...  *.",
        "...  ..",
      ],
      foldLimit: 2,
      par: 1,
    },
    {
      name: "Halftone Hero",
      grid: [
        "S.B !! D*E",
        "... !! ...",
        "... !! ...",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Action Splash",
      grid: [
        "S..  !!",
        "...  ..",
        "       ",
        "..*  .E",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Plot Twist",
      grid: [
        "S.K !! D*E",
        "... !! ...",
        "... !! ...",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Comic Finale",
      grid: [
        "SLK  !!  D*E",
        "...  !!  ...",
        "...  !!  ...",
      ],
      foldLimit: 3,
      par: 2,
    },
  ],
  "gold-foil": [
    {
      name: "Gilded Edge",
      grid: [
        "SL.  ^^  .*E",
        "...  ^^  ...",
        "...  ^^  ...",
      ],
      foldLimit: 3,
      par: 2,
      allowDiagonal: true,
    },
    {
      name: "Royal Seal",
      grid: [
        "S>B  !!  D*E",
        "...  !!  ...",
        "...  !!  ...",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Origami Crown",
      grid: [
        "S.K  ^^  D*E",
        "...  ^^  ...",
        "            ",
        "...  ..  ...",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Master Blueprint",
      grid: [
        "SLK  !!  D*E",
        "...  !!  ...",
        "...  !!  ...",
      ],
      foldLimit: 3,
      par: 2,
      allowDiagonal: true,
    },
    {
      name: "Foil Labyrinth",
      grid: [
        "S>B  ^^  D.E",
        "...  ^^  .*.",
        "...  ^^  ...",
      ],
      foldLimit: 3,
      par: 2,
    },
    {
      name: "Grand Crease Finale",
      grid: [
        "SLK  ^^  !!  D*E",
        "...  ^^  !!  ...",
        "...  ^^  !!  ...",
      ],
      foldLimit: 4,
      par: 2,
      allowDiagonal: true,
    },
  ],
};

export const CREASE_LEVELS: CreaseLevelDef[] = (() => {
  const all: CreaseLevelDef[] = [];
  let globalId = 1;
  for (const world of CREASE_WORLDS) {
    const templates = WORLD_LEVEL_TEMPLATES[world.slug];
    templates.forEach((tpl, idx) => {
      const parsed = creaseLevelSchema.parse({
        id: globalId++,
        worldSlug: world.slug,
        worldLevelIndex: idx + 1,
        name: tpl.name,
        grid: tpl.grid,
        foldLimit: tpl.foldLimit,
        par: tpl.par,
        allowDiagonal: tpl.allowDiagonal ?? false,
        tutorialTip: tpl.tip,
        isFinale: idx === 5,
      });
      all.push(parsed);
    });
  }
  return all;
})();

export function getCreaseLevel(id: number): CreaseLevelDef {
  return CREASE_LEVELS.find((l) => l.id === id) ?? CREASE_LEVELS[0];
}

export function getCreaseWorld(slug: string): CreaseWorldDef {
  return CREASE_WORLDS.find((w) => w.slug === slug) ?? CREASE_WORLDS[0];
}

/**
 * Deterministic Daily Crease generator seeded from YYYY-MM-DD (UTC).
 * Always verified solvable by `solveCreaseLevel`.
 */
export function generateDailyCrease(dateStr: string): {
  dayNumber: number;
  level: CreaseLevelDef;
} {
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const dayNumber = Math.max(1, Math.abs(hash % 900) + 100);

  for (let attempt = 0; attempt < 12; attempt++) {
    const rng = mulberry32((hash >>> 0) + attempt * 997);
    const hasSpikes = rng() > 0.35;
    const hasSwitch = rng() > 0.45;
    const mid = hasSpikes ? "^^" : "  ";
    const leftTop = hasSwitch ? "S.B" : "S..";
    const rightTop = hasSwitch ? "D*E" : ".*E";
    const world = CREASE_WORLDS[Math.floor(rng() * CREASE_WORLDS.length)];

    const candidate: CreaseLevelDef = {
      id: 1000 + dayNumber,
      worldSlug: world.slug,
      worldLevelIndex: 1,
      name: `Daily Crease #${dayNumber}`,
      grid: [
        `${leftTop} ${mid} ${rightTop}`,
        `... ${mid} ...`,
        `... ${mid} ...`,
      ],
      foldLimit: 3,
      par: 2,
    };
    const solved = solveCreaseLevel(buildSheetFromLevel(candidate), false, 3);
    if (solved.solvable) {
      candidate.par = Math.max(1, solved.minFolds);
      candidate.foldLimit = Math.max(candidate.par + 1, 2);
      return { dayNumber, level: candidate };
    }
  }

  return { dayNumber, level: CREASE_LEVELS[0] };
}

export function generateEndlessCrease(streak: number): CreaseLevelDef {
  const { level } = generateDailyCrease(`endless-${streak + 1}`);
  return {
    ...level,
    id: 2000 + streak,
    name: `Endless Sheet #${streak + 1}`,
    foldLimit: Math.max(level.par, level.foldLimit - (streak > 4 ? 1 : 0)),
  };
}
