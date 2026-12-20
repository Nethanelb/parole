/**
 * Vero o falso? (S25): a picture and a sentence she can read at her units; 👍 if the sentence
 * tells the picture, 👎 if not. A false sentence changes only the word the picture shows
 * ("Il lupo è sul pino" under 🐭), never a trick (rules agreed with the parents, 2026-12-20).
 *
 * Items are the pack's sentences that have a false variant (`itemsFrom: 'custom'`, the
 * sentence's stage, as Leggi e trova). Each round picks the true or the false sentence at
 * random, so there is no true-false-true pattern to learn. She reads first: the sentence plays
 * only from 🔊; a miss is never answered by reading it out.
 */
import { falseSwap, type LessonPack, type Sentence, sentenceWords } from '@parole/content';
import { type CustomItem, clip, type PackWord } from '@parole/core';
import { italianPack, SENTENCE_SLOW_RATE } from '../shared';
import type { Round, RoundContext } from '../types';

export const TRUE_ID = 'vero';
export const FALSE_ID = 'falso';

export interface VeroFalsoItem extends CustomItem {
  sentence: Sentence;
}

export interface VeroFalsoRound extends Round {
  emoji: string;
  /** The sentence shown, word by word (alternating colours). */
  words: string[];
  /** The picture's word, shown under the picture after a miss so she can compare. */
  pictureWord: string;
  /** After the win on a false sentence: the true one, with `changed` (its word index) boxed. */
  truth?: { words: string[]; changed: number };
}

/** Item ids: `vf:<sentence id>` (a sentence id alone is Leggi e trova's item). */
export const itemId = (s: Pick<Sentence, 'id'>): string => `vf:${s.id}`;

const toItem = (sentence: Sentence): VeroFalsoItem => ({
  id: itemId(sentence),
  stage: sentence.stage,
  source: 'base',
  sentence,
});

/** Sentences with a picture and a valid false variant. */
export function itemsFor(pack: LessonPack): VeroFalsoItem[] {
  return pack.sentences
    .filter((s) => s.emoji.trim().length > 0 && falseSwap(s) !== undefined)
    .map(toItem);
}

/** Ignores the words: this game plays the pack's sentences. */
export function eligible(
  _words: readonly PackWord[],
  pack: LessonPack = italianPack,
): VeroFalsoItem[] {
  return itemsFor(pack);
}

export function findItem(id: string, pack: LessonPack): VeroFalsoItem | undefined {
  return itemsFor(pack).find((i) => i.id === id);
}

export function buildRound(item: VeroFalsoItem, { rng }: RoundContext): VeroFalsoRound {
  const s = item.sentence;
  const swap = falseSwap(s);
  // A sentence without a valid variant (never in the pack: the validator checks) plays true.
  const isTrue = !swap || !s.false || rng.next() < 0.5;
  const text = isTrue || !s.false ? s.text : s.false.text;
  const spoken = clip.sentence(s.id, isTrue ? 'normal' : 'falso');
  const truthWords = sentenceWords(s.text);
  const pictureWord = (swap?.shown ?? truthWords.at(-1) ?? '').replace(/^.*[’']/u, '');
  const round: VeroFalsoRound = {
    itemId: item.id,
    correctId: isTrue ? TRUE_ID : FALSE_ID,
    // There is no slow sentence clip: the 🐢 plays the sentence slowed down.
    clipIds: { prompt: spoken, slow: spoken },
    slowRate: SENTENCE_SLOW_RATE,
    // She reads first: the sentence plays only from 🔊.
    autoPlay: false,
    hintKey: 'games.vero-falso.hint',
    // Reading it out would give the answer away: "riprova", and the picture's word appears.
    hintClipIds: [clip.ui('riprova')],
    hintShow: { emoji: s.emoji, text: pictureWord },
    // After the win: the true sentence is said, and shown by the view (the changed word boxed).
    winClipIds: [clip.sentence(s.id)],
    revealText: s.text,
    hideReveal: true,
    emoji: s.emoji,
    words: sentenceWords(text),
    pictureWord,
    // The picture is what she judges the sentence against: kept even in a check (S18c).
    picture: true,
  };
  if (!isTrue && swap) round.truth = { words: truthWords, changed: swap.index };
  return round;
}
