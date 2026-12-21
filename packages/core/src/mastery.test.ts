import { describe, expect, it } from 'vitest';
import { isSolid } from './adaptive';
import { reviewWords } from './curriculum';
import {
  dayNumber,
  isMasteredStrict,
  isProduction,
  isSlowButRight,
  itemLength,
  masteredUnits,
  needsProduction,
  UNIT_SAMPLE,
  unitSample,
} from './mastery';
import { computeProgress } from './progress';
import { attempt, masteredLog, position, testPack } from './testing';
import type { Attempt } from './types';

const ROME = 'Europe/Rome';
const DAY = 86_400_000;
/** 10:00 UTC = 11:00 in Rome. */
const D0 = Date.UTC(2026, 11, 1, 10);

/** One answer on day `d` (+ `min` minutes), Dettato by default. */
function on(d: number, over: Partial<Attempt> = {}, min = 0): Attempt {
  return attempt({
    itemId: 'mano',
    gameId: 'dettato',
    skill: 'dictation',
    ts: D0 + d * DAY + min * 60_000,
    ...over,
  });
}

const mastered = (log: Attempt[], id = 'mano', mode: 'auto' | 'any' = 'auto') =>
  isMasteredStrict(computeProgress(log, { timeZone: ROME }), id, mode);

describe('days are the family’s days, not 24-hour spans', () => {
  it('23:30 and 00:30 in Rome are two days, even an hour apart', () => {
    const late = Date.UTC(2026, 11, 14, 22, 30); // 23:30 in Rome
    expect(dayNumber(late + 3_600_000, ROME) - dayNumber(late, ROME)).toBe(1);
    expect(dayNumber(late, 'UTC')).toBe(dayNumber(late + 3_600_000, 'UTC'));
  });
});

describe('strict mastery (rule: unprompted on 3 days, a 2-day gap, last 3 right, ≥ 90%)', () => {
  it('one day of perfect answers is never mastery', () => {
    expect(mastered(Array.from({ length: 10 }, (_, i) => on(0, {}, i * 40)))).toBe(false);
  });

  it('3 days in a row are not enough: a success must come after a 2-day gap', () => {
    expect(mastered([on(0), on(1), on(2)])).toBe(false);
    expect(mastered([on(0), on(1), on(2), on(4)])).toBe(true);
  });

  it('days 0, 1 and 3 in a production game: mastered', () => {
    expect(mastered(masteredLog('mano'))).toBe(true);
  });

  it('a word needs production: recognition successes count only for the Sfida (`any`)', () => {
    const log = [0, 1, 3].map((d) => on(d, { gameId: 'quale-parola', skill: 'minimal-pairs' }));
    expect(mastered(log)).toBe(false);
    expect(mastered(log, 'mano', 'any')).toBe(true);
  });

  it('a letter has no production game yet: any game counts', () => {
    const log = [0, 1, 3].map((d) =>
      on(d, { itemId: 'sound:m', gameId: 'suono-lettera', skill: 'letter-sound' }),
    );
    expect(mastered(log, 'sound:m')).toBe(true);
  });

  it('hinted answers never count', () => {
    const log = [on(0), on(1), on(3, { correctFirstTry: false, tries: 2 })];
    expect(mastered(log)).toBe(false);
  });

  it('a "remembered" answer (right just after a miss) is not a success day', () => {
    const log = [
      on(0),
      on(1),
      on(3, { correctFirstTry: false, tries: 2 }),
      on(3, {}, 10), // 10 minutes later: remembered
    ];
    const p = computeProgress(log, { timeZone: ROME });
    expect(p.words.mano?.successDays).toBe(2);
  });

  it('after a miss: the last 3 right and ≥ 90% over the last 10 again', () => {
    const base = [...masteredLog('mano', D0), on(4, { correctFirstTry: false, tries: 2 })];
    expect(mastered(base)).toBe(false);
    const three = [5, 6, 7].map((d) => on(d));
    expect(mastered([...base, ...three])).toBe(false); // 6 of 7 = 86%
    const six = [5, 6, 7, 8, 9, 10].map((d) => on(d));
    expect(mastered([...base, ...six])).toBe(true); // 9 of 10
  });

  it('a graced preview miss (first 3 preview rounds) does not count against her', () => {
    const log = [on(0, { role: 'preview', correctFirstTry: false, tries: 2 }), on(1), on(2), on(4)];
    expect(mastered(log)).toBe(true);
  });

  it('production: Dettato, Costruisci la parola, and only the build rounds of Il treno', () => {
    expect(isProduction({ gameId: 'dettato', itemId: 'mano' })).toBe(true);
    expect(isProduction({ gameId: 'costruisci-parola', itemId: 'mano' })).toBe(true);
    expect(isProduction({ gameId: 'treno-sillabe', itemId: 'build:ma' })).toBe(true);
    expect(isProduction({ gameId: 'treno-sillabe', itemId: 'read:ma' })).toBe(false);
    expect(isProduction({ gameId: 'quale-parola', itemId: 'mano' })).toBe(false);
    // S25: Scatole dei suoni counts only when the round asked her to pick among look-alikes.
    expect(isProduction({ gameId: 'scatole-suoni', itemId: 'mano', production: true })).toBe(true);
    expect(isProduction({ gameId: 'scatole-suoni', itemId: 'mano' })).toBe(false);
    // S26: Scrivi col dito counts from level 2 (no full guide to copy), marked on the round.
    expect(isProduction({ gameId: 'scrivi-dito', itemId: 'trace:m', production: true })).toBe(true);
    expect(isProduction({ gameId: 'scrivi-dito', itemId: 'trace:m' })).toBe(false);
    expect(isProduction({ gameId: 'dura-dolce', itemId: 'leggi:cena' })).toBe(false);
  });

  it('words and built syllables need production; letters, read syllables, sentences don’t', () => {
    expect(needsProduction('mano')).toBe(true);
    expect(needsProduction('build:ma')).toBe(true);
    expect(needsProduction('sound:m')).toBe(false);
    // S26: traced letters are their own items and need tracing at level 2; her letters don't.
    expect(needsProduction('trace:m')).toBe(true);
    expect(needsProduction('read:ma')).toBe(false);
    expect(needsProduction('s001')).toBe(false);
  });
});

describe('mastered units (rule: ≥ 80% of the unit’s items, at least 3 items)', () => {
  const p = computeProgress(['a', 'b', 'c', 'd'].flatMap((id) => masteredLog(id)));
  it('4 of 5 is mastered, 3 of 5 is not', () => {
    const units = new Map([
      ['four', ['a', 'b', 'c', 'd', 'x']],
      ['three', ['a', 'b', 'c', 'x', 'y']],
    ]);
    expect(masteredUnits(p, units)).toEqual(['four']);
  });
  it('a unit with fewer than 3 items is never mastered', () => {
    expect(masteredUnits(p, new Map([['two', ['a', 'b']]]))).toEqual([]);
  });
});

describe('unit sample (S22b rule: letters + the 12 words she has practised most)', () => {
  const words = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `w${i + from}`);
  // A 100-word unit: she has practised w0…w11 (mastered w0…w9) and nothing else.
  const big = [...words(100)];
  const log = [
    ...words(10).flatMap((id) => masteredLog(id)),
    ...words(2, 10).map((id) => attempt({ itemId: id, correctFirstTry: false })),
  ];
  const p = computeProgress(log);

  it('the sample is her most-practised words, and the letters always', () => {
    const sample = unitSample(p, ['sound:m', ...big]);
    expect(sample).toHaveLength(1 + UNIT_SAMPLE);
    expect(sample[0]).toBe('sound:m');
    expect(new Set(sample.slice(1))).toEqual(new Set(words(12)));
  });

  it('words she never practised don’t block a big unit (10 of 12 ≥ 80%)', () => {
    expect(masteredUnits(p, new Map([['big', big]]))).toEqual(['big']);
  });

  it('unpractised words fill the sample: 3 mastered words of a 100-word unit are not enough', () => {
    const few = computeProgress(words(3).flatMap((id) => masteredLog(id)));
    expect(unitSample(few, big)).toHaveLength(UNIT_SAMPLE);
    expect(masteredUnits(few, new Map([['big', big]]))).toEqual([]);
  });

  it('a unit smaller than the sample is judged on all its items, as before', () => {
    expect(unitSample(p, ['w0', 'w1', 'w2', 'w3', 'zz'])).toHaveLength(5);
    expect(masteredUnits(p, new Map([['small', ['w0', 'w1', 'w2', 'w3', 'zz']]]))).toEqual([
      'small',
    ]);
  });

  it('an unmastered letter still counts against the unit', () => {
    const ids = ['sound:m', 'sound:n', ...words(4)];
    // 4 of 6 mastered (the letters are not): 67% < 80%.
    expect(masteredUnits(p, new Map([['u', ids]]))).toEqual([]);
  });
});

describe('slow but right (rule: > 1.5× her mastered items of the same length, same skill)', () => {
  // Four 4-letter words mastered at about 1 s in Dettato.
  const peers = ['casa', 'pane', 'sole', 'luna'].flatMap((id) =>
    [0, 1, 3].map((d) => on(d, { itemId: id, responseMs: 1000 }, 5)),
  );
  const answered = (id: string, ms: number) =>
    [0, 1, 2].map((d) => on(d, { itemId: id, responseMs: ms }, 30));

  it('right every time but twice as slow: flagged, never solid, still in review', () => {
    const p = computeProgress([...peers, ...answered('mano', 2000)], { timeZone: ROME });
    expect(isSlowButRight(p, 'mano')).toBe(true);
    expect(isSolid(p, 'mano')).toBe(false);
    const pack = {
      words: [{ id: 'mano', stage: 's1', source: 'base' as const }],
      curriculum: testPack().curriculum,
    };
    expect(reviewWords(pack, position('s2'), p).map((r) => r.word.id)).toEqual(['mano']);
  });

  it('1.4× is not slow', () => {
    const p = computeProgress([...peers, ...answered('mano', 1400)], { timeZone: ROME });
    expect(isSlowButRight(p, 'mano')).toBe(false);
  });

  it('only items of the same length and skill compare', () => {
    const p = computeProgress([...peers, ...answered('gatto', 2000)], { timeZone: ROME });
    expect(isSlowButRight(p, 'gatto')).toBe(false);
    const q = computeProgress(
      [
        ...peers,
        ...answered('mano', 2000).map((a) => ({
          ...a,
          gameId: 'quale-parola' as const,
          skill: 'minimal-pairs' as const,
        })),
      ],
      { timeZone: ROME },
    );
    expect(isSlowButRight(q, 'mano')).toBe(false);
  });

  it('not right lately: not "slow but right" (it needs practice for another reason)', () => {
    const log = [
      ...peers,
      ...answered('mano', 2000),
      on(3, { itemId: 'mano', correctFirstTry: false, tries: 2 }, 50),
    ];
    expect(isSlowButRight(computeProgress(log, { timeZone: ROME }), 'mano')).toBe(false);
  });

  it('item length counts letters after the kind prefix; sentences have none', () => {
    expect(itemLength('mano')).toBe(4);
    expect(itemLength('build:ma')).toBe(2);
    expect(itemLength('papà')).toBe(4);
    expect(itemLength('s001')).toBeUndefined();
  });
});
