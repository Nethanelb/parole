import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { buildRound, eligible } from './round';

const pack = loadLanguage('it');
const word = (id: string): Word => {
  const w = pack.words.find((x) => x.id === id);
  if (!w) throw new Error(`${id} is missing from the pack`);
  return w;
};
const ctx = () => ({ pack, rng: createRng(1) });

describe('batti-sillabe', () => {
  it('keeps words with a picture and 1 to 4 syllables', () => {
    const kept = eligible(pack.words) as Word[];
    expect(kept.length).toBeGreaterThan(50);
    for (const w of kept) expect(w.syllables.length).toBeLessThanOrEqual(4);
  });

  it('offers 1 to 4, with the syllable count as the answer', () => {
    for (const w of eligible(pack.words) as Word[]) {
      const round = buildRound(w, ctx());
      expect(round.choices).toEqual(['1', '2', '3', '4']);
      expect(round.correctId).toBe(String(w.syllables.length));
    }
  });

  it('hints and reveals the syllables with the syl clip', () => {
    const round = buildRound(word('patata'), ctx());
    expect(round.correctId).toBe('3');
    expect(round.hintParams).toEqual({ syllables: 'pa · ta · ta' });
    expect(round.hintClipIds).toEqual(['it/word/patata/syl']);
    expect(round.winClipIds).toEqual(['it/word/patata/syl']);
    expect(round.revealText).toBe('pa · ta · ta');
    expect(round.syllables).toHaveLength(3);
  });

  it('is pure', () => {
    expect(buildRound(word('mano'), ctx())).toEqual(buildRound(word('mano'), ctx()));
  });

  it('a longer word still has its answer among the options', () => {
    const long = { ...word('patata'), syllables: ['a', 'b', 'c', 'd', 'e'] };
    const round = buildRound(long, ctx());
    expect(round.choices).toContain('5');
    expect(round.correctId).toBe('5');
  });
});
