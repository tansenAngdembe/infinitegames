/**
 * Deterministic seeded PRNG (Mulberry32) and string/date hashing helpers.
 * Math.random() is NEVER used anywhere in the Echo Heist simulation or generator.
 */
export class SeededPRNG {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
    if (this.state === 0) {
      this.state = 0x6d2b79f5;
    }
  }

  /** Returns a deterministic float in [0, 1) */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns an integer in [min, max] inclusive */
  int(min: number, max: number): number {
    if (max <= min) return min;
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Picks one item deterministically */
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  /** Fisher-Yates shuffle in place */
  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }
    return items;
  }

  /** Fork an independent child PRNG from a salt */
  fork(salt: number): SeededPRNG {
    return new SeededPRNG((this.state ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0);
  }
}

/** FNV-1a 32-bit hash for strings (dates, mode labels, etc.) */
export function hashStringToSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Local calendar date key YYYY-MM-DD (computed locally with no backend) */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Deterministic daily vault seed identical for all players on the same date */
export function getDailyVaultSeed(dateKey: string = getLocalDateKey()): number {
  return hashStringToSeed(`ECHO_HEIST_DAILY_V1:${dateKey}`);
}
