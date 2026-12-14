import { describe, expect, it } from 'vitest';
import { confusableOf, isVowel, type LanguageRules, pairKey, splitColored } from './lang';

const it_: LanguageRules = {
  vowels: Array.from('aeiouàèéìíîòóùú'),
  confusablePairs: [
    ['m', 'n'],
    ['s', 'z'],
    ['f', 'v'],
    ['d', 'b'],
    ['b', 'p'],
  ],
};

describe('isVowel', () => {
  it('knows the five vowels in both cases', () => {
    for (const v of 'aeiouAEIOU') expect(isVowel(v, it_)).toBe(true);
  });
  it('counts accented vowels as vowels', () => {
    for (const v of 'àèéìòùÈ') expect(isVowel(v, it_)).toBe(true);
  });
  it('treats consonants and punctuation as non-vowels', () => {
    for (const c of "mnbdpqgh' ") expect(isVowel(c, it_)).toBe(false);
  });
});

describe('confusableOf', () => {
  it('finds partners in both directions, without duplicates', () => {
    expect(confusableOf('m', it_)).toEqual(['n']);
    expect(confusableOf('N', it_)).toEqual(['m']);
    expect(confusableOf('b', it_)).toEqual(['d', 'p']);
    expect(confusableOf('a', it_)).toEqual([]);
  });
});

describe('splitColored', () => {
  it('splits a word into runs of vowels and consonants', () => {
    expect(splitColored('scuola', it_)).toEqual([
      { text: 'sc', kind: 'consonant' },
      { text: 'uo', kind: 'vowel' },
      { text: 'l', kind: 'consonant' },
      { text: 'a', kind: 'vowel' },
    ]);
  });
  it('keeps case and marks apostrophes and spaces as other', () => {
    expect(splitColored("L'ape va", it_)).toEqual([
      { text: 'L', kind: 'consonant' },
      { text: "'", kind: 'other' },
      { text: 'a', kind: 'vowel' },
      { text: 'p', kind: 'consonant' },
      { text: 'e', kind: 'vowel' },
      { text: ' ', kind: 'other' },
      { text: 'v', kind: 'consonant' },
      { text: 'a', kind: 'vowel' },
    ]);
  });
  it('gives nothing for empty text', () => {
    expect(splitColored('', it_)).toEqual([]);
  });
});

describe('pairKey', () => {
  it('is upper case and order-independent', () => {
    expect(pairKey('n', 'm')).toBe('M/N');
    expect(pairKey('M', 'n')).toBe('M/N');
  });
});
