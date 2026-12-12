import { Howl } from "howler";
import type { GameSlug } from "@/types/game";
import type { AudioGroup, MusicTrackId, SoundId } from "./AudioEvents";
import {
  getSoundsForGroup,
  MUSIC_REGISTRY,
  SOUND_REGISTRY,
} from "./SoundRegistry";

/**
 * Manages Howl instance lifecycle: preloads essential game sounds immediately,
 * lazy-loads secondary sounds and music on demand, and unloads cleanly on exit
 * to prevent memory leaks.
 */
export class AudioPreloader {
  private sfxHowls = new Map<SoundId, Howl>();
  private musicHowls = new Map<MusicTrackId, Howl>();
  private idleHandles = new Map<AudioGroup, number>();

  getOrCreateSfx(id: SoundId): Howl {
    const existing = this.sfxHowls.get(id);
    if (existing) return existing;

    const spec = SOUND_REGISTRY[id];
    const howl = new Howl({
      src: spec.src,
      volume: spec.volume,
      preload: true,
      pool: Math.max(2, spec.maxConcurrent + 1),
    });

    this.sfxHowls.set(id, howl);
    return howl;
  }

  getOrCreateMusic(trackId: MusicTrackId): Howl {
    const existing = this.musicHowls.get(trackId);
    if (existing) return existing;

    const spec = MUSIC_REGISTRY[trackId];
    const howl = new Howl({
      src: spec.src,
      loop: true,
      volume: 0,
      preload: true,
      // Use Web Audio API when possible for gapless looping; falls back automatically
      html5: false,
    });

    this.musicHowls.set(trackId, howl);
    return howl;
  }

  preloadGroup(group: AudioGroup): void {
    if (typeof window === "undefined") return;
    const specs = getSoundsForGroup(group);

    // 1. Immediately preload essential gameplay sounds
    for (const spec of specs) {
      if (spec.preload === "essential") {
        this.getOrCreateSfx(spec.id);
      }
    }

    // 2. Lazy-load secondary sounds (e.g., victory/gameOver/bonus) during idle time
    const lazySpecs = specs.filter((s) => s.preload === "lazy");
    if (lazySpecs.length > 0) {
      const existingHandle = this.idleHandles.get(group);
      if (existingHandle !== undefined) {
        window.clearTimeout(existingHandle);
      }
      const handle = window.setTimeout(() => {
        this.idleHandles.delete(group);
        for (const spec of lazySpecs) {
          this.getOrCreateSfx(spec.id);
        }
      }, 900);
      this.idleHandles.set(group, handle);
    }
  }

  unloadGroup(group: GameSlug): void {
    const idleHandle = this.idleHandles.get(group);
    if (idleHandle !== undefined) {
      window.clearTimeout(idleHandle);
      this.idleHandles.delete(group);
    }

    for (const [id, howl] of this.sfxHowls.entries()) {
      if (SOUND_REGISTRY[id].group === group) {
        howl.stop();
        howl.unload();
        this.sfxHowls.delete(id);
      }
    }

    const musicHowl = this.musicHowls.get(group);
    if (musicHowl) {
      musicHowl.stop();
      musicHowl.unload();
      this.musicHowls.delete(group);
    }
  }

  getLoadedMusic(trackId: MusicTrackId): Howl | undefined {
    return this.musicHowls.get(trackId);
  }

  stopAllSfx(): void {
    for (const howl of this.sfxHowls.values()) {
      howl.stop();
    }
  }

  disposeAll(): void {
    for (const handle of this.idleHandles.values()) {
      window.clearTimeout(handle);
    }
    this.idleHandles.clear();
    for (const howl of this.sfxHowls.values()) {
      howl.stop();
      howl.unload();
    }
    this.sfxHowls.clear();
    for (const howl of this.musicHowls.values()) {
      howl.stop();
      howl.unload();
    }
    this.musicHowls.clear();
  }
}
