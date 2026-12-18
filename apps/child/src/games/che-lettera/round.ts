/** Che lettera? (port of the prototype's `letter`): which of two confusable letters starts the word? */
import type { LessonPack, Word } from '@parole/content';
import {
  byConfusion,
  clip,
  confusableOf,
  isVowel,
  type PackWord,
  pairKey,
  shuffle,
} from '@parole/core';
import { hasPicture, isWord, italianPack, NO_PICTURE, pictureOf } from '../shared';
import type { Round, RoundContext } from '../types';

export interface LetterChoice {
  /** Lower case. */
  id: string;
  /** Lower case: the letter case setting (capitals first) and level 3 decide how it shows. */
  text: string;
}

export interface CheLetteraRound extends Round {
  /** The picture that stands for the word (the word itself would give the answer away). */
  emoji: string;
  choices: LetterChoice[];
}

/** The order of the first curriculum stage that teaches `letter`; undefined if none does. */
export function letterStageOrder(letter: string, pack: LessonPack): number | undefined {
  const orders = pack.curriculum.filter((s) => s.letters.includes(letter)).map((s) => s.order);
  return orders.length > 0 ? Math.min(...orders) : undefined;
}

export const firstLetter = (w: Word): string => (Array.from(w.text)[0] ?? '').toLowerCase();

/**
 * The partners of the word's first letter that she already knows when she can read the word:
 * both letters must be taught at or before the word's stage.
 */
export function knownPartners(word: Word, pack: LessonPack): string[] {
  const first = firstLetter(word);
  const stage = pack.curriculum.find((s) => s.id === word.stage)?.order;
  const firstOrder = letterStageOrder(first, pack);
  if (stage === undefined || firstOrder === undefined || firstOrder > stage) return [];
  return confusableOf(first, pack.language).filter((p) => {
    const order = letterStageOrder(p, pack);
    return order !== undefined && order <= stage;
  });
}

/** Words with a picture whose first letter has a confusable partner she already knows. */
export function eligible(items: readonly PackWord[], pack: LessonPack = italianPack): PackWord[] {
  return items.filter((w) => isWord(w) && hasPicture(w) && knownPartners(w, pack).length > 0);
}

/**
 * A word that isn't eligible (the runner can bring in an easy known word after 2 misses) is
 * played against another letter of the same kind, with no pair recorded.
 */
/** Level 3 adds a third letter of the same kind (vowel or consonant) taught by the word's stage. */
export function buildRound(
  item: Word,
  { pack, rng, level = 1, noPicture = false, pairs }: RoundContext,
): CheLetteraRound {
  const first = firstLetter(item);
  const cfg = pack.language;
  // The look-alike she mixes up most with this letter (S18c); else one at random.
  let [other] = byConfusion(
    first,
    shuffle(rng, knownPartners(item, pack)),
    pairs ? { pairs } : undefined,
  );
  const isPair = other !== undefined;
  if (!other) {
    const sameKind = cfg.alphabet.filter(
      (l) => l !== first && isVowel(l, cfg) === isVowel(first, cfg),
    );
    [other] = shuffle(rng, sameKind);
  }
  const letters = other ? [first, other] : [first];
  if (level >= 3 && other) {
    const stage = pack.curriculum.find((s) => s.id === item.stage)?.order ?? 0;
    const [third] = shuffle(
      rng,
      cfg.alphabet.filter(
        (l) =>
          !letters.includes(l) &&
          isVowel(l, cfg) === isVowel(first, cfg) &&
          (letterStageOrder(l, pack) ?? Number.POSITIVE_INFINITY) <= stage,
      ),
    );
    if (third) letters.push(third);
  }
  const hint = cfg.letterHints[first];
  const round: CheLetteraRound = {
    itemId: item.id,
    correctId: first,
    clipIds: { prompt: clip.word(item.id), slow: clip.word(item.id, 'slow') },
    hintKey: hint ? 'games.che-lettera.hint' : 'hint.listenAgain',
    revealText: item.text,
    emoji: noPicture ? NO_PICTURE : pictureOf(item),
    picture: !noPicture,
    choices: shuffle(rng, letters).map((l) => ({ id: l, text: l })),
  };
  if (hint) round.hintParams = { hint };
  if (isPair && other) round.pair = pairKey(first, other);
  return round;
}
