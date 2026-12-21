import { type Attempt, splitSessions } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { findGame, GAMES } from '../games/registry';
import { lockedGames, offerGame, openNow } from './availability';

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

describe('availability (S22f, S22g)', () => {
  const all = () => true;

  it('the first time, games she does well stay open and the next one in order opens', () => {
    const log = splitSessions([
      ...session(0, 5, 'dettato'),
      // Treno went badly: it closes and comes back in its turn.
      ...session(1, 1, 'treno-sillabe'),
    ]);
    // Dettato has 1 good session: Il suono della lettera doesn't open yet.
    expect(openNow(undefined, log, all)).toEqual(['dettato']);
    const two = splitSessions([...session(0, 5, 'dettato'), ...session(1, 4, 'dettato')]);
    expect(openNow(undefined, two, all)).toEqual(['dettato', 'suono-lettera']);
  });

  it('a fresh phone opens Il suono della lettera first, then one game at a time', () => {
    expect(openNow(undefined, [], all)).toEqual(['suono-lettera']);
    expect(openNow(['suono-lettera'], [], all)).toEqual(['suono-lettera']);
    const two = splitSessions([
      ...session(0, 5, 'suono-lettera'),
      ...session(1, 4, 'suono-lettera'),
    ]);
    // S26: Scrivi col dito comes next, then La prima vocale.
    expect(openNow(['suono-lettera'], two, all)).toEqual(['suono-lettera', 'scrivi-dito']);
    // Reading games wait for her letters: skipped until ready.
    const listening = (id: string) => findGame(id)?.byEar === true;
    expect(openNow(['suono-lettera'], two, listening)).toEqual(['suono-lettera', 'prima-vocale']);
  });

  it('locks every game of the order that is not open, never the demo game', () => {
    const locked = lockedGames(GAMES, ['suono-lettera']);
    expect(locked.has('suono-lettera')).toBe(false);
    expect(locked.has('dettato')).toBe(true);
    expect(locked.has('demo')).toBe(false);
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
