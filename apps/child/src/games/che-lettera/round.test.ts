import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { buildRound, eligible, firstLetter, knownPartners, letterStageOrder } from './round';

const pack = loadLanguage('it');
const word = (id: string): Word => {
  const w = pack.words.find((x) => x.id === id);
  if (!w) throw new Error(`${id} is missing from the pack`);
  return w;
};
const order = (stageId: string | null) => pack.curriculum.find((s) => s.id === stageId)?.order;

describe('che-lettera', () => {
  it('keeps words whose first letter has a partner she knows by then', () => {
    const words = eligible(pack.words, pack) as Word[];
    expect(words.length).toBeGreaterThan(10);
    for (const w of words) {
      const partners = knownPartners(w, pack);
      expect(partners.length).toBeGreaterThan(0);
      for (const p of partners) {
        expect(letterStageOrder(p, pack)).toBeLessThanOrEqual(order(w.stage) ?? -1);
      }
    }
    // M/N words come in at s-t-n; S/Z only once Z is taught.
    expect(words.some((w) => firstLetter(w) === 'm')).toBe(true);
    for (const w of words.filter((x) => firstLetter(x) === 's')) {
      expect(order(w.stage)).toBeGreaterThanOrEqual(order('z-q') ?? 0);
    }
  });

  it('offers the first letter and its partner, and records the pair', () => {
    const mano = word('mano');
    for (let seed = 1; seed < 20; seed++) {
      const round = buildRound(mano, { pack, rng: createRng(seed) });
      expect(round.correctId).toBe('m');
      expect(round.choices.map((c) => c.id).sort()).toEqual(['m', 'n']);
      expect(round.choices.map((c) => c.text).sort()).toEqual(['m', 'n']);
      expect(round.pair).toBe('M/N');
      expect(round.hintKey).toBe('games.che-lettera.hint');
      expect(round.hintParams?.hint).toContain('labbra');
      expect(round.emoji).toBe(mano.emoji);
    }
  });

  it('is pure: the same seed gives the same round', () => {
    const one = buildRound(word('nave'), { pack, rng: createRng(5) });
    expect(buildRound(word('nave'), { pack, rng: createRng(5) })).toEqual(one);
  });

  it('plays a word with no confusable first letter against a letter of the same kind', () => {
    const pane = word('pane');
    const round = buildRound(pane, { pack, rng: createRng(2) });
    expect(round.correctId).toBe('p');
    expect(round.choices).toHaveLength(2);
    expect(new Set(round.choices.map((c) => c.id)).size).toBe(2);
    expect(round.choices.some((c) => 'aeiou'.includes(c.id))).toBe(false);
    expect(round.pair).toBeUndefined();
  });
});

describe('levels (S18b)', () => {
  it('level 3 adds a third letter of the same kind, taught by the word stage', () => {
    const words = eligible(pack.words, pack) as Word[];
    for (const w of words) {
      const hard = buildRound(w, { pack, rng: createRng(1), level: 3 });
      const ids = hard.choices.map((c) => c.id);
      expect(ids).toContain(hard.correctId);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBeGreaterThanOrEqual(2);
      for (const l of ids)
        expect(letterStageOrder(l, pack) ?? 99).toBeLessThanOrEqual(order(w.stage) ?? 0);
    }
    expect(buildRound(word('mano'), { pack, rng: createRng(1), level: 3 }).choices).toHaveLength(3);
  });
});

describe('che-lettera look-alikes (S18c)', () => {
  it('plays the letter against the partner she mixes up most', () => {
    // Italian has one look-alike per letter; a language with two (d: b and p) shows the order.
    const two = {
      ...pack,
      language: {
        ...pack.language,
        confusablePairs: [...pack.language.confusablePairs, ['d', 'p'] as [string, string]],
      },
    };
    const w = (eligible(two.words, two) as Word[]).find(
      (x) =>
        firstLetter(x) === 'd' &&
        knownPartners(x, two).includes('b') &&
        knownPartners(x, two).length > 1,
    );
    expect(w).toBeDefined();
    const pairs = { 'B/D': { ok: 1, ko: 4 } };
    for (let seed = 1; seed <= 20; seed++) {
      const round = buildRound(w as Word, { pack: two, rng: createRng(seed), pairs });
      expect(round.pair).toBe('B/D');
    }
  });
});
