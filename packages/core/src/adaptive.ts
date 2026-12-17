/** Which items need practice: error weighting (the prototype's, with error aging) and the need score. */

import { pairKey } from './lang';
import { isMasteredStrict, isSlowButRight } from './mastery';
import type { Progress } from './progress';
import type { SkillId } from './types';

/** The minimal word shape weighting needs. */
export interface WeightedWord {
  id: string;
  /** A notebook word she misspelled. */
  hard?: boolean;
}

export const HARD_BONUS = 3;
/** Weight of an error with fewer than `ERROR_AGING` correct answers since (the prototype's ×2). */
export const RECENT_ERROR_WEIGHT = 2;
/** Weight of an older error, once she has got the word right 3 times since. */
export const AGED_ERROR_WEIGHT = 0.5;

/**
 * `1 + (hard ? 3 : 0) + errors`, ported from the prototype (`1 + hard*3 + ko*2`),
 * except that an error followed by 3 correct answers counts 0.5 instead of 2.
 */
export function wordWeight(word: WeightedWord, progress: Progress): number {
  const w = progress.words[word.id];
  const recent = w?.koRecent ?? 0;
  const aged = (w?.ko ?? 0) - recent;
  return 1 + (word.hard ? HARD_BONUS : 0) + recent * RECENT_ERROR_WEIGHT + aged * AGED_ERROR_WEIGHT;
}

/** A word is secure after this many first-try correct answers, with no recent error. */
export const MASTERED_OK = 2;

/**
 * Secure enough for a sure win or an easy item after misses: at least `MASTERED_OK` first-try
 * correct answers and no recent error. Not "done": strict mastery (`isMasteredStrict`, S21)
 * decides that (album gold, Solid, the Sfida).
 */
export function isMastered(progress: Progress, id: string): boolean {
  const w = progress.words[id];
  return !!w && w.ok >= MASTERED_OK && w.koRecent === 0;
}

/* ---------------------------------------------------------------------------------------------
 * Need (S18c): how much an item needs practice, from her own results. Used as the draw weight in
 * the session builder; the confidence rules (sure wins, no 2 previews in a row, an easy item
 * after 2 misses) still decide the shape of a session.
 * ------------------------------------------------------------------------------------------- */

/** Extra tries (taps after the first) count up to this much. */
export const MAX_TRIES_NEED = 2;
/** Slower than her own usual time by this factor → +0.5; by `VERY_SLOW_RATIO` → +1. */
export const SLOW_RATIO = 1.5;
export const VERY_SLOW_RATIO = 2;
/** Timed answers needed on the item, and on the skill, before speed counts at all. */
export const MIN_ITEM_TIMES = 3;
export const MIN_SKILL_TIMES = 10;
/** Days unseen before an item starts to need a visit; then +0.25 a day, up to +1. */
export const STALE_AFTER_DAYS = 3;
export const STALE_PER_DAY = 0.25;
export const MAX_STALE_NEED = 1;
/** A solid item (mastered, not slow) needs half as much. */
export const SOLID_FACTOR = 0.5;

const DAY_MS = 86_400_000;

/** The median of `values`; undefined when empty. */
export function median(values: readonly number[]): number | undefined {
  if (values.length === 0) return undefined;
  const v = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? (v[mid] as number) : ((v[mid - 1] as number) + (v[mid] as number)) / 2;
}

/**
 * Her usual answer time: the median of the skill's recent times, or of every skill's when no
 * skill is given. Undefined with fewer than `MIN_SKILL_TIMES` answers.
 */
export function usualMs(progress: Progress, skill?: SkillId): number | undefined {
  const times = skill
    ? (progress.skills[skill]?.recentMs ?? [])
    : Object.values(progress.skills).flatMap((s) => s?.recentMs ?? []);
  return times.length >= MIN_SKILL_TIMES ? median(times) : undefined;
}

/**
 * Rule: how slow she is on the item *compared with her own usual time* (medians, so one slow
 * day or one distracted answer doesn't count): 0, 0.5 (> 1.5×) or 1 (> 2×).
 */
export function slowness(progress: Progress, id: string, skill?: SkillId): number {
  const times = progress.words[id]?.recentMs ?? [];
  if (times.length < MIN_ITEM_TIMES) return 0;
  const usual = usualMs(progress, skill);
  const mine = median(times);
  if (!usual || mine === undefined) return 0;
  const ratio = mine / usual;
  return ratio > VERY_SLOW_RATIO ? 1 : ratio > SLOW_RATIO ? 0.5 : 0;
}

/** Rule: average taps after the first over her last tries on the item, at most `MAX_TRIES_NEED`. */
export function extraTries(progress: Progress, id: string): number {
  const tries = progress.words[id]?.recentTries ?? [];
  if (tries.length === 0) return 0;
  const extra = tries.reduce((sum, n) => sum + Math.max(0, n - 1), 0) / tries.length;
  return Math.min(MAX_TRIES_NEED, extra);
}

/** Rule: +0.25 a day once an item she has played has gone `STALE_AFTER_DAYS` days unseen, max 1. */
export function staleness(progress: Progress, id: string, now: number): number {
  const w = progress.words[id];
  if (!w || w.appearances === 0) return 0;
  const days = (now - w.lastTs) / DAY_MS - STALE_AFTER_DAYS;
  return days <= 0 ? 0 : Math.min(MAX_STALE_NEED, days * STALE_PER_DAY);
}

/**
 * Rule (S21): strictly mastered and not slow (neither slower than her usual time nor "slow but
 * right"): practice can move elsewhere.
 */
export function isSolid(progress: Progress, id: string, skill?: SkillId): boolean {
  return (
    isMasteredStrict(progress, id) &&
    !isSlowButRight(progress, id) &&
    slowness(progress, id, skill) === 0
  );
}

export interface NeedOptions {
  /** The game's skill, to compare her time with her usual time at that skill. */
  skill?: SkillId;
  /** Now, for days unseen (default: her last answer, so a break alone changes nothing). */
  now?: number;
}

/**
 * Rule: `(wordWeight + extra tries + slowness + staleness) × (solid ? 0.5 : 1)`. An item she
 * has never played has need 1 (4 if notebook-hard). Always > 0, so everything can still come up.
 */
export function itemNeed(word: WeightedWord, progress: Progress, opts: NeedOptions = {}): number {
  const now = opts.now ?? progress.lastTs;
  const raw =
    wordWeight(word, progress) +
    extraTries(progress, word.id) +
    slowness(progress, word.id, opts.skill) +
    staleness(progress, word.id, now);
  return isSolid(progress, word.id, opts.skill) ? raw * SOLID_FACTOR : raw;
}

/**
 * Rule: `partners` ordered by how often she has mixed each one up with `letter` (misses in
 * `progress.pairs`, then share missed), most confused first; ties keep their order. Letter games
 * take the first as the look-alike distractor.
 */
export function byConfusion(
  letter: string,
  partners: readonly string[],
  progress: Pick<Progress, 'pairs'> | undefined,
): string[] {
  const misses = (p: string) => progress?.pairs[pairKey(letter, p)]?.ko ?? 0;
  const share = (p: string) => {
    const pr = progress?.pairs[pairKey(letter, p)];
    return pr && pr.ok + pr.ko > 0 ? pr.ko / (pr.ok + pr.ko) : 0;
  };
  return partners
    .map((p, i) => ({ p, i }))
    .sort((a, b) => misses(b.p) - misses(a.p) || share(b.p) - share(a.p) || a.i - b.i)
    .map(({ p }) => p);
}

/**
 * What the app focuses on next: items she has played that are not solid, highest need first
 * (ties by id), at most `n`.
 */
export function focusItems<T extends WeightedWord>(
  items: readonly T[],
  progress: Progress,
  n = 3,
  opts: NeedOptions = {},
): T[] {
  return items
    .filter(
      (w) => (progress.words[w.id]?.appearances ?? 0) > 0 && !isSolid(progress, w.id, opts.skill),
    )
    .map((w) => ({ w, need: itemNeed(w, progress, opts) }))
    .filter(({ need }) => need > 1)
    .sort((a, b) => b.need - a.need || (a.w.id < b.w.id ? -1 : 1))
    .slice(0, n)
    .map(({ w }) => w);
}
