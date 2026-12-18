/**
 * Pictogram files (S22c): served at `pictures/<lang>/<ARASAAC id>.png` (vite.config.ts copies
 * `packages/picture-assets`), downloaded on the first run with the clips (preload.ts), into the
 * same cache, so picture games work offline. A file never changes: its name is its ARASAAC id.
 */
import type { Word } from '@parole/content';

export const pictogramUrl = (id: string | number): string =>
  `${import.meta.env.BASE_URL}pictures/it/${id}.png`;

/** Every pictogram URL the words need, each once. */
export function pictureUrls(words: readonly Pick<Word, 'pictogram'>[]): string[] {
  return [
    ...new Set(
      words.flatMap((w) => (w.pictogram === undefined ? [] : [pictogramUrl(w.pictogram)])),
    ),
  ];
}
