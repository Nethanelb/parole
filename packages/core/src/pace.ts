/**
 * Pace (S22, research rule 13): how fast new material comes, read from her recent sessions.
 * Rules agreed with the parents (2026-12-17); every number is a starting value to tune from her log.
 *
 * - A **session** is one game's attempts with less than `SESSION_GAP_MS` between them.
 * - **Slow down** when any of:
 *   - first-try accuracy below `SLOW_ACCURACY` in each of her last `SLOW_SESSIONS` sessions;
 *   - items she first met in a recent session were missed at their next session
 *     (≥ `NEW_FAIL_SHARE` of at least `NEW_FAIL_MIN` such items);
 *   - she is slower on items she has mastered: her recent times over her earlier median for the
 *     same skill, median ratio above `SLOW_TIME_RATIO`.
 * - **Speed up** when her last `FAST_SESSIONS` sessions were each ≥ `FAST_ACCURACY` and the
 *   review answers in them ≥ `FAST_REVIEW_ACCURACY` (retention holding). Slow wins over fast.
 */
import { isMasteredStrict } from './mastery';
import { type Progress, timeCounts } from './progress';
import type { Attempt, GameId, SkillId } from './types';

/** A pause this long (or a change of game) starts a new session. */
export const SESSION_GAP_MS = 10 * 60_000;
/** Sessions with fewer scored answers don't count for accuracy. */
export const SESSION_MIN_SCORED = 3;
export const SLOW_ACCURACY = 0.8;
export const SLOW_SESSIONS = 2;
/** New items introduced in the last this-many sessions are followed up. */
export const NEW_FAIL_WINDOW = 5;
export const NEW_FAIL_MIN = 2;
export const NEW_FAIL_SHARE = 0.5;
/** Recent sessions whose times are compared with her earlier ones. */
export const TIME_RECENT_SESSIONS = 2;
export const SLOW_TIME_RATIO = 1.3;
/** Times needed on each side of the comparison. */
export const TIME_MIN = 5;
export const FAST_ACCURACY = 0.95;
export const FAST_SESSIONS = 4;
export const FAST_REVIEW_ACCURACY = 0.9;
export const FAST_MIN_REVIEW = 2;

export type Pace = 'slow' | 'normal' | 'fast';
export type PaceReason = 'low-accuracy' | 'new-items-missed' | 'slower-on-known';

export interface PaceResult {
  pace: Pace;
  /** Why the pace is slow (empty otherwise). */
  reasons: PaceReason[];
}

export interface PlayedSession {
  gameId: GameId;
  start: number;
  end: number;
  /** Every attempt of the session, meets included, in time order. */
  attempts: Attempt[];
}

const scored = (a: Attempt) => a.role !== 'meet';

/** Rule: her attempts as sessions (one game, gaps under `SESSION_GAP_MS`), oldest first. */
export function splitSessions(attempts: readonly Attempt[]): PlayedSession[] {
  const out: PlayedSession[] = [];
  const sorted = attempts.slice().sort((a, b) => a.ts - b.ts);
  for (const a of sorted) {
    const last = out.at(-1);
    // A meet round belongs to the session around it, whatever game it is logged under.
    const sameGame = a.gameId === 'meet' || last?.gameId === a.gameId || last?.gameId === 'meet';
    if (last && sameGame && a.ts - last.end < SESSION_GAP_MS) {
      last.attempts.push(a);
      last.end = a.ts;
      if (last.gameId === 'meet') last.gameId = a.gameId;
    } else {
      out.push({ gameId: a.gameId, start: a.ts, end: a.ts, attempts: [a] });
    }
  }
  return out;
}

/** First-try accuracy of a session's scored answers; undefined below `SESSION_MIN_SCORED`. */
export function sessionAccuracy(s: PlayedSession): number | undefined {
  const answers = s.attempts.filter(scored);
  if (answers.length < SESSION_MIN_SCORED) return undefined;
  return answers.filter((a) => a.correctFirstTry).length / answers.length;
}

/** The last `n` sessions that have an accuracy, oldest first. */
function lastCounted(sessions: readonly PlayedSession[], n: number): PlayedSession[] {
  return sessions.filter((s) => sessionAccuracy(s) !== undefined).slice(-n);
}

/** Rule: accuracy below `SLOW_ACCURACY` in each of her last `SLOW_SESSIONS` sessions. */
export function lowAccuracy(sessions: readonly PlayedSession[]): boolean {
  const last = lastCounted(sessions, SLOW_SESSIONS);
  return (
    last.length === SLOW_SESSIONS && last.every((s) => (sessionAccuracy(s) ?? 1) < SLOW_ACCURACY)
  );
}

/**
 * Rule: of the items she first met in her last `NEW_FAIL_WINDOW` sessions, those that came back
 * in a later session were missed there (first scored answer) at least `NEW_FAIL_SHARE` of the
 * time, over at least `NEW_FAIL_MIN` items.
 */
export function newItemsMissed(sessions: readonly PlayedSession[], progress: Progress): boolean {
  const recent = sessions.slice(-NEW_FAIL_WINDOW);
  let seen = 0;
  let missed = 0;
  recent.forEach((s, i) => {
    const fresh = new Set(
      s.attempts
        .filter((a) => {
          const first = progress.words[a.itemId]?.firstSeenTs;
          return first !== undefined && first >= s.start && first <= s.end;
        })
        .map((a) => a.itemId),
    );
    for (const id of fresh) {
      for (const later of recent.slice(i + 1)) {
        const next = later.attempts.find((a) => a.itemId === id && scored(a));
        if (!next) continue;
        seen += 1;
        if (!next.correctFirstTry) missed += 1;
        break;
      }
    }
  });
  return seen >= NEW_FAIL_MIN && missed / seen >= NEW_FAIL_SHARE;
}

function median(xs: readonly number[]): number {
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
}

/**
 * Rule: on items she has mastered (strict, any game), right first-try answers in her last
 * `TIME_RECENT_SESSIONS` sessions, each divided by her earlier median for the same skill
 * (≥ `TIME_MIN` earlier times): the median ratio is above `SLOW_TIME_RATIO` (≥ `TIME_MIN` ratios).
 */
export function slowerOnKnown(sessions: readonly PlayedSession[], progress: Progress): boolean {
  const cut = sessions.length - TIME_RECENT_SESSIONS;
  if (cut < 1) return false;
  const known = (a: Attempt) =>
    scored(a) && a.correctFirstTry && timeCounts(a) && isMasteredStrict(progress, a.itemId, 'any');
  const earlier = new Map<SkillId, number[]>();
  for (const s of sessions.slice(0, cut)) {
    for (const a of s.attempts.filter(known)) {
      earlier.set(a.skill, [...(earlier.get(a.skill) ?? []), a.responseMs]);
    }
  }
  const ratios: number[] = [];
  for (const s of sessions.slice(cut)) {
    for (const a of s.attempts.filter(known)) {
      const before = earlier.get(a.skill) ?? [];
      if (before.length >= TIME_MIN) ratios.push(a.responseMs / median(before));
    }
  }
  return ratios.length >= TIME_MIN && median(ratios) > SLOW_TIME_RATIO;
}

/** Rule: her last `FAST_SESSIONS` sessions all ≥ `FAST_ACCURACY`, review in them ≥ 90%. */
export function steadyAndSure(sessions: readonly PlayedSession[]): boolean {
  const last = lastCounted(sessions, FAST_SESSIONS);
  if (last.length < FAST_SESSIONS) return false;
  if (!last.every((s) => (sessionAccuracy(s) ?? 0) >= FAST_ACCURACY)) return false;
  const review = last.flatMap((s) => s.attempts.filter((a) => a.role === 'review'));
  if (review.length < FAST_MIN_REVIEW) return false;
  return review.filter((a) => a.correctFirstTry).length / review.length >= FAST_REVIEW_ACCURACY;
}

/** Her pace from her recent attempts (a few weeks are plenty) and her progress. */
export function sessionPace(attempts: readonly Attempt[], progress: Progress): PaceResult {
  // S22g: a Verifica has no hints and one try: it doesn't say how her practice is going.
  const sessions = splitSessions(attempts.filter((a) => a.gameId !== 'verifica'));
  const reasons: PaceReason[] = [];
  if (lowAccuracy(sessions)) reasons.push('low-accuracy');
  if (newItemsMissed(sessions, progress)) reasons.push('new-items-missed');
  if (slowerOnKnown(sessions, progress)) reasons.push('slower-on-known');
  if (reasons.length > 0) return { pace: 'slow', reasons };
  return { pace: steadyAndSure(sessions) ? 'fast' : 'normal', reasons };
}
