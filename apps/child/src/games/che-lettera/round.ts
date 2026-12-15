/** Che lettera? (port of the prototype's `letter`): which of two confusable letters starts the word? */
import type { LessonPack, Word } from '@parole/content';
import { clip, confusableOf, isVowel, type PackWord, pairKey, shuffle } from '@parole/core';
import { isWord, italianPack } from '../shared';
import type { Round, RoundContext } from '../types';

export interface LetterChoice {
  /** Lower case. */
  id: string;
  /** Shown upper case, as she writes them at school. */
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
  return items.filter(
    (w) => isWord(w) && w.emoji.trim().length > 0 && knownPartners(w, pack).length > 0,
  );
}

/**
 * A word that isn't eligible (the runner can bring in an easy known word after 2 misses) is
 * played against another letter of the same kind, with no pair recorded.
 */
export function buildRound(item: Word, { pack, rng }: RoundContext): CheLetteraRound {
  const first = firstLetter(item);
  const cfg = pack.language;
  let [other] = shuffle(rng, knownPartners(item, pack));
  const isPair = other !== undefined;
  if (!other) {
    const sameKind = cfg.alphabet.filter(
      (l) => l !== first && isVowel(l, cfg) === isVowel(first, cfg),
    );
    [other] = shuffle(rng, sameKind);
  }
  const letters = other ? [first, other] : [first];
  const hint = cfg.letterHints[first];
  const round: CheLetteraRound = {
    itemId: item.id,
    correctId: first,
    clipIds: { prompt: clip.word(item.id), slow: clip.word(item.id, 'slow') },
    hintKey: hint ? 'games.che-lettera.hint' : 'hint.listenAgain',
    revealText: item.text,
    emoji: item.emoji,
    choices: shuffle(rng, letters).map((l) => ({ id: l, text: l.toUpperCase() })),
  };
  if (hint) round.hintParams = { hint };
  if (isPair && other) round.pair = pairKey(first, other);
  return round;
}
