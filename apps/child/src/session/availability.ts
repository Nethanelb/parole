/**
 * Which games she can open now (S22f): a game resting after guessing is closed for the day, and
 * a game that opens after another (`opensAfter`) waits for that game's good sessions. Once
 * open, a game stays open (setting `gamesOpened`), even when those sessions age out of her log
 * window.
 */
import {
  type GameOption,
  gamePaused,
  lastAccuracy,
  nextGame,
  opensAfterMet,
  type PlayedSession,
  resting,
} from '@parole/core';
import { settingsRepo } from '../data';
import type { AnyGame } from '../games/types';

export interface Availability {
  /** When each game was last rested (ms). */
  rested: Partial<Record<string, number>>;
  /** Games resting today. */
  resting: ReadonlySet<string>;
  /** Games that wait for another game's good sessions. */
  locked: ReadonlySet<string>;
}

/** Test mode: rests live in memory only (nothing about her is stored). */
const tryRested: Partial<Record<string, number>> = {};

export function lockedGames(
  games: readonly AnyGame[],
  sessions: readonly PlayedSession[],
  opened: readonly string[],
): Set<string> {
  return new Set(
    games
      .filter(
        (g) => g.opensAfter && !opened.includes(g.id) && !opensAfterMet(sessions, g.opensAfter),
      )
      .map((g) => g.id),
  );
}

export async function loadAvailability(
  games: readonly AnyGame[],
  sessions: readonly PlayedSession[],
  { now = Date.now(), testMode = false }: { now?: number; testMode?: boolean } = {},
): Promise<Availability> {
  const [stored, opened] = await Promise.all([
    settingsRepo.get('rested'),
    settingsRepo.get('gamesOpened'),
  ]);
  const rested = testMode ? tryRested : stored;
  const locked = lockedGames(games, sessions, opened);
  // Remember games that just opened (never in test mode).
  const nowOpen = games.filter((g) => g.opensAfter && !locked.has(g.id) && !opened.includes(g.id));
  if (!testMode && nowOpen.length > 0) {
    await settingsRepo.set('gamesOpened', [...opened, ...nowOpen.map((g) => g.id)]);
  }
  return {
    rested,
    resting: new Set(
      Object.entries(rested)
        .filter(([, ts]) => resting(ts, now))
        .map(([id]) => id),
    ),
    // Parents trying the games in test mode see every game.
    locked: testMode ? new Set() : locked,
  };
}

/** Saves that `gameId` rests from now (test mode: in memory only). */
export async function restGame(gameId: string, testMode: boolean, now = Date.now()) {
  if (testMode) {
    tryRested[gameId] = now;
    return;
  }
  const rested = await settingsRepo.get('rested');
  await settingsRepo.set('rested', { ...rested, [gameId]: now });
}

/**
 * The game offered when `current` rests (core's `nextGame`): one she can open now, not resting,
 * not paused, where she did best last time.
 */
export function offerGame(
  current: string,
  open: readonly AnyGame[],
  avail: Pick<Availability, 'resting' | 'locked'>,
  sessions: readonly PlayedSession[],
): AnyGame | undefined {
  const options: GameOption[] = open
    .filter(
      (g) =>
        g.id !== current &&
        g.id !== 'demo' &&
        !avail.resting.has(g.id) &&
        !avail.locked.has(g.id) &&
        !gamePaused(sessions, g.id),
    )
    .map((g) => ({ id: g.id, accuracy: lastAccuracy(sessions, g.id) }));
  const id = nextGame(options);
  return open.find((g) => g.id === id);
}
