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
 * An end-to-end pack (`bankSample` of the words): contrast pairs (S23) whose pack word was left
 * out are dropped too, or that word would be taken for a contrast form with no clip.
 */
export function samplePack(full: LessonPack, every = E2E_BANK_EVERY): LessonPack {
  const words = bankSample(full.words, every);
  const all = new Set(full.words.map((w) => w.id));
  const kept = new Set(words.map((w) => w.id));
  const contrasts = full.relations.contrasts.filter((c) =>
    c.words.every((w) => kept.has(w) || !all.has(w)),
  );
  return { ...full, words, relations: { ...full.relations, contrasts } };
}
