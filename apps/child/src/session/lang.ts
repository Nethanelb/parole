/** The language rules the child app shows words with (version 1 is Italian only). */
import { loadLanguage } from '@parole/content';
import { isVowel } from '@parole/core';

const italian = loadLanguage('it').language;

export const italianVowel = (letter: string): boolean => isVowel(letter, italian);
