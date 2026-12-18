import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import {
  buildRound,
  DISTRACTORS,
  DISTRACTORS_HARD,
  distractors,
  eligible,
  lettersOf,
  MAX_LETTERS,
} from './round';

const pack = loadLanguage('it');
const word = (id: string): Word => {
  const w = pack.words.find((x) => x.id === id);
  if (!w) throw new Error(`${id} is missing from the pack`);
  return w;
};

describe('dettato', () => {
  it('keeps words with a picture and 8 letters or fewer', () => {
    const words = eligible(pack.words) as Word[];
    expect(words.length).toBeGreaterThan(100);
    expect(words.every((w) => lettersOf(w).length <= MAX_LETTERS)).toBe(true);
    expect(words.some((w) => w.id === 'cappello')).toBe(true);
  });

  it('deals the word letters plus 2 letters not in the word', () => {
    for (const w of eligible(pack.words) as Word[]) {
      for (let seed = 1; seed < 6; seed++) {
        const round = buildRound(w, { pack, rng: createRng(seed) });
        expect(round.correctId).toBe(w.text.toLowerCase());
        expect(round.size).toBe(lettersOf(w).length);
        expect(round.tiles).toHaveLength(round.size + DISTRACTORS);
        expect(new Set(round.tiles.map((t) => t.id)).size).toBe(round.tiles.length);
        const fromWord = round.tiles.filter((t) => t.id.startsWith('a')).map((t) => t.letter);
        expect(fromWord.sort()).toEqual([...lettersOf(w)].sort());
        const extra = round.tiles.filter((t) => t.id.startsWith('d')).map((t) => t.letter);
        expect(new Set(extra).size).toBe(DISTRACTORS);
        expect(extra.some((l) => lettersOf(w).includes(l))).toBe(false);
      }
    }
  });

  it('takes distractors from confusable partners first', () => {
    // mela: m → n (l, e, a have no partner); fata: f → v, t → d (voicing pairs, S23).
    for (let seed = 1; seed < 20; seed++) {
      expect(distractors(word('mela'), pack, createRng(seed))).toContain('n');
      const fata = distractors(word('fata'), pack, createRng(seed));
      expect(['v', 'd']).toContain(fata[0]);
    }
  });

  it('handles accented letters as tiles of their own', () => {
    const round = buildRound(word('papà'), { pack, rng: createRng(1) });
    expect(round.tiles.map((t) => t.letter)).toContain('à');
    expect(round.correctId).toBe('papà');
  });

  it('is pure: the same seed gives the same round', () => {
    const one = buildRound(word('gatto'), { pack, rng: createRng(4) });
    expect(buildRound(word('gatto'), { pack, rng: createRng(4) })).toEqual(one);
  });
});

describe('levels (S18b)', () => {
  it('from level 2 there are 3 letters that are not in the word', () => {
    const w = word('mela');
    for (let seed = 1; seed <= 20; seed++) {
      const easy = buildRound(w, { pack, rng: createRng(seed) });
      expect(easy.tiles).toHaveLength(easy.size + DISTRACTORS);
      const hard = buildRound(w, { pack, rng: createRng(seed), level: 2 });
      expect(hard.tiles).toHaveLength(hard.size + DISTRACTORS_HARD);
    }
  });
});
