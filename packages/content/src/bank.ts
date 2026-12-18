/** The generated word bank (S22b): its tag, and the small sample end-to-end tests play. */
import type { Word } from './schema';

/** Tag on words made by `pnpm words:import` (the hand-made words have none). */
export const BANK_TAG = 'bank';

export function isBankWord(w: Pick<Word, 'tags'>): boolean {
  return w.tags.includes(BANK_TAG);
}

/** End-to-end builds keep one bank word in this many (about 40 words, pictures or not). */
export const E2E_BANK_EVERY = 20;

/**
 * The words of an end-to-end test build: every hand-made word and one bank word in `every`, so
 * the test build downloads a few hundred clips instead of thousands and still plays bank words.
 */
export function bankSample<W extends Pick<Word, 'tags'>>(
  words: readonly W[],
  every = E2E_BANK_EVERY,
): W[] {
  let n = 0;
  return words.filter((w) => !isBankWord(w) || n++ % every === 0);
}
