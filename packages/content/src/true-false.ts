/**
 * S25 (Vero o falso?): a sentence and its false variant differ in exactly one word, the one
 * the picture shows ("Il topo è sul pino" / "Il lupo è sul pino" for 🐭).
 */
import type { Sentence } from './schema';

/** The word changed between a sentence and its false variant. */
export interface FalseSwap {
  /** Index of the changed word in the sentence's words (split on spaces). */
  index: number;
  /** The sentence's word, as written (e.g. "topo", "L’aquila"). */
  shown: string;
  /** The false variant's word, as written. */
  swapped: string;
  /** The changed words in lower case, letters only ("aquila", "ape"): word ids if in the bank. */
  trueKey: string;
  falseKey: string;
}

/** A sentence's words as shown, split on spaces. */
export const sentenceWords = (text: string): string[] => text.split(/\s+/).filter(Boolean);

/** The letters of a written word, lower case, without an article stuck to it ("L’ape" → "ape"). */
export function wordKey(written: string): string {
  const parts = written
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  return parts.at(-1) ?? '';
}

/**
 * The one word that differs between the sentence and its false variant, or undefined when
 * there is no variant or they differ in more or fewer than one word.
 */
export function falseSwap(s: Pick<Sentence, 'text' | 'false'>): FalseSwap | undefined {
  if (!s.false) return undefined;
  const a = sentenceWords(s.text);
  const b = sentenceWords(s.false.text);
  if (a.length !== b.length) return undefined;
  const diff = a.flatMap((w, i) => (w === b[i] ? [] : [i]));
  const index = diff[0];
  if (diff.length !== 1 || index === undefined) return undefined;
  const shown = a[index] ?? '';
  const swapped = b[index] ?? '';
  return { index, shown, swapped, trueKey: wordKey(shown), falseKey: wordKey(swapped) };
}
