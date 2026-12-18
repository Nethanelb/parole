/** Costruisci la parola (port of the prototype's `syl`): put the syllable tiles in order. */
import type { Word } from '@parole/content';
import { clip, type PackWord, shuffle } from '@parole/core';
import { hasPicture, isWord, NO_PICTURE, pictureOf } from '../shared';
import type { Round, RoundContext } from '../types';

export interface SyllableTile {
  /** The syllable's position in the word, as a string: tiles with the same text stay distinct. */
  id: string;
  text: string;
}

export interface CostruisciRound extends Round {
  emoji: string;
  /** Shuffled; never in the right order when the word has 2 different syllables or more. */
  tiles: SyllableTile[];
  /** Clip played when a tile is tapped, by tile id. */
  tileClipIds: Record<string, string>;
}

/** Joins syllables into the answer `onAnswer` reports, e.g. "ma-no". */
export const joinSyllables = (syllables: readonly string[]): string => syllables.join('-');

/**
 * Words with at least 2 syllables, with or without a picture (S22b): she builds what she hears,
 * so a word with no fitting picture plays with 👂 in its place.
 */
export function eligible(items: readonly PackWord[]): PackWord[] {
  return items.filter((w) => isWord(w) && w.syllables.length >= 2);
}

/** A shuffle of the tiles that doesn't spell the word, when one exists. */
function shuffleTiles(item: Word, rng: RoundContext['rng']): SyllableTile[] {
  const tiles = item.syllables.map((text, i) => ({ id: String(i), text }));
  const answer = joinSyllables(item.syllables);
  const spells = (ts: readonly SyllableTile[]) => joinSyllables(ts.map((t) => t.text)) === answer;
  let out = shuffle(rng, tiles);
  for (let i = 0; i < 5 && spells(out); i++) out = shuffle(rng, tiles);
  // Still in order (e.g. 2 syllables, unlucky draws): move the first tile to the end.
  if (spells(out)) out = [...tiles.slice(1), ...tiles.slice(0, 1)];
  return out;
}

export function buildRound(item: Word, { rng, noPicture = false }: RoundContext): CostruisciRound {
  const tiles = shuffleTiles(item, rng);
  return {
    itemId: item.id,
    correctId: joinSyllables(item.syllables),
    clipIds: { prompt: clip.word(item.id), slow: clip.word(item.id, 'slow') },
    hintKey: 'games.costruisci-parola.hint',
    revealText: item.text,
    emoji: noPicture || !hasPicture(item) ? NO_PICTURE : pictureOf(item),
    picture: !noPicture && hasPicture(item),
    tiles,
    tileClipIds: Object.fromEntries(tiles.map((t) => [t.id, clip.syllable(t.text)])),
  };
}
