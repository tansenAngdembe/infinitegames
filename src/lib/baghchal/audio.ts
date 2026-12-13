class BaghChalAudioEngine {
  private ctx: AudioContext | null = null;
  private volume = 0.75;
  private muted = false;

  private ensureCtx(): AudioContext | null {
    if (typeof window === "undefined" || this.muted) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setSettings(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
  }

  private tone(f1: number, f2: number, dur: number, type: OscillatorType, vol = 0.25) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
    gain.gain.setValueAtTime(vol * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  public playPlaceWood(): void {
    this.tone(240, 110, 0.085, "triangle", 0.3);
  }

  public playGoatStep(): void {
    this.tone(360, 210, 0.07, "sine", 0.22);
  }

  public playTigerStep(): void {
    this.tone(160, 75, 0.12, "triangle", 0.28);
  }

  public playCapture(): void {
    this.tone(220, 65, 0.24, "sawtooth", 0.32);
    window.setTimeout(() => this.tone(150, 55, 0.18, "triangle", 0.26), 90);
  }

  public playInvalid(): void {
    this.tone(190, 140, 0.1, "square", 0.14);
  }

  public playTurn(): void {
    this.tone(520, 660, 0.09, "sine", 0.14);
  }

  public playVictory(): void {
    [440, 554, 659, 880].forEach((f, idx) => {
      window.setTimeout(() => this.tone(f, f * 1.01, 0.24, "triangle", 0.24), idx * 105);
    });
  }

  public playDefeat(): void {
    [330, 294, 247, 196].forEach((f, idx) => {
      window.setTimeout(() => this.tone(f, f * 0.98, 0.22, "sine", 0.2), idx * 110);
    });
  }
}

export const baghChalAudio = new BaghChalAudioEngine();
