/**
 * Audio clip ids. Ids are predictable paths (`it/word/mano/normal`), so the manifest,
 * the generator (S17-S18) and the games all agree without a lookup table.
 */

import { type LanguageRules, openSyllables } from './lang';

export type WordVariant = 'normal' | 'slow' | 'syl';
/**
 * `sound` is the letter sound at learning speed (75%); `sound-mid` and `sound-fast` are the
 * same sound quicker (88%, 100%), played as she masters the letter (see `speed.ts`).
 */
export type LetterVariant = 'sound' | 'sound-mid' | 'sound-fast' | 'name';
export const SOUND_SPEED_VARIANTS = ['sound', 'sound-mid', 'sound-fast'] as const;

/** `q1`, `q2`…: the sentence's questions, spoken (Leggo e capisco). */
export type SentenceVariant = 'normal' | `q${number}`;

/** The clip variant of a sentence's question `index` (from 0): `q1`, `q2`… */
export const questionVariant = (index: number): SentenceVariant => `q${index + 1}`;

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
  'scegli-adesivo',
  // S22f: "Ora giochiamo a …", the game offered when one rests (`ora-<game id>`).
  'ora-quale-parola',
  'ora-fai-rima',
  'ora-batti-sillabe',
  'ora-treno-sillabe',
  'ora-robot-parla',
  'ora-suono-lettera',
  'ora-che-lettera',
  'ora-bdpq',
  'ora-costruisci-parola',
  'ora-dettato',
  'ora-una-o-due',
  'ora-leggi-trova',
  'ora-separa-parole',
  // S22g: La prima vocale, and her Verifica.
  'ora-prima-vocale',
  // S25: the two new games (Vero o falso? became Leggo e capisco, 2026-12-21).
  'ora-scatole-suoni',
  'ora-leggo-capisco',
  // Leggo e capisco, level 2: "Quale frase ha senso?"
  'quale-frase',
  // S26: the two new games, and Dura o dolce?'s two answers (said as the buttons light up).
  'ora-scrivi-dito',
  'ora-dura-dolce',
  'dura',
  'dolce',
  'quale-vocale',
  'verifica-via',
  'ok-avanti',
  'verifica-adesivo',
  // The voicing cue of contrast rounds (S23): "Metti la mano sulla gola: vibra?"
  'gola-vibra',
  // S24: praise for effort on the end screen (child `praise.ts`), one per kind of effort.
  'lode-riprovato',
  'lode-ascoltato',
  'lode-guardato',
  'lode-letto',
  'lode-scritto',
  'lode-costruito',
] as const;
export type UiClipKey = (typeof UI_CLIP_KEYS)[number];

/** Clip id builders for one language. */
export function clipsFor(lang: string) {
  return {
    word: (id: string, variant: WordVariant = 'normal') => `${lang}/word/${id}/${variant}`,
    letter: (letter: string, variant: LetterVariant) =>
      `${lang}/letter/${letter.toLowerCase()}/${variant}`,
    syllable: (syllable: string) => `${lang}/syllable/${syllable.toLowerCase()}`,
    /** `q1`…: a question about the sentence (Leggo e capisco). */
    sentence: (id: string, variant: SentenceVariant = 'normal') =>
      `${lang}/sentence/${id}/${variant}`,
    ui: (key: UiClipKey) => `${lang}/ui/${key}`,
  };
}

/** Italian clip ids (version 1 is Italian only). */
export const clip = clipsFor('it');

/** The part of content's `LessonPack` that decides which clips exist (core can't import content). */
export interface ClipPack {
  lang: string;
  /**
   * `emoji: ""` and no `pictogram` = no picture: such a word gets no `syl` clip (only picture
   * games play it).
   */
  words: readonly {
    id: string;
    syllables: readonly string[];
    emoji?: string;
    pictogram?: number;
  }[];
  /** `bySyllables`: the syllables said in place of the letter's sound; each gets a clip. */
  letters: readonly { letter: string; kind: 'sound' | 'name'; bySyllables?: readonly string[] }[];
  /** Each question gets its own clip, `q1`… (Leggo e capisco). */
  sentences: readonly { id: string; questions?: readonly unknown[] }[];
  /** With a language, every open syllable (consonant + vowel) of its letters gets a clip. */
  language?: LanguageRules;
}

/** Every clip id the pack needs, plus the UI phrases; sorted, no duplicates. */
export function requiredClips(pack: ClipPack): string[] {
  const c = clipsFor(pack.lang);
  const ids = new Set<string>();
  for (const w of pack.words) {
    // The syllable-by-syllable clip plays only in picture games (Batti le sillabe, Il robot
    // parla), so a word with no picture doesn't need one (S22b).
    const picture = w.emoji !== '' || w.pictogram !== undefined;
    for (const v of WORD_VARIANTS) if (v !== 'syl' || picture) ids.add(c.word(w.id, v));
    for (const s of w.syllables) ids.add(c.syllable(s));
  }
  for (const l of pack.letters) {
    for (const v of l.kind === 'sound' ? SOUND_SPEED_VARIANTS : (['name'] as const))
      ids.add(c.letter(l.letter, v));
    for (const s of l.bySyllables ?? []) ids.add(c.syllable(s));
  }
  if (pack.language)
    for (const s of openSyllables(pack.letters, pack.language)) ids.add(c.syllable(s.text));
  for (const s of pack.sentences) {
    ids.add(c.sentence(s.id));
    (s.questions ?? []).forEach((_, i) => {
      ids.add(c.sentence(s.id, questionVariant(i)));
    });
  }
  for (const k of UI_CLIP_KEYS) ids.add(c.ui(k));
  return [...ids].sort();
}
