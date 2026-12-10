/**
 * Deterministic 32-bit PRNG (Mulberry32) shared by client and server.
 * Never use Math.random() inside level generation, hazard timing, or simulation.
 */
export interface SeededRng {
  /** Uniform float in [0, 1). */
  next: () => number;
  /** Integer in [min, max] inclusive. */
  int: (min: number, max: number) => number;
  /** Uniform float in [min, max). */
  range: (min: number, max: number) => number;
  /** Pick a random item from a non-empty array. */
  pick: <T>(arr: readonly T[]) => T;
  /** Fisher-Yates in-place shuffle. */
  shuffle: <T>(arr: T[]) => T[];
}

export function createMulberry32(seed: number): SeededRng {
  let a = (seed >>> 0) || 1;

  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int(min: number, max: number): number {
      return min + Math.floor(next() * (max - min + 1));
    },
    range(min: number, max: number): number {
      return min + next() * (max - min);
    },
    pick<T>(arr: readonly T[]): T {
      return arr[Math.floor(next() * arr.length)]!;
    },
    shuffle<T>(arr: T[]): T[] {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = arr[i]!;
        arr[i] = arr[j]!;
        arr[j] = tmp;
      }
      return arr;
    },
  };
}

/** Deterministic string -> uint32 FNV-1a hash (used for Daily UTC date seeds). */
export function hashStringToSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

/** Returns today's UTC date string (YYYY-MM-DD) and its deterministic numeric seed. */
export function getDailySeedInfo(date: Date = new Date()): {
  dateKey: string;
  seed: number;
} {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const dateKey = `${y}-${m}-${d}`;
  return {
    dateKey,
    seed: hashStringToSeed(`halfsight-daily-${dateKey}`),
  };
}
