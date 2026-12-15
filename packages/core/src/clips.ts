/**
 * Audio clip ids. Ids are predictable paths (`it/word/mano/normal`), so the manifest,
 * the generator (S17-S18) and the games all agree without a lookup table.
 */

import { type LanguageRules, openSyllables } from './lang';

export type WordVariant = 'normal' | 'slow' | 'syl';
export type LetterVariant = 'sound' | 'name';

export const WORD_VARIANTS: readonly WordVariant[] = ['normal', 'slow', 'syl'];

/**
 * Spoken UI phrases every pack needs (praise, prompts). Keys are slugs: `it/ui/bravissima`.
 * Games add keys here when they need a new phrase.
 */
export const UI_CLIP_KEYS = [
  'bravissima',
  'ben-fatto',
  'riprova',
  'ascolta',
  'ancora-una-volta',
  'respiriamo',
  'inspira',
  'espira',
  'bravissima-calma',
] as const;
export type UiClipKey = (typeof UI_CLIP_KEYS)[number];

/** Clip id builders for one language. */
export function clipsFor(lang: string) {
  return {
    word: (id: string, variant: WordVariant = 'normal') => `${lang}/word/${id}/${variant}`,
    letter: (letter: string, variant: LetterVariant) =>
      `${lang}/letter/${letter.toLowerCase()}/${variant}`,
    syllable: (syllable: string) => `${lang}/syllable/${syllable.toLowerCase()}`,
    sentence: (id: string) => `${lang}/sentence/${id}/normal`,
    ui: (key: UiClipKey) => `${lang}/ui/${key}`,
  };
}

/** Italian clip ids (version 1 is Italian only). */
export const clip = clipsFor('it');

/** The part of content's `LessonPack` that decides which clips exist (core can't import content). */
export interface ClipPack {
  lang: string;
  words: readonly { id: string; syllables: readonly string[] }[];
  letters: readonly { letter: string; kind: LetterVariant }[];
  sentences: readonly { id: string }[];
  /** With a language, every open syllable (consonant + vowel) of its letters gets a clip. */
  language?: LanguageRules;
}

/** Every clip id the pack needs, plus the UI phrases; sorted, no duplicates. */
export function requiredClips(pack: ClipPack): string[] {
  const c = clipsFor(pack.lang);
  const ids = new Set<string>();
  for (const w of pack.words) {
    for (const v of WORD_VARIANTS) ids.add(c.word(w.id, v));
    for (const s of w.syllables) ids.add(c.syllable(s));
  }
  for (const l of pack.letters) ids.add(c.letter(l.letter, l.kind));
  if (pack.language)
    for (const s of openSyllables(pack.letters, pack.language)) ids.add(c.syllable(s.text));
  for (const s of pack.sentences) ids.add(c.sentence(s.id));
  for (const k of UI_CLIP_KEYS) ids.add(c.ui(k));
  return [...ids].sort();
}
