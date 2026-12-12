#!/usr/bin/env python3
"""
PlayGrid Original Audio Asset Generator
Synthesizes original, warm, studio-mastered SFX and seamlessly looping background
music for all 10 PlayGrid games and transcodes them to both OGG (Vorbis) and MP3.
"""

import math
import os
import subprocess
import tempfile
import wave
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

import numpy as np

SR = 44100
ROOT = Path(__file__).resolve().parent.parent
OUT_SFX = ROOT / "public" / "audio" / "sfx"
OUT_MUSIC = ROOT / "public" / "audio" / "music"

# Deterministic RNG for crisp foley noise
RNG = np.random.default_rng(20260401)


def midi_to_hz(note: float) -> float:
    return 440.0 * (2.0 ** ((note - 69.0) / 12.0))


def env_ad(n: int, attack: float, decay: float) -> np.ndarray:
    t = np.arange(n, dtype=np.float64) / SR
    att = np.clip(t / max(attack, 1e-4), 0.0, 1.0)
    dec = np.exp(-np.maximum(t - attack, 0.0) / max(decay, 1e-4))
    env = att * dec
    # tiny tail fade to guarantee zero click
    fade = min(int(0.006 * SR), n // 4)
    if fade > 0:
        env[-fade:] *= np.linspace(1.0, 0.0, fade)
    return env


def env_adsr(n: int, attack: float, decay: float, sustain: float, release: float) -> np.ndarray:
    t = np.arange(n, dtype=np.float64) / SR
    dur = n / SR
    rel_start = max(0.0, dur - release)
    env = np.zeros(n, dtype=np.float64)
    a_mask = t < attack
    d_mask = (t >= attack) & (t < attack + decay)
    s_mask = (t >= attack + decay) & (t < rel_start)
    r_mask = t >= rel_start
    if np.any(a_mask):
        env[a_mask] = t[a_mask] / max(attack, 1e-4)
    if np.any(d_mask):
        env[d_mask] = 1.0 - (1.0 - sustain) * ((t[d_mask] - attack) / max(decay, 1e-4))
    env[s_mask] = sustain
    if np.any(r_mask):
        env[r_mask] = sustain * np.clip(1.0 - (t[r_mask] - rel_start) / max(release, 1e-4), 0.0, 1.0)
    return env


def one_pole_lowpass(x: np.ndarray, cutoff_hz: float) -> np.ndarray:
    rc = 1.0 / (2.0 * math.pi * max(cutoff_hz, 20.0))
    dt = 1.0 / SR
    alpha = dt / (rc + dt)
    out = np.empty_like(x)
    y = 0.0
    for i in range(len(x)):
        y += alpha * (x[i] - y)
        out[i] = y
    return out


def bandpass_fft(x: np.ndarray, low_hz: float, high_hz: float) -> np.ndarray:
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1.0 / SR)
    mask = (freqs >= low_hz) & (freqs <= high_hz)
    # smooth edges
    bw = max(high_hz - low_hz, 50.0)
    taper = np.zeros_like(freqs)
    taper[mask] = 1.0
    low_edge = (freqs >= low_hz * 0.7) & (freqs < low_hz)
    high_edge = (freqs > high_hz) & (freqs <= high_hz * 1.35)
    if np.any(low_edge):
        taper[low_edge] = (freqs[low_edge] - low_hz * 0.7) / max(low_hz * 0.3, 1.0)
    if np.any(high_edge):
        taper[high_edge] = 1.0 - (freqs[high_edge] - high_hz) / max(high_hz * 0.35, 1.0)
    return np.fft.irfft(spec * taper, n=len(x))


def stereo_reverb(mono: np.ndarray, mix: float = 0.22, decay: float = 0.35) -> np.ndarray:
    """Warm stereo algorithmic early-reflections + tail reverb."""
    n = len(mono)
    left = mono.copy()
    right = mono.copy()
    taps_l = [(0.019, 0.45), (0.037, 0.33), (0.061, 0.24), (0.097, 0.16), (0.143, 0.10)]
    taps_r = [(0.023, 0.44), (0.043, 0.31), (0.067, 0.22), (0.107, 0.15), (0.157, 0.09)]
    wet_l = np.zeros(n, dtype=np.float64)
    wet_r = np.zeros(n, dtype=np.float64)
    for delay_s, gain in taps_l:
        d = int(delay_s * SR)
        if d < n:
            wet_l[d:] += mono[: n - d] * gain * decay
    for delay_s, gain in taps_r:
        d = int(delay_s * SR)
        if d < n:
            wet_r[d:] += mono[: n - d] * gain * decay
    wet_l = bandpass_fft(wet_l, 140.0, 5200.0)
    wet_r = bandpass_fft(wet_r, 140.0, 5200.0)
    l = (1.0 - mix) * left + mix * wet_l
    r = (1.0 - mix) * right + mix * wet_r
    return np.stack([l, r], axis=1)


def soft_limit(stereo: np.ndarray, target_peak: float = 0.86) -> np.ndarray:
    peak = np.max(np.abs(stereo))
    if peak < 1e-6:
        return stereo
    # Gentle saturation + normalization
    scaled = stereo * (target_peak / peak)
    return np.tanh(scaled * 1.15) / math.tanh(1.15) * target_peak


def marimba_note(freq: float, dur: float, amp: float = 0.8) -> np.ndarray:
    """Warm wooden marimba / kalimba struck bar with 4th-harmonic overtone."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    # Fundamental + woody 4x harmonic that decays quickly + subtle knock
    body = (
        np.sin(2 * math.pi * freq * t) * np.exp(-t / max(dur * 0.38, 0.03))
        + 0.28 * np.sin(2 * math.pi * freq * 3.98 * t) * np.exp(-t / 0.025)
        + 0.12 * np.sin(2 * math.pi * freq * 2.0 * t) * np.exp(-t / 0.06)
    )
    attack = np.clip(t / 0.003, 0.0, 1.0)
    sig = body * attack * amp
    fade = min(int(0.01 * SR), n // 4)
    if fade > 0:
        sig[-fade:] *= np.linspace(1.0, 0.0, fade)
    return sig


def rhodes_note(freq: float, dur: float, amp: float = 0.5) -> np.ndarray:
    """Warm electric piano tine + bell bark."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    trem = 1.0 + 0.04 * np.sin(2 * math.pi * 4.5 * t)
    sig = (
        np.sin(2 * math.pi * freq * t) * np.exp(-t / max(dur * 0.75, 0.15))
        + 0.22 * np.sin(2 * math.pi * freq * 2.0 * t) * np.exp(-t / 0.28)
        + 0.14 * np.sin(2 * math.pi * freq * 7.0 * t) * np.exp(-t / 0.035)
    )
    env = np.clip(t / 0.008, 0.0, 1.0) * trem
    out = sig * env * amp
    fade = min(int(0.025 * SR), n // 4)
    if fade > 0:
        out[-fade:] *= np.linspace(1.0, 0.0, fade)
    return out


def plucked_note(freq: float, dur: float, amp: float = 0.6, brightness: float = 0.5) -> np.ndarray:
    """Warm acoustic plucked guitar/pizzicato timbre."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n, dtype=np.float64)
    for h in range(1, 7):
        h_amp = (1.0 / (h ** (1.4 - brightness * 0.45)))
        h_decay = max(0.025, (dur * 0.42) / (h ** 0.7))
        sig += h_amp * np.sin(2 * math.pi * freq * h * t) * np.exp(-t / h_decay)
    att = np.clip(t / 0.004, 0.0, 1.0)
    out = sig * att * amp
    fade = min(int(0.012 * SR), n // 4)
    if fade > 0:
        out[-fade:] *= np.linspace(1.0, 0.0, fade)
    return out


def bell_note(freq: float, dur: float, amp: float = 0.6) -> np.ndarray:
    """Delicate celesta / glass bell shimmer."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    sig = (
        np.sin(2 * math.pi * freq * t) * np.exp(-t / max(dur * 0.48, 0.08))
        + 0.35 * np.sin(2 * math.pi * freq * 2.003 * t) * np.exp(-t / max(dur * 0.28, 0.05))
        + 0.16 * np.sin(2 * math.pi * freq * 3.005 * t) * np.exp(-t / 0.09)
    )
    att = np.clip(t / 0.003, 0.0, 1.0)
    out = sig * att * amp
    fade = min(int(0.015 * SR), n // 4)
    if fade > 0:
        out[-fade:] *= np.linspace(1.0, 0.0, fade)
    return out


def wood_tap(freq: float, dur: float = 0.085, amp: float = 0.8) -> np.ndarray:
    """Tactile wooden block / peg knock with filtered noise transient."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    noise = bandpass_fft(RNG.standard_normal(n), 900.0, 4200.0) * np.exp(-t / 0.009) * 0.45
    tone = (
        np.sin(2 * math.pi * freq * t * (1.0 + 0.14 * np.exp(-t / 0.008)))
        * np.exp(-t / 0.022)
        + 0.35 * np.sin(2 * math.pi * freq * 2.42 * t) * np.exp(-t / 0.010)
    )
    return (tone + noise) * np.clip(t / 0.0015, 0.0, 1.0) * amp


def sweep_tone(f0: float, f1: float, dur: float, amp: float = 0.7, harmonics: bool = True) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    freqs = f0 * ((f1 / max(f0, 1.0)) ** (t / max(dur, 1e-4)))
    phase = 2 * math.pi * np.cumsum(freqs) / SR
    sig = np.sin(phase)
    if harmonics:
        sig += 0.25 * np.sin(2.0 * phase) * np.exp(-t / max(dur * 0.4, 0.02))
    return sig * env_ad(n, 0.006, dur * 0.45) * amp


def mix_at(buf: np.ndarray, clip: np.ndarray, start_s: float, gain: float = 1.0) -> None:
    idx = int(start_s * SR)
    if idx >= len(buf) or idx < 0:
        return
    end = min(len(buf), idx + len(clip))
    buf[idx:end] += clip[: end - idx] * gain


def mix_wrap(buf: np.ndarray, clip: np.ndarray, start_s: float, gain: float = 1.0) -> None:
    """Mix into a loop buffer with wrap-around so reverb/decay tails cross loop seam cleanly."""
    n = len(buf)
    idx = int(start_s * SR) % n
    clen = len(clip)
    first = min(clen, n - idx)
    buf[idx : idx + first] += clip[:first] * gain
    rem = clen - first
    if rem > 0:
        buf[: min(rem, n)] += clip[first : first + min(rem, n)] * gain


def chord_arpeggio(
    midi_notes: list[float],
    step_s: float,
    note_dur: float,
    voice: str = "marimba",
    reverb_mix: float = 0.28,
) -> np.ndarray:
    total = step_s * len(midi_notes) + note_dur + 0.16
    buf = np.zeros(int(total * SR), dtype=np.float64)
    for i, m in enumerate(midi_notes):
        hz = midi_to_hz(m)
        if voice == "bell":
            clip = bell_note(hz, note_dur, 0.55)
        elif voice == "rhodes":
            clip = rhodes_note(hz, note_dur, 0.50)
        elif voice == "pluck":
            clip = plucked_note(hz, note_dur, 0.58)
        else:
            clip = marimba_note(hz, note_dur, 0.65)
        mix_at(buf, clip, i * step_s, 1.0)
    return soft_limit(stereo_reverb(buf, mix=reverb_mix, decay=0.38), 0.82)


# ==============================================================================
# SFX DEFINITIONS
# ==============================================================================

def build_all_sfx() -> dict[tuple[str, str], np.ndarray]:
    sfx: dict[tuple[str, str], np.ndarray] = {}

    # --- UI ---
    sfx[("ui", "click")] = soft_limit(stereo_reverb(wood_tap(1150, 0.055, 0.65), 0.08), 0.72)
    b = np.zeros(int(0.14 * SR))
    mix_at(b, wood_tap(880, 0.055, 0.6), 0.0)
    mix_at(b, marimba_note(midi_to_hz(76), 0.09, 0.45), 0.03)
    sfx[("ui", "toggle")] = soft_limit(stereo_reverb(b, 0.12), 0.72)

    # --- 1. SNAKE ---
    sfx[("snake", "start")] = chord_arpeggio([60, 64, 67, 72], 0.055, 0.24, "marimba", 0.22)
    # Crisp organic apple bite/pop
    b = np.zeros(int(0.22 * SR))
    mix_at(b, sweep_tone(340, 780, 0.09, 0.75, True), 0.0)
    mix_at(b, marimba_note(midi_to_hz(79), 0.16, 0.55), 0.04)
    sfx[("snake", "eat")] = soft_limit(stereo_reverb(b, 0.18), 0.80)
    sfx[("snake", "bonusEat")] = chord_arpeggio([72, 76, 79, 84, 88], 0.045, 0.26, "bell", 0.30)
    # Subtle movement turn tick
    n = int(0.045 * SR)
    t = np.arange(n) / SR
    tick = bandpass_fft(RNG.standard_normal(n), 700, 2200) * np.exp(-t / 0.008) * 0.35
    tick += np.sin(2 * math.pi * 320 * t) * np.exp(-t / 0.012) * 0.25
    sfx[("snake", "move")] = soft_limit(stereo_reverb(tick, 0.06), 0.42)
    # Collision warm impact thud
    n = int(0.28 * SR)
    t = np.arange(n) / SR
    thud = sweep_tone(155, 48, 0.28, 0.9, False)
    crunch = bandpass_fft(RNG.standard_normal(n), 180, 1100) * np.exp(-t / 0.045) * 0.5
    sfx[("snake", "collision")] = soft_limit(stereo_reverb(thud[:n] + crunch, 0.18), 0.82)
    sfx[("snake", "gameOver")] = chord_arpeggio([64, 62, 60, 55], 0.11, 0.36, "rhodes", 0.28)
    sfx[("snake", "newRecord")] = chord_arpeggio([64, 67, 71, 76, 79, 83], 0.06, 0.34, "bell", 0.32)

    # --- 2. TIC TAC TOE ---
    sfx[("tic-tac-toe", "placeX")] = soft_limit(stereo_reverb(wood_tap(680, 0.095, 0.85), 0.16), 0.78)
    b = np.zeros(int(0.14 * SR))
    mix_at(b, wood_tap(460, 0.09, 0.7), 0.0)
    mix_at(b, marimba_note(midi_to_hz(62), 0.11, 0.42), 0.005)
    sfx[("tic-tac-toe", "placeO")] = soft_limit(stereo_reverb(b, 0.18), 0.78)
    sfx[("tic-tac-toe", "turn")] = soft_limit(stereo_reverb(bell_note(midi_to_hz(79), 0.16, 0.42), 0.22), 0.58)
    b = np.zeros(int(0.18 * SR))
    mix_at(b, wood_tap(520, 0.07, 0.6), 0.0)
    mix_at(b, bell_note(midi_to_hz(74), 0.13, 0.38), 0.045)
    sfx[("tic-tac-toe", "opponentMove")] = soft_limit(stereo_reverb(b, 0.20), 0.72)
    sfx[("tic-tac-toe", "win")] = chord_arpeggio([60, 64, 67, 72, 76], 0.065, 0.35, "marimba", 0.28)
    sfx[("tic-tac-toe", "draw")] = chord_arpeggio([65, 64, 62], 0.10, 0.28, "rhodes", 0.26)

    # --- 3. 2048 ---
    # Smooth wooden slide swoosh
    n = int(0.11 * SR)
    t = np.arange(n) / SR
    sw = bandpass_fft(RNG.standard_normal(n), 450, 2400) * env_ad(n, 0.015, 0.032) * 0.45
    mix_at(sw, sweep_tone(240, 390, 0.09, 0.32, False), 0.0)
    sfx[("2048", "move")] = soft_limit(stereo_reverb(sw, 0.12), 0.62)
    # Warm resonant merge bar (will also be pitch-shifted by tile level!)
    b = np.zeros(int(0.24 * SR))
    mix_at(b, marimba_note(midi_to_hz(64), 0.20, 0.78), 0.0)
    mix_at(b, bell_note(midi_to_hz(76), 0.18, 0.34), 0.015)
    sfx[("2048", "merge")] = soft_limit(stereo_reverb(b, 0.22), 0.80)
    sfx[("2048", "spawn")] = soft_limit(stereo_reverb(bell_note(midi_to_hz(84), 0.09, 0.32), 0.14), 0.45)
    sfx[("2048", "invalid")] = soft_limit(stereo_reverb(wood_tap(195, 0.095, 0.72), 0.10), 0.65)
    sfx[("2048", "achievement")] = chord_arpeggio([60, 64, 67, 71, 72, 76, 79], 0.065, 0.42, "bell", 0.34)
    sfx[("2048", "gameOver")] = chord_arpeggio([62, 60, 57, 53], 0.12, 0.40, "rhodes", 0.30)

    # --- 4. MEMORY MATCH ---
    # Realistic card flip foley
    n = int(0.11 * SR)
    t = np.arange(n) / SR
    card_air = bandpass_fft(RNG.standard_normal(n), 1200, 6800) * env_ad(n, 0.005, 0.022) * 0.65
    card_snap = bandpass_fft(RNG.standard_normal(n), 2400, 7500) * np.exp(-((t - 0.018) / 0.007) ** 2) * 0.55
    sfx[("memory-match", "flip")] = soft_limit(stereo_reverb(card_air + card_snap, 0.12), 0.72)
    sfx[("memory-match", "match")] = chord_arpeggio([67, 74], 0.065, 0.28, "bell", 0.25)
    b = np.zeros(int(0.22 * SR))
    mix_at(b, wood_tap(280, 0.08, 0.68), 0.0)
    mix_at(b, wood_tap(235, 0.09, 0.62), 0.075)
    sfx[("memory-match", "mismatch")] = soft_limit(stereo_reverb(b, 0.14), 0.68)
    sfx[("memory-match", "pairComplete")] = chord_arpeggio([72, 76, 79], 0.05, 0.24, "bell", 0.26)
    sfx[("memory-match", "complete")] = chord_arpeggio([60, 64, 67, 72, 76, 79, 84], 0.065, 0.40, "bell", 0.34)

    # --- 5. ROCK PAPER SCISSORS ---
    sfx[("rock-paper-scissors", "countdown")] = soft_limit(stereo_reverb(wood_tap(760, 0.08, 0.8), 0.14), 0.75)
    n = int(0.18 * SR)
    t = np.arange(n) / SR
    rev = bandpass_fft(RNG.standard_normal(n), 600, 4600) * env_ad(n, 0.012, 0.045) * 0.6
    mix_at(rev, sweep_tone(260, 620, 0.14, 0.65, True), 0.0)
    sfx[("rock-paper-scissors", "reveal")] = soft_limit(stereo_reverb(rev, 0.18), 0.80)
    sfx[("rock-paper-scissors", "win")] = chord_arpeggio([64, 68, 71, 76], 0.055, 0.30, "pluck", 0.25)
    sfx[("rock-paper-scissors", "loss")] = chord_arpeggio([60, 58, 55], 0.10, 0.30, "rhodes", 0.24)
    b = np.zeros(int(0.18 * SR))
    mix_at(b, wood_tap(540, 0.07, 0.68), 0.0)
    mix_at(b, wood_tap(540, 0.07, 0.60), 0.075)
    sfx[("rock-paper-scissors", "draw")] = soft_limit(stereo_reverb(b, 0.15), 0.72)
    sfx[("rock-paper-scissors", "newRound")] = chord_arpeggio([67, 72], 0.05, 0.18, "marimba", 0.18)
    sfx[("rock-paper-scissors", "opponentJoined")] = chord_arpeggio([64, 71], 0.07, 0.24, "bell", 0.25)
    sfx[("rock-paper-scissors", "opponentDisconnected")] = chord_arpeggio([67, 60], 0.09, 0.26, "rhodes", 0.25)

    # --- 6. BRICK BREAKER ---
    sfx[("brick-breaker", "launch")] = soft_limit(stereo_reverb(sweep_tone(240, 820, 0.18, 0.75, True), 0.18), 0.78)
    b = np.zeros(int(0.11 * SR))
    mix_at(b, wood_tap(420, 0.08, 0.82), 0.0)
    mix_at(b, sweep_tone(260, 390, 0.06, 0.35, False), 0.0)
    sfx[("brick-breaker", "paddleHit")] = soft_limit(stereo_reverb(b, 0.12), 0.78)
    sfx[("brick-breaker", "brickHit")] = soft_limit(stereo_reverb(wood_tap(980, 0.065, 0.72), 0.14), 0.72)
    # Crisp crystal brick destruction
    b = np.zeros(int(0.16 * SR))
    mix_at(b, marimba_note(midi_to_hz(79), 0.11, 0.65), 0.0)
    mix_at(b, bell_note(midi_to_hz(86), 0.12, 0.45), 0.015)
    crisp = bandpass_fft(RNG.standard_normal(int(0.06 * SR)), 2800, 8000) * env_ad(int(0.06 * SR), 0.002, 0.015) * 0.38
    mix_at(b, crisp, 0.0)
    sfx[("brick-breaker", "brickBreak")] = soft_limit(stereo_reverb(b, 0.18), 0.76)
    sfx[("brick-breaker", "powerUp")] = chord_arpeggio([69, 73, 76, 81], 0.045, 0.24, "bell", 0.28)
    sfx[("brick-breaker", "lifeLost")] = soft_limit(stereo_reverb(sweep_tone(480, 145, 0.34, 0.8, True), 0.22), 0.80)
    sfx[("brick-breaker", "levelComplete")] = chord_arpeggio([60, 64, 67, 72, 74, 79], 0.06, 0.34, "pluck", 0.28)
    sfx[("brick-breaker", "gameOver")] = chord_arpeggio([60, 58, 55, 51], 0.12, 0.38, "rhodes", 0.28)

    # --- 7. SUDOKU ---
    sfx[("sudoku", "select")] = soft_limit(stereo_reverb(wood_tap(1320, 0.042, 0.48), 0.08), 0.50)
    sfx[("sudoku", "correct")] = soft_limit(stereo_reverb(marimba_note(midi_to_hz(72), 0.14, 0.62), 0.18), 0.70)
    b = np.zeros(int(0.16 * SR))
    mix_at(b, wood_tap(220, 0.085, 0.65), 0.0)
    mix_at(b, wood_tap(190, 0.085, 0.52), 0.055)
    sfx[("sudoku", "incorrect")] = soft_limit(stereo_reverb(b, 0.12), 0.68)
    sfx[("sudoku", "hint")] = chord_arpeggio([76, 81, 88], 0.055, 0.28, "bell", 0.32)
    sfx[("sudoku", "complete")] = chord_arpeggio([60, 64, 67, 71, 74, 79, 84], 0.08, 0.50, "rhodes", 0.36)

    # --- 8. SLIDING PUZZLE ---
    n = int(0.095 * SR)
    sl = bandpass_fft(RNG.standard_normal(n), 700, 3200) * env_ad(n, 0.008, 0.025) * 0.42
    sl += wood_tap(560, 0.075, 0.68)[:n] if len(wood_tap(560, 0.075, 0.68)) >= n else np.pad(wood_tap(560, 0.075, 0.68), (0, n - len(wood_tap(560, 0.075, 0.68))))
    sfx[("sliding-puzzle", "slide")] = soft_limit(stereo_reverb(sl, 0.12), 0.72)
    sfx[("sliding-puzzle", "invalid")] = soft_limit(stereo_reverb(wood_tap(210, 0.08, 0.62), 0.08), 0.60)
    b = np.zeros(int(0.15 * SR))
    mix_at(b, wood_tap(640, 0.06, 0.55), 0.0)
    mix_at(b, marimba_note(midi_to_hz(74), 0.12, 0.52), 0.015)
    sfx[("sliding-puzzle", "tilePlaced")] = soft_limit(stereo_reverb(b, 0.18), 0.74)
    sfx[("sliding-puzzle", "solved")] = chord_arpeggio([62, 66, 69, 74, 78, 81], 0.065, 0.38, "marimba", 0.30)

    # --- 9. WORD GUESS ---
    sfx[("word-guess", "keyInput")] = soft_limit(stereo_reverb(wood_tap(1450, 0.045, 0.58), 0.06), 0.58)
    b = np.zeros(int(0.12 * SR))
    mix_at(b, wood_tap(820, 0.06, 0.65), 0.0)
    mix_at(b, marimba_note(midi_to_hz(67), 0.09, 0.40), 0.018)
    sfx[("word-guess", "submit")] = soft_limit(stereo_reverb(b, 0.14), 0.70)
    sfx[("word-guess", "correctLetter")] = soft_limit(stereo_reverb(bell_note(midi_to_hz(79), 0.18, 0.58), 0.22), 0.72)
    sfx[("word-guess", "incorrectLetter")] = soft_limit(stereo_reverb(wood_tap(260, 0.085, 0.62), 0.10), 0.64)
    sfx[("word-guess", "correctWord")] = chord_arpeggio([64, 68, 71, 76, 80], 0.065, 0.36, "bell", 0.30)
    sfx[("word-guess", "failedAttempt")] = chord_arpeggio([59, 57, 54], 0.10, 0.32, "rhodes", 0.24)
    sfx[("word-guess", "complete")] = chord_arpeggio([60, 64, 67, 72, 76, 84], 0.07, 0.42, "rhodes", 0.32)

    # --- 10. FLAPPY / SKY HOPPER ---
    # Breezy feathered wing whoosh
    n = int(0.13 * SR)
    t = np.arange(n) / SR
    whoosh = bandpass_fft(RNG.standard_normal(n), 500, 3200) * env_ad(n, 0.014, 0.035) * 0.55
    mix_at(whoosh, sweep_tone(290, 540, 0.11, 0.48, False), 0.0)
    sfx[("flappy-game", "flap")] = soft_limit(stereo_reverb(whoosh, 0.14), 0.70)
    sfx[("flappy-game", "score")] = chord_arpeggio([76, 83], 0.045, 0.22, "bell", 0.24)
    n = int(0.24 * SR)
    t = np.arange(n) / SR
    col = bandpass_fft(RNG.standard_normal(n), 200, 1400) * np.exp(-t / 0.04) * 0.48
    mix_at(col, sweep_tone(180, 58, 0.20, 0.85, False), 0.0)
    sfx[("flappy-game", "collision")] = soft_limit(stereo_reverb(col, 0.18), 0.82)
    sfx[("flappy-game", "gameOver")] = chord_arpeggio([67, 64, 60, 55], 0.10, 0.32, "marimba", 0.26)
    sfx[("flappy-game", "newHighScore")] = chord_arpeggio([67, 71, 74, 79, 83, 86], 0.055, 0.36, "bell", 0.32)

    return sfx


# ==============================================================================
# SEAMLESS BACKGROUND MUSIC GENERATORS
# ==============================================================================

def synth_loop_track(
    bpm: float,
    bars: int,
    chords: list[list[int]],
    melody: list[tuple[float, int, float]],
    bass_pattern: list[tuple[float, int, float]],
    voice: str = "rhodes",
    melody_voice: str = "marimba",
    percussion: str = "none",
    pad_level: float = 0.22,
    reverb_mix: float = 0.28,
) -> np.ndarray:
    """
    Generate an exact bar-aligned seamlessly loopable stereo track.
    All decay tails wrap around cleanly to frame 0 via mix_wrap!
    """
    beat_s = 60.0 / bpm
    total_beats = bars * 4
    total_s = total_beats * beat_s
    n = int(round(total_s * SR))
    mono = np.zeros(n, dtype=np.float64)

    # 1. Warm pad / chord bed (1 chord per bar)
    for bar_idx in range(bars):
        chord = chords[bar_idx % len(chords)]
        start_s = bar_idx * 4.0 * beat_s
        dur_s = 4.0 * beat_s
        for m in chord:
            hz = midi_to_hz(m)
            if voice == "pad":
                cn = int(dur_s * SR)
                t = np.arange(cn) / SR
                env = env_adsr(cn, 0.35, 0.4, 0.72, 0.45)
                tone = (
                    np.sin(2 * math.pi * hz * t)
                    + 0.25 * np.sin(2 * math.pi * hz * 1.003 * t)
                    + 0.14 * np.sin(2 * math.pi * hz * 2.0 * t)
                ) * env * pad_level * 0.42
                mix_wrap(mono, tone, start_s, 1.0)
            else:
                clip = rhodes_note(hz, dur_s * 0.96, pad_level * 0.48)
                mix_wrap(mono, clip, start_s, 1.0)

    # 2. Bassline
    for beat_pos, midi_n, dur_beats in bass_pattern:
        start_s = (beat_pos % total_beats) * beat_s
        dur_s = dur_beats * beat_s
        cn = int(dur_s * SR)
        t = np.arange(cn) / SR
        hz = midi_to_hz(midi_n)
        bass = (
            np.sin(2 * math.pi * hz * t)
            + 0.25 * np.sin(2 * math.pi * hz * 2.0 * t) * np.exp(-t / 0.14)
        ) * env_adsr(cn, 0.012, 0.12, 0.6, 0.08) * 0.28
        mix_wrap(mono, bass, start_s, 1.0)

    # 3. Melody motif
    for beat_pos, midi_n, dur_beats in melody:
        start_s = (beat_pos % total_beats) * beat_s
        dur_s = max(0.14, dur_beats * beat_s)
        hz = midi_to_hz(midi_n)
        if melody_voice == "bell":
            clip = bell_note(hz, dur_s, 0.28)
        elif melody_voice == "pluck":
            clip = plucked_note(hz, dur_s, 0.32, brightness=0.55)
        elif melody_voice == "rhodes":
            clip = rhodes_note(hz, dur_s, 0.30)
        else:
            clip = marimba_note(hz, dur_s, 0.34)
        mix_wrap(mono, clip, start_s, 1.0)

    # 4. Optional soft percussion groove
    if percussion != "none":
        hat_n = int(0.035 * SR)
        hat_noise = bandpass_fft(RNG.standard_normal(hat_n), 5500, 11000) * env_ad(hat_n, 0.002, 0.010) * 0.10
        kick_n = int(0.11 * SR)
        kick = sweep_tone(120, 46, 0.10, 0.32, False)
        rim = wood_tap(920, 0.045, 0.16)

        for step in range(total_beats * 2):
            pos_s = (step * 0.5) * beat_s
            if percussion == "arcade":
                if step % 2 == 1:
                    mix_wrap(mono, hat_noise, pos_s, 0.8)
                if step % 4 == 0:
                    mix_wrap(mono, kick, pos_s, 0.75)
                if step % 4 == 2:
                    mix_wrap(mono, rim, pos_s, 0.7)
            elif percussion == "light":
                if step % 2 == 1:
                    mix_wrap(mono, hat_noise, pos_s, 0.55)
                if step % 8 == 0:
                    mix_wrap(mono, kick, pos_s, 0.45)

    # Stereo widen + gentle mastering level (-16 to -18 LUFS feel so SFX stand out)
    stereo = stereo_reverb(mono, mix=reverb_mix, decay=0.35)
    return soft_limit(stereo, target_peak=0.46)


def build_all_music() -> dict[str, np.ndarray]:
    music: dict[str, np.ndarray] = {}

    # 1. Snake — Light bouncy arcade groove (116 BPM, 8 bars)
    music["snake"] = synth_loop_track(
        bpm=116,
        bars=8,
        chords=[[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
        bass_pattern=[
            (b * 4 + o, n, 0.75)
            for b, n in enumerate([48, 45, 41, 43, 48, 45, 41, 43])
            for o in (0.0, 1.5, 2.5)
        ],
        melody=[
            (0.0, 72, 0.5), (0.5, 76, 0.5), (1.0, 79, 0.75), (2.0, 76, 0.5), (3.0, 74, 0.75),
            (4.0, 72, 0.5), (4.5, 69, 0.5), (5.0, 72, 1.0), (6.5, 76, 0.75),
            (8.0, 77, 0.5), (8.5, 76, 0.5), (9.0, 74, 0.75), (10.0, 72, 0.75), (11.0, 69, 0.75),
            (12.0, 71, 0.5), (12.5, 74, 0.5), (13.0, 79, 1.0), (14.5, 74, 0.75),
            (16.0, 76, 0.5), (16.5, 79, 0.5), (17.0, 84, 0.75), (18.0, 79, 0.5), (19.0, 76, 0.75),
            (20.0, 72, 0.5), (20.5, 76, 0.5), (21.0, 79, 1.0), (22.5, 76, 0.75),
            (24.0, 77, 0.5), (24.5, 81, 0.5), (25.0, 79, 0.75), (26.0, 76, 0.75), (27.0, 72, 0.75),
            (28.0, 74, 0.75), (29.0, 71, 0.75), (30.0, 72, 1.5),
        ],
        voice="rhodes",
        melody_voice="marimba",
        percussion="light",
        pad_level=0.20,
    )

    # 2. Tic Tac Toe — Calm background ambience (84 BPM, 8 bars)
    music["tic-tac-toe"] = synth_loop_track(
        bpm=84,
        bars=8,
        chords=[[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]],
        bass_pattern=[(b * 4, n, 3.5) for b, n in enumerate([48, 45, 41, 43, 48, 45, 41, 43])],
        melody=[
            (0.5, 76, 1.5), (2.5, 74, 1.2),
            (4.5, 72, 1.5), (6.5, 71, 1.2),
            (8.5, 69, 1.5), (10.5, 72, 1.2),
            (12.5, 74, 2.0),
            (16.5, 79, 1.5), (18.5, 76, 1.2),
            (20.5, 74, 1.5), (22.5, 72, 1.2),
            (24.5, 76, 1.5), (26.5, 72, 1.2),
            (28.5, 74, 1.2), (30.0, 71, 1.5),
        ],
        voice="pad",
        melody_voice="rhodes",
        percussion="none",
        pad_level=0.24,
        reverb_mix=0.34,
    )

    # 3. 2048 — Relaxing puzzle music (92 BPM, 8 bars)
    music["2048"] = synth_loop_track(
        bpm=92,
        bars=8,
        chords=[[58, 62, 65, 69], [55, 58, 62, 65], [51, 55, 58, 62], [53, 57, 60, 65]],
        bass_pattern=[(b * 4, n, 2.0) for b, n in enumerate([46, 43, 39, 41, 46, 43, 39, 41])],
        melody=[
            (0.0, 70, 0.75), (1.0, 74, 0.75), (2.0, 77, 1.0), (3.5, 74, 0.5),
            (4.0, 72, 1.0), (5.5, 70, 0.75), (6.5, 67, 1.2),
            (8.0, 70, 0.75), (9.0, 74, 0.75), (10.0, 75, 1.0), (11.5, 74, 0.5),
            (12.0, 72, 1.5), (14.0, 69, 1.5),
            (16.0, 74, 0.75), (17.0, 77, 0.75), (18.0, 81, 1.0), (19.5, 77, 0.5),
            (20.0, 74, 1.0), (21.5, 70, 0.75), (22.5, 72, 1.2),
            (24.0, 75, 0.75), (25.0, 74, 0.75), (26.0, 70, 1.0), (27.5, 67, 0.5),
            (28.0, 69, 1.5), (30.0, 72, 1.5),
        ],
        voice="rhodes",
        melody_voice="marimba",
        percussion="none",
        pad_level=0.22,
        reverb_mix=0.32,
    )

    # 4. Memory Match — Playful light music (108 BPM, 8 bars)
    music["memory-match"] = synth_loop_track(
        bpm=108,
        bars=8,
        chords=[[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]],
        bass_pattern=[
            (b * 4 + o, n, 0.5)
            for b, n in enumerate([50, 47, 43, 45, 50, 47, 43, 45])
            for o in (0.0, 2.0)
        ],
        melody=[
            (0.0, 74, 0.5), (0.5, 78, 0.5), (1.0, 81, 0.5), (2.0, 78, 0.5), (3.0, 76, 0.5),
            (4.0, 74, 0.5), (5.0, 71, 0.5), (6.0, 74, 0.75), (7.0, 78, 0.5),
            (8.0, 79, 0.5), (8.5, 78, 0.5), (9.0, 74, 0.5), (10.0, 71, 0.5), (11.0, 74, 0.5),
            (12.0, 76, 0.75), (13.5, 73, 0.5), (14.5, 76, 0.75),
            (16.0, 81, 0.5), (16.5, 78, 0.5), (17.0, 81, 0.5), (18.0, 86, 0.75), (19.0, 81, 0.5),
            (20.0, 78, 0.5), (21.0, 74, 0.5), (22.0, 78, 0.75),
            (24.0, 79, 0.5), (25.0, 76, 0.5), (26.0, 74, 0.5), (27.0, 71, 0.5),
            (28.0, 73, 0.5), (29.0, 76, 0.5), (30.0, 74, 1.5),
        ],
        voice="rhodes",
        melody_voice="bell",
        percussion="light",
        pad_level=0.18,
    )

    # 5. Rock Paper Scissors — Energetic arcade music (124 BPM, 8 bars)
    music["rock-paper-scissors"] = synth_loop_track(
        bpm=124,
        bars=8,
        chords=[[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]],
        bass_pattern=[
            (b * 4 + o, n, 0.45)
            for b, n in enumerate([48, 43, 45, 41, 48, 43, 45, 43])
            for o in (0.0, 0.5, 1.5, 2.0, 3.0)
        ],
        melody=[
            (0.0, 72, 0.5), (0.5, 76, 0.5), (1.5, 79, 0.5), (2.5, 76, 0.5), (3.0, 79, 0.5),
            (4.0, 74, 0.5), (5.0, 79, 0.5), (6.0, 74, 0.5), (7.0, 71, 0.5),
            (8.0, 72, 0.5), (9.0, 76, 0.5), (10.0, 81, 0.75), (11.0, 79, 0.5),
            (12.0, 77, 0.5), (12.5, 76, 0.5), (13.0, 72, 0.75), (14.5, 74, 0.5),
            (16.0, 76, 0.5), (17.0, 79, 0.5), (18.0, 84, 0.75), (19.0, 79, 0.5),
            (20.0, 79, 0.5), (21.0, 74, 0.5), (22.0, 79, 0.75), (23.0, 76, 0.5),
            (24.0, 72, 0.5), (25.0, 76, 0.5), (26.0, 79, 0.5), (27.0, 76, 0.5),
            (28.0, 74, 0.5), (29.0, 71, 0.5), (30.0, 72, 1.25),
        ],
        voice="rhodes",
        melody_voice="pluck",
        percussion="arcade",
        pad_level=0.18,
    )

    # 6. Brick Breaker — Retro arcade music (128 BPM, 8 bars)
    music["brick-breaker"] = synth_loop_track(
        bpm=128,
        bars=8,
        chords=[[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]],
        bass_pattern=[
            (b * 4 + o, n, 0.45)
            for b, n in enumerate([45, 41, 48, 43, 45, 41, 48, 43])
            for o in (0.0, 1.0, 2.0, 2.5, 3.0)
        ],
        melody=[
            (0.0, 69, 0.5), (0.5, 72, 0.5), (1.0, 76, 0.5), (1.5, 72, 0.5), (2.0, 76, 0.5), (3.0, 81, 0.75),
            (4.0, 77, 0.5), (4.5, 72, 0.5), (5.0, 77, 0.5), (6.0, 76, 0.5), (7.0, 72, 0.5),
            (8.0, 76, 0.5), (8.5, 79, 0.5), (9.0, 84, 0.75), (10.5, 79, 0.5), (11.0, 76, 0.5),
            (12.0, 74, 0.5), (12.5, 79, 0.5), (13.0, 74, 0.5), (14.0, 71, 0.75),
            (16.0, 81, 0.5), (16.5, 76, 0.5), (17.0, 72, 0.5), (18.0, 76, 0.5), (19.0, 79, 0.75),
            (20.0, 77, 0.5), (21.0, 76, 0.5), (22.0, 72, 0.75),
            (24.0, 76, 0.5), (24.5, 79, 0.5), (25.0, 84, 0.5), (26.0, 83, 0.5), (27.0, 79, 0.5),
            (28.0, 74, 0.5), (29.0, 76, 0.5), (30.0, 71, 1.25),
        ],
        voice="rhodes",
        melody_voice="pluck",
        percussion="arcade",
        pad_level=0.16,
    )

    # 7. Sudoku — Relaxing focus music (76 BPM, 8 bars)
    music["sudoku"] = synth_loop_track(
        bpm=76,
        bars=8,
        chords=[[60, 64, 67, 74], [57, 60, 64, 71], [53, 57, 60, 67], [55, 59, 62, 69]],
        bass_pattern=[(b * 4, n, 3.8) for b, n in enumerate([48, 45, 41, 43, 48, 45, 41, 43])],
        melody=[
            (0.0, 72, 1.5), (2.0, 76, 1.8),
            (4.0, 71, 1.5), (6.0, 74, 1.8),
            (8.0, 69, 1.5), (10.0, 72, 1.8),
            (12.0, 74, 2.5),
            (16.0, 76, 1.5), (18.0, 79, 1.8),
            (20.0, 74, 1.5), (22.0, 72, 1.8),
            (24.0, 72, 1.5), (26.0, 69, 1.8),
            (28.0, 71, 2.8),
        ],
        voice="pad",
        melody_voice="rhodes",
        percussion="none",
        pad_level=0.25,
        reverb_mix=0.36,
    )

    # 8. Sliding Puzzle — Gentle puzzle music (96 BPM, 8 bars)
    music["sliding-puzzle"] = synth_loop_track(
        bpm=96,
        bars=8,
        chords=[[64, 67, 71], [60, 64, 67], [62, 66, 69], [59, 62, 66]],
        bass_pattern=[(b * 4, n, 2.5) for b, n in enumerate([52, 48, 50, 47, 52, 48, 50, 47])],
        melody=[
            (0.0, 76, 0.75), (1.0, 79, 0.75), (2.0, 83, 1.0), (3.0, 79, 0.75),
            (4.0, 76, 1.0), (5.5, 72, 0.75), (6.5, 76, 1.0),
            (8.0, 74, 0.75), (9.0, 78, 0.75), (10.0, 81, 1.0), (11.0, 78, 0.75),
            (12.0, 74, 1.5), (14.0, 71, 1.5),
            (16.0, 79, 0.75), (17.0, 83, 0.75), (18.0, 86, 1.0), (19.0, 83, 0.75),
            (20.0, 79, 1.0), (21.5, 76, 0.75), (22.5, 79, 1.0),
            (24.0, 78, 0.75), (25.0, 81, 0.75), (26.0, 78, 1.0), (27.0, 74, 0.75),
            (28.0, 76, 1.5), (30.0, 74, 1.5),
        ],
        voice="rhodes",
        melody_voice="marimba",
        percussion="none",
        pad_level=0.20,
        reverb_mix=0.30,
    )

    # 9. Word Guess — Thoughtful ambient music (82 BPM, 8 bars)
    music["word-guess"] = synth_loop_track(
        bpm=82,
        bars=8,
        chords=[[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 67]],
        bass_pattern=[(b * 4, n, 3.6) for b, n in enumerate([45, 41, 48, 43, 45, 41, 48, 43])],
        melody=[
            (0.5, 72, 1.2), (2.0, 76, 1.5),
            (4.5, 72, 1.2), (6.0, 69, 1.5),
            (8.5, 71, 1.2), (10.0, 76, 1.5),
            (12.5, 74, 2.2),
            (16.5, 76, 1.2), (18.0, 79, 1.5),
            (20.5, 76, 1.2), (22.0, 72, 1.5),
            (24.5, 74, 1.2), (26.0, 72, 1.5),
            (28.5, 71, 2.2),
        ],
        voice="pad",
        melody_voice="bell",
        percussion="none",
        pad_level=0.24,
        reverb_mix=0.36,
    )

    # 10. Sky Hopper (Flappy) — Cheerful arcade music (120 BPM, 8 bars)
    music["flappy-game"] = synth_loop_track(
        bpm=120,
        bars=8,
        chords=[[65, 69, 72], [60, 64, 67], [62, 65, 69], [58, 62, 65]],
        bass_pattern=[
            (b * 4 + o, n, 0.5)
            for b, n in enumerate([53, 48, 50, 46, 53, 48, 50, 48])
            for o in (0.0, 1.0, 2.0, 3.0)
        ],
        melody=[
            (0.0, 77, 0.5), (0.5, 81, 0.5), (1.0, 84, 0.75), (2.0, 81, 0.5), (3.0, 77, 0.5),
            (4.0, 79, 0.5), (4.5, 76, 0.5), (5.0, 79, 0.75), (6.0, 84, 0.75),
            (8.0, 81, 0.5), (8.5, 77, 0.5), (9.0, 74, 0.75), (10.0, 77, 0.5), (11.0, 81, 0.5),
            (12.0, 79, 0.75), (13.0, 77, 0.75), (14.0, 74, 1.0),
            (16.0, 77, 0.5), (16.5, 81, 0.5), (17.0, 86, 0.75), (18.0, 84, 0.5), (19.0, 81, 0.5),
            (20.0, 79, 0.5), (21.0, 84, 0.5), (22.0, 79, 1.0),
            (24.0, 81, 0.5), (25.0, 77, 0.5), (26.0, 79, 0.5), (27.0, 76, 0.5),
            (28.0, 77, 1.5), (30.0, 72, 1.25),
        ],
        voice="rhodes",
        melody_voice="marimba",
        percussion="light",
        pad_level=0.18,
    )

    return music


def write_wav(path: Path, stereo: np.ndarray) -> None:
    pcm = np.clip(stereo, -1.0, 1.0)
    int16 = (pcm * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(int16.tobytes())


def encode_pair(args: tuple[Path, Path, str]) -> str:
    wav_path, out_base, kind = args
    out_base.parent.mkdir(parents=True, exist_ok=True)
    ogg_path = out_base.with_suffix(".ogg")
    mp3_path = out_base.with_suffix(".mp3")

    q_ogg = "4" if kind == "sfx" else "3"
    br_mp3 = "128k" if kind == "sfx" else "96k"

    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(wav_path),
            "-c:a", "libvorbis", "-q:a", q_ogg,
            str(ogg_path),
        ],
        check=True,
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(wav_path),
            "-c:a", "libmp3lame", "-b:a", br_mp3,
            str(mp3_path),
        ],
        check=True,
    )
    return str(out_base.relative_to(ROOT))


def main() -> None:
    print("Synthesizing SFX assets...")
    sfx_map = build_all_sfx()
    print(f"Synthesized {len(sfx_map)} SFX clips. Synthesizing 10 background music tracks...")
    music_map = build_all_music()
    print(f"Synthesized {len(music_map)} music tracks. Encoding to OGG + MP3 via ffmpeg...")

    jobs: list[tuple[Path, Path, str]] = []
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        for (group, name), audio in sfx_map.items():
            wav_p = tmp / f"sfx_{group}_{name}.wav"
            write_wav(wav_p, audio)
            jobs.append((wav_p, OUT_SFX / group / name, "sfx"))

        for slug, audio in music_map.items():
            wav_p = tmp / f"music_{slug}.wav"
            write_wav(wav_p, audio)
            jobs.append((wav_p, OUT_MUSIC / slug, "music"))

        with ThreadPoolExecutor(max_workers=6) as pool:
            results = list(pool.map(encode_pair, jobs))

    print(f"Successfully generated {len(results)} audio assets ({len(results) * 2} files: .ogg + .mp3).")


if __name__ == "__main__":
    main()
