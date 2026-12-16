/**
 * Separa le parole (new): a sentence is shown with its spaces taken out ("Ilcanecorre"); she taps
 * the gaps between letters to put spaces back, then "Fatto". Items are the pack's sentences of
 * 2-5 words with only letters (no apostrophes yet: "l'amico" comes later); core only plays the
 * ones whose stage she has reached. The gap logic here is pure: a gap `i` sits before letter `i`.
 */
import type { LessonPack, Sentence } from '@parole/content';
import { type CustomItem, clip, type PackWord } from '@parole/core';
import { italianPack, SENTENCE_SLOW_RATE } from '../shared';
import type { Round, RoundContext } from '../types';

export const MIN_WORDS = 2;
export const MAX_WORDS = 5;

export interface SeparaItem extends CustomItem {
  sentence: Sentence;
  words: string[];
}

export interface SeparaRound extends Round {
  /** The sentence's letters, spaces removed. */
  letters: string[];
  /** Where the spaces go: gap `i` is before `letters[i]`, ascending. */
  gaps: number[];
}

export const wordsOf = (text: string): string[] => text.split(/\s+/).filter(Boolean);

/** Only letters and spaces: no apostrophes, no punctuation. */
const ONLY_LETTERS = /^[\p{L}\s]+$/u;

export function isPlayable(s: Sentence): boolean {
  const n = wordsOf(s.text).length;
  return ONLY_LETTERS.test(s.text) && n >= MIN_WORDS && n <= MAX_WORDS;
}

export function itemsFor(pack: LessonPack): SeparaItem[] {
  return pack.sentences.filter(isPlayable).map((sentence) => ({
    id: sentence.id,
    stage: sentence.stage,
    source: 'base',
    sentence,
    words: wordsOf(sentence.text),
  }));
}

/** Ignores the words: this game plays the pack's sentences. */
export function eligible(
  _words: readonly PackWord[],
  pack: LessonPack = italianPack,
): SeparaItem[] {
  return itemsFor(pack);
}

export function findItem(id: string, pack: LessonPack): SeparaItem | undefined {
  return itemsFor(pack).find((i) => i.id === id);
}

/** The letters of the words, run together (by code point, so "è" is one letter). */
export const lettersOf = (words: readonly string[]): string[] =>
  words.flatMap((w) => Array.from(w));

/** The gaps that separate the words. */
export function gapsOf(words: readonly string[]): number[] {
  const out: number[] = [];
  let at = 0;
  for (const w of words.slice(0, -1)) {
    at += Array.from(w).length;
    out.push(at);
  }
  return out;
}

/** Puts a space in gap `i`, or takes it out; gaps outside the letters are ignored. */
export function toggleGap(gaps: readonly number[], i: number, letterCount: number): number[] {
  if (!Number.isInteger(i) || i <= 0 || i >= letterCount) return gaps.slice();
  const out = gaps.includes(i) ? gaps.filter((g) => g !== i) : [...gaps, i];
  return out.sort((a, b) => a - b);
}

/** The words her gaps make. */
export function splitAt(letters: readonly string[], gaps: readonly number[]): string[] {
  const cuts = [...new Set(gaps)].filter((g) => g > 0 && g < letters.length).sort((a, b) => a - b);
  const out: string[] = [];
  let from = 0;
  for (const g of [...cuts, letters.length]) {
    out.push(letters.slice(from, g).join(''));
    from = g;
  }
  return out;
}

/** What she answers: her words with single spaces (also her `wrongChoice`). */
export const answerOf = (letters: readonly string[], gaps: readonly number[]): string =>
  splitAt(letters, gaps).join(' ');

/**
 * The gap the hint points at: the first right gap she hasn't put a space in yet, else her first
 * space that doesn't belong. Undefined only when her gaps are right.
 */
export function hintGap(gaps: readonly number[], right: readonly number[]): number | undefined {
  return right.find((g) => !gaps.includes(g)) ?? gaps.find((g) => !right.includes(g));
}

export function buildRound(item: SeparaItem, _ctx: RoundContext): SeparaRound {
  const spoken = clip.sentence(item.sentence.id);
  return {
    itemId: item.id,
    correctId: item.words.join(' '),
    // There is no slow sentence clip: the 🐢 plays the sentence slowed down.
    clipIds: { prompt: spoken, slow: spoken },
    slowRate: SENTENCE_SLOW_RATE,
    // She reads first; the sentence plays from 🔊, and when she gets it right.
    autoPlay: false,
    winClipIds: [spoken],
    hintKey: 'games.separa-parole.hint',
    hintClipIds: [clip.ui('riprova')],
    revealText: item.sentence.text,
    letters: lettersOf(item.words),
    gaps: gapsOf(item.words),
  };
}
