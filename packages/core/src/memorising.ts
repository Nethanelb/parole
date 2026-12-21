/**
 * Learning or memorising? (S26d). She likes to memorise a few answers and stick with them, and
 * a game that keeps showing the same handful of items rewards that: high scores, no learning
 * (parents, 2026-12-21). Rules agreed with the parents (2026-12-21); every number is a
 * starting value to tune from her log.
 *
 * - **Memorised game**: over the game's last `MEMO_SESSIONS` counted sessions (within
 *   `MEMO_WINDOW_DAYS`), ≥ `MEMO_ACCURACY` right first try while each item came back
 *   ≥ `MEMO_REPEATS` times on average. High scores on a big, changing pool are learning; on a
 *   small repeated one they prove nothing.
 * - **Right in games, missed in the test**: an item she got right first try in games at least
 *   `GAME_RIGHT_MIN` times but missed in her last Verifica. The parents see these.
 * - **Variety**: the items of a game's last `VARIETY_SESSIONS` sessions are drawn
 *   `VARIETY_FACTOR` times as often in its next session, so the pool rotates.
 * - **Her turn for every game**: her first session of each day is the open game she has played
 *   least in the last `TURN_WINDOW_DAYS` days (one she has avoided comes first).
 */
import { gameSessions } from './ladder';
import { dayNumber } from './mastery';
import type { PlayedSession } from './pace';
import type { Attempt, GameId } from './types';
import type { VerificaResult } from './verifica';

export const MEMO_SESSIONS = 4;
export const MEMO_WINDOW_DAYS = 14;
export const MEMO_ACCURACY = 0.9;
export const MEMO_REPEATS = 2;
export const GAME_RIGHT_MIN = 2;
export const VARIETY_SESSIONS = 2;
export const VARIETY_FACTOR = 0.2;
export const TURN_WINDOW_DAYS = 7;

const DAY_MS = 86_400_000;

const scored = (a: Attempt) => a.role !== 'meet';

export interface MemorisedGame {
  gameId: GameId;
  /** Scored answers in the sessions looked at, the distinct items, the first-try share. */
  answers: number;
  items: number;
  accuracy: number;
}

/** Rule: is this game being memorised? Undefined until it has `MEMO_SESSIONS` recent sessions. */
export function memorisedGame(
  sessions: readonly PlayedSession[],
  gameId: GameId,
  now: number,
): MemorisedGame | undefined {
  const recent = gameSessions(sessions, gameId)
    .filter((s) => now - s.end < MEMO_WINDOW_DAYS * DAY_MS)
    .slice(-MEMO_SESSIONS);
  if (recent.length < MEMO_SESSIONS) return undefined;
  const answers = recent.flatMap((s) => s.attempts.filter(scored));
  const items = new Set(answers.map((a) => a.itemId)).size;
  const accuracy = answers.filter((a) => a.correctFirstTry).length / answers.length;
  if (accuracy < MEMO_ACCURACY || answers.length / items < MEMO_REPEATS) return undefined;
  return { gameId, answers: answers.length, items, accuracy };
}

/** Rule: the games being memorised, in the given order. The Verifica is never one. */
export function memorisedGames(
  sessions: readonly PlayedSession[],
  gameIds: readonly GameId[],
  now: number,
): MemorisedGame[] {
  return gameIds
    .filter((id) => id !== 'verifica')
    .flatMap((id) => memorisedGame(sessions, id, now) ?? []);
}

/**
 * Rule: items she got right first try in games `GAME_RIGHT_MIN`+ times but missed in her last
 * Verifica (`last.missed`): she knew them in a game, not in the test.
 */
export function rightInGamesMissedInTest(
  attempts: readonly Attempt[],
  last: VerificaResult | undefined,
): string[] {
  if (!last) return [];
  const right = new Map<string, number>();
  for (const a of attempts) {
    if (a.gameId === 'verifica' || !scored(a) || !a.correctFirstTry || a.ts > last.ts) continue;
    right.set(a.itemId, (right.get(a.itemId) ?? 0) + 1);
  }
  return last.missed.filter((id) => (right.get(id) ?? 0) >= GAME_RIGHT_MIN);
}

/** Rule: the items of this game's last `VARIETY_SESSIONS` sessions (drawn less next time). */
export function recentItems(sessions: readonly PlayedSession[], gameId: GameId): Set<string> {
  const last = sessions.filter((s) => s.gameId === gameId).slice(-VARIETY_SESSIONS);
  return new Set(last.flatMap((s) => s.attempts.map((a) => a.itemId)));
}

/** Rule: `VARIETY_FACTOR` for an item played in the game's last sessions, else 1. */
export function varietyFactor(recent: ReadonlySet<string> | undefined, id: string): number {
  return recent?.has(id) ? VARIETY_FACTOR : 1;
}

/** Sessions of each game in the last `TURN_WINDOW_DAYS` days (games with none count 0). */
export function sessionsPerGame(
  sessions: readonly PlayedSession[],
  gameIds: readonly GameId[],
  now: number,
): Map<GameId, number> {
  const counts = new Map<GameId, number>(gameIds.map((id) => [id, 0]));
  for (const s of sessions) {
    if (!counts.has(s.gameId) || now - s.end >= TURN_WINDOW_DAYS * DAY_MS) continue;
    counts.set(s.gameId, (counts.get(s.gameId) ?? 0) + 1);
  }
  return counts;
}

/**
 * Rule: the game whose turn it is: before her first session of the day (`sessions` holds none
 * of today's, Verifica aside), the open game she played least in the last `TURN_WINDOW_DAYS`
 * days; ties go to the one played longest ago, then the given order. Undefined once she has
 * played today, or with fewer than 2 open games (nothing to choose between).
 */
export function gameTurn(
  sessions: readonly PlayedSession[],
  openIds: readonly GameId[],
  now: number,
  timeZone?: string,
): GameId | undefined {
  if (openIds.length < 2) return undefined;
  const today = dayNumber(now, timeZone);
  if (sessions.some((s) => s.gameId !== 'verifica' && dayNumber(s.end, timeZone) === today))
    return undefined;
  const counts = sessionsPerGame(sessions, openIds, now);
  const lastEnd = (id: GameId) =>
    sessions.filter((s) => s.gameId === id).reduce((t, s) => Math.max(t, s.end), 0);
  return openIds
    .map((id, i) => ({ id, i, n: counts.get(id) ?? 0, last: lastEnd(id) }))
    .sort((a, b) => a.n - b.n || a.last - b.last || a.i - b.i)[0]?.id;
}
