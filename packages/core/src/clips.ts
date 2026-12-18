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
  'quale-vocale',
  'verifica-via',
  'ok-avanti',
  'verifica-adesivo',
  // The voicing cue of contrast rounds (S23): "Metti la mano sulla gola: vibra?"
  'gola-vibra',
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
    /** A contrast spelling that is not a pack word (S23: "bera", "vino"), by its text. */
    form: (text: string, variant: 'normal' | 'slow' = 'normal') =>
      `${lang}/form/${text}/${variant}`,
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
  sentences: readonly { id: string }[];
  /** Contrast pairs (S23): a side that is not a pack word gets `form` clips. */
  relations?: { contrasts?: readonly { words: readonly string[] }[] };
  /** With a language, every open syllable (consonant + vowel) of its letters gets a clip. */
  language?: LanguageRules;
}

/** The contrast spellings (S23) that are not pack words, so they need their own clips. */
export function contrastForms(pack: Pick<ClipPack, 'words' | 'relations'>): string[] {
  const words = new Set(pack.words.map((w) => w.id));
  const forms = (pack.relations?.contrasts ?? []).flatMap((c) => c.words);
  return [...new Set(forms.filter((f) => !words.has(f)))].sort();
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
  for (const s of pack.sentences) ids.add(c.sentence(s.id));
  for (const f of contrastForms(pack))
    for (const v of ['normal', 'slow'] as const) ids.add(c.form(f, v));
  for (const k of UI_CLIP_KEYS) ids.add(c.ui(k));
  return [...ids].sort();
}
