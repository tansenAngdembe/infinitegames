import { Howl } from "howler";

export type ShadowSfxName =
  | "select"
  | "rotate"
  | "footstep"
  | "jump"
  | "land"
  | "lantern"
  | "warning"
  | "impact"
  | "victory"
  | "fail"
  | "click";

/**
 * Howler.js audio manager for Shadow Puzzle 3D with independent music and SFX
 * volume controls, autoplay-safe lazy unlock, and clean unload on unmount.
 */
class ShadowPuzzleAudioManager {
  private music: Howl | null = null;
  private sfx = new Map<ShadowSfxName, Howl>();
  private initialized = false;
  private muted = false;
  private musicVolume = 0.45;
  private sfxVolume = 0.72;
  private lastPlayed = new Map<ShadowSfxName, number>();

  unlock(): void {
    if (typeof window === "undefined") return;
    if (!this.initialized) {
      this.initialized = true;
      this.music = new Howl({
        src: ["/audio/shadow-puzzle/ambient.wav"],
        loop: true,
        volume: this.muted ? 0 : this.musicVolume,
      });
      const names: ShadowSfxName[] = [
        "select",
        "rotate",
        "footstep",
        "jump",
        "land",
        "lantern",
        "victory",
        "fail",
        "click",
      ];
      for (const name of names) {
        this.sfx.set(
          name,
          new Howl({
            src: [`/audio/shadow-puzzle/${name}.wav`],
            volume: this.muted ? 0 : this.sfxVolume,
          })
        );
      }
    }
    if (this.music && !this.music.playing() && !this.muted && this.musicVolume > 0.01) {
      this.music.play();
    }
  }

  applySettings(params: {
    muted: boolean;
    musicVolume: number;
    sfxVolume: number;
  }): void {
    this.muted = params.muted;
    this.musicVolume = Math.max(0, Math.min(1, params.musicVolume));
    this.sfxVolume = Math.max(0, Math.min(1, params.sfxVolume));

    if (this.music) {
      this.music.volume(this.muted ? 0 : this.musicVolume);
      if (this.muted || this.musicVolume <= 0.01) {
        if (this.music.playing()) this.music.pause();
      } else if (this.initialized && !this.music.playing()) {
        this.music.play();
      }
    }
    for (const h of this.sfx.values()) {
      h.volume(this.muted ? 0 : this.sfxVolume);
    }
  }

  play(name: ShadowSfxName, rate = 1): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    if (!this.initialized) this.unlock();
    const now = performance.now();
    const cooldown =
      name === "footstep"
        ? 180
        : name === "rotate"
          ? 65
          : name === "warning"
            ? 250
            : 40;
    const prev = this.lastPlayed.get(name) ?? 0;
    if (now - prev < cooldown) return;
    this.lastPlayed.set(name, now);

    const mappedName: ShadowSfxName =
      name === "warning" ? "lantern" : name === "impact" ? "land" : name;
    const mappedRate =
      name === "warning" ? 1.55 : name === "impact" ? 0.62 : rate;

    const h = this.sfx.get(mappedName);
    if (!h) return;
    h.rate(mappedRate);
    h.volume(this.sfxVolume);
    h.play();
  }

  pauseMusic(paused: boolean): void {
    if (!this.music) return;
    if (paused) {
      if (this.music.playing()) this.music.pause();
    } else if (!this.muted && this.musicVolume > 0.01 && !this.music.playing()) {
      this.music.play();
    }
  }

  dispose(): void {
    this.music?.unload();
    this.music = null;
    for (const h of this.sfx.values()) h.unload();
    this.sfx.clear();
    this.initialized = false;
  }
}

export const shadowAudio = new ShadowPuzzleAudioManager();
