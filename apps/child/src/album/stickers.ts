/**
 * Il mio album delle parole: one sticker per pack word she has met. The album is a collection,
 * never a score: it has no percentages and never shows mistakes.
 */
import type { Word } from '@parole/content';
import type { Progress, WordProgress } from '@parole/core';

/** Mastered = first-try accuracy at least this high... */
export const MASTERED_ACCURACY = 0.8;
/** ...over at least this many scored attempts. */
export const MASTERED_MIN_ATTEMPTS = 5;

/** `met`: only seen in a meet round; `learning`: played; `mastered`: a gold border. */
export type StickerState = 'met' | 'learning' | 'mastered';

export interface Sticker {
  word: Word;
  state: StickerState;
  /** Not in the album at her last visit. */
  isNew: boolean;
}

export function stickerState(w: WordProgress): StickerState {
  const scored = w.ok + w.ko;
  if (scored === 0) return 'met';
  if (scored >= MASTERED_MIN_ATTEMPTS && w.ok / scored >= MASTERED_ACCURACY) return 'mastered';
  return 'learning';
}

/**
 * Stickers for the pack words in `progress`, oldest first. Other ids in `progress.words`
 * (custom items such as `see:b` or `build:ma`, sentence ids such as `s001`) are left out
 * because only pack words are looked up.
 */
export function albumStickers(
  progress: Progress,
  words: readonly Word[],
  seenBefore: readonly string[],
): Sticker[] {
  const before = new Set(seenBefore);
  return words
    .flatMap((word) => {
      const w = progress.words[word.id];
      return w ? [{ word, w }] : [];
    })
    .sort((a, b) => a.w.firstSeenTs - b.w.firstSeenTs || (a.word.id < b.word.id ? -1 : 1))
    .map(({ word, w }) => ({ word, state: stickerState(w), isNew: !before.has(word.id) }));
}
