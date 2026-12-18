/**
 * Una o due? (port of the prototype's `doubles`): one letter or two? Pick the right spelling.
 * Items are the pack words listed in `relations.doubles` (palla / pala).
 */
import type { LessonPack, Word } from '@parole/content';
import { clip, type PackWord, shuffle } from '@parole/core';
import { hasPicture, isWord, italianPack, NO_PICTURE, pictureOf } from '../shared';
import type { Round, RoundContext } from '../types';

export interface UnaODueRound extends Round {
  emoji: string;
  /** The two spellings, shuffled; each is its own choice id. */
  choices: string[];
}

/** The misspelling shown next to the word, if the word has one. */
export function wrongSpelling(wordId: string, pack: LessonPack): string | undefined {
  return pack.relations.doubles.find((d) => d.correct === wordId)?.wrong;
}

/** Words with a picture and a single-letter misspelling in `relations.doubles`. */
export function eligible(items: readonly PackWord[], pack: LessonPack = italianPack): PackWord[] {
  return items.filter((w) => isWord(w) && hasPicture(w) && wrongSpelling(w.id, pack) !== undefined);
}

/**
 * The wrong spelling is the word's `doubles` entry. An ineligible word (only the runner's
 * defensive fallback could bring one) drops its last letter instead, so the round stays playable.
 */
export function buildRound(
  item: Word,
  { pack, rng, noPicture = false }: RoundContext,
): UnaODueRound {
  const right = item.text;
  const wrong = wrongSpelling(item.id, pack) ?? right.slice(0, -1);
  return {
    itemId: item.id,
    correctId: right,
    clipIds: { prompt: clip.word(item.id), slow: clip.word(item.id, 'slow') },
    hintKey: 'games.una-o-due.hint',
    revealText: right,
    emoji: noPicture ? NO_PICTURE : pictureOf(item),
    picture: !noPicture,
    choices: shuffle(rng, [right, wrong]),
  };
}
