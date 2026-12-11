import type { WorldId } from "./types";

type SfxKind =
  | "step"
  | "jump"
  | "cell"
  | "charge"
  | "switch"
  | "rotate"
  | "pickup"
  | "slot"
  | "door"
  | "collectible"
  | "reactor"
  | "lowBattery"
  | "happyBeep"
  | "errorBeep"
  | "ui";

const WORLD_CHORDS: Record<WorldId, number[]> = {
  1: [130.81, 196.0, 246.94], // C3, G3, B3 — lonely maintenance bay
  2: [110.0, 164.81, 220.0], // A2, E3, A3 — industrial wing
  3: [146.83, 220.0, 277.18], // D3, A3, C#4 — lush greenhouse
  4: [164.81, 246.94, 329.63], // E3, B3, E4 — sci-fi lab
  5: [98.0, 146.83, 220.0, 293.66], // G2, D3, A3, D4 — grand reactor core
};

class LastSparkAudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private muted = false;
  private musicVol = 0.45;
  private sfxVol = 0.7;
  private currentWorld: WorldId | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private applyVolumes() {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVol * 0.14, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVol * 0.35, now, 0.05);
  }

  public setSettings(musicVolume: number, sfxVolume: number, muted: boolean) {
    this.musicVol = musicVolume;
    this.sfxVol = sfxVolume;
    this.muted = muted;
    this.applyVolumes();
  }

  public startWorldAmbience(worldId: WorldId) {
    if (this.currentWorld === worldId && this.droneOscs.length > 0) return;
    this.stopAmbience();
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    this.currentWorld = worldId;
    const freqs = WORLD_CHORDS[worldId] ?? WORLD_CHORDS[1];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.value = f;
      filter.type = "lowpass";
      filter.frequency.value = 480 + idx * 140;
      g.gain.value = idx === 0 ? 0.45 : 0.2;
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain!);
      osc.start();
      this.droneOscs.push(osc);
    });
  }

  public stopAmbience() {
    for (const o of this.droneOscs) {
      try {
        o.stop();
        o.disconnect();
      } catch {}
    }
    this.droneOscs = [];
    this.currentWorld = null;
  }

  public play(kind: SfxKind) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const tone = (
      freqStart: number,
      freqEnd: number,
      dur: number,
      type: OscillatorType = "sine",
      delay = 0,
      vol = 0.5
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + delay + dur);
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(vol, now + delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    switch (kind) {
      case "step":
        tone(180, 110, 0.055, "triangle", 0, 0.18);
        break;
      case "jump":
        tone(260, 520, 0.14, "sine", 0, 0.35);
        break;
      case "cell":
        tone(523.25, 783.99, 0.14, "sine", 0, 0.45);
        tone(783.99, 1046.5, 0.18, "sine", 0.09, 0.4);
        break;
      case "charge":
        tone(330, 660, 0.22, "sine", 0, 0.28);
        break;
      case "switch":
        tone(440, 620, 0.09, "triangle", 0, 0.4);
        break;
      case "rotate":
        tone(300, 460, 0.11, "triangle", 0, 0.35);
        break;
      case "pickup":
        tone(380, 540, 0.12, "sine", 0, 0.38);
        break;
      case "slot":
        tone(440, 660, 0.14, "triangle", 0, 0.45);
        tone(660, 880, 0.18, "sine", 0.1, 0.45);
        break;
      case "door":
        tone(160, 320, 0.38, "sawtooth", 0, 0.25);
        tone(523.25, 783.99, 0.26, "sine", 0.15, 0.4);
        break;
      case "collectible":
        tone(587.33, 880, 0.14, "sine", 0, 0.42);
        tone(880, 1174.66, 0.22, "sine", 0.11, 0.45);
        break;
      case "reactor":
        tone(110, 440, 0.9, "sawtooth", 0, 0.32);
        tone(220, 880, 1.1, "sine", 0.2, 0.45);
        break;
      case "lowBattery":
        tone(320, 220, 0.18, "square", 0, 0.2);
        break;
      case "happyBeep":
        tone(520, 740, 0.1, "sine", 0, 0.35);
        tone(740, 960, 0.12, "sine", 0.09, 0.35);
        break;
      case "errorBeep":
        tone(240, 160, 0.18, "sawtooth", 0, 0.28);
        break;
      case "ui":
        tone(520, 640, 0.06, "sine", 0, 0.25);
        break;
    }
  }
}

export const lastSparkAudio = new LastSparkAudioEngine();
