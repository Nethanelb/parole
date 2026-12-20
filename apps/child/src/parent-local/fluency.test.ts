import { type Attempt, computeProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { attempt } from '../data/testing';
import { fluencyRows, syllableOf } from './fluency';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2027, 0, 20, 18);

/** Right answers on `itemId`, one a day from `fromDay` days ago, each taking `ms`. */
function answers(
  itemId: string,
  fromDay: number,
  times: number[],
  over: Partial<Attempt> = {},
): Attempt[] {
  const game = itemId.startsWith('sound:')
    ? { gameId: 'suono-lettera' as const, skill: 'letter-sound' as const }
    : itemId.startsWith('word:')
      ? { gameId: 'bdpq' as const, skill: 'mirror-letters' as const }
      : { gameId: 'treno-sillabe' as const, skill: 'syllable-reading' as const };
  return times.map((ms, i) =>
    attempt({ itemId, ...game, ts: NOW - (fromDay - i) * DAY, responseMs: ms, ...over }),
  );
}

describe('fluency (S24)', () => {
  it('knows the syllable an Il treno item practises', () => {
    expect(syllableOf('build:ma')).toBe('ma');
    expect(syllableOf('read:pe')).toBe('pe');
    expect(syllableOf('sound:m')).toBeUndefined();
  });

  it('this week against before, for letters and syllables she gets right', () => {
    const log = [
      ...answers('sound:m', 20, [3000, 3000, 3000]),
      ...answers('sound:m', 5, [1500, 1500, 1500]), // quicker
      ...answers('sound:l', 20, [2000, 2000, 2000]),
      ...answers('sound:l', 5, [2100, 1900, 2000]), // steady
      ...answers('read:ma', 20, [2000, 2000]),
      ...answers('read:ma', 4, [3000, 3000, 3000]), // slower
    ];
    const rows = fluencyRows(log, computeProgress(log), NOW);
    expect(rows.map((r) => [r.label, r.kind, r.trend])).toEqual([
      ['M', 'letter', 'quicker'],
      ['L', 'letter', 'steady'],
      ['ma', 'syllable', 'slower'],
    ]);
    expect(rows[0]).toMatchObject({ recentMs: 1500, earlierMs: 3000, slow: false });
  });

  it('leaves out items she does not get right yet, misses and meets', () => {
    const log = [
      ...answers('sound:p', 20, [3000, 3000]),
      ...answers('sound:p', 5, [1500, 1500]),
      ...answers('sound:p', 2, [1500], { correctFirstTry: false }), // last answer missed
      ...answers('sound:a', 3, [900, 900, 900], { role: 'meet' }),
    ];
    expect(fluencyRows(log, computeProgress(log), NOW)).toEqual([]);
  });

  it('nothing to compare without earlier weeks', () => {
    const log = answers('sound:m', 6, [1500, 1500, 1500]);
    const [row] = fluencyRows(log, computeProgress(log), NOW);
    expect(row).toMatchObject({ label: 'M', trend: undefined, earlierMs: undefined });
  });

  it('compares each game with itself: b d p q being slower is not M getting slower', () => {
    const log = [
      ...answers('sound:m', 20, [3000, 3000, 3000]),
      ...answers('sound:m', 5, [3000, 3000, 3000]),
      // b d p q's M was always slow, but steady too: one row "M", steady.
      ...answers('word:m', 20, [6000, 6000, 6000]),
      ...answers('word:m', 5, [6000, 6000, 6000]),
    ];
    const rows = fluencyRows(log, computeProgress(log), NOW);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: 'M', trend: 'steady' });
  });

  it("shows S21's flag: right, still taking time", () => {
    const log = answers('sound:m', 5, [1500, 1500, 1500]);
    const progress = { ...computeProgress(log), slow: { 'sound:m': true as const } };
    expect(fluencyRows(log, progress, NOW)[0]?.slow).toBe(true);
  });
});
