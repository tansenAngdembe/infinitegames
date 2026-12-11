/**
 * Procedural Web Audio API soundscape for Hollow Orbit.
 * Per-world warm ambient drone, surface-varying footsteps, gravity-flip whoosh,
 * landing thud, wind rush, sun heat sizzle, ascending seed combo chimes,
 * adaptive danger tension layer, and visual caption emission.
 */
import type { WorldTheme } from "./core";

export type OrbitSfx =
  | "flip"
  | "footstep"
  | "landPerfect"
  | "landNormal"
  | "stumble"
  | "seed"
  | "fail"
  | "win"
  | "click";

type CaptionListener = (caption: string) => void;

class HollowOrbitAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private tensionOsc: OscillatorNode | null = null;
  private tensionGain: GainNode | null = null;

  private muted = false;
  private masterVol = 0.75;
  private sfxVol = 0.85;
  private musicVol = 0.45;
  private unlocked = false;
  private captionListener: CaptionListener | null = null;

  setCaptionListener(fn: CaptionListener | null): void {
    this.captionListener = fn;
  }

  unlock(droneFreqHz = 65.4): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.syncGains();
      this.startAmbient(droneFreqHz);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  private startAmbient(freq: number): void {
    if (!this.ctx || !this.musicGain) return;
    const drone = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    drone.type = "sine";
    drone.frequency.value = freq;
    filter.type = "lowpass";
    filter.frequency.value = 180;
    gain.gain.value = 0.08;
    drone.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    drone.start();
    this.droneOsc = drone;

    const tension = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    tension.type = "sawtooth";
    tension.frequency.value = freq * 1.5;
    const tFilter = this.ctx.createBiquadFilter();
    tFilter.type = "lowpass";
    tFilter.frequency.value = 260;
    tGain.gain.value = 0;
    tension.connect(tFilter);
    tFilter.connect(tGain);
    tGain.connect(this.musicGain);
    tension.start();
    this.tensionOsc = tension;
    this.tensionGain = tGain;
  }

  setWorldTheme(theme: WorldTheme): void {
    if (!this.ctx || !this.droneOsc || !this.tensionOsc) return;
    const now = this.ctx.currentTime;
    this.droneOsc.frequency.setTargetAtTime(theme.droneFreqHz, now, 0.2);
    this.tensionOsc.frequency.setTargetAtTime(theme.droneFreqHz * 1.5, now, 0.2);
  }

  setHeatTension(level: number): void {
    if (!this.ctx || !this.tensionGain || !this.unlocked) return;
    const clamped = Math.max(0, Math.min(1, level));
    this.tensionGain.gain.setTargetAtTime(clamped * 0.085, this.ctx.currentTime, 0.08);
  }

  applySettings(
    muted: boolean,
    masterVol: number,
    sfxVol: number,
    musicVol: number
  ): void {
    this.muted = muted;
    this.masterVol = masterVol;
    this.sfxVol = sfxVol;
    this.musicVol = musicVol;
    this.syncGains();
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.musicVol, now, 0.06);
  }

  play(
    sfx: OrbitSfx,
    opts?: { surface?: WorldTheme["surfaceType"]; combo?: number }
  ): void {
    if (sfx === "flip") this.captionListener?.("[Gravity flip whoosh]");
    else if (sfx === "seed") this.captionListener?.("[Seed chime +1]");
    else if (sfx === "stumble") this.captionListener?.("[Hard landing stumble]");
    else if (sfx === "fail") this.captionListener?.("[Hazard impact]");
    else if (sfx === "win") this.captionListener?.("[Exit gate reached!]");

    if (this.muted || !this.unlocked || !this.ctx || !this.sfxGain) return;
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.sfxGain);

    switch (sfx) {
      case "flip": {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.36);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.start(now);
        osc.stop(now + 0.4);
        break;
      }
      case "footstep": {
        const s = opts?.surface ?? "grass";
        const base =
          s === "metal" ? 210 : s === "ice" ? 260 : s === "stone" ? 150 : 95;
        osc.type = s === "metal" || s === "ice" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(base + Math.random() * 25, now);
        osc.frequency.exponentialRampToValueAtTime(base * 0.45, now + 0.05);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.07);
        break;
      }
      case "landPerfect": {
        osc.type = "sine";
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.24);
        break;
      }
      case "landNormal": {
        osc.type = "sine";
        osc.frequency.setValueAtTime(115, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.11);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.14);
        break;
      }
      case "stumble": {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.22);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.26);
        break;
      }
      case "seed": {
        const step = Math.min(6, opts?.combo ?? 0);
        const freq = 523.25 * Math.pow(1.12246, step);
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.16);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      }
      case "fail": {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.36);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.start(now);
        osc.stop(now + 0.4);
        break;
      }
      case "win": {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, idx) => {
          if (!this.ctx || !this.sfxGain) return;
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = "triangle";
          o.frequency.setValueAtTime(f, now + idx * 0.085);
          g.gain.setValueAtTime(0.14, now + idx * 0.085);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.3);
          o.connect(g);
          g.connect(this.sfxGain);
          o.start(now + idx * 0.085);
          o.stop(now + idx * 0.085 + 0.32);
        });
        osc.disconnect();
        break;
      }
      case "click":
      default: {
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.07);
        break;
      }
    }
  }

  dispose(): void {
    try {
      this.droneOsc?.stop();
      this.tensionOsc?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore already-closed context
    }
    this.droneOsc = null;
    this.tensionOsc = null;
    this.tensionGain = null;
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.unlocked = false;
  }
}

export const hollowOrbitAudio = new HollowOrbitAudioEngine();
