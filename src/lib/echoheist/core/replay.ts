import type {
  QuantizedInput,
  RawInput,
  ReplayRecording,
  ReplaySegment,
} from "./types";

const AXIS_RANGE = 7;

function clampInt(value: number, min: number, max: number): number {
  const rounded = Math.round(value);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

/**
 * Quantizes analog or digital movement into deterministic signed integers [-7, 7]
 * so desktop WASD, mobile virtual joystick, and gamepad replay bit-for-bit identically.
 */
export function quantizeInput(raw: RawInput): QuantizedInput {
  let mx = Number.isFinite(raw.moveX) ? raw.moveX : 0;
  let my = Number.isFinite(raw.moveY) ? raw.moveY : 0;
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  if (len < 0.08) {
    mx = 0;
    my = 0;
  }
  return {
    ix: clampInt(mx * AXIS_RANGE, -AXIS_RANGE, AXIS_RANGE),
    iy: clampInt(my * AXIS_RANGE, -AXIS_RANGE, AXIS_RANGE),
    sneak: Boolean(raw.sneak),
    usePowerUp: Boolean(raw.usePowerUp),
  };
}

/**
 * Packs a QuantizedInput into a compact 10-bit unsigned integer:
 * bits 0..3 : ix + 7 (0..14)
 * bits 4..7 : iy + 7 (0..14)
 * bit  8    : sneak
 * bit  9    : usePowerUp
 */
export function packInput(input: QuantizedInput): number {
  const xBits = clampInt(input.ix, -AXIS_RANGE, AXIS_RANGE) + AXIS_RANGE;
  const yBits = clampInt(input.iy, -AXIS_RANGE, AXIS_RANGE) + AXIS_RANGE;
  const sneakBit = input.sneak ? 1 << 8 : 0;
  const powerBit = input.usePowerUp ? 1 << 9 : 0;
  return xBits | (yBits << 4) | sneakBit | powerBit;
}

export function unpackInput(code: number): QuantizedInput {
  const ix = (code & 0x0f) - AXIS_RANGE;
  const iy = ((code >> 4) & 0x0f) - AXIS_RANGE;
  const sneak = Boolean(code & (1 << 8));
  const usePowerUp = Boolean(code & (1 << 9));
  return { ix, iy, sneak, usePowerUp };
}

/** Converts quantized integer axes back to a normalized floating-point movement vector */
export function quantizedToUnitVector(input: QuantizedInput): {
  x: number;
  y: number;
  magnitude: number;
} {
  if (input.ix === 0 && input.iy === 0) {
    return { x: 0, y: 0, magnitude: 0 };
  }
  const fx = input.ix / AXIS_RANGE;
  const fy = input.iy / AXIS_RANGE;
  const len = Math.hypot(fx, fy);
  if (len <= 0.0001) return { x: 0, y: 0, magnitude: 0 };
  const clampedMag = Math.min(1, len);
  return {
    x: (fx / len) * clampedMag,
    y: (fy / len) * clampedMag,
    magnitude: clampedMag,
  };
}

/** Run-length encode an array of packed per-tick input codes */
export function encodeReplay(
  codes: readonly number[],
  meta: { seed: number; round: number; startX: number; startY: number }
): ReplayRecording {
  const segments: ReplaySegment[] = [];
  for (let i = 0; i < codes.length; i++) {
    const code = codes[i];
    const last = segments[segments.length - 1];
    if (last && last.code === code) {
      last.count += 1;
    } else {
      segments.push({ code, count: 1 });
    }
  }
  return {
    version: 1,
    seed: meta.seed,
    round: meta.round,
    startX: meta.startX,
    startY: meta.startY,
    totalTicks: codes.length,
    segments,
  };
}

/** Decode an RLE ReplayRecording back into exact per-tick packed input codes */
export function decodeReplay(recording: ReplayRecording): number[] {
  const out: number[] = [];
  for (let i = 0; i < recording.segments.length; i++) {
    const seg = recording.segments[i];
    for (let c = 0; c < seg.count; c++) {
      out.push(seg.code);
    }
  }
  return out;
}

/** Compact ASCII serialization for storage/testing */
export function serializeReplay(recording: ReplayRecording): string {
  const body = recording.segments
    .map((s) => `${s.code.toString(36)}:${s.count.toString(36)}`)
    .join(",");
  return `EH1|${recording.seed}|${recording.round}|${recording.startX.toFixed(4)}|${recording.startY.toFixed(4)}|${recording.totalTicks}|${body}`;
}

export function deserializeReplay(raw: string): ReplayRecording {
  const parts = raw.split("|");
  if (parts.length !== 7 || parts[0] !== "EH1") {
    throw new Error("Invalid Echo Heist replay format");
  }
  const seed = Number.parseInt(parts[1], 10);
  const round = Number.parseInt(parts[2], 10);
  const startX = Number.parseFloat(parts[3]);
  const startY = Number.parseFloat(parts[4]);
  const totalTicks = Number.parseInt(parts[5], 10);
  const segments: ReplaySegment[] = [];
  if (parts[6].length > 0) {
    for (const token of parts[6].split(",")) {
      const [cStr, nStr] = token.split(":");
      segments.push({
        code: Number.parseInt(cStr, 36),
        count: Number.parseInt(nStr, 36),
      });
    }
  }
  return {
    version: 1,
    seed,
    round,
    startX,
    startY,
    totalTicks,
    segments,
  };
}

/** Incremental RLE recorder pushed once per 60 Hz simulation tick */
export class ReplayRecorder {
  private segments: ReplaySegment[] = [];
  private totalTicks = 0;

  push(input: QuantizedInput): number {
    const code = packInput(input);
    const last = this.segments[this.segments.length - 1];
    if (last && last.code === code) {
      last.count += 1;
    } else {
      this.segments.push({ code, count: 1 });
    }
    this.totalTicks += 1;
    return code;
  }

  getTickCount(): number {
    return this.totalTicks;
  }

  finish(meta: {
    seed: number;
    round: number;
    startX: number;
    startY: number;
  }): ReplayRecording {
    return {
      version: 1,
      seed: meta.seed,
      round: meta.round,
      startX: meta.startX,
      startY: meta.startY,
      totalTicks: this.totalTicks,
      segments: this.segments.map((s) => ({ ...s })),
    };
  }
}
