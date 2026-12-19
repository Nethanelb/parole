import { type Attempt, splitSessions } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { findGame, GAMES } from '../games/registry';
import { lockedGames, offerGame } from './availability';

const T0 = Date.UTC(2026, 11, 19, 9);
let n = 0;
/** One session of `game`: `right` of 5 right on the first try. */
function session(day: number, right: number, game: Attempt['gameId']): Attempt[] {
  n += 1;
  return Array.from({ length: 5 }, (_, i) => ({
    id: `a${n}-${i}`,
    deviceId: 'd',
    childId: 'c',
    ts: T0 + day * 86_400_000 + i * 20_000,
    gameId: game,
    skill: 'syllable-count',
    itemId: `w${i}`,
    role: 'current',
    correctFirstTry: i < right,
    responseMs: 1500,
    packVersion: 1,
  }));
}

describe('availability (S22f)', () => {
  it('Fai rima waits for 3 good sessions of Batti le sillabe, then stays open', () => {
    const two = splitSessions([
      ...session(0, 5, 'batti-sillabe'),
      ...session(1, 4, 'batti-sillabe'),
    ]);
    expect(lockedGames(GAMES, two, []).has('fai-rima')).toBe(true);
    expect(lockedGames(GAMES, two, ['fai-rima']).has('fai-rima')).toBe(false);
    const three = splitSessions([
      ...session(0, 5, 'batti-sillabe'),
      ...session(1, 4, 'batti-sillabe'),
      ...session(2, 4, 'batti-sillabe'),
    ]);
    expect(lockedGames(GAMES, three, []).has('fai-rima')).toBe(false);
  });

  it('offers the open game she did best in, never a resting, locked or paused one', () => {
    const open = ['quale-parola', 'batti-sillabe', 'dettato', 'fai-rima']
      .map((id) => findGame(id))
      .filter((g) => g !== undefined);
    const sessions = splitSessions([
      ...session(0, 3, 'quale-parola'),
      ...session(1, 5, 'batti-sillabe'),
      ...session(2, 1, 'dettato'),
      ...session(3, 1, 'dettato'),
    ]);
    const none = { resting: new Set<string>(), locked: new Set<string>() };
    expect(offerGame('fai-rima', open, none, sessions)?.id).toBe('batti-sillabe');
    const batti = { resting: new Set(['batti-sillabe']), locked: new Set<string>() };
    expect(offerGame('fai-rima', open, batti, sessions)?.id).toBe('quale-parola');
    // Dettato is paused (2 weak sessions); Fai rima is the game that rests.
    const onlyDettato = open.filter((g) => g.id === 'dettato' || g.id === 'fai-rima');
    expect(offerGame('fai-rima', onlyDettato, none, sessions)).toBeUndefined();
  });
});
