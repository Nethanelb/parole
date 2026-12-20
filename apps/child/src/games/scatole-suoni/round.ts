/**
 * Scatole dei suoni (S25): Elkonin boxes. The word plays; there is one box per letter, grouped
 * by syllable; she fills the boxes in order, picking each letter from a few tiles. Consonants
 * are only ever said as syllables (parents, 2026-12-15), so a box makes no sound of its own:
 * when a syllable's boxes are full, that syllable lights up and is said ("lu"), so she sees
 * LU while she hears "lu" (rules agreed with the parents, 2026-12-20).
 *
 * Level 1: 2 tiles per box (the letter and a clearly different one of the same kind). Level 2
 * and up: 3 tiles, one of them a look-alike or sound-alike (b/d, m/n); those rounds count as
 * production for mastery (core's `isProduction`).
 */
import type { LessonPack, Word } from '@parole/content';
import { clip, confusableOf, isSimplyDecodable, type PackWord, shuffle } from '@parole/core';
import { hasPicture, isWord, italianPack, NO_PICTURE, pictureOf } from '../shared';
import type { Round, RoundContext } from '../types';

export const MIN_LETTERS = 2;
/** Six boxes and their gaps still fit a phone's width. */
export const MAX_LETTERS = 6;
/** Wrong tiles per box at level 1, and from level 2. */
export const DISTRACTORS = 1;
export const DISTRACTORS_HARD = 2;

export interface BoxTile {
  /** `<box>:<letter>`, unique in the round. */
  id: string;
  letter: string;
}

export interface Box {
  letter: string;
  /** Index of its syllable in `syllables`. */
  syllable: number;
  tiles: BoxTile[];
}

export interface ScatoleRound extends Round {
  emoji: string;
  boxes: Box[];
  /** The word's syllables, lower case. */
  syllables: string[];
  /** Each syllable's clip, said when its boxes are full (but the last: the word plays then). */
  syllableClips: string[];
}

/** The word's letters, one per box (accented letters included: papà → p a p à). */
export const lettersOf = (w: Pick<Word, 'text'>): string[] => Array.from(w.text.toLowerCase());

/** The letter without its accent (à → a). */
const base = (l: string) => l.normalize('NFD').replace(/\p{M}/gu, '');

/** The syllables spell the word (the content validator checks it), so letters map onto them. */
function syllableIndexes(w: Word): number[] {
  const out: number[] = [];
  w.syllables.forEach((s, i) => {
    for (const _ of Array.from(s)) out.push(i);
  });
  return out;
}

export function isScatoleWord(w: Word, pack: LessonPack = italianPack): boolean {
  const n = lettersOf(w).length;
  return (
    hasPicture(w) &&
    n >= MIN_LETTERS &&
    n <= MAX_LETTERS &&
    syllableIndexes(w).length === n &&
    isSimplyDecodable(w.text, pack.language)
  );
}

export function eligible(items: readonly PackWord[], pack: LessonPack = italianPack): PackWord[] {
  return items.filter((w) => isWord(w) && isScatoleWord(w, pack));
}

/**
 * Letters taught by the word's stage (the letters of every pack word staged no later), so a
 * tile never shows a letter she hasn't met; the whole alphabet for an unstaged word.
 */
export function taughtLetters(item: Word, pack: LessonPack): Set<string> {
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const at = order.get(item.stage ?? '');
  const letters = new Set<string>();
  if (at === undefined) {
    for (const l of [...pack.language.alphabet, ...pack.language.vowels]) letters.add(base(l));
    return letters;
  }
  for (const w of pack.words) {
    const o = order.get(w.stage ?? '');
    if (o !== undefined && o <= at) for (const l of lettersOf(w)) letters.add(base(l));
  }
  return letters;
}

/**
 * Wrong letters for one box, all of the letter's own kind (vowels and consonants have their
 * own colours, so another kind would give the answer away). Level 1: a letter that is not a
 * look-alike; level 2 and up: the look-alike first (b/d, m/n), then another.
 */
export function distractorsFor(
  letter: string,
  taught: ReadonlySet<string>,
  pack: LessonPack,
  rng: RoundContext['rng'],
  n: number,
  hard: boolean,
): string[] {
  const vowels = new Set(pack.language.vowels.map(base));
  const own = base(letter);
  const isVowel = vowels.has(own);
  const alike = new Set(confusableOf(own, pack.language));
  const sameKind = (l: string) => l !== own && vowels.has(l) === isVowel;
  const pool = [...taught].filter(sameKind);
  // An untaught look-alike may still come in at level 2: it is what she must tell apart.
  const partners = hard ? shuffle(rng, [...alike].filter(sameKind)) : [];
  const others = shuffle(
    rng,
    pool.filter((l) => !alike.has(l)),
  );
  const fallback = shuffle(
    rng,
    [...pack.language.alphabet, ...pack.language.vowels].map(base).filter(sameKind),
  );
  const out: string[] = [];
  for (const l of [...partners, ...others, ...fallback]) {
    if (out.length >= n) break;
    if (!out.includes(l) && (hard || !alike.has(l))) out.push(l);
  }
  return out;
}

/** What `onAnswer` reports for a wrong tile: the word with that letter in its box ("nano"). */
export function spellWith(letters: readonly string[], box: number, letter: string): string {
  return letters.map((l, i) => (i === box ? letter : l)).join('');
}

/** Ineligible words (the runner's easy-word swap) still play: their boxes follow the letters. */
export function buildRound(
  item: Word,
  { pack, rng, level = 1, noPicture = false }: RoundContext,
): ScatoleRound {
  const letters = lettersOf(item);
  const hard = level >= 2;
  const n = hard ? DISTRACTORS_HARD : DISTRACTORS;
  const taught = taughtLetters(item, pack);
  const sylIndex = syllableIndexes(item);
  const fits = sylIndex.length === letters.length;
  const syllables = fits ? item.syllables.map((s) => s.toLowerCase()) : [item.text.toLowerCase()];
  const boxes: Box[] = letters.map((letter, i) => ({
    letter,
    syllable: fits ? (sylIndex[i] ?? 0) : 0,
    tiles: shuffle(rng, [
      { id: `${i}:${letter}`, letter },
      ...distractorsFor(letter, taught, pack, rng, n, hard).map((l) => ({
        id: `${i}:${l}`,
        letter: l,
      })),
    ]),
  }));
  const picture = !noPicture && hasPicture(item);
  return {
    itemId: item.id,
    correctId: letters.join(''),
    clipIds: { prompt: clip.word(item.id), slow: clip.word(item.id, 'slow') },
    hintKey: 'games.scatole-suoni.hint',
    // The word syllable by syllable (as Il robot parla)
    // (a word with no picture has no `syl` clip: then the word said slowly).
    hintClipIds: [clip.word(item.id, hasPicture(item) ? 'syl' : 'slow')],
    winClipIds: [clip.word(item.id)],
    revealText: item.text,
    emoji: picture ? pictureOf(item) : NO_PICTURE,
    picture,
    boxes,
    syllables,
    syllableClips: fits ? syllables.map((s) => clip.syllable(s)) : [],
    production: hard,
  };
}
