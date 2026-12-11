/**
 * Deterministic Mulberry32 PRNG & UTC Daily Orbit seed helper for Hollow Orbit.
 * Zero Math.random() calls inside simulation or level generation.
 */
export interface SeededPrng {
  next: () => number;
  range: (min: number, max: number) => number;
  int: (min: number, max: number) => number;
  pick: <T>(arr: readonly T[]) => T;
}

export function createPrng(seed: number): SeededPrng {
  let a = (seed >>> 0) || 1;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min, max) => min + next() * (max - min),
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: <T,>(arr: readonly T[]) => arr[Math.floor(next() * arr.length)]!,
  };
}

export function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

export function getDailyOrbitInfo(date: Date = new Date()): {
  dateKey: string;
  seed: number;
} {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const dateKey = `${y}-${m}-${d}`;
  return {
    dateKey,
    seed: hashSeed(`hollow-orbit-daily-${dateKey}`),
  };
}
