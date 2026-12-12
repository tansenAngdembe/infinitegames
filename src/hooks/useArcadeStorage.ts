"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { ArcadeStorageState, GameSlug } from "@/types/game";

const STORAGE_KEY = "playgrid_arcade_state_v1";
const SYNC_EVENT = "playgrid-arcade-storage-updated";

const EMPTY_STATE: ArcadeStorageState = {
  favorites: [],
  recentlyPlayed: [],
  bestScores: {},
};

let cachedRaw: string | null = null;
let cachedSnapshot: ArcadeStorageState = EMPTY_STATE;

function readStorageSnapshot(): ArcadeStorageState {
  if (typeof window === "undefined") return EMPTY_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedSnapshot;
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = EMPTY_STATE;
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw) as Partial<ArcadeStorageState>;
    cachedSnapshot = {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      recentlyPlayed: Array.isArray(parsed.recentlyPlayed)
        ? parsed.recentlyPlayed
        : [],
      bestScores:
        parsed.bestScores && typeof parsed.bestScores === "object"
          ? parsed.bestScores
          : {},
    };
    return cachedSnapshot;
  } catch {
    return EMPTY_STATE;
  }
}

function getServerSnapshot(): ArcadeStorageState {
  return EMPTY_STATE;
}

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SYNC_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(SYNC_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function subscribeHydration(): () => void {
  return () => {};
}

function writeStorage(next: ArcadeStorageState): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedSnapshot = next;
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    // Ignore quota / private mode failures cleanly
  }
}

export function recordGamePlayed(slug: GameSlug): void {
  const current = readStorageSnapshot();
  const existing = current.recentlyPlayed.find((item) => item.slug === slug);
  const filtered = current.recentlyPlayed.filter((item) => item.slug !== slug);
  const nextEntry = {
    slug,
    playedAt: Date.now(),
    playCount: (existing?.playCount ?? 0) + 1,
  };
  writeStorage({
    ...current,
    recentlyPlayed: [nextEntry, ...filtered].slice(0, 10),
  });
}

export function recordBestScore(
  slug: GameSlug,
  score: number,
  options?: { lowerIsBetter?: boolean }
): boolean {
  if (!Number.isFinite(score) || score <= 0) return false;
  const current = readStorageSnapshot();
  const prev = current.bestScores[slug];
  const isNewBest =
    prev === undefined
      ? true
      : options?.lowerIsBetter
      ? score < prev
      : score > prev;

  if (!isNewBest) return false;

  writeStorage({
    ...current,
    bestScores: {
      ...current.bestScores,
      [slug]: score,
    },
  });
  return true;
}

export function toggleFavoriteGame(slug: GameSlug): boolean {
  const current = readStorageSnapshot();
  const exists = current.favorites.includes(slug);
  const favorites = exists
    ? current.favorites.filter((id) => id !== slug)
    : [slug, ...current.favorites];

  writeStorage({
    ...current,
    favorites,
  });
  return !exists;
}

export function clearRecentlyPlayed(): void {
  const current = readStorageSnapshot();
  writeStorage({
    ...current,
    recentlyPlayed: [],
  });
}

export function useArcadeStorage() {
  const state = useSyncExternalStore(
    subscribeStorage,
    readStorageSnapshot,
    getServerSnapshot
  );

  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );

  const isFavorite = useCallback(
    (slug: GameSlug) => state.favorites.includes(slug),
    [state.favorites]
  );

  const getBestScore = useCallback(
    (slug: GameSlug) => state.bestScores[slug],
    [state.bestScores]
  );

  return {
    state,
    hydrated,
    isFavorite,
    getBestScore,
    toggleFavorite: toggleFavoriteGame,
    recordPlayed: recordGamePlayed,
    recordBestScore,
    clearHistory: clearRecentlyPlayed,
  };
}
