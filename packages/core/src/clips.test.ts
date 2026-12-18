import { describe, expect, it } from 'vitest';
import { type ClipPack, clip, clipsFor, requiredClips, UI_CLIP_KEYS } from './clips';

const pack: ClipPack = {
  lang: 'it',
  words: [
    { id: 'mano', syllables: ['ma', 'no'] },
    { id: 'mare', syllables: ['ma', 're'] },
  ],
  letters: [
    { letter: 'm', kind: 'sound' },
    { letter: 'M', kind: 'name' },
  ],
  sentences: [{ id: 's012' }],
};

describe('clip ids', () => {
  it('builds predictable paths', () => {
    expect(clip.word('mano', 'slow')).toBe('it/word/mano/slow');
    expect(clip.word('mano')).toBe('it/word/mano/normal');
    expect(clip.letter('M', 'sound')).toBe('it/letter/m/sound');
    expect(clip.syllable('Ma')).toBe('it/syllable/ma');
    expect(clip.sentence('s012')).toBe('it/sentence/s012/normal');
    expect(clip.ui('bravissima')).toBe('it/ui/bravissima');
    expect(clipsFor('fr').word('main')).toBe('fr/word/main/normal');
  });
});

describe('requiredClips', () => {
  const ids = requiredClips(pack);

  it('covers every word variant, syllable, letter, sentence and UI phrase', () => {
    for (const w of pack.words) {
      for (const v of ['normal', 'slow', 'syl'] as const) expect(ids).toContain(clip.word(w.id, v));
      for (const s of w.syllables) expect(ids).toContain(clip.syllable(s));
    }
    for (const v of ['sound', 'sound-mid', 'sound-fast']) expect(ids).toContain(`it/letter/m/${v}`);
    expect(ids).toContain('it/letter/m/name');
    expect(ids).toContain('it/sentence/s012/normal');
    for (const k of UI_CLIP_KEYS) expect(ids).toContain(clip.ui(k));
  });

  it('is sorted and has no duplicates (shared syllable "ma" appears once)', () => {
    expect(ids).toEqual([...new Set(ids)].sort());
    expect(ids.filter((id) => id === 'it/syllable/ma')).toHaveLength(1);
    // 6 word clips, 3 syllables, 3 sound speeds + 1 name, 1 sentence, the UI phrases.
    expect(ids).toHaveLength(6 + 3 + 4 + 1 + UI_CLIP_KEYS.length);
  });
});

describe('requiredClips for a word with no picture (S22b)', () => {
  it('has no syl clip (only picture games play it), but its syllables still have clips', () => {
    const ids = requiredClips({
      ...pack,
      words: [{ id: 'pipa', syllables: ['pi', 'pa'], emoji: '' }],
    });
    expect(ids).toContain('it/word/pipa/normal');
    expect(ids).toContain('it/word/pipa/slow');
    expect(ids).not.toContain('it/word/pipa/syl');
    expect(ids).toContain('it/syllable/pi');
  });
});

describe('requiredClips for a word with a pictogram (S22c)', () => {
  it('has its syl clip, as a word with an emoji does', () => {
    const ids = requiredClips({
      ...pack,
      words: [{ id: 'mora', syllables: ['mo', 'ra'], emoji: '', pictogram: 8360 }],
    });
    expect(ids).toContain('it/word/mora/syl');
  });
});

describe('requiredClips with letters said by syllables', () => {
  it("adds a letter's bySyllables syllables, even ones no word or open syllable has", () => {
    const ids = requiredClips({
      ...pack,
      letters: [{ letter: 'q', kind: 'sound', bySyllables: ['qua', 'que', 'qui'] }],
    });
    for (const s of ['qua', 'que', 'qui']) expect(ids).toContain(`it/syllable/${s}`);
  });
});

describe('requiredClips with a language', () => {
  it('adds every open syllable of the consonants with a sound, except noOpenSyllables', () => {
    const ids = requiredClips({
      ...pack,
      letters: [
        { letter: 'm', kind: 'sound' },
        { letter: 'q', kind: 'sound' },
        { letter: 'a', kind: 'sound' },
      ],
      language: { vowels: Array.from('aeiouà'), confusablePairs: [], noOpenSyllables: ['q'] },
    });
    for (const s of ['ma', 'me', 'mi', 'mo', 'mu']) expect(ids).toContain(clip.syllable(s));
    expect(ids).not.toContain('it/syllable/mà');
    expect(ids.some((id) => id.startsWith('it/syllable/q'))).toBe(false);
    expect(ids.some((id) => id.startsWith('it/syllable/a'))).toBe(false);
  });

  it('contrast spellings that are not pack words get form clips (S23)', () => {
    const ids = requiredClips({
      lang: 'it',
      words: [{ id: 'pera', syllables: ['pe', 'ra'], emoji: '🍐' }],
      letters: [],
      sentences: [],
      relations: { contrasts: [{ words: ['pera', 'bera'] }] },
    });
    expect(ids).toContain('it/form/bera/normal');
    expect(ids).toContain('it/form/bera/slow');
    expect(ids.some((id) => id.startsWith('it/form/pera'))).toBe(false);
  });
});
