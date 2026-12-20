import { loadLanguage } from '@parole/content';
import { type Attempt, computeProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { attempt } from '../data/testing';
import { focusNext, letterOf, letterRows, weeklyHistory } from './learning';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2027, 0, 4, 9); // a Monday

/** Letter-sound answers an hour apart. */
function letter(l: string, list: Partial<Attempt>[], from = T0): Attempt[] {
  return list.map((over, i) =>
    attempt({
      itemId: `sound:${l}`,
      gameId: 'suono-lettera',
      skill: 'letter-sound',
      ts: from + i * HOUR,
      responseMs: 1000,
      ...over,
    }),
  );
}

const miss = { correctFirstTry: false, tries: 2 };
const hit = { correctFirstTry: true, tries: 1 };

describe('how she is learning (parent stats)', () => {
  it('knows which letter an item practises', () => {
    expect(letterOf('sound:m')).toBe('m');
    expect(letterOf('see:b')).toBe('b');
    expect(letterOf('hear:d')).toBe('d');
    expect(letterOf('mano')).toBeUndefined();
    expect(letterOf('build:ma')).toBeUndefined();
  });

  it('per letter: recent vs earlier first try, tries, typical time and trend, status', () => {
    const log = [
      // N: 5 slow misses earlier, then 5 quicker answers, 3 right.
      ...letter('n', Array(5).fill({ ...miss, responseMs: 4000 })),
      ...letter(
        'n',
        [hit, miss, hit, miss, hit].map((x) => ({ ...x, responseMs: 2000 })),
        T0 + DAY,
      ),
      // A: always right, on 3 days with a 2-day gap (strict mastery, S21).
      ...[-5, -4, -2].flatMap((d) => letter('a', [hit], T0 + d * DAY)),
      // Meets don't count.
      attempt({ itemId: 'sound:m', role: 'meet', gameId: 'meet', skill: 'meet' }),
    ];
    const rows = letterRows(log, computeProgress(log), T0 + 3 * DAY);
    expect(rows.map((r) => r.letter)).toEqual(['a', 'n']); // in the order they first came up
    expect(rows[1]).toMatchObject({
      letter: 'n',
      answers: 10,
      recentPct: 60,
      earlierPct: 0,
      avgTries: 1.4,
      typicalMs: 2000,
      trend: 'faster',
      status: 'needs',
    });
    expect(rows[0]).toMatchObject({
      letter: 'a',
      recentPct: 100,
      earlierPct: undefined,
      status: 'solid',
    });
  });

  it('a whole day of right answers is not solid yet (strict mastery needs 3 days)', () => {
    const log = letter('a', [hit, hit, hit, hit, hit]);
    expect(letterRows(log, computeProgress(log), T0 + DAY)[0]?.status).toBe('getting');
  });

  it('right but much slower than her mastered letters: "right, still taking time"', () => {
    const known = ['e', 'i', 'o', 'u'].flatMap((l) =>
      [-6, -5, -3].flatMap((d) => letter(l, [hit], T0 + d * DAY)),
    );
    const log = [
      ...known,
      ...letter(
        'a',
        [hit, hit, hit].map((x) => ({ ...x, responseMs: 2500 })),
      ),
    ];
    const rows = letterRows(log, computeProgress(log), T0 + DAY);
    expect(rows.find((r) => r.letter === 'a')?.status).toBe('slow');
    expect(rows.find((r) => r.letter === 'e')?.status).toBe('solid');
  });

  it('keeps a week-by-week history, most recent first', () => {
    const log = [
      ...letter('a', [miss, hit], T0 - 7 * DAY),
      ...letter('a', [hit, hit, hit, hit], T0),
    ];
    expect(weeklyHistory(log)).toEqual([
      { week: '2027-W01', answers: 4, pct: 100, avgTries: 1, typicalMs: 1000 },
      { week: '2026-W53', answers: 2, pct: 50, avgTries: 1.5, typicalMs: 1000 },
    ]);
  });

  it('names what the next sessions focus on: the neediest letters and words', () => {
    const pack = loadLanguage('it');
    const log = [
      ...letter('a', [hit, hit]),
      ...letter('n', [miss, miss], T0 + DAY),
      attempt({ itemId: 'mano', correctFirstTry: false, ts: T0 + 2 * DAY }),
    ];
    const focus = focusNext(computeProgress(log), pack.words, T0 + 3 * DAY);
    expect(focus).toEqual(['N', 'mano']);
  });
});
