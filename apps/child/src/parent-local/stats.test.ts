import type { Word } from '@parole/content';
import { computeProgress, isoWeek } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { attempt } from '../data/testing';
import {
  confusedPairs,
  FIRST_ANSWER_MS,
  levelRows,
  newWordsThisWeek,
  skillRows,
  timePlayedMs,
  trickiestWords,
  weekStart,
} from './stats';

const word = (id: string): Word => ({
  id,
  text: id,
  syllables: [id],
  emoji: '',
  tags: [],
  stage: null,
  source: 'base',
  reviewed: true,
});

describe('parent stats', () => {
  const progress = computeProgress([
    attempt({ itemId: 'mano', skill: 'letter-confusion', pair: 'M/N', correctFirstTry: false }),
    // An hour after the miss, so it counts (not "remembered").
    attempt({ itemId: 'mano', skill: 'letter-confusion', pair: 'M/N', ts: Date.UTC(2027, 0, 1) }),
    attempt({ itemId: 'nave', skill: 'letter-confusion', pair: 'M/N', correctFirstTry: false }),
    attempt({ itemId: 'see:b', skill: 'mirror-letters', correctFirstTry: false }),
    attempt({ itemId: 'pipa', role: 'meet', skill: 'meet' }),
  ]);

  it('gives first-try accuracy per skill, and nothing for skills not practised', () => {
    const rows = skillRows(progress);
    expect(rows.find((r) => r.skill === 'letter-confusion')).toEqual({
      skill: 'letter-confusion',
      answers: 3,
      pct: 33,
    });
    expect(rows.find((r) => r.skill === 'rhyme')).toEqual({
      skill: 'rhyme',
      answers: 0,
      pct: undefined,
    });
    expect(rows.some((r) => (r.skill as string) === 'meet')).toBe(false);
  });

  it('lists the trickiest pack words only', () => {
    expect(trickiestWords(progress, [word('mano'), word('nave'), word('pipa')])).toEqual([
      { text: 'mano', misses: 1 },
      { text: 'nave', misses: 1 },
    ]);
  });

  it('lists letter-pair confusions', () => {
    expect(confusedPairs(progress)).toEqual([{ pair: 'M/N', misses: 2, answers: 3 }]);
  });

  it('counts new words met this week', () => {
    const ts = attempt().ts;
    expect(newWordsThisWeek(progress, ts)).toBe(progress.newWordsMet[isoWeek(ts)]);
    expect(newWordsThisWeek(progress, ts)).toBe(1);
  });

  it('finds Monday 00:00 UTC', () => {
    const wed = Date.UTC(2026, 11, 16, 15, 30); // a Wednesday
    expect(weekStart(wed)).toBe(Date.UTC(2026, 11, 14));
    expect(weekStart(Date.UTC(2026, 11, 20, 23))).toBe(Date.UTC(2026, 11, 14)); // Sunday
    expect(isoWeek(weekStart(wed))).toBe(isoWeek(wed));
  });

  it('estimates time played from answer times', () => {
    expect(timePlayedMs([])).toBe(0);
    const t = 1_000_000;
    // One stretch of 3 answers 30 s apart, then a new stretch an hour later.
    expect(timePlayedMs([t + 60_000, t, t + 30_000, t + 3_600_000])).toBe(
      FIRST_ANSWER_MS + 60_000 + FIRST_ANSWER_MS,
    );
  });
});

describe('levelRows (S18b)', () => {
  const games = [
    {
      id: 'quale-parola',
      eligible: (ws: readonly { id: string }[]) => ws.filter((w) => w.id !== 'x'),
    },
    { id: 'dettato', eligible: () => [] },
  ];
  const words = ['mano', 'luna', 'x'].map((id) => ({
    id,
    stage: 'm-p-l',
    source: 'base' as const,
  }));

  it('averages the levels of the items she played, and skips unplayed games', () => {
    const log = [
      ...[1, 2, 3, 4].map(() => attempt({ itemId: 'mano', correctFirstTry: true })),
      attempt({ itemId: 'luna', correctFirstTry: true }),
    ];
    expect(levelRows(computeProgress(log), words, games as never, undefined)).toEqual([
      { gameId: 'quale-parola', level: 2 },
    ]);
  });
});
