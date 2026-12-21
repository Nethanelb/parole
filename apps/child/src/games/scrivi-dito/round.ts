/**
 * Scrivi col dito (S26): she hears a letter the way Il suono della lettera says it ("ma … mano",
 * "a … ape"), with the word's picture, and traces it stroke by stroke with her finger; then the
 * letter's syllables are said ("ma me mi mo mu"). Items are the game's own (`trace:m`), one per
 * letter she has reached, so tracing never holds her letters (`sound:m`) back.
 *
 * Rules (agreed with the parents, 2026-12-21):
 * - Capitals (stampato maiuscolo); lower-case b d p q only with the parents' `letterCase: lower`.
 * - The guide by level: 1 the full path with dots and arrows, 2 a dotted path, 3 faint dots.
 *   Level 2 and up count as production (no full path to copy).
 * - A faded stroke is a first-try miss (the letter comes back more), never shown as wrong.
 * - Consonants are only ever said as syllables; no preview of letters she hasn't met.
 */
import type { LessonPack } from '@parole/content';
import { type CustomItem, clip, type PackWord, shuffle } from '@parole/core';
import { LOWER_STROKES, letterStrokes, type TraceGuide, type TraceStroke } from '@parole/ui';
import { italianVowel } from '../../session/lang';
import { italianPack, pictureOf, SYLLABLE_SOUND_GAP_MS } from '../shared';
import {
  exampleClips,
  itemsFor as letterItems,
  type SuonoLetteraItem,
  soundExamples,
} from '../suono-lettera/round';
import type { ClipRef, Round, RoundContext } from '../types';

export const TRACED = 'traced';
/** What the view reports for a stroke that faded (a retry, never shown as wrong). */
export const FADED = 'faded';

export interface ScriviItem extends CustomItem {
  /** Lower case. */
  letter: string;
  /** The stage that teaches the letter. */
  stage: string;
  bySyllables?: readonly string[];
}

export interface ScriviRound extends Round {
  /** The letter as traced: a capital, or lower-case b d p q. */
  shown: string;
  strokes: readonly TraceStroke[];
  guide: TraceGuide;
  tone: 'vow' | 'con';
  /** The example word's picture (or none). */
  emoji?: string;
}

export const itemId = (letter: string): string => `trace:${letter}`;

/** One item per letter with a sound and a stage that we know how to write, in curriculum order. */
export function itemsFor(pack: LessonPack): ScriviItem[] {
  return letterItems(pack)
    .filter((l) => letterStrokes(l.letter.toUpperCase()))
    .map((l) => {
      const item: ScriviItem = {
        id: itemId(l.letter),
        stage: l.stage,
        source: 'base',
        letter: l.letter,
      };
      if (l.bySyllables) item.bySyllables = l.bySyllables;
      return item;
    });
}

/** Ignores the words: this game plays its own letter items. */
export function eligible(
  _words: readonly PackWord[],
  pack: LessonPack = italianPack,
): ScriviItem[] {
  return itemsFor(pack);
}

export function findItem(id: string, pack: LessonPack): ScriviItem | undefined {
  return itemsFor(pack).find((i) => i.id === id);
}

/** Rule: the guide gets lighter as she levels up. */
export function guideFor(level: number): TraceGuide {
  return level >= 3 ? 'faint' : level === 2 ? 'dots' : 'full';
}

/** Rule: lower case only for b d p q, and only when the parents chose lower case. */
export function shownLetter(letter: string, letterCase: RoundContext['letterCase']): string {
  return letterCase === 'lower' && LOWER_STROKES[letter] ? letter : letter.toUpperCase();
}

/** The letter's syllables one after another ("ma me mi mo mu"), or a vowel's own sound. */
export function syllablesOf(item: ScriviItem): ClipRef {
  return item.bySyllables
    ? { ids: item.bySyllables.map((s) => clip.syllable(s)), gapMs: SYLLABLE_SOUND_GAP_MS }
    : clip.letter(item.letter, 'sound');
}

export function buildRound(
  item: ScriviItem,
  { pack, rng, level = 1, letterCase }: RoundContext,
): ScriviRound {
  const shown = shownLetter(item.letter, letterCase);
  const strokes = letterStrokes(shown) ?? [];
  const sound: SuonoLetteraItem = {
    id: `sound:${item.letter}`,
    stage: item.stage,
    source: 'base',
    letter: item.letter,
    ipa: '',
    ...(item.bySyllables ? { bySyllables: item.bySyllables } : {}),
  };
  // The example rotates (S18c), as in Il suono della lettera: "ma … mano", "mi … mimosa".
  const [example] = shuffle(rng, soundExamples(sound, pack));
  const said = example ? exampleClips(sound, example) : undefined;
  const syllables = syllablesOf(item);
  const round: ScriviRound = {
    itemId: item.id,
    correctId: TRACED,
    clipIds: said
      ? { prompt: said.normal, slow: said.slow }
      : { prompt: syllables, slow: syllables },
    // Screen readers and parents only; she sees 👂 and the picture.
    hintKey: 'games.scrivi-dito.hint',
    hintClipIds: [said?.slow ?? syllables],
    winClipIds: [syllables],
    revealText: shown,
    shown,
    strokes,
    guide: guideFor(level),
    tone: italianVowel(item.letter) ? 'vow' : 'con',
  };
  if (example) {
    round.emoji = pictureOf(example.word);
    round.hintShow = { emoji: round.emoji };
    round.picture = true;
  }
  if (level >= 2) round.production = true;
  return round;
}
