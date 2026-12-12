type CreaseSfx = "fold" | "undo" | "invalid" | "step" | "jump" | "star" | "switch" | "victory" | "ui";

class CreaseAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private sfxVol = 0.7;

  private ensureCtx(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setSettings(sfxVol: number, muted: boolean) {
    this.sfxVol = sfxVol;
    this.muted = muted;
  }

  public play(kind: CreaseSfx) {
    if (this.muted) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = this.sfxVol * 0.35;

    const tone = (f0: number, f1: number, dur: number, type: OscillatorType = "sine", delay = 0) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + delay + dur);
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(vol, now + delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    const paperNoise = (dur: number, freq: number) => {
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufSize) * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = vol * 0.8;
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(now);
    };

    switch (kind) {
      case "fold":
        paperNoise(0.24, 1400);
        tone(240, 360, 0.14, "triangle", 0.05);
        break;
      case "undo":
        paperNoise(0.18, 950);
        tone(360, 220, 0.12, "triangle", 0);
        break;
      case "invalid":
        tone(200, 130, 0.16, "sawtooth", 0);
        break;
      case "step":
        paperNoise(0.05, 1800);
        break;
      case "jump":
        tone(320, 580, 0.12, "sine", 0);
        break;
      case "star":
        tone(587.33, 880, 0.14, "sine", 0);
        tone(880, 1174.66, 0.2, "sine", 0.1);
        break;
      case "switch":
        tone(440, 660, 0.1, "triangle", 0);
        break;
      case "victory":
        tone(523.25, 659.25, 0.14, "sine", 0);
        tone(659.25, 783.99, 0.14, "sine", 0.11);
        tone(783.99, 1046.5, 0.28, "sine", 0.22);
        break;
      case "ui":
        tone(680, 740, 0.045, "triangle", 0);
        break;
    }
  }
}

export const creaseAudio = new CreaseAudioEngine();
