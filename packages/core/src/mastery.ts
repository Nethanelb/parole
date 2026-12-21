/**
 * Strict mastery (S21, research rules 5, 6, 9): an item is done when she can do it unprompted on
 * several days, not once. Everything here is read from fields `computeProgress` folds from the
 * attempts log; all numbers are starting values (not validated for her), kept in one place.
 *
 * Rules (agreed with the parents, 2026-12-17):
 * - **Mastered**: right on the first try (unprompted: no hint, not "remembered") on
 *   `MASTERY_DAYS` separate days, one of them at least `MASTERY_GAP_DAYS` after the previous
 *   success, the last `MASTERY_LAST_RIGHT` answers right, and ≥ `MASTERY_ACCURACY` over the last
 *   `MASTERY_RECENT` answers.
 * - Words and built syllables need those successes in a **production** game (spelling or
 *   building: `PRODUCTION_GAMES`); items with no production game yet (letters until Scrivi col
 *   dito, read syllables, sentences) count successes from any game.
 * - The Sfida (`checkReady`) uses the same rule with successes from any game (`mode: 'any'`).
 * - **Slow but right**: accurate, but her median time on it stays above `FLUENCY_SLOW_RATIO` × her
 *   median for mastered items of the same length in the same skill. Such items are never solid.
 */
import { median } from './adaptive';
import type { Progress, WordProgress } from './progress';
import type { Attempt, GameId, SkillId } from './types';

/** Separate days with an unprompted success. */
export const MASTERY_DAYS = 3;
/** One success must come at least this many days after the previous success day. */
export const MASTERY_GAP_DAYS = 2;
/** The last this-many counted answers must all be right. */
export const MASTERY_LAST_RIGHT = 3;
/** Answers kept for the accuracy share. */
export const MASTERY_RECENT = 10;
/** First-try share over the last `MASTERY_RECENT` answers. */
export const MASTERY_ACCURACY = 0.9;
/** A unit is mastered when this share of its sample (`unitSample`) is… */
export const UNIT_MASTERED_SHARE = 0.8;
/** …and the sample has at least this many items. */
export const UNIT_MIN_ITEMS = 3;
/** Words in a unit's sample: the ones she has practised most (S22b). */
export const UNIT_SAMPLE = 12;
/** Slow but right: her median time on the item above this × her peers' median. */
export const FLUENCY_SLOW_RATIO = 1.5;
/** Timed answers on the item (in one skill) before it can be called slow. */
export const FLUENCY_MIN_TIMES = 3;
/** Mastered peers (same length, same skill) needed to compare with. */
export const FLUENCY_MIN_PEERS = 3;
/** Answer times kept per item and skill. */
export const FLUENCY_RECENT = 5;

/** Games where she produces the answer (spelling or building), not recognises it. */
export const PRODUCTION_GAMES: ReadonlySet<GameId> = new Set<GameId>([
  'dettato',
  'costruisci-parola',
  'treno-sillabe',
  'scatole-suoni',
  'scrivi-dito',
]);

/**
 * Rule: production = a production game; for Il treno only its build rounds (`build:` items),
 * for Scatole dei suoni and Scrivi col dito only rounds marked `production` (level 2 and up, S25,
 * S26: tracing over the full guide is copying, not writing).
 */
export function isProduction(
  a: Pick<Attempt, 'gameId' | 'itemId'> & Pick<Partial<Attempt>, 'production'>,
): boolean {
  if (!PRODUCTION_GAMES.has(a.gameId)) return false;
  if (a.gameId === 'scatole-suoni' || a.gameId === 'scrivi-dito') return a.production === true;
  return a.gameId !== 'treno-sillabe' || a.itemId.startsWith('build:');
}

/**
 * Rule: items that have a production game need production successes: pack words (ids without a
 * `:`), built syllables (`build:`) and traced letters (`trace:`, S26). Letters (`sound:`, `see:`,
 * `hear:`, `word:`), read syllables (`read:`) and sentences (`s001`) count any game: tracing has
 * its own items and doesn't hold her letters back (parents, 2026-12-21).
 */
export function needsProduction(itemId: string): boolean {
  if (itemId.startsWith('build:') || itemId.startsWith('trace:')) return true;
  return !itemId.includes(':') && !/^s\d+$/.test(itemId);
}

/* ----------------------------------------------------------------------------------- days */

const DAY_MS = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

/**
 * Days since 1970-01-01 in `timeZone` (default: the device's, which is the family's). Days, not
 * 24-hour spans: a session at 20:00 and one at 08:00 the next morning are 2 days.
 */
export function dayNumber(ts: number, timeZone?: string): number {
  const key = timeZone ?? '';
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formatters.set(key, f);
  }
  const parts = f.formatToParts(new Date(ts));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return Math.round(Date.UTC(get('year'), get('month') - 1, get('day')) / DAY_MS);
}

/** Options for folding the log. */
export interface FoldOptions {
  /** IANA time zone for days (default: the device's). */
  timeZone?: string;
}

/* --------------------------------------------------------------------------- fold helpers */

/** The mastery fields of a new item. */
export function emptyMasteryFields(): Pick<
  WordProgress,
  | 'successDays'
  | 'lastSuccessDay'
  | 'gapSuccess'
  | 'prodDays'
  | 'lastProdDay'
  | 'gapProd'
  | 'lastResults'
  | 'msBySkill'
> {
  return {
    successDays: 0,
    lastSuccessDay: -1,
    gapSuccess: false,
    prodDays: 0,
    lastProdDay: -1,
    gapProd: false,
    lastResults: [],
    msBySkill: {},
  };
}

/**
 * Folds one counted scored answer (not a meet, not remembered, not a graced preview miss) into
 * the item's mastery fields. `w.lastResults` must already be a copy the caller may change.
 */
export function foldMastery(w: WordProgress, a: Attempt, day: number): void {
  w.lastResults.push(a.correctFirstTry);
  if (w.lastResults.length > MASTERY_RECENT) w.lastResults.shift();
  if (!a.correctFirstTry) return;
  if (day !== w.lastSuccessDay) {
    if (w.lastSuccessDay >= 0 && day - w.lastSuccessDay >= MASTERY_GAP_DAYS) w.gapSuccess = true;
    w.successDays += 1;
    w.lastSuccessDay = day;
  }
  if (isProduction(a) && day !== w.lastProdDay) {
    if (w.lastProdDay >= 0 && day - w.lastProdDay >= MASTERY_GAP_DAYS) w.gapProd = true;
    w.prodDays += 1;
    w.lastProdDay = day;
  }
}

/* ------------------------------------------------------------------------------- mastery */

/** `auto`: production when the item needs it (`needsProduction`); `any`: any game counts. */
export type MasteryMode = 'auto' | 'any';

/** Rule: several days of unprompted successes, the last answers right, ≥ 90% recently. */
export function isMasteredItem(
  w: WordProgress | undefined,
  production: boolean,
): w is WordProgress {
  if (!w) return false;
  const days = production ? w.prodDays : w.successDays;
  const gap = production ? w.gapProd : w.gapSuccess;
  const last = w.lastResults;
  if (days < MASTERY_DAYS || !gap || last.length < MASTERY_LAST_RIGHT) return false;
  if (!last.slice(-MASTERY_LAST_RIGHT).every(Boolean)) return false;
  return last.filter(Boolean).length / last.length >= MASTERY_ACCURACY;
}

/** Strict mastery of one item (see the rules at the top of this file). */
export function isMasteredStrict(
  progress: Progress,
  id: string,
  mode: MasteryMode = 'auto',
): boolean {
  return isMasteredItem(progress.words[id], mode === 'auto' && needsProduction(id));
}

/**
 * Rule (S22b, agreed with the parents 2026-12-18): a unit is judged on a sample, so a unit of 100+
 * words can still be mastered. The sample is every non-word item (its letters: `sound:m`) plus
 * the `sampleSize` words she has practised most (scored answers; ties by id). When she has
 * practised fewer, words she hasn't practised fill the sample as "not yet", so she must have met
 * `min(sampleSize, words)` of them; words beyond the sample never block the unit.
 */
export function unitSample(
  progress: Pick<Progress, 'words'>,
  ids: readonly string[],
  sampleSize = UNIT_SAMPLE,
): string[] {
  const items = [...new Set(ids)];
  const isWord = (id: string) => !id.includes(':');
  const practised = (id: string) => progress.words[id]?.appearances ?? 0;
  const words = items
    .filter(isWord)
    .sort((a, b) => practised(b) - practised(a) || (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, sampleSize);
  return [...items.filter((id) => !isWord(id)), ...words];
}

/**
 * Rule: a unit is mastered when ≥ `UNIT_MASTERED_SHARE` of its sample (`unitSample`) is (strict,
 * `auto`) and the sample has at least `minItems` items. `unitItems` maps a unit id to its item ids
 * (content's `unitItems`). Returns the mastered unit ids, in `unitItems` order.
 */
export function masteredUnits(
  progress: Progress,
  unitItems: ReadonlyMap<string, readonly string[]>,
  minItems = UNIT_MIN_ITEMS,
  sampleSize = UNIT_SAMPLE,
): string[] {
  return [...unitItems]
    .filter(([, ids]) => {
      const sample = unitSample(progress, ids, sampleSize);
      if (sample.length < minItems) return false;
      const done = sample.filter((id) => isMasteredStrict(progress, id)).length;
      return done / sample.length >= UNIT_MASTERED_SHARE - 1e-9;
    })
    .map(([unit]) => unit);
}

/* ------------------------------------------------------------------------------- fluency */

/** Letters in an item id, for "same length": the part after a `:`; sentences have none. */
export function itemLength(id: string): number | undefined {
  if (/^s\d+$/.test(id)) return undefined;
  const text = id.includes(':') ? id.slice(id.indexOf(':') + 1) : id;
  const n = [...text].filter((ch) => /\p{L}/u.test(ch)).length;
  return n > 0 ? n : undefined;
}

/** The last `FLUENCY_RECENT` times of one answer, per skill. `w.msBySkill` must be a copy. */
export function foldSkillTime(w: WordProgress, skill: SkillId, ms: number): void {
  const list = (w.msBySkill[skill] ?? []).slice();
  list.push(ms);
  if (list.length > FLUENCY_RECENT) list.shift();
  w.msBySkill[skill] = list;
}

/**
 * Rule (slow but right): an item whose last `MASTERY_LAST_RIGHT` answers are right, but whose
 * median time in some skill is above `FLUENCY_SLOW_RATIO` × the median of her mastered items of
 * the same length in that skill (at least `FLUENCY_MIN_PEERS` others, each with
 * `FLUENCY_MIN_TIMES` times). Returns the ids of such items.
 */
export function slowItems(progress: Pick<Progress, 'words'>): Record<string, true> {
  const words = progress.words;
  const timed = (w: WordProgress, s: string) => {
    const t = w.msBySkill[s as SkillId] ?? [];
    return t.length >= FLUENCY_MIN_TIMES ? median(t) : undefined;
  };
  // Peer medians per skill and length, from mastered items (any game: speed is about reading).
  const peers = new Map<string, { id: string; ms: number }[]>();
  for (const [id, w] of Object.entries(words)) {
    const len = itemLength(id);
    if (len === undefined || !isMasteredItem(w, false)) continue;
    for (const s of Object.keys(w.msBySkill)) {
      const m = timed(w, s);
      if (m === undefined) continue;
      const key = `${s}|${len}`;
      peers.set(key, [...(peers.get(key) ?? []), { id, ms: m }]);
    }
  }
  const out: Record<string, true> = {};
  for (const [id, w] of Object.entries(words)) {
    const len = itemLength(id);
    const last = w.lastResults.slice(-MASTERY_LAST_RIGHT);
    if (len === undefined || last.length < MASTERY_LAST_RIGHT || !last.every(Boolean)) continue;
    for (const s of Object.keys(w.msBySkill)) {
      const mine = timed(w, s);
      const others = (peers.get(`${s}|${len}`) ?? []).filter((p) => p.id !== id);
      if (mine === undefined || others.length < FLUENCY_MIN_PEERS) continue;
      const usual = median(others.map((p) => p.ms)) as number;
      if (mine > FLUENCY_SLOW_RATIO * usual) {
        out[id] = true;
        break;
      }
    }
  }
  return out;
}

/** Rule: right but still slow (see `slowItems`); kept in sessions, never solid. */
export function isSlowButRight(progress: Pick<Progress, 'slow'>, id: string): boolean {
  return progress.slow[id] === true;
}
