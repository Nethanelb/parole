/**
 * Which games she can open now. S22f: a game resting after guessing is closed for the day.
 * S22g: games open one at a time, in `OPENING_ORDER` (core's `gameToOpen`): the next one once
 * the newest has had 2 good sessions, and only when she has what it needs (`ready`). Open games
 * are remembered in order (setting `openGames`) and stay open. A game that opens shows its demo.
 */
import {
  type GameOption,
  gamePaused,
  gameToOpen,
  initialOpen,
  lastAccuracy,
  nextGame,
  type PlayedSession,
  resting,
} from '@parole/core';
import { settingsRepo } from '../data';
import { OPENING_ORDER } from '../games/registry';
import type { AnyGame } from '../games/types';

export interface Availability {
  /** When each game was last rested (ms). */
  rested: Partial<Record<string, number>>;
  /** Games resting today. */
  resting: ReadonlySet<string>;
  /** Games not open yet (one at a time). */
  locked: ReadonlySet<string>;
  /** Open games, in the order they opened (the last is the newest). */
  opened: readonly string[];
}

/** Test mode: rests live in memory only (nothing about her is stored). */
const tryRested: Partial<Record<string, number>> = {};

/** Games in the opening order that aren't open yet (the demo game is never locked). */
export function lockedGames(games: readonly AnyGame[], opened: readonly string[]): Set<string> {
  return new Set(
    games.filter((g) => OPENING_ORDER.includes(g.id) && !opened.includes(g.id)).map((g) => g.id),
  );
}

/**
 * The open games after this look: the stored list (or, the first time, the games she already
 * does well, core's `initialOpen`), plus the next game if it may open now. Pure.
 */
export function openNow(
  stored: readonly string[] | undefined,
  sessions: readonly PlayedSession[],
  ready: (gameId: string) => boolean,
): string[] {
  const opened = stored ? stored.slice() : initialOpen(OPENING_ORDER, sessions);
  const next = gameToOpen(OPENING_ORDER, opened, sessions, ready);
  return next ? [...opened, next] : opened;
}

export async function loadAvailability(
  games: readonly AnyGame[],
  sessions: readonly PlayedSession[],
  {
    now = Date.now(),
    testMode = false,
    ready,
  }: { now?: number; testMode?: boolean; ready: (gameId: string) => boolean },
): Promise<Availability> {
  const [stored, storedOpen] = await Promise.all([
    settingsRepo.get('rested'),
    settingsRepo.get('openGames'),
  ]);
  const rested = testMode ? tryRested : stored;
  const opened = openNow(storedOpen, sessions, ready);
  // Remember games that just opened (never in test mode); a newly opened game shows its demo.
  if (!testMode && opened.length !== (storedOpen?.length ?? -1)) {
    const fresh = opened.filter((id) => !storedOpen?.includes(id));
    const seen = await settingsRepo.get('howToSeen');
    await settingsRepo.set('openGames', opened);
    if (storedOpen)
      await settingsRepo.set(
        'howToSeen',
        seen.filter((id) => !fresh.includes(id)),
      );
  }
  return {
    rested,
    resting: new Set(
      Object.entries(rested)
        .filter(([, ts]) => resting(ts, now))
        .map(([id]) => id),
    ),
    // Parents trying the games in test mode see every game.
    locked: testMode ? new Set() : lockedGames(games, opened),
    opened,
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
