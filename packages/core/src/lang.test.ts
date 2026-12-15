import { describe, expect, it } from 'vitest';
import {
  confusableOf,
  isSimplyDecodable,
  isVowel,
  type LanguageRules,
  openSyllables,
  pairKey,
  plainVowels,
  splitColored,
} from './lang';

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

describe('isSimplyDecodable', () => {
  const rules: LanguageRules = {
    ...it_,
    foreignLetters: ['j', 'k', 'w', 'x', 'y'],
    complexSpellings: ['c[eièéì]', 'g[eièéì]', 'h', 'gn', 'gl', 'sc', 'qu', 'z', '(.)\\1'],
  };
  it('accepts words whose letters each make one sound', () => {
    for (const w of ['mano', 'luna', 'pane', 'casa', 'gufo', 'topo', 'Sole', 'però'])
      expect(isSimplyDecodable(w, rules)).toBe(true);
  });
  it('rejects soft C and G, h, gn, gl, sc, qu, z and double letters', () => {
    for (const w of [
      'cena',
      'cielo',
      'gelato',
      'giro',
      'chiave',
      'ghiro',
      'gnomo',
      'foglia',
      'scena',
      'quadro',
      'zero',
      'gatto',
      'palla',
    ])
      expect(isSimplyDecodable(w, rules), w).toBe(false);
  });
  it('rejects foreign letters, spaces, apostrophes and empty text', () => {
    for (const w of ['koala', 'yogurt', "l'ape", 'il re', ''])
      expect(isSimplyDecodable(w, rules), w).toBe(false);
  });
  it('accepts everything a language without rules spells with letters', () => {
    expect(isSimplyDecodable('gnocchi', it_)).toBe(true);
  });
});

describe('openSyllables', () => {
  const rules: LanguageRules = { ...it_, noOpenSyllables: ['q'] };
  it('pairs each consonant with a sound with every plain vowel, in letter order', () => {
    expect(plainVowels(rules)).toEqual(['a', 'e', 'i', 'o', 'u']);
    const letters = [
      { letter: 'p', kind: 'sound' },
      { letter: 'M', kind: 'name' },
      { letter: 'm', kind: 'sound' },
      { letter: 'm', kind: 'sound' },
      { letter: 'e', kind: 'sound' },
      { letter: 'q', kind: 'sound' },
    ];
    const syl = openSyllables(letters, rules);
    expect(syl.map((s) => s.text)).toEqual([
      'pa',
      'pe',
      'pi',
      'po',
      'pu',
      'ma',
      'me',
      'mi',
      'mo',
      'mu',
    ]);
    expect(syl[5]).toEqual({ consonant: 'm', vowel: 'a', text: 'ma' });
  });
});
