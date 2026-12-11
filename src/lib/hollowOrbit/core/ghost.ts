/**
 * Run-length compressed Time Trial Ghost recorder & deterministic playback.
 * Keeps localStorage ghost payloads tiny (~100-400 bytes per level).
 */
import type { FrameInput, GhostRecording, GhostSpan } from "./types";

export class GhostRecorder {
  private spans: GhostSpan[] = [];

  record(input: FrameInput): void {
    const flip: 0 | 1 = input.flipPressed ? 1 : 0;
    const last = this.spans[this.spans.length - 1];
    if (last && last.steer === input.steer && last.flip === flip && flip === 0) {
      last.ticks += 1;
    } else {
      this.spans.push({ steer: input.steer, flip, ticks: 1 });
    }
  }

  export(levelId: string, timeSec: number, flips: number): GhostRecording {
    return {
      levelId,
      timeSec: Number(timeSec.toFixed(2)),
      flips,
      spans: this.spans.map((s) => ({ ...s })),
    };
  }

  reset(): void {
    this.spans = [];
  }
}

export class GhostPlayback {
  private spans: readonly GhostSpan[];
  private spanIdx = 0;
  private tickInSpan = 0;

  constructor(recording: GhostRecording | null) {
    this.spans = recording?.spans ?? [];
  }

  nextInput(): FrameInput {
    if (this.spanIdx >= this.spans.length) {
      return { steer: 0, flipPressed: false };
    }
    const span = this.spans[this.spanIdx]!;
    const out: FrameInput = {
      steer: span.steer,
      flipPressed: span.flip === 1,
    };
    this.tickInSpan += 1;
    if (this.tickInSpan >= span.ticks) {
      this.spanIdx += 1;
      this.tickInSpan = 0;
    }
    return out;
  }

  reset(): void {
    this.spanIdx = 0;
    this.tickInSpan = 0;
  }
}
