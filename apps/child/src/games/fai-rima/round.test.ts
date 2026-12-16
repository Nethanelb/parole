import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { buildRound, eligible, matesOf, rhymeEnding } from './round';

const pack = loadLanguage('it');
const word = (id: string): Word => {
  const w = pack.words.find((x) => x.id === id);
  if (!w) throw new Error(`${id} is missing from the pack`);
  return w;
};

describe('fai-rima', () => {
  it('only keeps words with a rhyme mate', () => {
    const ids = new Set(eligible(pack.words, pack).map((w) => w.id));
    expect(ids.has('rana')).toBe(true);
    expect(ids.has('mano')).toBe(false);
    for (const id of ids) expect(matesOf(id, pack).length).toBeGreaterThan(0);
  });

  it('offers one rhyme and 2 pictures that do not rhyme, all different', () => {
    for (const w of eligible(pack.words, pack) as Word[]) {
      for (let seed = 1; seed < 10; seed++) {
        const round = buildRound(w, { pack, rng: createRng(seed) });
        const ids = round.choices.map((c) => c.id);
        expect(ids).toHaveLength(3);
        expect(new Set(ids).size).toBe(3);
        expect(new Set(round.choices.map((c) => c.emoji)).size).toBe(3);
        expect(ids).toContain(round.correctId);
        expect(ids).not.toContain(w.id);
        const mates = new Set(matesOf(w.id, pack).map((m) => m.id));
        expect(mates.has(round.correctId)).toBe(true);
        for (const id of ids.filter((x) => x !== round.correctId)) {
          expect(mates.has(id)).toBe(false);
          expect(rhymeEnding(word(id))).not.toBe(rhymeEnding(w));
        }
      }
    }
  });

  it('never offers an -one word against limone (lezione rhymes too)', () => {
    for (let seed = 1; seed < 40; seed++) {
      const round = buildRound(word('limone'), { pack, rng: createRng(seed) });
      for (const c of round.choices.filter((c) => c.id !== round.correctId)) {
        expect(c.label.endsWith('one')).toBe(false);
      }
    }
  });

  it('reveals both words and plays both clips when it is right', () => {
    const round = buildRound(word('rana'), { pack, rng: createRng(1) });
    expect(round.correctId).toBe('lana');
    expect(round.revealText).toBe('rana — lana');
    // Only the word she picked (S19b).
    expect(round.winClipIds).toEqual(['it/word/lana/normal']);
    expect(round.hintParams).toEqual({ word: 'rana' });
    expect(round.target).toMatchObject({ id: 'rana', label: 'rana' });
  });

  it('is pure: the same seed gives the same round', () => {
    const one = buildRound(word('limone'), { pack, rng: createRng(7) });
    expect(buildRound(word('limone'), { pack, rng: createRng(7) })).toEqual(one);
  });

  it('a word with no mate is its own answer', () => {
    const round = buildRound(word('mano'), { pack, rng: createRng(3) });
    expect(round.correctId).toBe('mano');
    expect(round.choices.map((c) => c.id)).toContain('mano');
  });
});

describe('levels (S18b)', () => {
  it('level 3 adds a third wrong picture', () => {
    const [first] = eligible(pack.words, pack);
    const w = word(first?.id ?? '');
    for (let seed = 1; seed <= 20; seed++) {
      expect(buildRound(w, { pack, rng: createRng(seed) }).choices).toHaveLength(3);
      const hard = buildRound(w, { pack, rng: createRng(seed), level: 3 });
      expect(hard.choices).toHaveLength(4);
      expect(hard.choices.map((c) => c.id)).toContain(hard.correctId);
    }
  });
});
