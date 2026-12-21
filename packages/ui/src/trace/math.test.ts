import { describe, expect, it } from 'vitest';
import { LOWER_STROKES, letterStrokes, UPPER_STROKES } from './letters';
import {
  MIN_COVERAGE,
  sampleStroke,
  scoreTrace,
  startAngle,
  strokeCounts,
  TRACE_TOLERANCE,
  type TracePoint,
  type TraceStroke,
} from './math';

const down: TraceStroke = [
  [50, 10],
  [50, 90],
];
/** A deterministic wobble of `amp` box units around the stroke. */
const wobble = (stroke: TraceStroke, amp: number): TracePoint[] =>
  sampleStroke(stroke, 3).map(([x, y], i) => [x + amp * Math.sin(i * 1.7), y]);

describe('sampleStroke', () => {
  it('spaces points evenly and keeps both ends', () => {
    const s = sampleStroke(down, 2);
    expect(s[0]).toEqual([50, 10]);
    expect(s.at(-1)).toEqual([50, 90]);
    expect(s).toHaveLength(41);
  });
  it('is empty for an empty stroke', () => {
    expect(sampleStroke([])).toEqual([]);
  });
});

describe('scoreTrace / strokeCounts (S26 tolerance)', () => {
  it('a line right on the stroke counts', () => {
    const score = scoreTrace(down, sampleStroke(down, 5));
    expect(score.coverage).toBe(1);
    expect(score.onPath).toBe(1);
    expect(strokeCounts(score)).toBe(true);
  });

  it('is forgiving: a wobble inside the tolerance still counts', () => {
    expect(strokeCounts(scoreTrace(down, wobble(down, TRACE_TOLERANCE * 0.7)))).toBe(true);
  });

  it('a line far from the stroke fades', () => {
    const away = sampleStroke(
      [
        [80, 10],
        [80, 90],
      ],
      3,
    );
    expect(strokeCounts(scoreTrace(down, away))).toBe(false);
  });

  it('half the stroke is not enough', () => {
    const half = sampleStroke(
      [
        [50, 10],
        [50, 50],
      ],
      3,
    );
    const score = scoreTrace(down, half);
    expect(score.coverage).toBeLessThan(MIN_COVERAGE);
    expect(strokeCounts(score)).toBe(false);
  });

  it('most of it, with a little slip at the end, counts', () => {
    const line = [
      ...sampleStroke(
        [
          [50, 10],
          [50, 82],
        ],
        3,
      ),
      [60, 86] as TracePoint,
    ];
    expect(strokeCounts(scoreTrace(down, line))).toBe(true);
  });

  it('a stroke drawn backwards (from its end) fades', () => {
    const back = sampleStroke([...down].reverse(), 3);
    const score = scoreTrace(down, back);
    expect(score.startOk).toBe(false);
    expect(score.forward).toBe(false);
    expect(strokeCounts(score)).toBe(false);
  });

  it('a closed O drawn the other way round fades, its own way counts', () => {
    const o = UPPER_STROKES.O?.[0] as TraceStroke;
    expect(strokeCounts(scoreTrace(o, sampleStroke(o, 3)))).toBe(true);
    // Same start dot (the top), but clockwise.
    const other = sampleStroke([o[0] as TracePoint, ...[...o].reverse().slice(1)], 3);
    expect(strokeCounts(scoreTrace(o, other))).toBe(false);
  });

  it('nothing drawn scores nothing', () => {
    expect(scoreTrace(down, [])).toEqual({
      coverage: 0,
      onPath: 0,
      startOk: false,
      forward: false,
    });
  });
});

describe('letter strokes', () => {
  const all = { ...UPPER_STROKES, ...LOWER_STROKES };

  it('has every Italian capital and lower-case b d p q', () => {
    expect(Object.keys(UPPER_STROKES).sort().join('')).toBe('ABCDEFGHILMNOPQRSTUVZ');
    expect(Object.keys(LOWER_STROKES).sort()).toEqual(['b', 'd', 'p', 'q']);
    expect(letterStrokes('M')).toBe(UPPER_STROKES.M);
    expect(letterStrokes('b')).toBe(LOWER_STROKES.b);
    expect(letterStrokes('k')).toBeUndefined();
  });

  it.each(Object.entries(all))('%s stays in its box and traces cleanly', (_letter, strokes) => {
    expect(strokes.length).toBeGreaterThan(0);
    for (const s of strokes) {
      expect(s.length).toBeGreaterThanOrEqual(2);
      for (const [x, y] of s) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(100);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(100);
      }
      // Its own path, traced faithfully, counts.
      expect(strokeCounts(scoreTrace(s, sampleStroke(s, 3)))).toBe(true);
    }
  });

  it('capitals are written top to bottom: a vertical first stroke goes down', () => {
    expect(startAngle(UPPER_STROKES.I?.[0] as TraceStroke)).toBe(90);
    expect(startAngle(UPPER_STROKES.T?.[0] as TraceStroke)).toBe(0);
  });
});
