/**
 * A word's picture (S22c): its emoji, or else the ARASAAC pictogram the parents picked. Emoji
 * stay where they are; a pictogram only fills a word with none.
 */
import type { Word } from './schema';

/** Credit ARASAAC asks for (arasaac.org/terms-of-use, checked 2026-12-18). */
export const PICTOGRAM_CREDIT =
  'Pictograms: Sergio Palao. Source: ARASAAC (https://arasaac.org). Licence: CC BY-NC-SA 4.0. Owner: Government of Aragón (Spain).';

/** True when the word has an emoji or a pictogram: it can play in the picture games. */
export const hasPicture = (w: Pick<Word, 'emoji' | 'pictogram'>): boolean =>
  w.emoji.trim() !== '' || w.pictogram !== undefined;

/** How the review lists write the picture: the emoji, or `ARASAAC 2517`. */
export const pictureLabel = (w: Pick<Word, 'emoji' | 'pictogram'>): string =>
  w.emoji !== '' ? w.emoji : w.pictogram !== undefined ? `ARASAAC ${w.pictogram}` : '';
