/**
 * Dettato magico (port of the prototype's `dict`): hear the word, spell it with letter tiles.
 * A wrong spelling is reported as the answer (e.g. "nano" for "mano"), so the runner records it
 * as `wrongChoice` and it feeds the confusion stats.
 */
import type { LessonPack, Word } from '@parole/content';
import { clip, confusableOf, type PackWord, shuffle } from '@parole/core';
import { hasPicture, isWord, NO_PICTURE, pictureOf } from '../shared';
import type { Round, RoundContext } from '../types';

/** Longer words make too many tiles for a phone screen. */
export const MAX_LETTERS = 8;
/** Letters that are not in the word. */
export const DISTRACTORS = 2;
/** Letters not in the word from level 2. */
export const DISTRACTORS_HARD = 3;

export interface LetterTile {
  /** `a0`… for the word's letters (by position), `d0`… for distractors: equal letters stay distinct. */
  id: string;
  letter: string;
}

export interface DettatoRound extends Round {
  emoji: string;
  /** How many slots to fill: the word's letters. */
  size: number;
  tiles: LetterTile[];
}

/** The word's letters, one per tile (accented letters included, e.g. papà → p a p à). */
export const lettersOf = (w: Word): string[] => Array.from(w.text.toLowerCase());

/** Joins the tapped letters into the answer `onAnswer` reports. */
export const spell = (letters: readonly string[]): string => letters.join('');

/**
 * Words with at most `MAX_LETTERS` letters, with or without a picture (S22b): she spells what she
 * hears, so a word with no fitting picture plays with 👂 in its place.
 */
export function eligible(items: readonly PackWord[]): PackWord[] {
  return items.filter((w) => isWord(w) && lettersOf(w).length <= MAX_LETTERS);
}

/**
 * Letters not in the word: first the confusable partners of its letters (m → n), then random
 * letters of the alphabet.
 */
export function distractors(
  item: Word,
  pack: LessonPack,
  rng: RoundContext['rng'],
  n = DISTRACTORS,
): string[] {
  const inWord = new Set(lettersOf(item));
  const partners = [...inWord].flatMap((l) => confusableOf(l, pack.language));
  const out: string[] = [];
  for (const l of [...shuffle(rng, partners), ...shuffle(rng, pack.language.alphabet)]) {
    if (out.length >= n) break;
    if (!inWord.has(l) && !out.includes(l)) out.push(l);
  }
  return out;
}

/** Level 2 and up: 3 letters that are not in the word instead of 2. */
export function buildRound(
  item: Word,
  { pack, rng, level = 1, noPicture = false }: RoundContext,
): DettatoRound {
  const letters = lettersOf(item);
  const n = level >= 2 ? DISTRACTORS_HARD : DISTRACTORS;
  const tiles: LetterTile[] = [
    ...letters.map((letter, i) => ({ id: `a${i}`, letter })),
    ...distractors(item, pack, rng, n).map((letter, i) => ({ id: `d${i}`, letter })),
  ];
  return {
    itemId: item.id,
    correctId: spell(letters),
    clipIds: { prompt: clip.word(item.id), slow: clip.word(item.id, 'slow') },
    hintKey: 'games.dettato.hint',
    revealText: item.text,
    emoji: noPicture || !hasPicture(item) ? NO_PICTURE : pictureOf(item),
    picture: !noPicture && hasPicture(item),
    size: letters.length,
    tiles: shuffle(rng, tiles),
  };
}
