import { Howler } from "howler";
import type { GameSlug } from "@/types/game";
import type {
  MusicTrackId,
  PlaySoundOptions,
  SoundId,
} from "./AudioEvents";
import { AudioPreloader } from "./AudioPreloader";
import {
  getEffectiveMusicVolume,
  getEffectiveSfxVolume,
  readAudioSettings,
  subscribeAudioSettings,
} from "./AudioSettings";
import { MUSIC_REGISTRY, SOUND_REGISTRY } from "./SoundRegistry";

const FADE_IN_MS = 650;
const FADE_OUT_MS = 380;

/**
 * Centralized Howler.js + Web Audio API game audio manager.
 * - Handles browser autoplay unlocking on first pointer/key gesture
 * - Enforces per-event rate-limiting and concurrency caps
 * - Guarantees single-track smoothly fading background music with zero overlap
 * - Pauses/resumes gracefully on tab visibility changes and mobile interruptions
 */
class AudioManagerImpl {
  private preloader = new AudioPreloader();
  private initialized = false;
  private unlocked = false;

  private activeGame: GameSlug | null = null;
  private activeMusicTrack: MusicTrackId | null = null;
  private activeMusicSoundId: number | null = null;
  private pendingMusicTrack: MusicTrackId | null = null;
  private pausedByVisibility = false;

  private lastPlayedAt = new Map<SoundId, number>();
  private activeVoices = new Map<SoundId, Set<number>>();
  private disposeTimers = new Map<GameSlug, number>();
  private musicStopTimers = new Map<MusicTrackId, number>();

  init(): void {
    if (typeof window === "undefined" || this.initialized) return;
    this.initialized = true;

    // Configure Howler global defaults
    Howler.autoUnlock = true;
    Howler.autoSuspend = false;

    // Unlock Web Audio context on first user interaction (desktop & mobile)
    const onFirstGesture = () => {
      this.unlockAudioContext();
    };
    window.addEventListener("pointerdown", onFirstGesture, { passive: true });
    window.addEventListener("touchstart", onFirstGesture, { passive: true });
    window.addEventListener("keydown", onFirstGesture, { passive: true });

    // Pause/resume music cleanly when browser tab hides or returns
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.handleVisibilityHidden();
      } else {
        this.handleVisibilityVisible();
      }
    });

    // React immediately to settings changes across panels & browser tabs
    subscribeAudioSettings(() => {
      this.syncWithSettings();
    });
  }

  unlockAudioContext(): void {
    if (typeof window === "undefined") return;
    const ctx = Howler.ctx;
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {
        // Will retry on next user gesture
      });
    }
    this.unlocked = true;

    // Start deferred background music if a game requested it before first click
    if (this.pendingMusicTrack && this.pendingMusicTrack === this.activeGame) {
      const track = this.pendingMusicTrack;
      this.pendingMusicTrack = null;
      this.startMusicInternal(track);
    }
  }

  enterGame(game: GameSlug): void {
    this.init();

    // Cancel any scheduled cleanup for this game if user quickly returned
    const existingTimer = this.disposeTimers.get(game);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      this.disposeTimers.delete(game);
    }

    // Stop any previous game's music immediately so tracks never overlap
    if (this.activeMusicTrack && this.activeMusicTrack !== game) {
      this.stopMusic(true);
    }

    this.activeGame = game;
    this.preloader.preloadGroup(game);
    this.requestMusic(game);
  }

  leaveGame(game: GameSlug): void {
    if (this.activeGame === game) {
      this.activeGame = null;
    }
    if (this.pendingMusicTrack === game) {
      this.pendingMusicTrack = null;
    }
    if (this.activeMusicTrack === game) {
      this.stopMusic(false);
    }

    // Schedule clean Howl unloading after fade-out completes to prevent memory leaks
    const timer = window.setTimeout(() => {
      this.disposeTimers.delete(game);
      if (this.activeGame !== game) {
        this.preloader.unloadGroup(game);
      }
    }, FADE_OUT_MS + 180);
    this.disposeTimers.set(game, timer);
  }

  play(id: SoundId, options?: PlaySoundOptions): number | null {
    if (typeof window === "undefined") return null;
    this.init();
    this.unlockAudioContext();

    const spec = SOUND_REGISTRY[id];
    if (!spec) return null;

    const settings = readAudioSettings();
    const channelVol = getEffectiveSfxVolume(settings, spec.group);
    if (channelVol <= 0) return null;

    const now = performance.now();
    const last = this.lastPlayedAt.get(id) ?? 0;
    if (!options?.force && now - last < spec.cooldownMs) {
      return null;
    }

    const voices = this.activeVoices.get(id) ?? new Set<number>();
    if (voices.size >= spec.maxConcurrent) {
      // Drop or replace oldest voice to prevent harsh stacking
      if (!options?.force) {
        return null;
      }
    }

    this.lastPlayedAt.set(id, now);
    const howl = this.preloader.getOrCreateSfx(id);

    const finalVolume = Math.max(
      0,
      Math.min(1, spec.volume * channelVol * (options?.volume ?? 1))
    );

    const soundInstanceId = howl.play();
    howl.volume(finalVolume, soundInstanceId);

    let rate = options?.rate ?? 1;
    if (spec.pitchJitter && options?.rate === undefined) {
      const delta = (Math.random() * 2 - 1) * spec.pitchJitter;
      rate = 1 + delta;
    }
    if (rate !== 1) {
      howl.rate(Math.max(0.5, Math.min(2.0, rate)), soundInstanceId);
    }

    voices.add(soundInstanceId);
    this.activeVoices.set(id, voices);

    const cleanup = () => {
      const set = this.activeVoices.get(id);
      if (set) {
        set.delete(soundInstanceId);
      }
    };
    howl.once("end", cleanup, soundInstanceId);
    howl.once("stop", cleanup, soundInstanceId);

    return soundInstanceId;
  }

  requestMusic(trackId: MusicTrackId): void {
    if (typeof window === "undefined") return;
    this.init();

    const settings = readAudioSettings();
    const targetVol = getEffectiveMusicVolume(settings, trackId);
    if (targetVol <= 0) {
      this.pendingMusicTrack = null;
      if (this.activeMusicTrack === trackId) {
        this.stopMusic(false);
      }
      return;
    }

    // If browser has not yet received a user gesture, defer safely until unlock
    const ctx = Howler.ctx;
    const ctxRunning = ctx ? ctx.state === "running" : this.unlocked;
    if (!this.unlocked && !ctxRunning) {
      this.pendingMusicTrack = trackId;
      return;
    }

    this.startMusicInternal(trackId);
  }

  private startMusicInternal(trackId: MusicTrackId): void {
    const settings = readAudioSettings();
    const channelVol = getEffectiveMusicVolume(settings, trackId);
    if (channelVol <= 0) return;

    const spec = MUSIC_REGISTRY[trackId];
    const targetVol = Math.max(0, Math.min(1, spec.volume * channelVol));

    // Cancel any pending stop timer on this track
    const pendingStop = this.musicStopTimers.get(trackId);
    if (pendingStop !== undefined) {
      window.clearTimeout(pendingStop);
      this.musicStopTimers.delete(trackId);
    }

    // Already playing this track: smoothly adjust to target volume
    if (this.activeMusicTrack === trackId && this.activeMusicSoundId !== null) {
      const currentHowl = this.preloader.getLoadedMusic(trackId);
      if (currentHowl) {
        if (!currentHowl.playing(this.activeMusicSoundId)) {
          currentHowl.play(this.activeMusicSoundId);
        }
        currentHowl.fade(
          currentHowl.volume(this.activeMusicSoundId) as number,
          targetVol,
          300,
          this.activeMusicSoundId
        );
        return;
      }
    }

    // Fade out any other track first
    if (this.activeMusicTrack && this.activeMusicTrack !== trackId) {
      this.stopMusic(true);
    }

    const howl = this.preloader.getOrCreateMusic(trackId);
    howl.stop();
    const soundId = howl.play();
    howl.volume(0, soundId);
    howl.fade(0, targetVol, FADE_IN_MS, soundId);

    this.activeMusicTrack = trackId;
    this.activeMusicSoundId = soundId;
    this.pausedByVisibility = false;
  }

  stopMusic(immediate = false): void {
    const track = this.activeMusicTrack;
    const soundId = this.activeMusicSoundId;
    this.activeMusicTrack = null;
    this.activeMusicSoundId = null;
    this.pausedByVisibility = false;

    if (!track) return;
    const howl = this.preloader.getLoadedMusic(track);
    if (!howl) return;

    if (immediate || soundId === null) {
      howl.stop();
      return;
    }

    const currVol = (howl.volume(soundId) as number) ?? 0;
    howl.fade(currVol, 0, FADE_OUT_MS, soundId);

    const stopTimer = window.setTimeout(() => {
      this.musicStopTimers.delete(track);
      if (this.activeMusicTrack !== track) {
        howl.stop();
      }
    }, FADE_OUT_MS + 40);
    this.musicStopTimers.set(track, stopTimer);
  }

  private handleVisibilityHidden(): void {
    if (!this.activeMusicTrack || this.activeMusicSoundId === null) return;
    const howl = this.preloader.getLoadedMusic(this.activeMusicTrack);
    if (howl && howl.playing(this.activeMusicSoundId)) {
      howl.pause(this.activeMusicSoundId);
      this.pausedByVisibility = true;
    }
  }

  private handleVisibilityVisible(): void {
    if (!this.pausedByVisibility || !this.activeMusicTrack) return;
    this.pausedByVisibility = false;

    const settings = readAudioSettings();
    const channelVol = getEffectiveMusicVolume(settings, this.activeMusicTrack);
    const howl = this.preloader.getLoadedMusic(this.activeMusicTrack);
    if (!howl || this.activeMusicSoundId === null) return;

    if (channelVol <= 0) {
      this.stopMusic(true);
      return;
    }

    const spec = MUSIC_REGISTRY[this.activeMusicTrack];
    const targetVol = Math.max(0, Math.min(1, spec.volume * channelVol));
    howl.play(this.activeMusicSoundId);
    howl.fade(0, targetVol, 350, this.activeMusicSoundId);
  }

  private syncWithSettings(): void {
    const settings = readAudioSettings();

    // Immediate global mute response
    if (!settings.masterEnabled) {
      this.preloader.stopAllSfx();
      this.stopMusic(true);
      return;
    }

    if (!settings.sfxEnabled) {
      this.preloader.stopAllSfx();
    }

    // Update or start/stop active game's background music
    if (this.activeGame) {
      const musicVol = getEffectiveMusicVolume(settings, this.activeGame);
      if (musicVol <= 0) {
        this.stopMusic(false);
        this.pendingMusicTrack = null;
      } else if (this.activeMusicTrack === this.activeGame) {
        const howl = this.preloader.getLoadedMusic(this.activeGame);
        if (howl && this.activeMusicSoundId !== null) {
          const spec = MUSIC_REGISTRY[this.activeGame];
          howl.volume(
            Math.max(0, Math.min(1, spec.volume * musicVol)),
            this.activeMusicSoundId
          );
        }
      } else {
        this.requestMusic(this.activeGame);
      }
    }
  }

  getActiveGame(): GameSlug | null {
    return this.activeGame;
  }
}

export const AudioManager = new AudioManagerImpl();
