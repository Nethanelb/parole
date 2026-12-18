/**
 * Il robot parla (new): a friendly robot says a word syllable by syllable ("lu … na") and she
 * picks its picture from 3. Consonants are taught by syllables (content's `bySyllables`: the
 * voices add a vowel to a lone consonant), so the robot plays the word's own `syl` clip, one
 * voice for the whole word. Words are short and simply decodable (core's `isSimplyDecodable`).
 */
import type { LessonPack, Word } from '@parole/content';
import { clip, isSimplyDecodable, type PackWord, shuffle } from '@parole/core';
import {
  hasPicture,
  isWord,
  italianPack,
  type PictureChoice,
  pictureChoice,
  pictureOf,
  withoutPicture,
} from '../shared';
import type { Round, RoundContext } from '../types';

export const MIN_LETTERS = 2;
export const MAX_LETTERS = 5;
export const CHOICES = 3;
/** Pictures at level 3. */
export const CHOICES_HARD = 4;

export interface RobotParlaRound extends Round {
  choices: PictureChoice[];
}

/** The word's letters without accents (è → e), lower case: one sound clip each. */
export function soundLetters(text: string): string[] {
  return Array.from(text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());
}

export function isRobotWord(w: Word, pack: LessonPack = italianPack): boolean {
  const n = Array.from(w.text).length;
  return (
    hasPicture(w) &&
    n >= MIN_LETTERS &&
    n <= MAX_LETTERS &&
    isSimplyDecodable(w.text, pack.language)
  );
}

export function eligible(items: readonly PackWord[], pack: LessonPack = italianPack): PackWord[] {
  return items.filter((w) => isWord(w) && isRobotWord(w, pack));
}

/** What the robot says: the word split into syllables, one clip in one voice ("lu … na"). */
export function sounds(word: Word): string {
  return clip.word(word.id, 'syl');
}

/**
 * Two other pictures (distinct emoji), the most alike first: same first letter, then same
 * length, so she has to listen to the whole word.
 */
export function distractors(
  word: Word,
  pack: LessonPack,
  rng: RoundContext['rng'],
  choices = CHOICES,
): Word[] {
  const alike = (w: Word) =>
    (w.text[0] === word.text[0] ? 2 : 0) + (w.text.length === word.text.length ? 1 : 0);
  const pool = shuffle(
    rng,
    pack.words.filter((w) => w.id !== word.id && hasPicture(w) && pictureOf(w) !== pictureOf(word)),
  ).sort((a, b) => alike(b) - alike(a));
  const out: Word[] = [];
  for (const w of pool) {
    if (out.length >= choices - 1) break;
    if (!out.some((o) => pictureOf(o) === pictureOf(w) || o.text === w.text)) out.push(w);
  }
  return out;
}

/**
 * Ineligible words (the runner's easy-word swap) still play: the robot spells what it can.
 * Level 3: 4 pictures instead of 3.
 */
export function buildRound(
  item: Word,
  { pack, rng, level = 1, noPicture = false }: RoundContext,
): RobotParlaRound {
  const n = level >= 3 ? CHOICES_HARD : CHOICES;
  const options = [item, ...distractors(item, pack, rng, n)];
  return {
    itemId: item.id,
    correctId: item.id,
    clipIds: { prompt: sounds(item), slow: sounds(item) },
    hintKey: 'games.robot-parla.hint',
    // The syllables again, then the whole word said slowly.
    hintClipIds: [sounds(item), clip.word(item.id, 'slow')],
    winClipIds: [clip.word(item.id)],
    revealText: item.text,
    choices: shuffle(rng, options)
      .map(pictureChoice)
      .map((c) => (noPicture ? withoutPicture(c) : c)),
    picture: !noPicture,
  };
}
