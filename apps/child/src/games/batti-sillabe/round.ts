/** Batti le sillabe (port of the prototype's `count`): how many syllables does the word have? */
import type { Word } from '@parole/content';
import { clip, type PackWord } from '@parole/core';
import { hasPicture, isWord, NO_PICTURE, pictureOf } from '../shared';
import type { Round, RoundContext } from '../types';

/** The answers on offer: 1 to 4 claps. */
export const MAX_SYLLABLES = 4;

export interface BattiSillabeRound extends Round {
  emoji: string;
  /** The word, as the picture's screen-reader label. */
  text: string;
  /** The word's syllables, one 👏 each on reveal. */
  syllables: readonly string[];
  /** "1" to "4" (more if a longer word slips in). */
  choices: string[];
}

/** Words with a picture and 1 to 4 syllables. */
export function eligible(items: readonly PackWord[]): PackWord[] {
  return items.filter(
    (w) =>
      isWord(w) && hasPicture(w) && w.syllables.length >= 1 && w.syllables.length <= MAX_SYLLABLES,
  );
}

/**
 * No randomness: the options are always 1 to 4, in order (counting goes up). A longer word
 * (not eligible, but the round stays safe) gets options up to its own count.
 */
export function buildRound(item: Word, { noPicture = false }: RoundContext): BattiSillabeRound {
  const n = Math.max(1, item.syllables.length);
  const top = Math.max(MAX_SYLLABLES, n);
  const split = item.syllables.join(' · ');
  return {
    itemId: item.id,
    correctId: String(n),
    clipIds: { prompt: clip.word(item.id), slow: clip.word(item.id, 'slow') },
    hintKey: 'games.batti-sillabe.hint',
    hintParams: { syllables: split },
    // S22g: pictures only in the round (she may not read yet); S24: the View writes the
    // syllables after the win, each over its clap, so the runner hides its own reveal.
    hintShow: { emoji: noPicture ? NO_PICTURE : pictureOf(item) },
    hintClipIds: [clip.word(item.id, 'syl')],
    winClipIds: [clip.word(item.id, 'syl')],
    revealText: split,
    hideReveal: true,
    emoji: noPicture ? NO_PICTURE : pictureOf(item),
    picture: !noPicture,
    text: item.text,
    syllables: item.syllables,
    choices: Array.from({ length: top }, (_, i) => String(i + 1)),
  };
}
