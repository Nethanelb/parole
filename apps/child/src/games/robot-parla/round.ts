/**
 * Il robot parla (new): a friendly robot says a word sound by sound ("m-a-n-o") and she picks
 * its picture from 3. Blending only works when each letter is one sound, so the words are short
 * and simply decodable (core's `isSimplyDecodable`). A word with a letter the voice can't say
 * alone (B D G Z L R V, content's `bySyllables`) is said syllable by syllable ("lu-na").
 */
import type { LessonPack, Word } from '@parole/content';
import { clip, isSimplyDecodable, type PackWord, shuffle } from '@parole/core';
import {
  hasEmoji,
  isWord,
  italianPack,
  type PictureChoice,
  pictureChoice,
  syllableLetters,
  withoutPicture,
} from '../shared';
import type { ClipSequence, Round, RoundContext } from '../types';

export const MIN_LETTERS = 2;
export const MAX_LETTERS = 5;
export const CHOICES = 3;
/** Pictures at level 3. */
export const CHOICES_HARD = 4;
/** Pause between sounds: the robot's normal pace, and the slow one (Piano and the hint). */
export const GAP_MS = 350;
export const SLOW_GAP_MS = 600;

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
    hasEmoji(w) && n >= MIN_LETTERS && n <= MAX_LETTERS && isSimplyDecodable(w.text, pack.language)
  );
}

export function eligible(items: readonly PackWord[], pack: LessonPack = italianPack): PackWord[] {
  return items.filter((w) => isWord(w) && isRobotWord(w, pack));
}

export function sounds(word: Word, gapMs: number, pack: LessonPack = italianPack): ClipSequence {
  const letters = soundLetters(word.text);
  const bySyllables = syllableLetters(pack);
  if (letters.some((l) => bySyllables.has(l)))
    return { ids: word.syllables.map((s) => clip.syllable(s)), gapMs };
  return { ids: letters.map((l) => clip.letter(l, 'sound')), gapMs };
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
    pack.words.filter((w) => w.id !== word.id && hasEmoji(w) && w.emoji !== word.emoji),
  ).sort((a, b) => alike(b) - alike(a));
  const out: Word[] = [];
  for (const w of pool) {
    if (out.length >= choices - 1) break;
    if (!out.some((o) => o.emoji === w.emoji || o.text === w.text)) out.push(w);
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
    clipIds: { prompt: sounds(item, GAP_MS, pack), slow: sounds(item, SLOW_GAP_MS, pack) },
    hintKey: 'games.robot-parla.hint',
    // The sounds again, slower, then the whole word said slowly.
    hintClipIds: [sounds(item, SLOW_GAP_MS, pack), clip.word(item.id, 'slow')],
    winClipIds: [clip.word(item.id)],
    revealText: item.text,
    choices: shuffle(rng, options)
      .map(pictureChoice)
      .map((c) => (noPicture ? withoutPicture(c) : c)),
    picture: !noPicture,
  };
}
