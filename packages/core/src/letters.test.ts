import { describe, expect, it } from 'vitest';
import { isVowel } from './letters';

describe('isVowel (Italian)', () => {
  it('knows the five vowels in both cases', () => {
    for (const v of 'aeiouAEIOU') expect(isVowel('it', v)).toBe(true);
  });

  it('counts accented vowels as vowels', () => {
    for (const v of 'àèéìòù') expect(isVowel('it', v)).toBe(true);
  });

  it('treats consonants and punctuation as non-vowels', () => {
    for (const c of "mnbdpqgh'") expect(isVowel('it', c)).toBe(false);
  });
});
