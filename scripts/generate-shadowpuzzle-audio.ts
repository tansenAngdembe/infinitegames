/**
 * Generates original, royalty-free warm fantasy WAV audio clips in
 * `public/audio/shadow-puzzle/` for Howler.js playback.
 */
import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.join(process.cwd(), "public", "audio", "shadow-puzzle");
const SAMPLE_RATE = 22050;

function writeWav(filename: string, samples: Float32Array): void {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path.join(OUT_DIR, filename), buffer);
}

function makeTone(
  durationSec: number,
  fn: (t: number, progress: number) => number
): Float32Array {
  const len = Math.floor(SAMPLE_RATE * durationSec);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = fn(t, i / len);
  }
  return out;
}

fs.mkdirSync(OUT_DIR, { recursive: true });

// 1. Ambient magical music-box loop (6.0s seamless gentle arpeggio)
const notes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 349.23, 440.0, 523.25, 440.0, 349.23];
writeWav(
  "ambient.wav",
  makeTone(6.0, (t, p) => {
    const pad =
      Math.sin(2 * Math.PI * 130.81 * t) * 0.14 +
      Math.sin(2 * Math.PI * 196.0 * t) * 0.08;
    const stepDur = 0.5;
    const stepIdx = Math.floor(t / stepDur) % notes.length;
    const localT = t % stepDur;
    const freq = notes[stepIdx];
    const env = Math.exp(-localT * 5.2) * Math.min(1, localT * 60);
    const bell =
      (Math.sin(2 * Math.PI * freq * t) +
        0.35 * Math.sin(2 * Math.PI * freq * 2 * t)) *
      env *
      0.18;
    const loopFade = Math.min(1, p * 25) * Math.min(1, (1 - p) * 25);
    return (pad + bell) * loopFade;
  })
);

// 2. Object select chime
writeWav(
  "select.wav",
  makeTone(0.18, (t) => {
    const env = Math.exp(-t * 18);
    return (
      (Math.sin(2 * Math.PI * 520 * t) + 0.4 * Math.sin(2 * Math.PI * 780 * t)) *
      env *
      0.32
    );
  })
);

// 3. Wooden object rotate click
writeWav(
  "rotate.wav",
  makeTone(0.09, (t) => {
    const env = Math.exp(-t * 42);
    const freq = 260 + 180 * Math.exp(-t * 30);
    return Math.sin(2 * Math.PI * freq * t) * env * 0.3;
  })
);

// 4. Soft glowing footstep
writeWav(
  "footstep.wav",
  makeTone(0.07, (t) => {
    const env = Math.exp(-t * 50);
    return Math.sin(2 * Math.PI * (150 - t * 600) * t) * env * 0.25;
  })
);

// 5. Jump whoosh
writeWav(
  "jump.wav",
  makeTone(0.2, (t) => {
    const env = Math.exp(-t * 14);
    const freq = 280 + t * 1400;
    return Math.sin(2 * Math.PI * freq * t) * env * 0.28;
  })
);

// 6. Soft landing thud
writeWav(
  "land.wav",
  makeTone(0.11, (t) => {
    const env = Math.exp(-t * 34);
    return Math.sin(2 * Math.PI * (120 - t * 420) * t) * env * 0.34;
  })
);

// 7. Lantern low-energy pulse
writeWav(
  "lantern.wav",
  makeTone(0.28, (t) => {
    const env = Math.exp(-t * 9);
    return Math.sin(2 * Math.PI * 330 * t) * env * 0.24;
  })
);

// 8. Victory chime arpeggio
writeWav(
  "victory.wav",
  makeTone(0.95, (t) => {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    let sum = 0;
    chord.forEach((f, idx) => {
      const start = idx * 0.09;
      if (t >= start) {
        const lt = t - start;
        sum += Math.sin(2 * Math.PI * f * lt) * Math.exp(-lt * 3.8) * 0.24;
      }
    });
    return sum;
  })
);

// 9. Failure / lantern expired descending tone
writeWav(
  "fail.wav",
  makeTone(0.6, (t) => {
    const env = Math.exp(-t * 4.5);
    const freq = 340 * Math.exp(-t * 1.4);
    return (
      (Math.sin(2 * Math.PI * freq * t) +
        0.3 * Math.sin(2 * Math.PI * freq * 1.5 * t)) *
      env *
      0.32
    );
  })
);

// 10. UI button click
writeWav(
  "click.wav",
  makeTone(0.06, (t) => {
    const env = Math.exp(-t * 58);
    return Math.sin(2 * Math.PI * 640 * t) * env * 0.26;
  })
);

console.log("Generated 10 original WAV audio files in", OUT_DIR);
