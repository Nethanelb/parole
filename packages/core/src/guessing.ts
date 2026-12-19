/**
 * Guessing and the "how to play" demo (S22f). Rules agreed with the parents (2026-12-19); every
 * number is a starting value to tune from her log.
 *
 * - **Demo**: her first session of a game; after `DEMO_AFTER_DAYS`+ days without playing it;
 *   when she starts guessing (below); ❓ replays it any time (the app's job).
 * - **Signs of guessing** (in the rounds since the last demo): `GUESS_RETRIED` of her last
 *   `GUESS_WINDOW` rounds needed `GUESS_TRIES`+ tries, or `GUESS_EARLY_TAPS` wrong taps before
 *   the prompt finished playing. A right tap before the end isn't a sign: she may simply know it.
 * - First sign in a session: the demo plays again. If it goes on: the game ends on an easy win,
 *   another game at her level is offered, and this one **rests** for the day.
 * - A **rested** game comes back the next day one level easier, until a session that isn't weak
 *   (as the ladder's pause).
 * - Some games **open after** another game has had good sessions (Fai rima after Batti le
 *   sillabe): `opensAfterMet`.
 */
import { GOOD_ACCURACY, gameSessions, WEAK_ACCURACY } from './ladder';
import { dayNumber } from './mastery';
import { type PlayedSession, sessionAccuracy } from './pace';
import type { GameId } from './types';

export const GUESS_WINDOW = 4;
export const GUESS_RETRIED = 3;
export const GUESS_TRIES = 2;
export const GUESS_EARLY_TAPS = 2;
export const DEMO_AFTER_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** One finished round: how many tries it took, and wrong taps before the prompt had ended. */
export interface RoundTries {
  tries: number;
  early: number;
}

/** Rule: signs of guessing in `rounds` (the rounds since the last demo, oldest first). */
export function guessing(rounds: readonly RoundTries[]): boolean {
  const last = rounds.slice(-GUESS_WINDOW);
  const retried = last.filter((r) => r.tries >= GUESS_TRIES).length;
  const early = last.reduce((n, r) => n + r.early, 0);
  return retried >= GUESS_RETRIED || early >= GUESS_EARLY_TAPS;
}

export type GuessStep = 'none' | 'demo' | 'rest';

/**
 * Rule: what a sign of guessing leads to. `demos` = demos already replayed in this session for
 * guessing (the one before her first session doesn't count).
 */
export function guessStep(rounds: readonly RoundTries[], demos: number): GuessStep {
  if (!guessing(rounds)) return 'none';
  return demos === 0 ? 'demo' : 'rest';
}

/**
 * Rule: the session starts with the demo: she has never seen it, or hasn't played the game for
 * `DEMO_AFTER_DAYS`+ days (`lastPlayed` undefined: not in her recent sessions).
 */
export function needsDemo(seen: boolean, lastPlayed: number | undefined, now: number): boolean {
  if (!seen) return true;
  return lastPlayed === undefined || now - lastPlayed >= DEMO_AFTER_DAYS * DAY_MS;
}

/** When she last played `gameId` (the end of her last session of it), from her sessions. */
export function lastPlayed(sessions: readonly PlayedSession[], gameId: GameId): number | undefined {
  return sessions.filter((s) => s.gameId === gameId).at(-1)?.end;
}

/** Rule: a game rested at `restedAt` is resting for the rest of that calendar day. */
export function resting(
  restedAt: number | undefined,
  now: number,
  opts: { timeZone?: string } = {},
): boolean {
  return (
    restedAt !== undefined && dayNumber(restedAt, opts.timeZone) === dayNumber(now, opts.timeZone)
  );
}

/**
 * Rule: after its rest day, a rested game plays one level easier until a session of it (after
 * the rest) that isn't weak.
 */
export function restEasier(
  sessions: readonly PlayedSession[],
  gameId: GameId,
  restedAt: number | undefined,
): boolean {
  if (restedAt === undefined) return false;
  return !gameSessions(sessions, gameId).some(
    (s) => s.start > restedAt && (sessionAccuracy(s) ?? 0) >= WEAK_ACCURACY,
  );
}

/** A game that could be offered after a rest, with her last first-try accuracy in it. */
export interface GameOption {
  id: GameId;
  /** Undefined: no counted session of it recently. */
  accuracy?: number;
}

/**
 * Rule: the game offered when one rests: the one she did best in last time (a game at her
 * level, a likely win), games she hasn't played lately last; ties keep the given order.
 */
export function nextGame(options: readonly GameOption[]): GameId | undefined {
  const score = (o: GameOption) => o.accuracy ?? -1;
  return options.map((o, i) => ({ o, i })).sort((a, b) => score(b.o) - score(a.o) || a.i - b.i)[0]
    ?.o.id;
}

/** Her last first-try accuracy in a game (its last counted session), if any. */
export function lastAccuracy(
  sessions: readonly PlayedSession[],
  gameId: GameId,
): number | undefined {
  const last = gameSessions(sessions, gameId).at(-1);
  return last ? sessionAccuracy(last) : undefined;
}

/** A game that opens only after another has had good sessions (S22f: Fai rima). */
export interface OpensAfter {
  gameId: GameId;
  good: number;
}

/** Rule: the other game has had `good` good sessions (first try ≥ `GOOD_ACCURACY`). */
export function opensAfterMet(sessions: readonly PlayedSession[], after: OpensAfter): boolean {
  const good = gameSessions(sessions, after.gameId).filter(
    (s) => (sessionAccuracy(s) ?? 0) >= GOOD_ACCURACY,
  ).length;
  return good >= after.good;
}
