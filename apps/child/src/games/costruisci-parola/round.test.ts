import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { buildRound, eligible, joinSyllables } from './round';

const pack = loadLanguage('it');
const word = (id: string): Word => {
  const w = pack.words.find((x) => x.id === id);
  if (!w) throw new Error(`${id} is missing from the pack`);
  return w;
};

describe('costruisci-parola', () => {
  it('keeps words with 2 syllables or more', () => {
    const words = eligible(pack.words) as Word[];
    expect(words.length).toBeGreaterThan(50);
    expect(words.every((w) => w.syllables.length >= 2)).toBe(true);
  });

  it('never deals the tiles in the right order', () => {
    for (const w of eligible(pack.words) as Word[]) {
      if (new Set(w.syllables).size < 2) continue;
      for (let seed = 1; seed < 10; seed++) {
        const round = buildRound(w, { pack, rng: createRng(seed) });
        expect(round.correctId).toBe(joinSyllables(w.syllables));
        expect(round.tiles.map((t) => t.text).sort()).toEqual([...w.syllables].sort());
        expect(new Set(round.tiles.map((t) => t.id)).size).toBe(w.syllables.length);
        expect(joinSyllables(round.tiles.map((t) => t.text))).not.toBe(round.correctId);
      }
    }
  });

  it('gives every tile its syllable clip', () => {
    const round = buildRound(word('mano'), { pack, rng: createRng(1) });
    expect(Object.values(round.tileClipIds).sort()).toEqual(['it/syllable/ma', 'it/syllable/no']);
  });

  it('is pure: the same seed gives the same round', () => {
    const one = buildRound(word('pomodoro'), { pack, rng: createRng(9) });
    expect(buildRound(word('pomodoro'), { pack, rng: createRng(9) })).toEqual(one);
  });
});
