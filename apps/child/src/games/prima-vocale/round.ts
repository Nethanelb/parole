/**
 * La prima vocale (S22g, level 1 at the vowels): she hears a word (*ape*), sees its picture and
 * taps its first vowel (A). A listening game: the words can be any picture word, because she
 * never reads them, only the vowel she taps. Its items are `first:<word id>`, with no stage, so
 * they are always open and don't count as reading the word (album, units).
 */
import type { LessonPack, Word } from '@parole/content';
import { type CustomItem, clip, type PackWord, shuffle } from '@parole/core';
import { hasPicture, italianPack, pictureOf } from '../shared';
import type { Round, RoundContext } from '../types';

export const ITEM_PREFIX = 'first:';
/** The vowels she can tap. */
export const VOWELS = ['a', 'e', 'i', 'o', 'u'] as const;
/** Choices by level: 2, then 3, then all 5 vowels. */
export const CHOICES: Readonly<Record<1 | 2 | 3, number>> = { 1: 2, 2: 3, 3: 5 };
/** Pause between the question and the word. */
export const QUESTION_GAP_MS = 300;

export interface PrimaVocaleItem extends CustomItem {
  word: Word;
  /** Lower case. */
  vowel: string;
}

export interface VowelChoice {
  id: string;
  text: string;
}

export interface PrimaVocaleRound extends Round {
  emoji: string;
  choices: VowelChoice[];
}

/**
 * The words whose first sound is a plain vowel: a picture word starting with a vowel, but not
 * with a vowel that glides into the next one (*uovo*, *iena*: the language's
 * `notLetterSoundStarts`). Each word once.
 */
export function itemsFor(pack: LessonPack): PrimaVocaleItem[] {
  const other = (pack.language.notLetterSoundStarts ?? []).map((src) => new RegExp(src));
  const out: PrimaVocaleItem[] = [];
  for (const w of pack.words) {
    if (w.source !== 'base' || !hasPicture(w)) continue;
    const text = w.text.toLowerCase();
    const first = Array.from(text)[0] ?? '';
    if (!(VOWELS as readonly string[]).includes(first)) continue;
    if (other.some((re) => re.test(text))) continue;
    out.push({ id: `${ITEM_PREFIX}${w.id}`, stage: null, source: 'base', word: w, vowel: first });
  }
  return out;
}

export function eligible(
  _words: readonly PackWord[],
  pack: LessonPack = italianPack,
): PrimaVocaleItem[] {
  return itemsFor(pack);
}

export function findItem(id: string, pack: LessonPack): PrimaVocaleItem | undefined {
  return itemsFor(pack).find((i) => i.id === id);
}

/** Level 1: the vowel and one other; level 2: 3 vowels; level 3: all 5. */
export function buildRound(
  item: PrimaVocaleItem,
  { rng, level = 1 }: RoundContext,
): PrimaVocaleRound {
  const others = shuffle(
    rng,
    VOWELS.filter((v) => v !== item.vowel),
  ).slice(0, CHOICES[level] - 1);
  const word = clip.word(item.word.id);
  const slow = clip.word(item.word.id, 'slow');
  return {
    itemId: item.id,
    correctId: item.vowel,
    clipIds: {
      prompt: { ids: [clip.ui('quale-vocale'), word], gapMs: QUESTION_GAP_MS },
      slow,
    },
    hintKey: 'games.prima-vocale.hint',
    // Win: the vowel's sound, then the word (she links the two).
    winClipIds: [clip.letter(item.vowel, 'sound'), word],
    revealText: item.word.text,
    emoji: pictureOf(item.word),
    picture: true,
    choices: shuffle(rng, [item.vowel, ...others]).map((v) => ({ id: v, text: v })),
  };
}
