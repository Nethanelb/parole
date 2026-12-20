import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { buildRound, contrastAnswers, eligible, pairsOf, THROAT_CUE } from './round';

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

describe('quale-parola contrast rounds (S23)', () => {
  it('both words of a flagged pair are answers, only for that pair', () => {
    const answers = contrastAnswers(pack, ['B/P']);
    expect(answers.get('palla')).toBe('B/P');
    expect(answers.get('balla')).toBe('B/P');
    expect(answers.has('topo')).toBe(false);
    expect(contrastAnswers(pack, ['D/T']).get('topo')).toBe('D/T');
  });

  it('every contrast word is a real pack word with clips (no nonwords)', () => {
    const ids = new Set(pack.words.map((w) => w.id));
    for (const c of pack.relations.contrasts)
      for (const w of c.words) expect(ids.has(w)).toBe(true);
  });

  it('both words written, no pictures, the pair recorded, the throat cue after a miss', () => {
    const round = buildRound(word('palla'), { pack, rng: createRng(1), contrast: 'B/P' });
    expect(round.choices.map((c) => c.label).sort()).toEqual(['balla', 'palla']);
    expect(round.choices.every((c) => c.emoji === '')).toBe(true);
    expect(round.picture).toBe(false);
    expect(round.pair).toBe('B/P');
    expect(round.correctId).toBe('palla');
    expect(round.hintShow?.emoji).toBe(THROAT_CUE);
    expect(round.hintClipIds).toContain('it/word/balla/slow');
    expect(round.hintClipIds).toContain('it/word/palla/slow');
    expect(round.hintClipIds?.at(-1)).toBe('it/ui/gola-vibra');
  });

  it('the other word plays its own clips', () => {
    const round = buildRound(word('topo'), { pack, rng: createRng(2), contrast: 'D/T' });
    expect(round.choices.map((c) => c.id).sort()).toEqual(['dopo', 'topo']);
    expect(round.hintClipIds).toContain('it/word/dopo/slow');
  });

  it('a word with no contrast for the pair plays a normal round', () => {
    const round = buildRound(word('lana'), { pack, rng: createRng(1), contrast: 'B/P' });
    expect(round.pair).toBeUndefined();
    expect(round.choices.some((c) => c.id === 'luna' || c.id === 'lama')).toBe(true);
  });
});
