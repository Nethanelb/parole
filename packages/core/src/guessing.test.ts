import { describe, expect, it } from 'vitest';
import {
  DEMO_AFTER_DAYS,
  guessing,
  guessStep,
  lastAccuracy,
  lastPlayed,
  needsDemo,
  nextGame,
  opensAfterMet,
  restEasier,
  resting,
} from './guessing';
import { splitSessions } from './pace';
import type { Attempt } from './types';

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 19, 9);
const ok = { tries: 1, early: 0 };
const retried = { tries: 2, early: 0 };

let n = 0;
/** One session of `game` at `start`: `right` of 5 rounds right on the first try. */
function session(start: number, right: number, game: Attempt['gameId'] = 'batti-sillabe') {
  n += 1;
  return Array.from(
    { length: 5 },
    (_, i): Attempt => ({
      id: `g${n}-${i}`,
      deviceId: 'd1',
      childId: 'c1',
      ts: start + i * 20_000,
      gameId: game,
      skill: 'syllable-count',
      itemId: `w${i}`,
      role: 'current',
      correctFirstTry: i < right,
      responseMs: 1500,
      packVersion: 2,
    }),
  );
}

describe('guessing (S22f)', () => {
  it('rule: 3 of her last 4 rounds needed 2+ tries', () => {
    expect(guessing([retried, retried])).toBe(false);
    expect(guessing([retried, ok, retried])).toBe(false);
    expect(guessing([retried, ok, retried, retried])).toBe(true);
    // Only the last 4 rounds count.
    expect(guessing([retried, retried, retried, ok, ok, ok, retried])).toBe(false);
  });

  it('rule: 2 wrong taps before the prompt finished', () => {
    expect(guessing([{ tries: 2, early: 1 }])).toBe(false);
    expect(guessing([{ tries: 2, early: 1 }, ok, { tries: 2, early: 1 }])).toBe(true);
    expect(guessing([{ tries: 3, early: 2 }])).toBe(true);
    // Early taps older than the last 4 rounds are forgotten.
    expect(guessing([{ tries: 2, early: 1 }, ok, ok, ok, { tries: 2, early: 1 }])).toBe(false);
  });

  it('rule: the first sign replays the demo, the next one rests the game', () => {
    const signs = [retried, retried, retried];
    expect(guessStep([ok, ok], 0)).toBe('none');
    expect(guessStep(signs, 0)).toBe('demo');
    expect(guessStep(signs, 1)).toBe('rest');
  });
});

describe('the demo (S22f)', () => {
  it('rule: plays the first time, and after 7+ days without the game', () => {
    expect(needsDemo(false, T0, T0)).toBe(true);
    expect(needsDemo(true, T0 - DAY, T0)).toBe(false);
    expect(needsDemo(true, T0 - (DEMO_AFTER_DAYS - 1) * DAY, T0)).toBe(false);
    expect(needsDemo(true, T0 - DEMO_AFTER_DAYS * DAY, T0)).toBe(true);
    expect(needsDemo(true, undefined, T0)).toBe(true);
  });

  it('knows when she last played a game', () => {
    const sessions = splitSessions([
      ...session(T0 - 3 * DAY, 5),
      ...session(T0 - DAY, 5, 'fai-rima'),
    ]);
    expect(lastPlayed(sessions, 'batti-sillabe')).toBe(T0 - 3 * DAY + 80_000);
    expect(lastPlayed(sessions, 'dettato')).toBeUndefined();
  });
});

describe('rest (S22f)', () => {
  const tz = { timeZone: 'Europe/Rome' };

  it('rule: a game rests for the rest of the day', () => {
    expect(resting(undefined, T0, tz)).toBe(false);
    expect(resting(T0, T0 + 3 * 60 * 60 * 1000, tz)).toBe(true);
    expect(resting(T0, T0 + DAY, tz)).toBe(false);
  });

  it('rule: comes back one level easier until a session that is not weak', () => {
    const before = session(T0 - DAY, 5, 'fai-rima');
    expect(restEasier(splitSessions(before), 'fai-rima', undefined)).toBe(false);
    expect(restEasier(splitSessions(before), 'fai-rima', T0)).toBe(true);
    const weak = session(T0 + DAY, 2, 'fai-rima');
    expect(restEasier(splitSessions([...before, ...weak]), 'fai-rima', T0)).toBe(true);
    const fine = session(T0 + 2 * DAY, 4, 'fai-rima');
    expect(restEasier(splitSessions([...before, ...weak, ...fine]), 'fai-rima', T0)).toBe(false);
  });

  it('rule: offers the game she did best in last, unplayed games last', () => {
    expect(nextGame([])).toBeUndefined();
    expect(
      nextGame([
        { id: 'dettato' },
        { id: 'quale-parola', accuracy: 0.6 },
        { id: 'bdpq', accuracy: 1 },
      ]),
    ).toBe('bdpq');
    expect(nextGame([{ id: 'dettato' }, { id: 'bdpq' }])).toBe('dettato');
    const sessions = splitSessions([...session(T0, 2), ...session(T0 + DAY, 4)]);
    expect(lastAccuracy(sessions, 'batti-sillabe')).toBeCloseTo(0.8);
    expect(lastAccuracy(sessions, 'fai-rima')).toBeUndefined();
  });
});

describe('opensAfter (S22f)', () => {
  it('rule: Fai rima opens after good sessions of Batti le sillabe', () => {
    const after = { gameId: 'batti-sillabe' as const, good: 3 };
    const two = [...session(T0, 5), ...session(T0 + DAY, 4), ...session(T0 + 2 * DAY, 2)];
    expect(opensAfterMet(splitSessions(two), after)).toBe(false);
    const three = [...two, ...session(T0 + 3 * DAY, 4)];
    expect(opensAfterMet(splitSessions(three), after)).toBe(true);
  });
});
