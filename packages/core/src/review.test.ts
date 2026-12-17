import { describe, expect, it } from 'vitest';
import type { SessionPack } from './curriculum';
import { dayNumber } from './mastery';
import { computeProgress } from './progress';
import { BOX_DAYS, dueDay, dueItems, isDue, MAX_BOX } from './review';
import { createRng } from './rng';
import { buildSession } from './session';
import { attempt, position, testPack } from './testing';
import type { Attempt } from './types';

const ROME = 'Europe/Rome';
const DAY = 86_400_000;
const D0 = Date.UTC(2026, 11, 1, 10);

function on(d: number, over: Partial<Attempt> = {}, min = 0): Attempt {
  return attempt({ itemId: 'mano', ts: D0 + d * DAY + min * 60_000, ...over });
}
const miss = { correctFirstTry: false, tries: 2 };
const box = (log: Attempt[], id = 'mano') => {
  const w = computeProgress(log, { timeZone: ROME }).words[id];
  return w && { box: w.box, dueIn: dueDay(w) - dayNumber(D0, ROME) };
};

describe('review boxes (rule: same session, 1 d, 3 d, 1 w, 2 w, 1 month)', () => {
  it('the gaps', () => {
    expect(BOX_DAYS).toEqual([0, 1, 3, 7, 14, 30]);
  });

  it('a first right answer: box 1, due tomorrow; more right answers today change nothing', () => {
    expect(box([on(0)])).toEqual({ box: 1, dueIn: 1 });
    expect(box([on(0), on(0, {}, 90), on(0, {}, 180)])).toEqual({ box: 1, dueIn: 1 });
  });

  it('right when due moves up one box; right before it is due does not', () => {
    expect(box([on(0), on(1)])).toEqual({ box: 2, dueIn: 4 });
    expect(box([on(0), on(1), on(2)])).toEqual({ box: 2, dueIn: 4 });
    expect(box([on(0), on(1), on(4)])).toEqual({ box: 3, dueIn: 11 });
  });

  it('a miss drops one box, not to the start, and the gap starts again that day', () => {
    expect(box([on(0), on(1), on(4), on(11, miss)])).toEqual({ box: 2, dueIn: 14 });
  });

  it('a miss on a new item: box 0, due again the same session', () => {
    expect(box([on(0, miss)])).toEqual({ box: 0, dueIn: 0 });
    expect(box([on(0, miss), on(0, {}, 90)])).toEqual({ box: 1, dueIn: 1 });
  });

  it('a remembered answer (right just after a miss) does not move it', () => {
    expect(box([on(0, miss), on(0, {}, 5)])).toEqual({ box: 0, dueIn: 0 });
  });

  it('the top box stays the top box', () => {
    const days = [0, 1, 4, 11, 25, 55, 85];
    expect(box(days.map((d) => on(d)))).toEqual({ box: MAX_BOX, dueIn: 85 + 30 });
  });

  it('due items: played and due, most overdue first; never-played items are not due', () => {
    const log = [
      on(0, { itemId: 'a' }), // box 1, due day 1
      on(0, { itemId: 'b' }),
      on(1, { itemId: 'b' }), // box 2, due day 4
      on(0, { itemId: 'c' }),
      on(1, { itemId: 'c' }),
      on(4, { itemId: 'c' }), // box 3, due day 11
    ];
    const p = computeProgress(log, { timeZone: ROME });
    const at = (d: number) => dueItems(p, ['a', 'b', 'c', 'z'], D0 + d * DAY, ROME);
    expect(at(0)).toEqual([]);
    expect(at(2)).toEqual(['a']);
    expect(at(5)).toEqual(['a', 'b']); // a is 4 days late on a 1-day gap, b 1 on 3
    expect(at(11)).toEqual(['a', 'b', 'c']);
    expect(isDue(p, 'z', D0 + 30 * DAY, ROME)).toBe(false);
  });
});

describe('sessions take due items first for the review share', () => {
  it('due earlier words come before need-weighted ones, even with no errors', () => {
    const base = testPack();
    const pack: SessionPack = { ...base };
    // s1w0, s1w1: right once on day 0 (due day 1). s2w0..s2w3: a miss on day 2, right on day 3
    // (box 1, due day 4): they have errors, so need would favour them.
    const log = [
      on(0, { itemId: 's1w0' }),
      on(0, { itemId: 's1w1' }),
      ...['s2w0', 's2w1', 's2w2', 's2w3'].flatMap((id) => [
        on(2, { itemId: id, ...miss }),
        on(3, { itemId: id }),
      ]),
    ];
    const progress = computeProgress(log, { timeZone: ROME });
    for (let seed = 1; seed <= 20; seed++) {
      const plan = buildSession({
        pack,
        progress,
        position: position('s3'),
        mix: { current: 0, review: 1, preview: 0 },
        rng: createRng(seed),
        lastSessionStruggled: false,
        now: D0 + 3 * DAY,
        timeZone: ROME,
      });
      const review = plan.filter((r) => r.role === 'review').map((r) => r.itemId);
      expect(review).toContain('s1w0');
      expect(review).toContain('s1w1');
    }
  });

  it('nothing due: the review share is drawn by need as before', () => {
    const words = testPack().words;
    const progress = computeProgress(
      [on(0, { itemId: 's1w0', ...miss }), on(0, { itemId: 's1w0' }, 90)],
      {
        timeZone: ROME,
      },
    );
    const plan = buildSession({
      pack: { words, curriculum: testPack().curriculum },
      progress,
      position: position('s3'),
      mix: { current: 0, review: 1, preview: 0 },
      rng: createRng(3),
      lastSessionStruggled: false,
      now: D0,
      timeZone: ROME,
    });
    expect(plan.filter((r) => r.role === 'review').map((r) => r.itemId)).toEqual(['s1w0']);
  });
});
