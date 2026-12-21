/**
 * The Dura o dolce? lesson (parents, 2026-12-21: "teach her all the combinations first, then she
 * plays; later she can review it if she wants"). For C, then G: every hard start (CA CO CU, and
 * CHE CHI once that unit is reached), every soft start (CE CI), each with an example picture
 * word, then a card with the two groups side by side. Only clips that already exist are played:
 * the syllable, the word, "dura" / "dolce" (she hears exactly what she sees).
 */
import type { LessonPack } from '@parole/content';
import { clip } from '@parole/core';
import { isWord, pictureOf } from '../shared';
import { CHE_CHI_UNIT, cgStart, type Hardness, itemsFor } from './round';

export type CgLetter = 'c' | 'g';

/** The starts taught for each letter, hard first (the order of the cards). */
export const LESSON_STARTS: Record<CgLetter, { dura: string[]; dolce: string[] }> = {
  c: { dura: ['ca', 'co', 'cu', 'che', 'chi'], dolce: ['ce', 'ci'] },
  g: { dura: ['ga', 'go', 'gu', 'ghe', 'ghi'], dolce: ['ge', 'gi'] },
};

export interface LessonExample {
  wordId: string;
  text: string;
  emoji: string;
}

export interface LessonCard {
  kind: 'card';
  letter: CgLetter;
  start: string;
  hardness: Hardness;
  /** A picture word starting this way (none if the pack has no such word). */
  example?: LessonExample;
}

export interface LessonSummary {
  kind: 'summary';
  letter: CgLetter;
  dura: string[];
  dolce: string[];
}

export type LessonStep = LessonCard | LessonSummary;

/** Whether the lesson teaches CHE CHI / GHE GHI: only once the unit is reached. */
export const teachesH = (taught: ReadonlySet<string> | undefined) =>
  !taught || taught.has(CHE_CHI_UNIT);

/** The example for each start: the earliest-stage, then shortest, picture word. */
function examples(pack: LessonPack): Map<string, LessonExample> {
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const best = new Map<string, { ex: LessonExample; rank: [number, number, string] }>();
  for (const item of itemsFor(pack)) {
    if (item.kind === 'scrivi') continue;
    const word = pack.words.find((w) => w.id === item.wordId);
    if (!word || !isWord(word)) continue;
    const s = cgStart(word.text);
    if (!s) continue;
    const rank: [number, number, string] = [
      order.get(word.stage ?? '') ?? 999,
      word.text.length,
      word.id,
    ];
    const prev = best.get(s.start);
    const better =
      !prev ||
      rank[0] < prev.rank[0] ||
      (rank[0] === prev.rank[0] &&
        (rank[1] < prev.rank[1] || (rank[1] === prev.rank[1] && rank[2] < prev.rank[2])));
    if (better)
      best.set(s.start, { ex: { wordId: word.id, text: word.text, emoji: pictureOf(word) }, rank });
  }
  return new Map([...best].map(([k, v]) => [k, v.ex]));
}

/** Rule: the lesson's steps, C then G; each letter's hard cards, soft cards, then its summary. */
export function lessonSteps(pack: LessonPack, withH: boolean): LessonStep[] {
  const ex = examples(pack);
  const keep = (s: string) => withH || !s.includes('h');
  return (['c', 'g'] as const).flatMap((letter) => {
    const dura = LESSON_STARTS[letter].dura.filter(keep);
    const dolce = LESSON_STARTS[letter].dolce;
    const card = (start: string, hardness: Hardness): LessonCard => {
      const example = ex.get(start);
      return { kind: 'card', letter, start, hardness, ...(example ? { example } : {}) };
    };
    return [
      ...dura.map((s) => card(s, 'dura')),
      ...dolce.map((s) => card(s, 'dolce')),
      { kind: 'summary', letter, dura, dolce } satisfies LessonSummary,
    ];
  });
}

/** What a card says, in the order it appears: the start, its word, then "dura" / "dolce". */
export function cardClips(card: LessonCard): string[] {
  return [
    clip.syllable(card.start),
    ...(card.example ? [clip.word(card.example.wordId)] : []),
    clip.ui(card.hardness),
  ];
}

/** What a summary says: "dura" and its starts, then "dolce" and its starts. */
export function summaryClips(step: LessonSummary): string[] {
  return [
    clip.ui('dura'),
    ...step.dura.map((s) => clip.syllable(s)),
    clip.ui('dolce'),
    ...step.dolce.map((s) => clip.syllable(s)),
  ];
}
