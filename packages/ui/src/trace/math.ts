/**
 * Tolerance math for `<Trace>` (S26): is her line close enough to a letter's stroke? Pure, in the
 * letter's own units (a 100 × 100 box), so it is the same on every screen size.
 *
 * Rules (agreed with the parents, 2026-12-21): a stroke counts when she covers most of it, most
 * of her line stays near it, she starts near its start dot and goes its way. A wobbly line just
 * fades and she tries that stroke again: nothing here is ever shown as wrong.
 */

/** A point in the letter's 100 × 100 box (x right, y down). */
export type TracePoint = readonly [number, number];
/** One stroke: a polyline from its start dot to its end, in the order it is written. */
export type TraceStroke = readonly TracePoint[];

/** How near (in box units) her line must stay to the stroke: 12% of the letter's box. */
export const TRACE_TOLERANCE = 12;
/** How near the stroke's start dot her line must begin. */
export const START_TOLERANCE = 18;
/** Share of the stroke her line must pass near. */
export const MIN_COVERAGE = 0.7;
/** Share of her line that must stay near the stroke. */
export const MIN_ON_PATH = 0.75;
/** Spacing of the points the stroke is sampled at. */
export const SAMPLE_STEP = 2;

const dist = (a: TracePoint, b: TracePoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The stroke as evenly spaced points (`step` apart), its ends included. */
export function sampleStroke(stroke: TraceStroke, step = SAMPLE_STEP): TracePoint[] {
  const first = stroke[0];
  if (!first) return [];
  const out: TracePoint[] = [first];
  for (let i = 1; i < stroke.length; i++) {
    const a = stroke[i - 1] as TracePoint;
    const b = stroke[i] as TracePoint;
    const n = Math.max(1, Math.ceil(dist(a, b) / step));
    for (let k = 1; k <= n; k++)
      out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** The index of the sample nearest to `p`, and how far it is. */
function nearest(samples: readonly TracePoint[], p: TracePoint): { index: number; d: number } {
  let index = 0;
  let d = Number.POSITIVE_INFINITY;
  for (const [i, s] of samples.entries()) {
    const e = dist(s, p);
    if (e < d) {
      d = e;
      index = i;
    }
  }
  return { index, d };
}

export interface TraceScore {
  /** Share of the stroke with a point of her line within the tolerance. */
  coverage: number;
  /** Share of her line within the tolerance of the stroke. */
  onPath: number;
  /** Her line begins near the stroke's start dot. */
  startOk: boolean;
  /** She went the stroke's way (start to end), not backwards. */
  forward: boolean;
}

/** How her line `drawn` matches `stroke`. */
export function scoreTrace(
  stroke: TraceStroke,
  drawn: readonly TracePoint[],
  tolerance = TRACE_TOLERANCE,
): TraceScore {
  const samples = sampleStroke(stroke);
  const start = stroke[0];
  if (samples.length === 0 || drawn.length === 0 || !start)
    return { coverage: 0, onPath: 0, startOk: false, forward: false };
  const line = sampleStroke(drawn, SAMPLE_STEP);
  const covered = samples.filter((s) => line.some((p) => dist(s, p) <= tolerance)).length;
  const near = line.filter((p) => nearest(samples, p).d <= tolerance).length;
  // Direction: where along the stroke she is a quarter and three quarters of the way through her
  // line (the middle of it: a closed O starts and ends at the same dot).
  const at = (share: number) =>
    nearest(samples, line[Math.min(line.length - 1, Math.floor(line.length * share))] as TracePoint)
      .index;
  return {
    coverage: covered / samples.length,
    onPath: near / line.length,
    startOk: dist(drawn[0] as TracePoint, start) <= START_TOLERANCE,
    forward: at(0.75) >= at(0.25),
  };
}

/** Rule: the stroke counts (see the file's rules). */
export function strokeCounts(score: TraceScore): boolean {
  return (
    score.coverage >= MIN_COVERAGE && score.onPath >= MIN_ON_PATH && score.startOk && score.forward
  );
}

/** An SVG path (`d`) through the stroke's points. */
export function strokePath(stroke: TraceStroke): string {
  return stroke.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`).join(' ');
}

/** The stroke's direction at its start, in degrees (0 = right, 90 = down): for the arrow. */
export function startAngle(stroke: TraceStroke): number {
  const samples = sampleStroke(stroke);
  const a = samples[0];
  // A few samples in, so a tiny first segment doesn't turn the arrow.
  const b = samples[Math.min(samples.length - 1, 4)];
  if (!a || !b) return 0;
  return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
}

const round = (n: number) => Math.round(n * 10) / 10;
