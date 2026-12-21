/**
 * How each letter is written (S26, Scrivi col dito): its strokes in school order, each from its
 * start dot, in a 100 × 100 box. Capitals are stampato maiuscolo, as grade 1 starts (research
 * rule 17): top to bottom, left to right, one stroke per pen lift. Lower case: only b d p q for
 * now (behind the parents' letter-case setting).
 */
import type { TracePoint, TraceStroke } from './math';

const line = (...pts: TracePoint[]): TracePoint[] => pts;

/**
 * Points along an ellipse around (cx, cy), from angle `from` to `to` in degrees (0 = right,
 * 90 = down: increasing angles go clockwise on screen), every 10°.
 */
function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number) {
  const n = Math.max(1, Math.round(Math.abs(to - from) / 10));
  const out: TracePoint[] = [];
  for (let k = 0; k <= n; k++) {
    const a = ((from + ((to - from) * k) / n) * Math.PI) / 180;
    out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return out;
}

const TOP = 10;
const MID = 50;
const BOTTOM = 90;

/** Capitals (stampato maiuscolo). */
export const UPPER_STROKES: Readonly<Record<string, readonly TraceStroke[]>> = {
  A: [line([50, TOP], [20, BOTTOM]), line([50, TOP], [80, BOTTOM]), line([33, 62], [67, 62])],
  B: [
    line([28, TOP], [28, BOTTOM]),
    [
      [28, TOP],
      ...arc(52, 30, 22, 20, -90, 90),
      [28, MID],
      ...arc(55, 70, 25, 20, -90, 90),
      [28, BOTTOM],
    ],
  ],
  C: [arc(52, MID, 32, 40, -45, -315)],
  D: [line([26, TOP], [26, BOTTOM]), [[26, TOP], ...arc(42, MID, 36, 40, -90, 90), [26, BOTTOM]]],
  E: [
    line([28, TOP], [28, BOTTOM]),
    line([28, TOP], [74, TOP]),
    line([28, MID], [66, MID]),
    line([28, BOTTOM], [74, BOTTOM]),
  ],
  F: [line([30, TOP], [30, BOTTOM]), line([30, TOP], [76, TOP]), line([30, MID], [68, MID])],
  G: [arc(52, MID, 32, 40, -45, -360), line([58, MID], [84, MID])],
  H: [line([25, TOP], [25, BOTTOM]), line([75, TOP], [75, BOTTOM]), line([25, MID], [75, MID])],
  I: [line([50, TOP], [50, BOTTOM])],
  L: [line([30, TOP], [30, BOTTOM], [74, BOTTOM])],
  M: [line([18, TOP], [18, BOTTOM]), line([18, TOP], [50, 62], [82, TOP], [82, BOTTOM])],
  N: [line([22, TOP], [22, BOTTOM]), line([22, TOP], [78, BOTTOM], [78, TOP])],
  O: [arc(50, MID, 33, 40, -90, -450)],
  P: [line([28, TOP], [28, BOTTOM]), [[28, TOP], ...arc(52, 30, 24, 20, -90, 90), [28, MID]]],
  Q: [arc(50, MID, 33, 40, -90, -450), line([58, 70], [84, 94])],
  R: [
    line([28, TOP], [28, BOTTOM]),
    [[28, TOP], ...arc(52, 30, 24, 20, -90, 90), [28, MID]],
    line([46, MID], [76, BOTTOM]),
  ],
  S: [[...arc(50, 30, 26, 20, -30, -270), ...arc(50, 70, 26, 20, -90, 150)]],
  T: [line([18, TOP], [82, TOP]), line([50, TOP], [50, BOTTOM])],
  U: [[[22, TOP], [22, 60], ...arc(50, 60, 28, 30, 180, 0), [78, TOP]]],
  V: [line([20, TOP], [50, BOTTOM], [80, TOP])],
  Z: [line([20, TOP], [80, TOP], [20, BOTTOM], [80, BOTTOM])],
};

/** Lower case b d p q: the mirror letters, written stem and bowl. */
export const LOWER_STROKES: Readonly<Record<string, readonly TraceStroke[]>> = {
  b: [line([32, 6], [32, 92]), arc(53, 70, 21, 21, 180, 540)],
  d: [arc(47, 70, 21, 21, 0, -360), line([68, 6], [68, 92])],
  p: [line([32, 30], [32, 98]), arc(53, 51, 21, 21, 180, 540)],
  q: [arc(47, 51, 21, 21, 0, -360), line([68, 30], [68, 98])],
};

/** The strokes of `letter` (`'A'`, or `'b'` in lower case), if we know how it is written. */
export function letterStrokes(letter: string): readonly TraceStroke[] | undefined {
  return UPPER_STROKES[letter] ?? LOWER_STROKES[letter];
}
