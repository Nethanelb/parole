import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { buildRound, eligible, pairsOf } from './round';

const pack = loadLanguage('it');
const word = (id: string): Word => {
  const w = pack.words.find((x) => x.id === id);
  if (!w) throw new Error(`${id} is missing from the pack`);
  return w;
};

describe('quale-parola', () => {
  it('only keeps words in a minimal pair', () => {
    const ids = new Set(eligible(pack.words, pack).map((w) => w.id));
    expect(ids.has('sole')).toBe(true);
    expect(ids.has('sale')).toBe(true);
    for (const id of ids) expect(pairsOf(id, pack).length).toBeGreaterThan(0);
    expect(ids.size).toBeLessThan(pack.words.length);
  });

  it('offers the word and its partner, with a hint that plays both slowly', () => {
    for (let seed = 1; seed < 30; seed++) {
      const round = buildRound(word('lana'), { pack, rng: createRng(seed) });
      const ids = round.choices.map((c) => c.id);
      expect(round.correctId).toBe('lana');
      expect(ids).toContain('lana');
      expect(new Set(ids).size).toBe(2);
      expect(['luna', 'lama']).toContain(ids.find((id) => id !== 'lana'));
      expect(round.hintKey).toBe('games.quale-parola.hint');
      expect(round.hintParams).toEqual({ a: ids[0], b: ids[1] });
      expect(round.hintClipIds).toEqual(ids.map((id) => `it/word/${id}/slow`));
      expect(round.clipIds.prompt).toBe('it/word/lana/normal');
    }
  });

  it('is pure: the same seed gives the same round', () => {
    const one = buildRound(word('lana'), { pack, rng: createRng(7) });
    expect(buildRound(word('lana'), { pack, rng: createRng(7) })).toEqual(one);
  });

  it('plays a word with no pair against another picture', () => {
    const mano = word('mano');
    expect(pairsOf('mano', pack)).toEqual([]);
    const round = buildRound(mano, { pack, rng: createRng(3) });
    expect(round.choices.map((c) => c.id)).toContain('mano');
    expect(round.choices).toHaveLength(2);
    const [a, b] = round.choices;
    expect(a?.emoji).not.toBe(b?.emoji);
  });
});

describe('levels (S18b)', () => {
  it('level 3 adds a third picture; the hint still names the pair', () => {
    const [first] = eligible(pack.words, pack);
    const w = word(first?.id ?? '');
    for (let seed = 1; seed <= 20; seed++) {
      expect(buildRound(w, { pack, rng: createRng(seed) }).choices).toHaveLength(2);
      const hard = buildRound(w, { pack, rng: createRng(seed), level: 3 });
      expect(hard.choices).toHaveLength(3);
      const pair = pairsOf(w.id, pack).map(([, b]) => b.text);
      const names = [hard.hintParams?.a, hard.hintParams?.b];
      expect(names).toContain(w.text);
      expect(names.some((n) => pair.includes(n ?? ''))).toBe(true);
    }
  });
});
