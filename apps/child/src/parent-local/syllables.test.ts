import { loadLanguage } from '@parole/content';
import { describe, expect, it } from 'vitest';
import { suggestSyllables } from './syllables';

describe('suggestSyllables', () => {
  it.each([
    ['casa', 'ca-sa'],
    ['pipa', 'pi-pa'],
    ['palla', 'pal-la'],
    ['porta', 'por-ta'],
    ['albero', 'al-be-ro'],
    ['scuola', 'scuo-la'],
    ['libro', 'li-bro'],
    ['pasta', 'pa-sta'],
    ['chiave', 'chia-ve'],
    ['gnomo', 'gno-mo'],
    ['inverno', 'in-ver-no'],
    ['a', 'a'],
    ['', ''],
  ])('%s → %s', (word, expected) => {
    expect(suggestSyllables(word).join('-')).toBe(expected);
  });

  it('always spells the word back', () => {
    for (const w of loadLanguage('it').words) {
      expect(suggestSyllables(w.text).join('')).toBe(w.text);
    }
  });

  it('agrees with most of the reviewed word bank', () => {
    const words = loadLanguage('it').words;
    const same = words.filter((w) => suggestSyllables(w.text).join('-') === w.syllables.join('-'));
    expect(same.length / words.length).toBeGreaterThan(0.8);
  });
});
