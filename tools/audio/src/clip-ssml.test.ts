import { loadLanguage } from '@parole/content';
import { clip, requiredClips, UI_CLIP_KEYS } from '@parole/core';
import { describe, expect, it } from 'vitest';
import {
  autoIpaIds,
  clipSource,
  letterSound,
  pronunciationSchema,
  readPronunciation,
} from './clip-ssml';
import { UI_PHRASES } from './phrases';

const pack = loadLanguage('it');

describe('automatic IPA for the word bank (S22b)', () => {
  const auto = autoIpaIds(pack);
  const bankPicture = pack.words.find((w) => w.tags.includes('bank') && w.emoji !== '');

  it('covers syllables only bank words need and bank words’ syl clips, nothing hand-made', () => {
    expect(auto.has(clip.syllable('gna'))).toBe(true);
    expect(auto.has(clip.syllable('ma'))).toBe(false);
    expect(auto.has(clip.word('mano', 'syl'))).toBe(false);
    expect(bankPicture).toBeDefined();
    expect(auto.has(clip.word(bankPicture?.id ?? '', 'syl'))).toBe(true);
    expect([...auto].every((id) => id.includes('/syllable/') || id.endsWith('/syl'))).toBe(true);
  });

  it('says them through IPA, a syllable with a Z in plain text', () => {
    expect(clipSource(clip.syllable('gna'), pack, {}, 'it-IT', auto).ssml).toBe(
      '<speak xml:lang="it-IT"><phoneme alphabet="ipa" ph="ɲa">gna</phoneme></speak>',
    );
    const syl = clipSource(
      clip.word('lavagna', 'syl'),
      pack,
      {},
      'it-IT',
      new Set(['it/word/lavagna/syl']),
    );
    expect(syl.ssml).toContain('<phoneme alphabet="ipa" ph="ɲa">gna</phoneme>');
    expect(syl.ssml).toContain('<break time="400ms"/>');
    const z = clipSource(clip.syllable('raz'), pack, {}, 'it-IT', new Set(['it/syllable/raz']));
    expect(z.ssml).toBe('<speak xml:lang="it-IT">raz</speak>');
  });

  it('an override in pronunciation.json still wins', () => {
    const o = { 'it/syllable/gna': { ipa: 'ɲɲa' } };
    expect(clipSource(clip.syllable('gna'), pack, o, 'it-IT', auto).ssml).toContain('ph="ɲɲa"');
  });
});

describe('clipSource', () => {
  it('has SSML for every clip the Italian pack needs', () => {
    for (const id of requiredClips(pack)) expect(() => clipSource(id, pack), id).not.toThrow();
  });

  it('says words normally, slowly (70%) and syllable by syllable', () => {
    expect(clipSource(clip.word('mano'), pack).ssml).toBe('<speak xml:lang="it-IT">mano</speak>');
    expect(clipSource(clip.word('mano', 'slow'), pack).ssml).toContain(
      '<prosody rate="70%">mano</prosody>',
    );
    const syl = clipSource(clip.word('mano', 'syl'), pack);
    expect(syl.ssml).toContain('ma<break time="400ms"/>no');
    expect(syl.label).toBe('ma · no');
  });

  it('says consonants with a light vowel ("le") and vowels plainly, at 75/88/100%', () => {
    const m = clipSource(clip.letter('m', 'sound'), pack).ssml;
    expect(m).toContain('<prosody rate="75%"><phoneme alphabet="ipa" ph="mmm">mmm</phoneme>');
    expect(clipSource(clip.letter('l', 'sound'), pack).ssml).toContain('ph="lll">lll<');
    expect(clipSource(clip.letter('a', 'sound'), pack).ssml).toBe(
      '<speak xml:lang="it-IT"><prosody rate="75%">a</prosody></speak>',
    );
    expect(clipSource(clip.letter('m', 'sound-mid'), pack).ssml).toContain('rate="88%"');
    expect(clipSource(clip.letter('m', 'sound-fast'), pack).ssml).toContain(
      '<speak xml:lang="it-IT"><phoneme',
    );
    expect(clipSource(clip.letter('p', 'sound'), pack).ssml).toContain('ph="p">p</phoneme>');
    // Stops alone (P was confirmed by ear), holdable sounds held without a vowel (S18 fixes 3).
    expect(letterSound('dz', 'z', false)).toEqual({ ipa: 'dz', text: 'z' });
    expect(letterSound('kw', 'q', false)).toEqual({ ipa: 'kw', text: 'q' });
    expect(letterSound('s', 's', false)).toEqual({ ipa: 'sss', text: 'sss' });
    for (const ipa of ['m', 'n', 'l', 'r', 's', 'f', 'v']) {
      expect(letterSound(ipa, ipa, false).ipa).not.toMatch(/[əːa-z]*[əː]/);
    }
    expect(letterSound('a', 'a', true)).toEqual({ text: 'a' });
  });

  it('says letter names as spelled for a child (q → "cu")', () => {
    expect(clipSource(clip.letter('q', 'name'), pack).ssml).toContain('>cu<');
  });

  it('says syllables, sentences and UI phrases', () => {
    expect(clipSource(clip.syllable('ma'), pack).ssml).toBe('<speak xml:lang="it-IT">ma</speak>');
    expect(clipSource(clip.sentence('s001'), pack).ssml).toContain('<s>La rana salta</s>');
    // S25: the false variant of Vero o falso?
    expect(clipSource(clip.sentence('s001', 'falso'), pack).ssml).toContain('<s>La foca salta</s>');
    expect(clipSource(clip.ui('riprova'), pack)).toMatchObject({ kind: 'ui', label: 'Riprova.' });
  });

  it('every UI phrase has Italian text', () => {
    expect(Object.keys(UI_PHRASES.it ?? {}).sort()).toEqual([...UI_CLIP_KEYS].sort());
  });

  it('applies pronunciation overrides: IPA keeps the speed, SSML replaces everything', () => {
    const ipa = { [clip.word('zaino', 'slow')]: { ipa: 'ˈdzaino' } };
    expect(clipSource(clip.word('zaino', 'slow'), pack, ipa).ssml).toContain(
      '<prosody rate="70%"><phoneme alphabet="ipa" ph="ˈdzaino">zaino</phoneme></prosody>',
    );
    const ssml = { [clip.ui('riprova')]: { ssml: '<speak xml:lang="it-IT">Riprova!</speak>' } };
    expect(clipSource(clip.ui('riprova'), pack, ssml).ssml).toBe(
      '<speak xml:lang="it-IT">Riprova!</speak>',
    );
    expect(() =>
      clipSource(clip.word('mano', 'syl'), pack, { [clip.word('mano', 'syl')]: { ipa: 'x' } }),
    ).toThrow(/ssml/);
    expect(() =>
      clipSource(clip.ui('riprova'), pack, { [clip.ui('riprova')]: { ssml: 'Riprova' } }),
    ).toThrow();
  });

  it('rejects unknown ids', () => {
    expect(() => clipSource('it/word/nope/normal', pack)).toThrow(/no such word/);
    expect(() => clipSource('fr/word/mano/normal', pack)).toThrow(/not a it clip/);
  });
});

describe('pronunciation.json', () => {
  it('the Italian file parses (empty is fine)', () => {
    expect(() => readPronunciation('it')).not.toThrow();
  });

  it('accepts ipa or ssml, never both, never unknown keys', () => {
    expect(pronunciationSchema.safeParse({ 'it/word/a/normal': { ipa: 'a' } }).success).toBe(true);
    expect(
      pronunciationSchema.safeParse({ 'it/word/a/normal': { ipa: 'a', ssml: '<speak/>' } }).success,
    ).toBe(false);
    expect(pronunciationSchema.safeParse({ mano: { ipa: 'a' } }).success).toBe(false);
  });
});
