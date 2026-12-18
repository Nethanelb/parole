/** Quale parola? (port of the prototype's `minpair`): hear a word, pick it from its minimal pair. */
import type { LessonPack, Word } from '@parole/content';
import { clip, type PackWord, shuffle } from '@parole/core';
import {
  hasPicture,
  isWord,
  italianPack,
  type PictureChoice,
  pictureOf,
  withoutPicture,
} from '../shared';
import type { Round, RoundContext } from '../types';

export type { PictureChoice };

export interface QualeParolaRound extends Round {
  choices: PictureChoice[];
}

/**
 * The minimal pairs `wordId` belongs to, as [word, partner], where both have a picture and the
 * pictures differ (related forms like nero/nera can share a pictogram, S22c).
 */
export function pairsOf(wordId: string, pack: LessonPack): [Word, Word][] {
  const byId = new Map(pack.words.map((w) => [w.id, w]));
  const out: [Word, Word][] = [];
  for (const [a, b] of pack.relations.minimalPairs) {
    const partner = a === wordId ? b : b === wordId ? a : undefined;
    const word = byId.get(wordId);
    const other = partner ? byId.get(partner) : undefined;
    if (
      word &&
      other &&
      hasPicture(word) &&
      hasPicture(other) &&
      pictureOf(word) !== pictureOf(other)
    )
      out.push([word, other]);
  }
  return out;
}

/** Words that are in at least one minimal pair with a picture on both sides. */
export function eligible(items: readonly PackWord[], pack: LessonPack = italianPack): PackWord[] {
  return items.filter((w) => isWord(w) && pairsOf(w.id, pack).length > 0);
}

/**
 * The target is the planned word (the session builder already chose it, by weight and role);
 * the rng picks which of its pairs to play when it has several. A word with no pair (the runner
 * can bring in an easy known word after 2 misses) is played against any other picture.
 */
/** Level 3 adds a third picture, one that starts like the word when there is one. */
export function buildRound(
  item: Word,
  { pack, rng, level = 1, noPicture = false }: RoundContext,
): QualeParolaRound {
  const [pair] = shuffle(rng, pairsOf(item.id, pack));
  let other = pair?.[1];
  if (!other) {
    const pictures = pack.words.filter(
      (w) => w.id !== item.id && hasPicture(w) && pictureOf(w) !== pictureOf(item),
    );
    [other] = shuffle(rng, pictures);
  }
  const options = other ? [item, other] : [item];
  if (level >= 3 && other) {
    const first = item.text[0];
    const extra = shuffle(
      rng,
      pack.words.filter(
        (w) =>
          hasPicture(w) && !options.some((o) => o.id === w.id || pictureOf(o) === pictureOf(w)),
      ),
    ).sort((a, b) => Number(b.text[0] === first) - Number(a.text[0] === first))[0];
    if (extra) options.push(extra);
  }
  const round: QualeParolaRound = {
    itemId: item.id,
    correctId: item.id,
    clipIds: { prompt: clip.word(item.id), slow: clip.word(item.id, 'slow') },
    hintKey: 'hint.listenAgain',
    revealText: item.text,
    choices: shuffle(rng, options)
      .map((w) => ({ id: w.id, emoji: pictureOf(w), label: w.text }))
      .map((c) => (noPicture ? withoutPicture(c) : c)),
    picture: !noPicture,
  };
  if (other) {
    // The pair in a fixed order (the order of the choices on screen), so the hint is the same
    // whichever word is the target. A level-3 third picture is not part of the pair.
    const [a, b] = round.choices.filter((c) => c.id === item.id || c.id === other.id);
    if (a && b) {
      round.hintKey = 'games.quale-parola.hint';
      round.hintParams = { a: a.label, b: b.label };
      round.hintShow = { text: `${a.label} · ${b.label}` };
      round.hintClipIds = [clip.word(a.id, 'slow'), clip.word(b.id, 'slow')];
    }
  }
  return round;
}
