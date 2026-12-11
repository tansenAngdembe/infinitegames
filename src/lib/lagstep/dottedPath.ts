export interface DottedPathPoint {
  x: number;
  z: number;
  /** Normalized progress 0 (at orb) -> 1 (at runner) for fade-out toward runner */
  progress: number;
}

/**
 * Places evenly spaced dots along a polyline at a fixed world arc-length interval,
 * with a gentle animated flow offset toward the runner.
 * Guarantees crisp evenly spaced dots on both straight and curved paths — never a solid line.
 */
export function sampleArcLengthDots(
  pathFromOrbToRunner: ReadonlyArray<{ x: number; z: number }>,
  spacing = 0.36,
  flowOffset = 0,
  maxDots = 48
): DottedPathPoint[] {
  if (pathFromOrbToRunner.length < 2 || spacing <= 0.01) return [];

  // Compute cumulative arc length
  const cumLen: number[] = [0];
  for (let i = 1; i < pathFromOrbToRunner.length; i++) {
    const a = pathFromOrbToRunner[i - 1];
    const b = pathFromOrbToRunner[i];
    cumLen.push(cumLen[i - 1] + Math.hypot(b.x - a.x, b.z - a.z));
  }
  const totalLen = cumLen[cumLen.length - 1];
  if (totalLen < spacing * 0.6) return [];

  const phase = ((flowOffset % spacing) + spacing) % spacing;
  const dots: DottedPathPoint[] = [];
  let segIdx = 0;

  for (let d = phase; d < totalLen - 0.12 && dots.length < maxDots; d += spacing) {
    while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < d) {
      segIdx++;
    }
    const segStart = cumLen[segIdx];
    const segEnd = cumLen[segIdx + 1];
    const segLen = segEnd - segStart;
    const t = segLen > 1e-5 ? (d - segStart) / segLen : 0;
    const p0 = pathFromOrbToRunner[segIdx];
    const p1 = pathFromOrbToRunner[segIdx + 1];
    dots.push({
      x: p0.x + (p1.x - p0.x) * t,
      z: p0.z + (p1.z - p0.z) * t,
      progress: totalLen > 1e-5 ? d / totalLen : 0,
    });
  }

  return dots;
}
