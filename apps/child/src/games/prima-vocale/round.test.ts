import { loadLanguage } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { buildRound, CHOICES, findItem, itemsFor } from './round';

const pack = loadLanguage('it');

describe('La prima vocale (S22g)', () => {
  it('plays picture words that start with a plain vowel, never uovo or iena', () => {
    const items = itemsFor(pack);
    expect(items.length).toBeGreaterThan(20);
    const texts = items.map((i) => i.word.text.toLowerCase());
    expect(texts).toContain('ape');
    expect(texts.some((t) => /^[iu][aeiou]/.test(t))).toBe(false);
    for (const i of items) {
      expect(i.stage).toBeNull();
      expect(i.id.startsWith('first:')).toBe(true);
      expect(i.vowel).toBe(i.word.text.toLowerCase()[0]);
    }
    // The vowels all come up.
    expect(new Set(items.map((i) => i.vowel))).toEqual(new Set(['a', 'e', 'i', 'o', 'u']));
  });

  it('2 vowels at level 1, 3 at level 2, all 5 at level 3; the right one always there', () => {
    const ape = findItem('first:ape', pack);
    if (!ape) throw new Error('ape is missing');
    for (const level of [1, 2, 3] as const) {
      const round = buildRound(ape, { pack, rng: createRng(level), level });
      expect(round.choices).toHaveLength(CHOICES[level]);
      expect(round.choices.map((c) => c.id)).toContain('a');
      expect(new Set(round.choices.map((c) => c.id)).size).toBe(CHOICES[level]);
      expect(round.correctId).toBe('a');
    }
  });

  it('asks the question, then says the word; a win says the vowel, then the word', () => {
    const ape = findItem('first:ape', pack);
    if (!ape) throw new Error('ape is missing');
    const round = buildRound(ape, { pack, rng: createRng(1) });
    expect(round.clipIds.prompt).toMatchObject({
      ids: ['it/ui/quale-vocale', 'it/word/ape/normal'],
    });
    expect(round.winClipIds?.[0]).toMatch(/a/);
    expect(round.picture).toBe(true);
  });
});
