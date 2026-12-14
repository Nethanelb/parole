/** Which words need practice: the prototype's weighting, plus recency decay for old errors. */
import type { Progress } from './progress';

/** The minimal word shape weighting needs. */
export interface WeightedWord {
  id: string;
  /** A notebook word she misspelled. */
  hard?: boolean;
}

export const HARD_BONUS = 3;
/** Weight of an error with fewer than `ERROR_AGING` correct answers since (the prototype's ×2). */
export const RECENT_ERROR_WEIGHT = 2;
/** Weight of an older error, once she has got the word right 3 times since. */
export const AGED_ERROR_WEIGHT = 0.5;

/**
 * `1 + (hard ? 3 : 0) + errors`, ported from the prototype (`1 + hard*3 + ko*2`),
 * except that an error followed by 3 correct answers counts 0.5 instead of 2.
 */
export function wordWeight(word: WeightedWord, progress: Progress): number {
  const w = progress.words[word.id];
  const recent = w?.koRecent ?? 0;
  const aged = (w?.ko ?? 0) - recent;
  return 1 + (word.hard ? HARD_BONUS : 0) + recent * RECENT_ERROR_WEIGHT + aged * AGED_ERROR_WEIGHT;
}
