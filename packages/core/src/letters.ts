import type { LanguageCode } from './index';

/** Vowels per language, lower case, accented forms included. S06 folds this into the language config. */
const VOWELS: Record<LanguageCode, ReadonlySet<string>> = {
  it: new Set(Array.from('aeiouàèéìíîòóùú')),
};

/** True if `letter` (one character) is a vowel in `lang`. */
export function isVowel(lang: LanguageCode, letter: string): boolean {
  return VOWELS[lang].has(letter.toLowerCase());
}
