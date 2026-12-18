/**
 * Each game's own ladder (S22d): good sessions move a game up, weak ones pause it.
 * Rules agreed with the parents (2026-12-18); every number is a starting value to tune from her log.
 *
 * - Each game has its own step (`GameSteps`): passing that game's Sfida moves only that game,
 *   at most `MAX_STEPS_AHEAD` past her class (as before).
 * - A **good session** of a game: first-try accuracy ≥ `GOOD_ACCURACY` (≥ 3 scored answers);
 *   **great**: ≥ `GREAT_ACCURACY`. Check (Sfida) sessions don't count.
 * - The Sfida comes after `GOOD_SESSIONS` good sessions at the game's step (`GREAT_SESSIONS` if
 *   her last sessions there were all great), and once ≥ `SECURE_SHARE` of the step's items are
 *   **secure** (core's `isMastered`: 2 right, no recent miss). Multi-day strict mastery still
 *   decides album gold, units and the gap, but no longer holds back the Sfida.
 * - Her **bar** fills one part per good session; it stops at `BAR_WAIT` until the items are
 *   secure. On her screen it never goes backwards (`homeBars` in the app).
 * - **Pause**: her last `WEAK_SESSIONS` sessions of the game (any step) were each below
 *   `WEAK_ACCURACY`: no new items and rounds one level easier in that game, no Sfida, until a
 *   session that isn't weak.
 */
import type { CurriculumPosition, PackWord, SessionPack } from './curriculum';
import { type PlayedSession, sessionAccuracy } from './pace';
import type { Progress } from './progress';
import { playPosition } from './progression';
import { isMastered } from './session';

export const GOOD_ACCURACY = 0.8;
export const GREAT_ACCURACY = 0.95;
export const WEAK_ACCURACY = 0.6;
export const GOOD_SESSIONS = 5;
export const GREAT_SESSIONS = 4;
export const WEAK_SESSIONS = 2;
export const SECURE_SHARE = 0.8;
/** The fullest a bar gets while the step's items aren't secure yet. */
export const BAR_WAIT = 0.9;
/** A step needs at least this many items for a Sfida (as `CHECK_MIN_ITEMS`). */
export const LADDER_MIN_ITEMS = 3;

/** Each game's step (a stage id) and since when (ms): set when its Sfida is passed. */
export type GameSteps = Partial<Record<string, { stageId: string; since: number }>>;

const isCheck = (s: PlayedSession) => s.attempts.some((a) => a.role === 'check');

/** Rule: one game's counted sessions (not checks, ≥ 3 scored answers), oldest first. */
export function gameSessions(sessions: readonly PlayedSession[], gameId: string): PlayedSession[] {
  return sessions.filter(
    (s) => s.gameId === gameId && !isCheck(s) && sessionAccuracy(s) !== undefined,
  );
}

/** Rule: the last `WEAK_SESSIONS` sessions of the game were each below `WEAK_ACCURACY`. */
export function gamePaused(sessions: readonly PlayedSession[], gameId: string): boolean {
  const last = gameSessions(sessions, gameId).slice(-WEAK_SESSIONS);
  return (
    last.length === WEAK_SESSIONS && last.every((s) => (sessionAccuracy(s) ?? 1) < WEAK_ACCURACY)
  );
}

export interface Ladder {
  /** Good sessions at this step. */
  good: number;
  /** Good sessions the Sfida needs now (`GREAT_SESSIONS` on a run of great ones). */
  needed: number;
  /** Secure items of the step, and how many make it ready. */
  secure: number;
  secureNeeded: number;
  total: number;
  paused: boolean;
  /** Enough good sessions (`GOOD_SESSIONS`, or `GREAT_SESSIONS` great ones in a row). */
  sessionsOk: boolean;
  /** The Sfida may come (enough good sessions, items secure, not paused). */
  ready: boolean;
  /** Her bar, 0..1. */
  bar: number;
}

/**
 * One game's ladder at its step: `sessions` are her recent sessions (core's `splitSessions`),
 * `since` when the game's step began (sessions before it are another step's), `items` the
 * game's items at the step. Undefined when the step has too few items for a Sfida.
 */
export function gameLadder(
  sessions: readonly PlayedSession[],
  gameId: string,
  since: number,
  items: readonly PackWord[],
  progress: Progress,
): Ladder | undefined {
  if (items.length < LADDER_MIN_ITEMS) return undefined;
  const here = gameSessions(sessions, gameId).filter((s) => s.start >= since);
  const acc = here.map((s) => sessionAccuracy(s) ?? 0);
  const good = acc.filter((a) => a >= GOOD_ACCURACY).length;
  let greatRun = 0;
  for (const a of acc.slice().reverse()) {
    if (a < GREAT_ACCURACY) break;
    greatRun += 1;
  }
  // All her good sessions here were great (and in a row, up to now): 4 are enough.
  const needed = good > 0 && greatRun >= good ? GREAT_SESSIONS : GOOD_SESSIONS;
  const secure = items.filter((w) => isMastered(progress, w.id)).length;
  const secureNeeded = Math.ceil(items.length * SECURE_SHARE - 1e-9);
  const paused = gamePaused(sessions, gameId);
  const sessionsOk = good >= GOOD_SESSIONS || greatRun >= GREAT_SESSIONS;
  const itemsOk = secure >= secureNeeded;
  const fill = sessionsOk
    ? 1
    : Math.min(1, Math.max(good / GOOD_SESSIONS, greatRun / GREAT_SESSIONS));
  return {
    good,
    needed,
    secure,
    secureNeeded,
    total: items.length,
    paused,
    sessionsOk,
    ready: sessionsOk && itemsOk && !paused,
    bar: itemsOk ? fill : Math.min(BAR_WAIT, fill),
  };
}

/**
 * Rule: one game's position: the later of the class step, the old shared step (`unlocked`,
 * from before S22d) and the game's own step, at most `maxAhead` past the class.
 */
export function gamePosition(
  pack: SessionPack,
  classPos: CurriculumPosition,
  unlocked: string | undefined,
  steps: GameSteps,
  gameId: string,
  maxAhead = Number.POSITIVE_INFINITY,
): CurriculumPosition {
  const order = (id: string | undefined) =>
    pack.curriculum.find((s) => s.id === id)?.order ?? Number.NEGATIVE_INFINITY;
  const own = steps[gameId]?.stageId;
  const later = order(own) > order(unlocked) ? own : unlocked;
  return playPosition(pack, classPos, later, maxAhead);
}

/**
 * Rule: when the game's current step began: its own step's `since`, or else when the parents
 * last set the class (a class step that moved restarts the count).
 */
export function stepSince(steps: GameSteps, gameId: string, position: CurriculumPosition): number {
  const own = steps[gameId];
  return own?.stageId === position.stageId ? own.since : position.ts;
}

/**
 * Rule: the furthest any game has reached: the app-wide step, which decides which games are
 * open and what preview means for games without a step of their own.
 */
export function furthestPosition(
  pack: SessionPack,
  positions: readonly CurriculumPosition[],
  fallback: CurriculumPosition,
): CurriculumPosition {
  const order = (p: CurriculumPosition) =>
    pack.curriculum.find((s) => s.id === p.stageId)?.order ?? Number.NEGATIVE_INFINITY;
  return positions.reduce((best, p) => (order(p) > order(best) ? p : best), fallback);
}
