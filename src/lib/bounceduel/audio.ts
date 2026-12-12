import type { WeaponId } from "./weapons";

class BounceDuelAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxVolume = 0.75;
  private muted = false;
  private lastPlay: Record<string, number> = {};

  private ensureContext(): AudioContext | null {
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

  public setSettings(sfxVolume: number, muted: boolean): void {
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.muted = muted;
  }

  private allow(key: string, cooldownMs: number): boolean {
    const now = performance.now();
    if (now - (this.lastPlay[key] ?? 0) < cooldownMs) return false;
    this.lastPlay[key] = now;
    return true;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    vol = 0.25
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    gain.gain.setValueAtTime(vol * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playBounce(intensity = 0.6): void {
    if (!this.allow("bounce", 45)) return;
    const base = 150 + intensity * 120;
    this.tone(base, base * 0.55, 0.08, "triangle", 0.22 * Math.max(0.3, intensity));
  }

  public playWeapon(weapon: WeaponId): void {
    if (!this.allow(`w_${weapon}`, 55)) return;
    switch (weapon) {
      case "minigun":
        this.tone(420, 180, 0.055, "sawtooth", 0.14);
        break;
      case "shotgun":
        this.tone(180, 55, 0.14, "sawtooth", 0.28);
        break;
      case "sniper":
        this.tone(920, 220, 0.18, "square", 0.24);
        break;
      case "sword":
        this.tone(540, 210, 0.11, "triangle", 0.24);
        break;
      case "boomerang":
        this.tone(320, 640, 0.12, "sine", 0.2);
        break;
      case "bomb":
        this.tone(240, 90, 0.15, "triangle", 0.26);
        break;
      case "laser":
        this.tone(1100, 320, 0.22, "sawtooth", 0.26);
        break;
      default:
        this.tone(520, 240, 0.075, "square", 0.18);
        break;
    }
  }

  public playHit(heavy = false): void {
    if (!this.allow("hit", 50)) return;
    this.tone(heavy ? 170 : 260, 65, heavy ? 0.19 : 0.12, "sawtooth", heavy ? 0.34 : 0.24);
  }

  public playShield(broken = false): void {
    if (!this.allow("shield", 70)) return;
    if (broken) {
      this.tone(760, 160, 0.24, "square", 0.28);
    } else {
      this.tone(680, 940, 0.1, "sine", 0.22);
    }
  }

  public playExplosion(): void {
    if (!this.allow("boom", 80)) return;
    this.tone(130, 34, 0.32, "sawtooth", 0.36);
  }

  public playPickup(): void {
    if (!this.allow("pickup", 70)) return;
    this.tone(460, 880, 0.14, "sine", 0.22);
  }

  public playDash(): void {
    if (!this.allow("dash", 80)) return;
    this.tone(280, 620, 0.09, "triangle", 0.18);
  }

  public playCountdown(go = false): void {
    this.tone(go ? 880 : 440, go ? 1100 : 440, go ? 0.24 : 0.12, "sine", 0.26);
  }

  public playVictory(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, idx) => {
      window.setTimeout(() => this.tone(f, f * 1.02, 0.22, "triangle", 0.24), idx * 95);
    });
  }
}

export const bounceDuelAudio = new BounceDuelAudioEngine();
