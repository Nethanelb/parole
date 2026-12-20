/** The generated word bank (S22b): its tag, and the small sample end-to-end tests play. */
import type { LessonPack, Word } from './schema';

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

/**
 * An end-to-end pack: `bankSample` of the words, plus every word of a contrast pair (S23: they
 * are bank words, and contrast rounds need both sides with their clips).
 */
export function samplePack(full: LessonPack, every = E2E_BANK_EVERY): LessonPack {
  const contrast = new Set(full.relations.contrasts.flatMap((c) => c.words));
  const sampled = new Set(bankSample(full.words, every).map((w) => w.id));
  const words = full.words.filter((w) => sampled.has(w.id) || contrast.has(w.id));
  return { ...full, words };
}
