import {
  CAPTURE_ANTICIPATION_END,
  CAPTURE_IMPACT_TIME,
  CAPTURE_LANDING_END,
  GOAT_WALK_BASE_SEC,
  GOAT_WALK_DIAG_SEC,
  TIGER_WALK_BASE_SEC,
  TIGER_WALK_DIAG_SEC,
} from "./animation";

export interface BaghChalAudioConfig {
  muted: boolean;
  masterVolume: number;
  movementVolume: number;
  captureVolume: number;
}

/**
 * Synchronized procedural Web Audio foley engine for Bagh-Chal 3D:
 * - Preloads a reusable noise buffer and respects browser autoplay policies.
 * - Separate Master, Movement, and Capture volume controls + Global Mute toggle.
 * - Event-key deduplication so neither React re-renders nor duplicate network packets
 *   ever double-trigger movement or capture audio.
 */
class BaghChalAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private config: BaghChalAudioConfig = {
    muted: false,
    masterVolume: 0.8,
    movementVolume: 0.78,
    captureVolume: 0.85,
  };

  private playedEventKeys: string[] = [];
  private lastUiToneAt = 0;

  private ensureCtx(): AudioContext | null {
    if (typeof window === "undefined" || this.config.muted) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.6);
      const buf = this.ctx.createBuffer(1, length, sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.82 * b0 + 0.18 * white;
        data[i] = b0 * 1.6;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  /** Preload essential buffers on first user gesture while respecting autoplay restrictions */
  public preload(): void {
    this.ensureCtx();
  }

  public configure(next: Partial<BaghChalAudioConfig>): void {
    this.config = {
      ...this.config,
      ...next,
      masterVolume: Math.max(0, Math.min(1, next.masterVolume ?? this.config.masterVolume)),
      movementVolume: Math.max(0, Math.min(1, next.movementVolume ?? this.config.movementVolume)),
      captureVolume: Math.max(0, Math.min(1, next.captureVolume ?? this.config.captureVolume)),
    };
  }

  /** Backwards-compatible helper */
  public setSettings(volume: number, muted: boolean): void {
    this.configure({ masterVolume: volume, muted });
  }

  public getConfig(): BaghChalAudioConfig {
    return { ...this.config };
  }

  /** Returns false if this exact validated move key was already played */
  public claimEventKey(key?: string): boolean {
    if (!key) return true;
    if (this.playedEventKeys.includes(key)) return false;
    this.playedEventKeys.push(key);
    if (this.playedEventKeys.length > 96) {
      this.playedEventKeys.shift();
    }
    return true;
  }

  public resetMatchEventCache(): void {
    this.playedEventKeys = [];
  }

  private scheduleTone(
    ctx: AudioContext,
    startOffset: number,
    fStart: number,
    fEnd: number,
    dur: number,
    type: OscillatorType,
    gainLevel: number,
    lowpassHz?: number
  ): void {
    if (gainLevel <= 0.001) return;
    const t0 = ctx.currentTime + Math.max(0, startOffset);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, fStart), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, fEnd), t0 + dur);

    gain.gain.setValueAtTime(0.0008, t0);
    gain.gain.linearRampToValueAtTime(gainLevel, t0 + Math.min(0.018, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

    if (lowpassHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(lowpassHz, t0);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.01);
  }

  private scheduleNoiseBurst(
    ctx: AudioContext,
    startOffset: number,
    dur: number,
    centerHz: number,
    q: number,
    gainLevel: number,
    endHz?: number
  ): void {
    if (!this.noiseBuffer || gainLevel <= 0.001) return;
    const t0 = ctx.currentTime + Math.max(0, startOffset);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.setValueAtTime(q, t0);
    filter.frequency.setValueAtTime(centerHz, t0);
    if (endHz) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, endHz), t0 + dur);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, t0);
    gain.gain.linearRampToValueAtTime(gainLevel, t0 + Math.min(0.025, dur * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.01);
  }

  /** Goat placement on carved wood intersection */
  public playPlaceWood(eventKey?: string): void {
    if (!this.claimEventKey(eventKey)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const v = this.config.masterVolume * this.config.movementVolume;
    this.scheduleTone(ctx, 0, 265, 118, 0.08, "triangle", 0.3 * v);
    this.scheduleNoiseBurst(ctx, 0, 0.045, 920, 2.2, 0.14 * v);
  }

  /**
   * Goat normal movement:
   * - Soft rhythmic cloven-hoof footsteps along the carved wood
   * - Subtle movement rustle
   * - Gentle wooden board contact tap upon reaching destination
   */
  public playGoatWalk(eventKey?: string, isDiagonal = false): void {
    if (!this.claimEventKey(eventKey)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const v = this.config.masterVolume * this.config.movementVolume;
    if (v <= 0.001) return;

    const totalDur = isDiagonal ? GOAT_WALK_DIAG_SEC : GOAT_WALK_BASE_SEC;
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const offset = (i / steps) * (totalDur * 0.82);
      const pitch = i % 2 === 0 ? 480 : 430;
      this.scheduleTone(ctx, offset, pitch, 235, 0.045, "triangle", 0.15 * v, 1400);
      this.scheduleNoiseBurst(ctx, offset, 0.032, 1350, 3.0, 0.08 * v);
    }
    // Subtle movement swish
    this.scheduleNoiseBurst(ctx, 0.04, totalDur * 0.75, 680, 1.4, 0.05 * v);
    // Small wooden board contact settle at destination
    this.scheduleTone(ctx, totalDur - 0.03, 250, 130, 0.065, "triangle", 0.22 * v);
  }

  /**
   * Tiger normal movement:
   * - Soft heavy padded paw footsteps
   * - Subtle low tiger movement breath/growl undertone
   * - Wooden contact settle on arrival
   */
  public playTigerWalk(eventKey?: string, isDiagonal = false): void {
    if (!this.claimEventKey(eventKey)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const v = this.config.masterVolume * this.config.movementVolume;
    if (v <= 0.001) return;

    const totalDur = isDiagonal ? TIGER_WALK_DIAG_SEC : TIGER_WALK_BASE_SEC;
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const offset = (i / steps) * (totalDur * 0.82);
      const base = i % 2 === 0 ? 155 : 138;
      this.scheduleTone(ctx, offset, base, 72, 0.075, "sine", 0.22 * v, 420);
      this.scheduleNoiseBurst(ctx, offset, 0.048, 340, 1.8, 0.11 * v);
    }
    // Subtle natural low tiger throat rumble
    this.scheduleTone(ctx, 0.03, 92, 74, totalDur * 0.55, "sawtooth", 0.065 * v, 210);
    // Destination paw settle on carved wood
    this.scheduleTone(ctx, totalDur - 0.02, 170, 88, 0.08, "triangle", 0.2 * v, 520);
  }

  /**
   * Tiger Capture 4-Stage Synchronized Audio Sequence:
   * 1. +0.00s (ANTICIPATION): Short controlled low tiger growl
   * 2. +0.24s (JUMP_CAPTURE): Powerful controlled pounce/leap whoosh
   * 3. +0.46s (CAPTURE IMPACT): Crisp capture impact thump
   * 4. +0.88s (FEEDING): Brief subtle feeding sounds, then quiet return to idle
   */
  public playTigerCaptureSequence(eventKey?: string): void {
    if (!this.claimEventKey(eventKey)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const v = this.config.masterVolume * this.config.captureVolume;
    if (v <= 0.001) return;

    // 1. Anticipation low tiger growl (0.00s -> 0.22s)
    this.scheduleTone(ctx, 0.0, 112, 68, 0.22, "sawtooth", 0.16 * v, 290);
    this.scheduleTone(ctx, 0.0, 84, 58, 0.22, "triangle", 0.2 * v, 260);

    // 2. Pounce / forward leap whoosh at launch (+0.24s)
    this.scheduleNoiseBurst(
      ctx,
      CAPTURE_ANTICIPATION_END,
      0.24,
      320,
      1.3,
      0.22 * v,
      820
    );
    this.scheduleTone(ctx, CAPTURE_ANTICIPATION_END, 130, 195, 0.16, "triangle", 0.14 * v, 500);

    // 3. Capture impact at +0.46s (mid-leap strike over Goat) + landing paw thud at +0.68s
    this.scheduleTone(ctx, CAPTURE_IMPACT_TIME, 195, 58, 0.15, "triangle", 0.32 * v, 680);
    this.scheduleNoiseBurst(ctx, CAPTURE_IMPACT_TIME, 0.09, 540, 1.7, 0.22 * v, 180);
    this.scheduleTone(ctx, 0.68, 155, 76, 0.09, "sine", 0.2 * v, 420);

    // 4. Subtle brief feeding sound during eating animation (+0.88s & +1.07s)
    const feedStart = CAPTURE_LANDING_END + 0.05;
    this.scheduleNoiseBurst(ctx, feedStart, 0.075, 720, 2.4, 0.13 * v, 420);
    this.scheduleTone(ctx, feedStart, 185, 115, 0.07, "triangle", 0.11 * v, 520);

    this.scheduleNoiseBurst(ctx, feedStart + 0.19, 0.075, 680, 2.4, 0.12 * v, 390);
    this.scheduleTone(ctx, feedStart + 0.19, 175, 108, 0.07, "triangle", 0.1 * v, 500);
  }

  /** Legacy aliases kept intact */
  public playGoatStep(eventKey?: string): void {
    this.playGoatWalk(eventKey, false);
  }

  public playTigerStep(eventKey?: string): void {
    this.playTigerWalk(eventKey, false);
  }

  public playCapture(eventKey?: string): void {
    this.playTigerCaptureSequence(eventKey);
  }

  public playInvalid(): void {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - this.lastUiToneAt < 90) return;
    this.lastUiToneAt = now;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.scheduleTone(ctx, 0, 190, 140, 0.09, "square", 0.12 * this.config.masterVolume, 650);
  }

  public playTurn(): void {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - this.lastUiToneAt < 60) return;
    this.lastUiToneAt = now;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.scheduleTone(ctx, 0, 520, 660, 0.085, "sine", 0.13 * this.config.masterVolume);
  }

  public playVictory(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    [440, 554, 659, 880].forEach((f, idx) => {
      this.scheduleTone(ctx, idx * 0.105, f, f * 1.01, 0.24, "triangle", 0.22 * this.config.masterVolume);
    });
  }

  public playDefeat(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    [330, 294, 247, 196].forEach((f, idx) => {
      this.scheduleTone(ctx, idx * 0.11, f, f * 0.98, 0.22, "sine", 0.18 * this.config.masterVolume);
    });
  }
}

export const baghChalAudio = new BaghChalAudioEngine();
