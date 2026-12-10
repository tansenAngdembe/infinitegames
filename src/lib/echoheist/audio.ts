/**
 * Procedural Web Audio API sound engine for Echo Heist.
 * - Starts ONLY after first user interaction (respects autoplay policies).
 * - Synthesizes neo-noir ambient hum, distinct run/sneak footsteps, loot chimes,
 *   spotting stings, exit portal whoosh, power-ups, catch impact, and slow-mo
 *   BiquadFilter low-pass muffling.
 * - Zero external audio files required, zero memory leaks, clean disposal.
 */
class EchoHeistAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private ambientOsc1: OscillatorNode | null = null;
  private ambientOsc2: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private unlocked = false;
  private muted = false;
  private volume = 0.72;
  private muffled = false;

  unlock(): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.filterNode = this.ctx.createBiquadFilter();
        this.filterNode.type = "lowpass";
        this.filterNode.frequency.value = 18000;
        this.filterNode.Q.value = 1.2;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;

        this.filterNode.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.startAmbientHum();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.applyGain();
  }

  setSlowMotionMuffle(active: boolean): void {
    if (this.muffled === active) return;
    this.muffled = active;
    if (!this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    const targetFreq = active ? 460 : 18000;
    this.filterNode.frequency.cancelScheduledValues(now);
    this.filterNode.frequency.setTargetAtTime(targetFreq, now, 0.08);
  }

  private applyGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(
      this.muted ? 0 : this.volume,
      now,
      0.04
    );
  }

  private startAmbientHum(): void {
    if (!this.ctx || !this.filterNode || this.ambientOsc1) return;
    try {
      const ambGain = this.ctx.createGain();
      ambGain.gain.value = 0.055;
      ambGain.connect(this.filterNode);

      const osc1 = this.ctx.createOscillator();
      osc1.type = "sine";
      osc1.frequency.value = 55; // Deep neo-noir vault A1 hum

      const osc2 = this.ctx.createOscillator();
      osc2.type = "triangle";
      osc2.frequency.value = 82.4; // Low E2 fifth harmonic
      const osc2Gain = this.ctx.createGain();
      osc2Gain.gain.value = 0.3;

      osc1.connect(ambGain);
      osc2.connect(osc2Gain);
      osc2Gain.connect(ambGain);

      osc1.start();
      osc2.start();

      this.ambientOsc1 = osc1;
      this.ambientOsc2 = osc2;
      this.ambientGain = ambGain;
    } catch {
      // ignore audio init errors
    }
  }

  setAmbientPaused(paused: boolean): void {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    this.ambientGain.gain.setTargetAtTime(paused ? 0.015 : 0.055, now, 0.12);
  }

  playFootstep(sneaking: boolean): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = sneaking ? "sine" : "triangle";
    const baseFreq = sneaking ? 92 : 165;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (sneaking ? 0.055 : 0.075));

    const peak = sneaking ? 0.045 : 0.11;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (sneaking ? 0.065 : 0.09));

    osc.connect(gain);
    gain.connect(this.filterNode);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playLootChime(comboCount = 1): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    const pitchBoost = Math.pow(1.09, Math.min(5, Math.max(0, comboCount - 1)));
    const notes = [587.33 * pitchBoost, 880 * pitchBoost, 1174.66 * pitchBoost];

    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.filterNode) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t0 = now + idx * 0.045;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(gain);
      gain.connect(this.filterNode);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  playExitUnlocked(): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    // Rising resonant emerald portal whoosh
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.38);

    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(300, now);
    bp.frequency.exponentialRampToValueAtTime(1400, now + 0.38);
    bp.Q.value = 3.0;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.filterNode);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  playSpottingSting(): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    const freqs = [440, 622.25]; // Tense tritone neo-noir alert sting
    freqs.forEach((f) => {
      if (!this.ctx || !this.filterNode) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.18);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(this.filterNode);
      osc.start(now);
      osc.stop(now + 0.27);
    });
  }

  playCatchImpact(): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    // Heavy sub drop + sharp security alarm buzz
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.45);
    subGain.gain.setValueAtTime(0.28, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    sub.connect(subGain);
    subGain.connect(this.filterNode);
    sub.start(now);
    sub.stop(now + 0.5);

    const buzz = this.ctx.createOscillator();
    const buzzGain = this.ctx.createGain();
    buzz.type = "square";
    buzz.frequency.setValueAtTime(310, now);
    buzz.frequency.linearRampToValueAtTime(185, now + 0.26);
    buzzGain.gain.setValueAtTime(0.11, now);
    buzzGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    buzz.connect(buzzGain);
    buzzGain.connect(this.filterNode);
    buzz.start(now);
    buzz.stop(now + 0.3);
  }

  playPowerUpPickup(): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      if (!this.ctx || !this.filterNode) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t0 = now + i * 0.05;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.12, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(gain);
      gain.connect(this.filterNode);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  playPowerUpUse(type: "smoke" | "decoy" | "phase"): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    if (type === "smoke") {
      // Filtered white noise burst + bass pop
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.42);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1600, now);
      lp.frequency.exponentialRampToValueAtTime(240, now + 0.4);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      noise.connect(lp);
      lp.connect(gain);
      gain.connect(this.filterNode);
      noise.start(now);
    } else if (type === "decoy") {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.16);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.34);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(gain);
      gain.connect(this.filterNode);
      osc.start(now);
      osc.stop(now + 0.38);
    } else {
      // Phase Step warp
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.22);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.filterNode);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  }

  playEchoBorn(): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.55);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(gain);
    gain.connect(this.filterNode);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  playRoundVictory(): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((f, i) => {
      if (!this.ctx || !this.filterNode) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t0 = now + i * 0.06;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      osc.connect(gain);
      gain.connect(this.filterNode);
      osc.start(t0);
      osc.stop(t0 + 0.48);
    });
  }

  dispose(): void {
    try {
      this.ambientOsc1?.stop();
      this.ambientOsc2?.stop();
      this.ambientOsc1?.disconnect();
      this.ambientOsc2?.disconnect();
      this.ctx?.close();
    } catch {
      // ignore cleanup errors
    }
    this.ambientOsc1 = null;
    this.ambientOsc2 = null;
    this.ambientGain = null;
    this.filterNode = null;
    this.masterGain = null;
    this.ctx = null;
    this.unlocked = false;
  }
}

export const echoHeistAudio = new EchoHeistAudioEngine();
