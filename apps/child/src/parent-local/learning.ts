/**
 * "How she is learning" (S18c): per-letter statistics, the week-by-week history and what the app
 * focuses on next, computed from the whole attempts log (nothing is thrown away) and progress.
 * For the parents only: she never sees a score, a time or a percentage.
 */
import type { Word } from '@parole/content';
import {
  type Attempt,
  focusItems,
  isoWeek,
  isSlowButRight,
  isSolid,
  itemNeed,
  median,
  type Progress,
} from '@parole/core';

/** Answers that count as "recent" for a letter; the ones before are "earlier". */
export const RECENT_ANSWERS = 5;
/** A median time this much lower (or higher) than before is "faster" ("slower"). */
export const TREND_FASTER = 0.85;
export const TREND_SLOWER = 1.15;
/** Below this recent first-try share a letter needs practice. */
export const NEEDS_PRACTICE_PCT = 60;
/** From this need score an item needs practice (1 = nothing special, see core's `itemNeed`). */
export const NEEDS_PRACTICE_NEED = 3;

/** The letter an item practises: `sound:m` (Il suono della lettera), `see:b`/`hear:b` (b d p q). */
export function letterOf(itemId: string): string | undefined {
  // `see:` is the old b d p q kind (before S19b): her stored answers still name it.
  const m = /^(?:sound|see|word|hear):(.+)$/.exec(itemId);
  return m?.[1];
}

export type Trend = 'faster' | 'steady' | 'slower';
export type LetterStatus = 'needs' | 'getting' | 'slow' | 'solid';

export interface LetterRow {
  letter: string;
  answers: number;
  /** First-try share of the last `RECENT_ANSWERS` answers, 0–100. */
  recentPct: number;
  /** First-try share of the answers before those; undefined if there were none. */
  earlierPct: number | undefined;
  /** Average taps until right, over answers that recorded it; undefined if none did. */
  avgTries: number | undefined;
  /** Median time to the first answer over the recent answers, in ms. */
  typicalMs: number;
  /** Recent median time against the earlier one; undefined without earlier answers. */
  trend: Trend | undefined;
  status: LetterStatus;
}

const pct = (xs: readonly Attempt[]) =>
  Math.round((100 * xs.filter((a) => a.correctFirstTry).length) / xs.length);

function trendOf(recent: readonly Attempt[], earlier: readonly Attempt[]): Trend | undefined {
  const now = median(recent.map((a) => a.responseMs));
  const before = median(earlier.slice(-RECENT_ANSWERS).map((a) => a.responseMs));
  if (now === undefined || before === undefined || before <= 0) return undefined;
  const ratio = now / before;
  return ratio < TREND_FASTER ? 'faster' : ratio > TREND_SLOWER ? 'slower' : 'steady';
}

function avgTries(xs: readonly Attempt[]): number | undefined {
  const tries = xs.flatMap((a) => (a.tries === undefined ? [] : [a.tries]));
  if (tries.length === 0) return undefined;
  return Math.round((10 * tries.reduce((s, n) => s + n, 0)) / tries.length) / 10;
}

/**
 * One row per letter she has answered (scored answers only, meets left out), in the order the
 * letters first came up. Status: `solid` when every item of the letter is solid (core's
 * `isSolid`: strictly mastered, not slow), `needs` when the recent first-try share is under 60%
 * or an item's need is ≥ 3, `slow` when an item is right but still slow (S21, `isSlowButRight`),
 * else `getting` (there).
 */
export function letterRows(
  attempts: readonly Attempt[],
  progress: Progress,
  now: number,
): LetterRow[] {
  const byLetter = new Map<string, Attempt[]>();
  for (const a of attempts.slice().sort((x, y) => x.ts - y.ts)) {
    const letter = letterOf(a.itemId);
    if (!letter || a.role === 'meet') continue;
    const list = byLetter.get(letter) ?? [];
    list.push(a);
    byLetter.set(letter, list);
  }
  return [...byLetter].map(([letter, xs]) => {
    const recent = xs.slice(-RECENT_ANSWERS);
    const earlier = xs.slice(0, -RECENT_ANSWERS);
    const ids = [...new Set(xs.map((a) => a.itemId))];
    const recentPct = pct(recent);
    const maxNeed = Math.max(...ids.map((id) => itemNeed({ id }, progress, { now })));
    const status: LetterStatus = ids.every((id) => isSolid(progress, id))
      ? 'solid'
      : recentPct < NEEDS_PRACTICE_PCT || maxNeed >= NEEDS_PRACTICE_NEED
        ? 'needs'
        : ids.some((id) => isSlowButRight(progress, id))
          ? 'slow'
          : 'getting';
    return {
      letter,
      answers: xs.length,
      recentPct,
      earlierPct: earlier.length > 0 ? pct(earlier) : undefined,
      avgTries: avgTries(recent),
      typicalMs: median(recent.map((a) => a.responseMs)) ?? 0,
      trend: trendOf(recent, earlier),
      status,
    };
  });
}

export interface WeekRow {
  /** ISO week, e.g. "2026-W51". */
  week: string;
  answers: number;
  /** First-try share, 0–100. */
  pct: number;
  avgTries: number | undefined;
  /** Median time to the first answer, in ms. */
  typicalMs: number;
}

/** The last `n` weeks she played (most recent first): the history over time. */
export function weeklyHistory(attempts: readonly Attempt[], n = 6): WeekRow[] {
  const byWeek = new Map<string, Attempt[]>();
  for (const a of attempts) {
    if (a.role === 'meet') continue;
    const week = isoWeek(a.ts);
    const list = byWeek.get(week) ?? [];
    list.push(a);
    byWeek.set(week, list);
  }
  return [...byWeek]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .slice(0, n)
    .map(([week, xs]) => ({
      week,
      answers: xs.length,
      pct: pct(xs),
      avgTries: avgTries(xs),
      typicalMs: median(xs.map((a) => a.responseMs)) ?? 0,
    }));
}

/** How an item is named for the parents: a letter in capitals, else the word. */
export function itemLabel(id: string, words: ReadonlyMap<string, Word>): string | undefined {
  const letter = letterOf(id);
  if (letter) return letter.toUpperCase();
  return words.get(id)?.text;
}

/**
 * What the next sessions lean towards: the items with the highest need (core's `focusItems`),
 * named for the parents. Items without a name (syllables, sentences) are left out.
 */
export function focusNext(
  progress: Progress,
  words: readonly Word[],
  now: number,
  hard: ReadonlySet<string> = new Set(),
  n = 4,
): string[] {
  const byId = new Map(words.map((w) => [w.id, w]));
  const items = Object.keys(progress.words)
    .filter((id) => itemLabel(id, byId) !== undefined)
    .map((id) => ({ id, hard: hard.has(id) }));
  const labels = focusItems(items, progress, n, { now }).map((w) => itemLabel(w.id, byId));
  return [...new Set(labels.filter((l): l is string => !!l))];
}
