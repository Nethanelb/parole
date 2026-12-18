/**
 * b d p q (S19b redesign): mirror letters, always from a word. Items are the game's own
 * (`itemsFrom: 'custom'`): each letter once as `word` (a picture, its word is said: which letter
 * does it start with?) and once as `hear` (no picture: "ba … banana", the syllable then the
 * word). Core alternates the two kinds. Before, `see` rounds showed the letter and asked for
 * the same one (too obvious) and `hear` rounds said the letter's name ("bi"), which doesn't
 * match how the app teaches letters (parents' phone check).
 */
import type { LessonPack, Word } from '@parole/content';
import { type CustomItem, clip, type PackWord, shuffle } from '@parole/core';
import { italianPack, pictureOf } from '../shared';
import { exampleClips, findItem as findLetter, soundExamples } from '../suono-lettera/round';
import type { Round, RoundContext } from '../types';

export type BdpqMode = 'word' | 'hear';
export const MODES: readonly BdpqMode[] = ['word', 'hear'];
/** 4 of each kind, alternating. */
export const ROUNDS = 8;

export interface BdpqItem extends CustomItem {
  kind: BdpqMode;
  /** Lower case. */
  letter: string;
}

export interface BdpqRound extends Round {
  mode: BdpqMode;
  /** Lower case: the point is telling the lower-case shapes apart. */
  letter: string;
  /** The word's picture (`word` rounds); `hear` rounds show 🔊. */
  emoji?: string;
  choices: string[];
}

/** The mirror letters are the language's `shapeHints` keys (b d p q in Italian). */
export const mirrorLetters = (pack: LessonPack): string[] => Object.keys(pack.language.shapeHints);

export const itemId = (mode: BdpqMode, letter: string): string => `${mode}:${letter}`;

/** Every item: each letter in each mode. */
export function itemsFor(pack: LessonPack): BdpqItem[] {
  return mirrorLetters(pack).flatMap((letter) =>
    MODES.map((kind) => ({ id: itemId(kind, letter), stage: null, source: 'base', kind, letter })),
  );
}

/** Ignores the words: this game plays its own letter items. */
export function eligible(_words: readonly PackWord[], pack: LessonPack = italianPack): BdpqItem[] {
  return itemsFor(pack);
}

export function findItem(id: string, pack: LessonPack): BdpqItem | undefined {
  return itemsFor(pack).find((i) => i.id === id);
}

/**
 * What a round of `letter` can say: a syllable of it with a picture word that starts with it
 * (Il suono della lettera's pairs, so the sounds match that game).
 */
function examplesFor(letter: string, pack: LessonPack) {
  const sound = findLetter(`sound:${letter}`, pack);
  return sound ? soundExamples(sound, pack).map((ex) => ({ sound, ex })) : [];
}

export function buildRound(item: BdpqItem, { pack, rng }: RoundContext): BdpqRound {
  const choices = shuffle(rng, mirrorLetters(pack));
  const [pick] = shuffle(rng, examplesFor(item.letter, pack));
  const word: Word | undefined = pick?.ex.word;
  const said = pick ? exampleClips(pick.sound, pick.ex) : undefined;
  // `word`: the picture and its word; `hear`: the syllable then the word, no picture.
  const prompt =
    item.kind === 'word' && word
      ? clip.word(word.id)
      : (said?.normal ?? clip.letter(item.letter, 'name'));
  const slow = item.kind === 'word' && word ? clip.word(word.id, 'slow') : (said?.slow ?? prompt);
  const round: BdpqRound = {
    itemId: item.id,
    correctId: item.letter,
    clipIds: { prompt, slow },
    hintKey: 'hint.listenAgain',
    // The word, never its spelling: that would show the answer.
    hintShow: word ? { emoji: pictureOf(word) } : {},
    hintClipIds: said ? [said.slow] : [slow],
    revealText: word?.text ?? item.letter,
    mode: item.kind,
    letter: item.letter,
    choices,
  };
  if (item.kind === 'word' && word) {
    round.emoji = pictureOf(word);
    round.picture = true;
  }
  return round;
}
