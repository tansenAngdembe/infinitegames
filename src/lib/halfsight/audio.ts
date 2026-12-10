/**
 * 100% Procedural Web Audio API sound engine for Halfsight.
 * Zero external audio files required. Starts only after first user interaction.
 * Sounds: lens swap whoosh, footsteps, danger hum (proximity), ping chimes,
 * death impact, checkpoint chime, victory fanfare, and subtle ambient drone.
 */

export type HalfsightSfx =
  | "swap"
  | "footstep"
  | "landSoft"
  | "landHard"
  | "ropeStrain"
  | "ping"
  | "death"
  | "checkpoint"
  | "victory"
  | "click"
  | "error";

export type SurfaceType = "concrete" | "tile" | "metal";

class HalfsightAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private dangerOsc: OscillatorNode | null = null;
  private dangerGain: GainNode | null = null;

  private masterVolume = 0.75;
  private sfxVolume = 0.85;
  private muted = false;
  private unlocked = false;

  unlock(): void {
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
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.syncGains();
      this.startAmbientLayers();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  private startAmbientLayers(): void {
    if (!this.ctx || !this.masterGain) return;
    // Subtle dark atmospheric drone
    const drone = this.ctx.createOscillator();
    const droneFilter = this.ctx.createBiquadFilter();
    const droneGain = this.ctx.createGain();
    drone.type = "sine";
    drone.frequency.value = 55;
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 160;
    droneGain.gain.value = 0.035;
    drone.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.masterGain);
    drone.start();
    this.droneOsc = drone;
    this.droneGain = droneGain;

    // Proximity danger hum (modulated by setDangerProximity)
    const danger = this.ctx.createOscillator();
    const dangerGain = this.ctx.createGain();
    danger.type = "sawtooth";
    danger.frequency.value = 92;
    const dangerFilter = this.ctx.createBiquadFilter();
    dangerFilter.type = "lowpass";
    dangerFilter.frequency.value = 240;
    dangerGain.gain.value = 0;
    danger.connect(dangerFilter);
    dangerFilter.connect(dangerGain);
    dangerGain.connect(this.masterGain);
    danger.start();
    this.dangerOsc = danger;
    this.dangerGain = dangerGain;
  }

  applySettings(masterVolume: number, sfxVolume: number, muted: boolean): void {
    this.masterVolume = Math.max(0, Math.min(1, masterVolume));
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.muted = muted;
    this.syncGains();
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const effMaster = this.muted ? 0 : this.masterVolume;
    this.masterGain.gain.setTargetAtTime(effMaster, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.04);
  }

  /** Modulates subtle low danger hum when Oracle is near an active hazard (0..1). */
  setDangerProximity(intensity: number): void {
    if (!this.ctx || !this.dangerGain || !this.unlocked) return;
    const clamped = Math.max(0, Math.min(1, intensity));
    this.dangerGain.gain.setTargetAtTime(clamped * 0.06, this.ctx.currentTime, 0.08);
  }

  play(sfx: HalfsightSfx, surface: SurfaceType = "concrete"): void {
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
      case "swap": {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.32);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.start(now);
        osc.stop(now + 0.35);
        break;
      }
      case "footstep": {
        const baseFreq =
          surface === "metal" ? 210 : surface === "tile" ? 160 : 112;
        osc.type = surface === "metal" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(baseFreq + Math.random() * 28, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, now + 0.06);
        gain.gain.setValueAtTime(surface === "metal" ? 0.075 : 0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        osc.start(now);
        osc.stop(now + 0.085);
        break;
      }
      case "landSoft": {
        osc.type = "sine";
        osc.frequency.setValueAtTime(105, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.13);
        break;
      }
      case "landHard": {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(135, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.21);
        break;
      }
      case "ropeStrain": {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.linearRampToValueAtTime(175, now + 0.12);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }
      case "ping": {
        osc.type = "sine";
        osc.frequency.setValueAtTime(740, now);
        osc.frequency.setValueAtTime(980, now + 0.07);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      }
      case "checkpoint": {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.09);
        osc.frequency.setValueAtTime(783.99, now + 0.18);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.start(now);
        osc.stop(now + 0.44);
        break;
      }
      case "death": {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.38);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.42);
        break;
      }
      case "victory": {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          if (!this.ctx || !this.sfxGain) return;
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = "triangle";
          o.frequency.setValueAtTime(freq, now + i * 0.09);
          g.gain.setValueAtTime(0.14, now + i * 0.09);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.32);
          o.connect(g);
          g.connect(this.sfxGain);
          o.start(now + i * 0.09);
          o.stop(now + i * 0.09 + 0.34);
        });
        osc.disconnect();
        break;
      }
      case "error": {
        osc.type = "square";
        osc.frequency.setValueAtTime(170, now);
        osc.frequency.setValueAtTime(135, now + 0.08);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.22);
        break;
      }
      case "click":
      default: {
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        gain.gain.setValueAtTime(0.07, now);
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
      this.dangerOsc?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore already-closed AudioContext
    }
    this.droneOsc = null;
    this.droneGain = null;
    this.dangerOsc = null;
    this.dangerGain = null;
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.unlocked = false;
  }
}

export const halfsightAudio = new HalfsightAudioEngine();
