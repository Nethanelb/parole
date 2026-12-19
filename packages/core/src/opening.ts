/**
 * Games open one at a time, and a Sfida makes one game harder (S22g). Rules agreed with the
 * parents (2026-12-19); numbers are starting values.
 *
 * - **One order** for every game, easy to hard (the app's `OPENING_ORDER`). The next game opens
 *   once the newest open game has had `OPEN_AFTER_GOOD` good sessions (first try ≥ 80%); it
 *   starts with its demo. A game with nothing she can do yet (`ready` false: its letters are
 *   past her step) is skipped and opens later, as soon as it is the first ready one.
 * - **Her phone when this came in**: games with at least one good session stay open
 *   (`initialOpen`); the others come back one at a time.
 * - **Sfida**: passing a game's Sfida moves that game up one level (1 → 2 → 3), at her letters;
 *   at `MAX_GAME_LEVEL` there is no more Sfida. Rounds of the game play at least at its level
 *   (core's `roundLevel` `floor`), except meet and preview rounds (confidence first).
 */
import { GOOD_ACCURACY, gameSessions } from './ladder';
import { type PlayedSession, sessionAccuracy } from './pace';
import type { Level } from './progression';

export const OPEN_AFTER_GOOD = 2;
export const MAX_GAME_LEVEL: Level = 3;

/** Good sessions of one game in her log (first try ≥ `GOOD_ACCURACY`, checks left out). */
export function goodSessions(sessions: readonly PlayedSession[], gameId: string): number {
  return gameSessions(sessions, gameId).filter((s) => (sessionAccuracy(s) ?? 0) >= GOOD_ACCURACY)
    .length;
}

/**
 * Rule: the game to open now, if any. `opened` lists the open games in the order they opened
 * (the last is the newest); `ready` says whether a game has something she can do at her step.
 */
export function gameToOpen(
  order: readonly string[],
  opened: readonly string[],
  sessions: readonly PlayedSession[],
  ready: (gameId: string) => boolean,
): string | undefined {
  const newest = opened.at(-1);
  if (newest !== undefined && goodSessions(sessions, newest) < OPEN_AFTER_GOOD) return undefined;
  return order.find((id) => !opened.includes(id) && ready(id));
}

/** Rule: the games that stay open when one-at-a-time comes in: those with a good session. */
export function initialOpen(
  order: readonly string[],
  sessions: readonly PlayedSession[],
): string[] {
  return order.filter((id) => goodSessions(sessions, id) > 0);
}

/** Each game's level from passed Sfide, and since when (ms): only later sessions count. */
export type GameLevels = Partial<Record<string, { level: Level; since: number }>>;

/** Rule: the level after a passed Sfida (one up, at most `MAX_GAME_LEVEL`). */
export function levelAfterSfida(level: Level): Level {
  return Math.min(MAX_GAME_LEVEL, level + 1) as Level;
}

/**
 * Rule: one game's level: its stored level, else 2 if it moved a step by a Sfida before S22g
 * (`legacyStep`), else 1.
 */
export function gameLevel(levels: GameLevels, gameId: string, legacyStep = false): Level {
  return levels[gameId]?.level ?? (legacyStep ? 2 : 1);
}
