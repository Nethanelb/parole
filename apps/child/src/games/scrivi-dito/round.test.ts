import { loadLanguage } from '@parole/content';
import { createRng, requiredClips } from '@parole/core';
import { UPPER_STROKES } from '@parole/ui';
import { describe, expect, it } from 'vitest';
import { scriviDitoGame } from '.';
import { buildRound, eligible, FADED, findItem, guideFor, shownLetter, TRACED } from './round';

const pack = loadLanguage('it');
const item = (letter: string) => {
  const i = findItem(`trace:${letter}`, pack);
  if (!i) throw new Error(`trace:${letter} is missing`);
  return i;
};

describe('scrivi-dito (S26)', () => {
  it('has one item per letter, each at the stage that teaches it, from the vowels', () => {
    const items = eligible(pack.words, pack);
    const letters = items.map((i) => i.letter);
    expect(letters.slice(0, 5).sort()).toEqual(['a', 'e', 'i', 'o', 'u']);
    expect(letters).toContain('m');
    expect(new Set(letters).size).toBe(letters.length);
    expect(items.every((i) => i.id.startsWith('trace:'))).toBe(true);
    expect(item('m').stage).toBe('m-p-l');
    expect(item('a').stage).toBe('vowels');
    // Every letter has its strokes.
    for (const i of items) expect(UPPER_STROKES[i.letter.toUpperCase()], i.letter).toBeDefined();
  });

  it('is the same round for the same seed: capitals, the full guide, the letter by syllables', () => {
    const a = buildRound(item('m'), { pack, rng: createRng(3) });
    expect(buildRound(item('m'), { pack, rng: createRng(3) })).toEqual(a);
    expect(a.shown).toBe('M');
    expect(a.strokes).toBe(UPPER_STROKES.M);
    expect(a.guide).toBe('full');
    expect(a.tone).toBe('con');
    expect(a.correctId).toBe(TRACED);
    expect(FADED).not.toBe(TRACED);
    // Rule: a consonant is only said as a syllable with a word ("ma … mano").
    const prompt = a.clipIds.prompt as { ids: readonly string[] };
    expect(prompt.ids[0]).toMatch(/^it\/syllable\/m[aeiou]$/);
    expect(prompt.ids[1]).toMatch(/^it\/word\//);
    expect(a.emoji).toBeTruthy();
    // Then the letter's syllables, in turn.
    expect(a.winClipIds).toEqual([
      { ids: ['ma', 'me', 'mi', 'mo', 'mu'].map((s) => `it/syllable/${s}`), gapMs: 300 },
    ]);
    expect(a.production).toBeUndefined();
  });

  it('a vowel is said as itself, in the vowel colour', () => {
    const a = buildRound(item('a'), { pack, rng: createRng(1) });
    expect(a.shown).toBe('A');
    expect(a.tone).toBe('vow');
    expect(a.winClipIds).toEqual(['it/letter/a/sound']);
  });

  it('the guide gets lighter with her level; level 2 and up is production', () => {
    expect([1, 2, 3].map(guideFor)).toEqual(['full', 'dots', 'faint']);
    expect(buildRound(item('m'), { pack, rng: createRng(1), level: 2 }).production).toBe(true);
    expect(buildRound(item('m'), { pack, rng: createRng(1), level: 3 }).guide).toBe('faint');
  });

  it('lower case only for b d p q, and only when the parents chose it', () => {
    expect(shownLetter('b', 'lower')).toBe('b');
    expect(shownLetter('b', 'upper')).toBe('B');
    expect(shownLetter('b', undefined)).toBe('B');
    expect(shownLetter('m', 'lower')).toBe('M');
    const b = buildRound(item('b'), { pack, rng: createRng(1), letterCase: 'lower' });
    expect(b.shown).toBe('b');
    expect(b.strokes).toHaveLength(2);
  });

  it('every clip it plays ships with the pack', () => {
    const clips = new Set(requiredClips(pack));
    const ids = (ref: unknown): string[] =>
      typeof ref === 'string' ? [ref] : ((ref as { ids: string[] }).ids ?? []);
    for (const i of eligible(pack.words, pack)) {
      const r = buildRound(i, { pack, rng: createRng(7) });
      for (const ref of [r.clipIds.prompt, r.clipIds.slow, ...(r.winClipIds ?? [])])
        for (const id of ids(ref)) expect(clips.has(id), `${i.id}: ${id}`).toBe(true);
    }
  });

  it('is a custom letter game on the lettere track with its own demo, no preview', () => {
    expect(scriviDitoGame.itemsFrom).toBe('custom');
    expect(scriviDitoGame.track).toBe('lettere');
    expect(scriviDitoGame.skill).toBe('letter-writing');
    expect(scriviDitoGame.allowsPreview).toBe(false);
    expect(scriviDitoGame.HowTo).toBeDefined();
  });
});
