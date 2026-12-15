/**
 * b d p q (port of the prototype's `bdpq`): mirror letters. Items are the game's own
 * (`itemsFrom: 'custom'`): each letter once as `see` (a big letter: find the same one) and once
 * as `hear` (its name plays: pick it). Core alternates the two kinds.
 */
import type { LessonPack } from '@parole/content';
import { type CustomItem, clip, type PackWord, shuffle } from '@parole/core';
import { italianPack } from '../shared';
import type { Round, RoundContext } from '../types';

export type BdpqMode = 'see' | 'hear';
export const MODES: readonly BdpqMode[] = ['see', 'hear'];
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

export function buildRound(item: BdpqItem, { pack, rng }: RoundContext): BdpqRound {
  const name = clip.letter(item.letter, 'name');
  const shape = pack.language.shapeHints[item.letter];
  const round: BdpqRound = {
    itemId: item.id,
    correctId: item.letter,
    clipIds: { prompt: name, slow: name },
    // "See" rounds are about the shape: saying the letter would give the answer away.
    autoPlay: item.kind === 'hear',
    hintKey: shape ? 'games.bdpq.hint' : 'hint.tryAgain',
    revealText: item.letter,
    mode: item.kind,
    letter: item.letter,
    choices: shuffle(rng, mirrorLetters(pack)),
  };
  if (shape) {
    round.hintParams = { hint: shape };
    round.revealNote = shape;
  }
  return round;
}
