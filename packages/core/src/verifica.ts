/**
 * Her Verifica (S22g): a short dictation she does with a parent. Passing it moves her own step,
 * which decides the letters the reading games use. Rules agreed with the parents (2026-12-19);
 * every number is a starting value to tune from her log.
 *
 * - **Rounds**: `VERIFICA_LEARNED` items she has learned (her step's first, then earlier ones;
 *   repeats when she has fewer, never twice in a row) and `VERIFICA_NEXT` from her next step.
 *   It starts and ends with a learned item, and two next-step items never come in a row.
 * - **One try each**, no hints, nothing red: she types what she hears and moves on.
 * - **Pass**: ≥ `VERIFICA_PASS_SHARE` of the learned rounds right (8 of 10), with all of them
 *   answered. Next-step rounds never count against her (they are logged as `preview`).
 * - **Due** (S26d, parents 2026-12-21: "we need to know if she's learning or memorising"):
 *   `VERIFICA_EVERY_DAYS` after the last one, or `VERIFICA_MEMO_DAYS` after it when a game is
 *   being memorised (`memorising.ts`). When due, home shows only the Verifica: she does it
 *   before any game.
 * - **It steers her practice** (S26d): what she missed in her last Verifica is a hard word in
 *   every game until the next one (`verificaHard`), and the next Verifica asks it again first
 *   (up to `VERIFICA_RETEST`), then up to `VERIFICA_MEMO_ITEMS` items of the games she is
 *   memorising (does she know them away from the game?), then the usual pool (`verificaOrder`).
 * - **Her pace**: passes in the last `VERIFICA_PACE_DAYS` → steps per week, once she has passed
 *   `VERIFICA_PACE_MIN` in all.
 * - Her own step moves one step per pass, with no cap at the class (parents, 2026-12-19).
 */
import type { PackWord } from './curriculum';
import { splitSessions } from './pace';
import type { Progress } from './progress';
import { type Rng, shuffle } from './rng';
import type { Attempt } from './types';

export const VERIFICA_LEARNED = 10;
export const VERIFICA_NEXT = 2;
export const VERIFICA_PASS_SHARE = 0.8;
export const VERIFICA_EVERY_DAYS = 3;
export const VERIFICA_MEMO_DAYS = 1;
export const VERIFICA_RETEST = 4;
export const VERIFICA_MEMO_ITEMS = 4;
export const VERIFICA_PACE_DAYS = 28;
export const VERIFICA_PACE_MIN = 2;

const DAY_MS = 86_400_000;

export interface VerificaRound {
  itemId: string;
  /** An item of her next step: logged as `preview`, never counted against her. */
  next: boolean;
}

/** Rule: an item she has learned: answered at least once (a meet card alone isn't learning). */
export function learned(progress: Progress, id: string): boolean {
  const w = progress.words[id];
  return !!w && w.ok + w.ko > 0;
}

/**
 * The learned items a Verifica draws from, best first: her step's items, then earlier steps'
 * (nearest first). `stageOrder` gives a stage's order; items with no stage come last.
 */
export function verificaPool<T extends PackWord>(
  items: readonly T[],
  progress: Progress,
  stepOrder: number,
  stageOrder: (stageId: string) => number | undefined,
): T[] {
  const order = (w: T) => (w.stage === null ? undefined : stageOrder(w.stage));
  return items
    .filter((w) => learned(progress, w.id))
    .filter((w) => {
      const o = order(w);
      return o === undefined || o <= stepOrder;
    })
    .sort((a, b) => (order(b) ?? -1) - (order(a) ?? -1));
}

/**
 * Rule: the rounds of one Verifica. `learnedIds` best first (`verificaPool`), `nextIds` the
 * next step's items. Empty when she has learned nothing yet.
 */
export function buildVerifica(
  learnedIds: readonly string[],
  nextIds: readonly string[],
  rng: Rng,
): VerificaRound[] {
  const pool = [...new Set(learnedIds)];
  if (pool.length === 0) return [];
  // The best `VERIFICA_LEARNED` distinct items, then repeats in turn.
  const chosen = pool.slice(0, VERIFICA_LEARNED);
  const ids: string[] = [];
  let bag: string[] = [];
  while (ids.length < VERIFICA_LEARNED) {
    if (bag.length === 0) bag = shuffle(rng, chosen);
    const i = Math.max(
      0,
      bag.findIndex((id) => id !== ids.at(-1)),
    );
    ids.push(bag.splice(i, 1)[0] as string);
  }
  const rounds: VerificaRound[] = ids.map((itemId) => ({ itemId, next: false }));
  // Next-step items go in spread out: never first, never last, never two in a row.
  const next = shuffle(
    rng,
    [...new Set(nextIds)].filter((id) => !pool.includes(id)),
  ).slice(0, VERIFICA_NEXT);
  next.forEach((itemId, k) => {
    const at = Math.round(((k + 1) * rounds.length) / (next.length + 1));
    rounds.splice(at + k, 0, { itemId, next: true });
  });
  return rounds;
}

export interface VerificaResult {
  /** When it ended (the last answer). */
  ts: number;
  /** Learned rounds right on the (only) try, and how many there were. */
  right: number;
  total: number;
  /** Next-step rounds right, and how many there were. */
  nextRight: number;
  nextTotal: number;
  /** Learned items she got wrong, each once. */
  missed: string[];
  passed: boolean;
}

const isVerifica = (a: Attempt) => a.gameId === 'verifica';

/** Rule: the score of one Verifica's attempts. */
export function scoreVerifica(attempts: readonly Attempt[]): VerificaResult {
  const learnedOnes = attempts.filter((a) => a.role !== 'preview' && a.role !== 'meet');
  const nextOnes = attempts.filter((a) => a.role === 'preview');
  const right = learnedOnes.filter((a) => a.correctFirstTry).length;
  const total = learnedOnes.length;
  const missed = [...new Set(learnedOnes.filter((a) => !a.correctFirstTry).map((a) => a.itemId))];
  return {
    ts: attempts.reduce((t, a) => Math.max(t, a.ts), 0),
    right,
    total,
    nextRight: nextOnes.filter((a) => a.correctFirstTry).length,
    nextTotal: nextOnes.length,
    missed,
    passed: verificaPassed(right, total),
  };
}

/** Rule: all `VERIFICA_LEARNED` learned rounds answered, ≥ 80% of them right. */
export function verificaPassed(right: number, total: number): boolean {
  return total >= VERIFICA_LEARNED && right >= Math.ceil(total * VERIFICA_PASS_SHARE - 1e-9);
}

/** Her Verifiche from her attempts log, oldest first. */
export function verificaResults(attempts: readonly Attempt[]): VerificaResult[] {
  return splitSessions(attempts.filter(isVerifica)).map((s) => scoreVerifica(s.attempts));
}

/**
 * Rule: a Verifica is due `VERIFICA_EVERY_DAYS`+ days after the last, or `VERIFICA_MEMO_DAYS`+
 * days after it while a game is being memorised. With none yet, it counts from `firstTs` (her
 * first answer): her first days are for playing. With neither, it is due (S22g's suggestion).
 */
export function verificaDue(
  lastTs: number | undefined,
  now: number,
  memorising = false,
  firstTs?: number,
): boolean {
  const from = lastTs ?? firstTs;
  if (from === undefined) return true;
  const days = memorising ? VERIFICA_MEMO_DAYS : VERIFICA_EVERY_DAYS;
  return now - from >= days * DAY_MS;
}

/** Rule: the items she missed in her last Verifica: hard words until the next one. */
export function verificaHard(results: readonly VerificaResult[]): Set<string> {
  return new Set(results.at(-1)?.missed ?? []);
}

/**
 * Rule: the Verifica pool reordered: her last Verifica's misses first (up to
 * `VERIFICA_RETEST`), then items of games she is memorising (up to `VERIFICA_MEMO_ITEMS`), then
 * the rest in the given order. Only ids already in `pool` are used.
 */
export function verificaOrder(
  pool: readonly string[],
  retest: readonly string[],
  memorised: readonly string[],
): string[] {
  const inPool = new Set(pool);
  const first = [...new Set(retest)].filter((id) => inPool.has(id)).slice(0, VERIFICA_RETEST);
  const memo = [...new Set(memorised)]
    .filter((id) => inPool.has(id) && !first.includes(id))
    .slice(0, VERIFICA_MEMO_ITEMS);
  const taken = new Set([...first, ...memo]);
  return [...first, ...memo, ...pool.filter((id) => !taken.has(id))];
}

/**
 * Rule: her steps per week, from passed Verifiche in the last 4 weeks; undefined until she has
 * passed `VERIFICA_PACE_MIN` in all.
 */
export function stepsPerWeek(passes: readonly number[], now: number): number | undefined {
  if (passes.length < VERIFICA_PACE_MIN) return undefined;
  const recent = passes.filter((ts) => now - ts < VERIFICA_PACE_DAYS * DAY_MS).length;
  return recent / (VERIFICA_PACE_DAYS / 7);
}

/**
 * Rule: about how many weeks between her and school at her pace (`stepsApart` > 0 means school
 * is ahead). Undefined with no pace yet, or no steps this month (no estimate to make).
 */
export function weeksApart(stepsApart: number, perWeek: number | undefined): number | undefined {
  if (stepsApart === 0) return 0;
  if (!perWeek) return undefined;
  return Math.max(1, Math.round(Math.abs(stepsApart) / perWeek));
}
