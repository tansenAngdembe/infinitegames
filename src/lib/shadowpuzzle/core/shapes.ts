/**
 * Procedural primitive catalog for every puzzle object.
 * The SAME primitives render the 3D meshes and drive the analytic shadow ray tests,
 * so the visible shadow and the walkable collision always agree.
 */
import type { ObjectKind, Primitive, Vec3 } from "./types";

const R = (deg: number) => (deg * Math.PI) / 180;

function box(pos: Vec3, size: Vec3, material: Primitive["material"], rot: Vec3 = [0, 0, 0], castShadow = true): Primitive {
  return { kind: "box", pos, rot, size, material, castShadow };
}
function sphere(pos: Vec3, size: Vec3, material: Primitive["material"], rot: Vec3 = [0, 0, 0], castShadow = true): Primitive {
  return { kind: "sphere", pos, rot, size, material, castShadow };
}
function cyl(pos: Vec3, size: Vec3, material: Primitive["material"], rot: Vec3 = [0, 0, 0], castShadow = true): Primitive {
  return { kind: "cylinder", pos, rot, size, material, castShadow };
}

function buildCatalog(): Record<ObjectKind, Primitive[]> {
  const plank = (len: number, thick: number, depth: number, mat: Primitive["material"]): Primitive[] => [
    box([0, 0, 0], [len, thick, depth], mat),
    box([-len / 2 + 0.25, 0, 0], [0.07, thick + 0.02, depth + 0.02], "woodDark", [0, 0, 0], false),
    box([len / 2 - 0.25, 0, 0], [0.07, thick + 0.02, depth + 0.02], "woodDark", [0, 0, 0], false),
    sphere([-len / 2 + 0.25, thick / 2 + 0.01, 0.18], [0.06, 0.04, 0.06], "iron", [0, 0, 0], false),
    sphere([len / 2 - 0.25, thick / 2 + 0.01, -0.18], [0.06, 0.04, 0.06], "iron", [0, 0, 0], false),
  ];

  const books: Primitive[] = [
    box([0, -0.32, 0], [1.6, 0.3, 1.1], "bookRed"),
    box([0.04, -0.02, 0], [1.45, 0.3, 1.0], "bookBlue", [0, R(8), 0]),
    box([-0.03, 0.27, 0], [1.5, 0.28, 1.04], "bookGreen", [0, R(-6), 0]),
    box([0.06, -0.32, 0.02], [1.5, 0.22, 1.05], "paper", [0, 0, 0], false),
    box([0.07, -0.02, 0.02], [1.36, 0.22, 0.95], "paper", [0, R(8), 0], false),
  ];

  const bookRowBooks: Primitive[] = [];
  const bookMats: Primitive["material"][] = ["bookRed", "bookBlue", "bookGreen", "bookPurple", "bookRed", "bookBlue"];
  const heights = [0.95, 0.7, 1.05, 0.8, 0.6, 0.9];
  let bx = -1.2;
  for (let i = 0; i < 6; i++) {
    const h = heights[i];
    bookRowBooks.push(box([bx, 0.07 + h / 2, 0], [0.34, h, 0.5], bookMats[i]));
    bx += 0.46;
  }

  return {
    plank: plank(3.0, 0.28, 0.7, "wood"),
    board: plank(2.1, 0.26, 0.6, "woodLight"),
    beam: plank(3.6, 0.36, 0.55, "woodDark"),

    chair: [
      box([0, 0, 0], [1.2, 0.14, 1.1], "wood"),
      box([0, 0.11, 0.02], [1.05, 0.1, 0.95], "fabric"),
      cyl([0.48, -0.52, 0.42], [0.13, 0.95, 0.13], "woodDark"),
      cyl([-0.48, -0.52, 0.42], [0.13, 0.95, 0.13], "woodDark"),
      cyl([0.48, -0.52, -0.42], [0.13, 0.95, 0.13], "woodDark"),
      cyl([-0.48, -0.52, -0.42], [0.13, 0.95, 0.13], "woodDark"),
      box([0.48, 0.66, -0.47], [0.13, 1.25, 0.13], "wood"),
      box([-0.48, 0.66, -0.47], [0.13, 1.25, 0.13], "wood"),
      box([0, 1.2, -0.47], [1.1, 0.2, 0.12], "wood"),
      box([0.18, 0.62, -0.47], [0.1, 0.85, 0.06], "woodLight"),
      box([-0.18, 0.62, -0.47], [0.1, 0.85, 0.06], "woodLight"),
    ],

    teapot: [
      sphere([0, 0, 0], [1.5, 1.15, 1.5], "ceramicTeal"),
      cyl([0, 0.58, 0], [0.72, 0.14, 0.72], "ceramicTeal"),
      sphere([0, 0.75, 0], [0.24, 0.24, 0.24], "gold"),
      cyl([0.9, 0.16, 0], [0.2, 0.9, 0.2], "ceramicTeal", [0, 0, R(-55)]),
      box([-0.93, 0.02, 0], [0.13, 0.6, 0.18], "ceramicTeal"),
      box([-0.8, 0.29, 0], [0.32, 0.12, 0.18], "ceramicTeal"),
      box([-0.8, -0.25, 0], [0.32, 0.12, 0.18], "ceramicTeal"),
      cyl([0, -0.55, 0], [0.9, 0.1, 0.9], "ceramicTeal"),
      cyl([0, 0.02, 0], [1.53, 0.06, 1.53], "gold", [0, 0, 0], false),
      cyl([0, 0.66, 0], [0.75, 0.04, 0.75], "gold", [0, 0, 0], false),
    ],

    cube: [
      box([0, 0, 0], [1.3, 1.3, 1.3], "glossBlue"),
      box([0, 0, 0], [1.34, 0.08, 1.34], "glowCyan", [0, 0, 0], false),
    ],

    table: [
      box([0, 0.5, 0], [2.6, 0.16, 1.2], "wood"),
      box([1.15, -0.08, 0.48], [0.14, 1.0, 0.14], "woodDark"),
      box([-1.15, -0.08, 0.48], [0.14, 1.0, 0.14], "woodDark"),
      box([1.15, -0.08, -0.48], [0.14, 1.0, 0.14], "woodDark"),
      box([-1.15, -0.08, -0.48], [0.14, 1.0, 0.14], "woodDark"),
      box([0, 0.36, 0.55], [2.3, 0.12, 0.05], "woodDark", [0, 0, 0], false),
    ],

    books,

    slab: [
      box([0, 0, 0], [2.8, 0.4, 0.9], "stone"),
      box([0, 0, 0.46], [2.4, 0.12, 0.04], "stoneDark", [0, 0, 0], false),
    ],

    pillar: [
      cyl([0, 0, 0], [0.75, 3.0, 0.75], "marble"),
      box([0, 1.6, 0], [1.1, 0.28, 1.1], "stone"),
      box([0, -1.6, 0], [1.1, 0.28, 1.1], "stone"),
      cyl([0, 1.42, 0], [0.86, 0.08, 0.86], "gold", [0, 0, 0], false),
    ],

    statue: [
      box([0, -0.95, 0], [1.1, 0.5, 1.0], "stone"),
      sphere([0, -0.1, 0], [1.05, 1.15, 0.62], "marble"),
      sphere([0, 0.74, 0], [0.55, 0.62, 0.55], "marble"),
      box([0.62, -0.05, 0], [0.24, 0.85, 0.24], "marble", [0, 0, R(18)]),
      box([-0.62, -0.05, 0], [0.24, 0.85, 0.24], "marble", [0, 0, R(-18)]),
      cyl([0, 1.02, 0], [0.5, 0.06, 0.5], "gold", [R(90), 0, 0], false),
    ],

    obelisk: [
      box([0, 0, 0], [0.7, 2.6, 0.7], "stoneDark"),
      box([0, 1.42, 0], [0.5, 0.5, 0.5], "gold", [0, R(45), R(45)]),
      box([0, -1.38, 0], [1.0, 0.24, 1.0], "stone"),
    ],

    log: [
      cyl([0, 0, 0], [0.62, 3.2, 0.62], "bark", [0, 0, R(90)]),
      cyl([1.61, 0, 0], [0.5, 0.04, 0.5], "woodLight", [0, 0, R(90)], false),
      cyl([-1.61, 0, 0], [0.5, 0.04, 0.5], "woodLight", [0, 0, R(90)], false),
      cyl([0.55, 0.42, 0], [0.16, 0.7, 0.16], "bark", [0, 0, R(-35)]),
      sphere([0.75, 0.75, 0], [0.32, 0.18, 0.32], "moss", [0, 0, 0], false),
    ],

    mushroom: [
      cyl([0, -0.35, 0], [0.38, 1.0, 0.38], "mushroomStem"),
      sphere([0, 0.28, 0], [1.7, 0.6, 1.7], "mushroomRed"),
      sphere([0.35, 0.52, 0.3], [0.2, 0.08, 0.2], "spotWhite", [0, 0, 0], false),
      sphere([-0.4, 0.5, -0.1], [0.24, 0.08, 0.24], "spotWhite", [0, 0, 0], false),
      sphere([0, 0.56, -0.35], [0.18, 0.07, 0.18], "spotWhite", [0, 0, 0], false),
    ],

    branch: [
      cyl([-0.6, 0, 0], [0.24, 1.8, 0.24], "bark", [0, 0, R(90)]),
      cyl([0.75, 0.38, 0], [0.2, 1.3, 0.2], "bark", [0, 0, R(55)]),
      sphere([1.25, 0.75, 0], [0.5, 0.36, 0.4], "moss"),
      sphere([-1.4, 0.12, 0], [0.42, 0.3, 0.36], "moss"),
    ],

    stump: [
      cyl([0, 0, 0], [1.1, 0.85, 1.1], "bark"),
      cyl([0, 0.43, 0], [0.98, 0.03, 0.98], "woodLight", [0, 0, 0], false),
      sphere([0.4, 0.45, 0.2], [0.3, 0.12, 0.3], "moss", [0, 0, 0], false),
    ],

    shield: [
      box([0, 0.2, 0], [1.3, 1.1, 0.14], "shieldRed"),
      box([0, -0.42, 0], [0.92, 0.92, 0.14], "shieldRed", [0, 0, R(45)]),
      box([0, 0.2, 0.08], [0.18, 1.0, 0.04], "gold", [0, 0, 0], false),
      box([0, 0.35, 0.08], [1.1, 0.16, 0.04], "gold", [0, 0, 0], false),
      sphere([0, 0.35, 0.1], [0.22, 0.22, 0.12], "gold", [0, 0, 0], false),
    ],

    sword: [
      box([0, 0.35, 0], [0.2, 2.7, 0.06], "steel"),
      box([0, -1.08, 0], [0.95, 0.15, 0.15], "gold"),
      cyl([0, -1.42, 0], [0.13, 0.55, 0.13], "leather"),
      sphere([0, -1.75, 0], [0.22, 0.22, 0.22], "gold"),
      box([0, 0.35, 0.035], [0.05, 2.4, 0.01], "glowCyan", [0, 0, 0], false),
    ],

    bench: [
      box([0, 0.3, 0], [3.0, 0.2, 0.8], "wood"),
      box([1.2, -0.15, 0], [0.18, 0.7, 0.7], "woodDark"),
      box([-1.2, -0.15, 0], [0.18, 0.7, 0.7], "woodDark"),
      box([0, -0.2, 0], [2.4, 0.1, 0.1], "woodDark", [0, 0, 0], false),
    ],

    chandelier: [
      cyl([0, 0, 0], [2.3, 0.14, 2.3], "iron"),
      cyl([0.85, 0.27, 0], [0.13, 0.42, 0.13], "candleWax"),
      cyl([-0.85, 0.27, 0], [0.13, 0.42, 0.13], "candleWax"),
      cyl([0, 0.27, 0.85], [0.13, 0.42, 0.13], "candleWax"),
      cyl([0, 0.27, -0.85], [0.13, 0.42, 0.13], "candleWax"),
      sphere([0.85, 0.56, 0], [0.12, 0.2, 0.12], "flame", [0, 0, 0], false),
      sphere([-0.85, 0.56, 0], [0.12, 0.2, 0.12], "flame", [0, 0, 0], false),
      sphere([0, 0.56, 0.85], [0.12, 0.2, 0.12], "flame", [0, 0, 0], false),
      sphere([0, 0.56, -0.85], [0.12, 0.2, 0.12], "flame", [0, 0, 0], false),
      cyl([0, 0, 0], [0.4, 0.3, 0.4], "brass"),
    ],

    bookRow: [box([0, 0, 0], [3.0, 0.14, 0.62], "woodDark"), ...bookRowBooks],

    ladder: [
      box([0.48, 0, 0], [0.13, 3.0, 0.13], "wood"),
      box([-0.48, 0, 0], [0.13, 3.0, 0.13], "wood"),
      box([0, -1.2, 0], [0.96, 0.11, 0.11], "woodLight"),
      box([0, -0.6, 0], [0.96, 0.11, 0.11], "woodLight"),
      box([0, 0, 0], [0.96, 0.11, 0.11], "woodLight"),
      box([0, 0.6, 0], [0.96, 0.11, 0.11], "woodLight"),
      box([0, 1.2, 0], [0.96, 0.11, 0.11], "woodLight"),
    ],

    globe: [
      sphere([0, 0.25, 0], [1.25, 1.25, 1.25], "glossBlue"),
      cyl([0, -0.62, 0], [0.14, 0.6, 0.14], "brass"),
      cyl([0, -0.95, 0], [0.8, 0.1, 0.8], "brass"),
      cyl([0, 0.25, 0], [1.42, 0.05, 1.42], "brass", [R(90), 0, 0], false),
    ],

    openBook: [
      box([-0.5, 0, 0], [1.05, 0.1, 1.3], "bookPurple", [0, 0, R(14)]),
      box([0.5, 0, 0], [1.05, 0.1, 1.3], "bookPurple", [0, 0, R(-14)]),
      box([-0.5, 0.07, 0], [0.98, 0.06, 1.22], "paper", [0, 0, R(14)], false),
      box([0.5, 0.07, 0], [0.98, 0.06, 1.22], "paper", [0, 0, R(-14)], false),
    ],
  };
}

export const OBJECT_CATALOG: Record<ObjectKind, Primitive[]> = buildCatalog();

export function getObjectPrimitives(kind: ObjectKind): Primitive[] {
  return OBJECT_CATALOG[kind];
}

/** Conservative bounding radius of an object's shadow-casting primitives (local space, unscaled). */
export function getObjectLocalRadius(kind: ObjectKind): number {
  let r = 0;
  for (const p of OBJECT_CATALOG[kind]) {
    if (p.castShadow === false) continue;
    const half = Math.hypot(p.size[0], p.size[1], p.size[2]) / 2;
    r = Math.max(r, Math.hypot(p.pos[0], p.pos[1], p.pos[2]) + half);
  }
  return r;
}
