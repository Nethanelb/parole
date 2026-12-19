import { describe, expect, it } from 'vitest';
import {
  byConfusion,
  extraTries,
  focusItems,
  isSolid,
  itemNeed,
  median,
  slowness,
  staleness,
  usualMs,
} from './adaptive';
import { applyAttempt, computeProgress, emptyProgress, REMEMBER_WINDOW_MS } from './progress';
import { buildCheck, hidePicture } from './progression';
import { createRng } from './rng';
import { buildSession } from './session';
import { attempt, masteredLog, position, testPack } from './testing';
import type { Attempt } from './types';

const DAY = 86_400_000;
const T0 = Date.UTC(2027, 0, 4, 9);

/** Answers on one item, an hour apart from `from`. */
function answers(itemId: string, list: Partial<Attempt>[], from = T0): Attempt[] {
  return list.map((over, i) =>
    attempt({ itemId, skill: 'letter-sound', ts: from + i * 3_600_000, ...over }),
  );
}

/** Ten quick answers on other items: her usual time is 1 s. */
function usual(from = T0 - DAY): Attempt[] {
  return Array.from({ length: 10 }, (_, i) =>
    attempt({ itemId: `x${i}`, skill: 'letter-sound', responseMs: 1000, ts: from + i * 1000 }),
  );
}

describe('median', () => {
  it('handles odd, even and empty lists', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeUndefined();
  });
});

describe('remembered, not learned (rule)', () => {
  it('a right answer within 30 min of a miss on the same item earns its star but no mastery', () => {
    const miss = attempt({ itemId: 'nave', correctFirstTry: false, ts: T0 });
    const soon = attempt({ itemId: 'nave', correctFirstTry: true, ts: T0 + 60_000 });
    const p = computeProgress([miss, soon]);
    expect(p.words.nave).toMatchObject({ ok: 0, ko: 1, koRecent: 1, remembered: 1 });
    expect(p.skills['minimal-pairs']?.recent).toEqual([false]);
    expect(p.stars).toBe(2);
  });

  it('a right answer after the window (e.g. next day) counts as normal', () => {
    const miss = attempt({ itemId: 'nave', correctFirstTry: false, ts: T0 });
    const later = attempt({ itemId: 'nave', ts: T0 + REMEMBER_WINDOW_MS });
    const nextDay = attempt({ itemId: 'nave', ts: T0 + DAY });
    const p = computeProgress([miss, later, nextDay]);
    expect(p.words.nave).toMatchObject({ ok: 2, remembered: 0 });
  });

  it('applyAttempt and computeProgress agree', () => {
    const log = [
      attempt({ itemId: 'm', correctFirstTry: false, ts: T0, tries: 2 }),
      attempt({ itemId: 'm', ts: T0 + 1000, tries: 1 }),
      attempt({ itemId: 'm', ts: T0 + DAY, tries: 1 }),
    ];
    const folded = log.reduce((p, a) => applyAttempt(p, a), emptyProgress());
    expect(folded).toEqual(computeProgress(log));
    expect(folded.words.m).toMatchObject({ remembered: 1, ok: 1, recentTries: [2, 1, 1] });
  });
});

describe('need score', () => {
  it('an unplayed item needs 1, a notebook-hard one 4', () => {
    expect(itemNeed({ id: 'm' }, emptyProgress())).toBe(1);
    expect(itemNeed({ id: 'm', hard: true }, emptyProgress())).toBe(4);
  });

  it('extra tries add up to 2', () => {
    const p = computeProgress(answers('m', [{ tries: 1 }, { tries: 3 }]));
    expect(extraTries(p, 'm')).toBe(1);
    const q = computeProgress(answers('m', [{ tries: 9 }]));
    expect(extraTries(q, 'm')).toBe(2);
  });

  it('old attempts without tries count nothing', () => {
    expect(extraTries(computeProgress(answers('m', [{}, {}])), 'm')).toBe(0);
  });

  it('slowness compares with her own usual time, by medians', () => {
    const slow = (ms: number) =>
      answers('m', [{ responseMs: ms }, { responseMs: ms }, { responseMs: ms }]);
    const p = (ms: number) => computeProgress([...usual(), ...slow(ms)]);
    expect(usualMs(p(1000), 'letter-sound')).toBe(1000);
    expect(slowness(p(1400), 'm', 'letter-sound')).toBe(0);
    expect(slowness(p(1600), 'm', 'letter-sound')).toBe(0.5);
    expect(slowness(p(2500), 'm', 'letter-sound')).toBe(1);
  });

  it('one slow answer (a distracted moment) does not count', () => {
    const log = [
      ...usual(),
      ...answers('m', [{ responseMs: 900 }, { responseMs: 30_000 }, { responseMs: 1100 }]),
    ];
    expect(slowness(computeProgress(log), 'm', 'letter-sound')).toBe(0);
  });

  it('speed needs enough answers before it counts', () => {
    const log = answers('m', [{ responseMs: 9000 }, { responseMs: 9000 }, { responseMs: 9000 }]);
    expect(slowness(computeProgress(log), 'm', 'letter-sound')).toBe(0);
  });

  it('an item unseen for more than 3 days needs a visit, +0.25 a day, up to 1', () => {
    const p = computeProgress(answers('m', [{}]));
    expect(staleness(p, 'm', T0 + 3 * DAY)).toBe(0);
    expect(staleness(p, 'm', T0 + 5 * DAY)).toBe(0.5);
    expect(staleness(p, 'm', T0 + 30 * DAY)).toBe(1);
    expect(staleness(emptyProgress(), 'm', T0 + 30 * DAY)).toBe(0);
  });

  it('a solid item (mastered, quick) needs half', () => {
    const p = computeProgress(masteredLog('m'));
    expect(isSolid(p, 'm')).toBe(true);
    expect(itemNeed({ id: 'm' }, p)).toBe(0.5);
  });

  it('misses, tries and slowness add up', () => {
    const log = [
      ...usual(),
      ...answers('m', [
        { correctFirstTry: false, tries: 2, responseMs: 3000 },
        { correctFirstTry: false, tries: 3, responseMs: 3000 },
        { tries: 1, responseMs: 3000 },
      ]),
    ];
    const p = computeProgress(log);
    // 1 + 2 recent errors × 2 + extra tries (1+2+0)/3 + very slow 1
    expect(itemNeed({ id: 'm' }, p, { skill: 'letter-sound' })).toBe(7);
  });

  it('focusItems lists played items that are not solid, neediest first', () => {
    const log = [
      ...answers('a', [{}, {}]),
      ...answers('b', [{ correctFirstTry: false }], T0 + DAY),
      ...answers('c', [{ correctFirstTry: false }, { correctFirstTry: false }], T0 + 2 * DAY),
    ];
    const p = computeProgress(log);
    const ids = focusItems([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], p).map(
      (w) => w.id,
    );
    expect(ids).toEqual(['c', 'b']);
  });
});

describe('look-alike distractors (rule)', () => {
  it('orders partners by how often she mixed them up', () => {
    const p = computeProgress([
      attempt({ pair: 'B/D', correctFirstTry: false }),
      attempt({ pair: 'D/P', correctFirstTry: false }),
      attempt({ pair: 'D/P', correctFirstTry: false }),
    ]);
    expect(byConfusion('d', ['b', 'p', 'q'], p)).toEqual(['p', 'b', 'q']);
    expect(byConfusion('d', ['b', 'p'], undefined)).toEqual(['b', 'p']);
  });
});

describe('sessions lean towards what she needs', () => {
  it('a letter she keeps missing comes up more often than one she knows', () => {
    const pack = testPack();
    const step = pack.words.filter((w) => w.stage === 's2');
    const weak = step[0]?.id as string;
    const log: Attempt[] = [];
    for (const w of step) log.push(...answers(w.id, [{}, {}, {}], T0 - 2 * DAY));
    log.push(
      ...answers(weak, [
        { correctFirstTry: false, tries: 3 },
        { correctFirstTry: false, tries: 2 },
      ]),
    );
    const progress = computeProgress(log);
    const rng = createRng(3);
    const count = (id: string) => {
      let n = 0;
      for (let i = 0; i < 300; i++) {
        const plan = buildSession({
          pack,
          progress,
          position: position('s2'),
          rng,
          lastSessionStruggled: false,
        });
        n += plan.filter((r) => r.itemId === id && r.role === 'current').length;
      }
      return n;
    };
    const other = step[1]?.id as string;
    expect(count(weak)).toBeGreaterThan(2 * count(other));
  });
});

describe('checks against memory (rule)', () => {
  it('the check starts with the items she has practised least', () => {
    const items = ['a', 'b', 'c', 'd'].map((id) => ({ id, stage: 's1', source: 'base' as const }));
    // Only "a" is mastered (the sure win); "b" was played once, "c" and "d" never.
    const p = computeProgress([...answers('a', [{}, {}]), ...answers('b', [{}], T0 + DAY)]);
    const plan = buildCheck(items, p, createRng(1), 'che-lettera').map((r) => r.itemId);
    expect(plan[0]).toBe('a');
    expect(plan.slice(1, 3).sort()).toEqual(['c', 'd']);
    expect(plan[3]).toBe('b');
  });

  it('check rounds hide the picture from level 2', () => {
    expect(hidePicture('check', 2)).toBe(true);
    expect(hidePicture('check', 1)).toBe(false);
    expect(hidePicture('current', 3)).toBe(false);
  });
});
