import { describe, expect, it } from 'vitest';
import {
  gameTurn,
  MEMO_SESSIONS,
  memorisedGame,
  memorisedGames,
  recentItems,
  rightInGamesMissedInTest,
  sessionsPerGame,
  VARIETY_FACTOR,
  varietyFactor,
} from './memorising';
import { type PlayedSession, splitSessions } from './pace';
import type { Attempt, GameId } from './types';
import {
  scoreVerifica,
  VERIFICA_MEMO_ITEMS,
  VERIFICA_RETEST,
  verificaHard,
  verificaOrder,
  verificaResults,
} from './verifica';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 11, 21, 9);
let n = 0;

function attempt(over: Partial<Attempt>): Attempt {
  n += 1;
  return {
    id: `a${n}`,
    deviceId: 'd1',
    childId: 'c1',
    ts: T0,
    gameId: 'fai-rima',
    skill: 'rhyme',
    itemId: 'w',
    role: 'current',
    correctFirstTry: true,
    responseMs: 2000,
    packVersion: 2,
    ...over,
  };
}

/** A session of `game` at `start`, one answer per item, `wrong` of them missed. */
function session(
  game: GameId,
  start: number,
  items: readonly string[],
  wrong: readonly string[] = [],
): Attempt[] {
  return items.map((itemId, i) =>
    attempt({
      gameId: game,
      ts: start + i * 5000,
      itemId,
      correctFirstTry: !wrong.includes(itemId),
    }),
  );
}

const SIX = ['mela', 'vela', 'naso', 'vaso', 'luna', 'duna'];

describe('memorised games (S26d)', () => {
  it('rule: the same few items right every time is memorising', () => {
    // 4 sessions, the same 6 items: 24 answers, 4 per item, all right.
    const log = Array.from({ length: MEMO_SESSIONS }, (_, k) =>
      session('fai-rima', T0 + k * HOUR, SIX),
    ).flat();
    const m = memorisedGame(splitSessions(log), 'fai-rima', T0 + DAY);
    expect(m).toEqual({ gameId: 'fai-rima', answers: 24, items: 6, accuracy: 1 });
  });

  it('rule: right every time on a pool that keeps changing is learning, not memorising', () => {
    const log = Array.from({ length: MEMO_SESSIONS }, (_, k) =>
      session(
        'fai-rima',
        T0 + k * HOUR,
        SIX.map((w) => `${w}${k}`),
      ),
    ).flat();
    expect(memorisedGame(splitSessions(log), 'fai-rima', T0 + DAY)).toBeUndefined();
  });

  it('rule: mistakes mean it is not memorised yet (below 90% right)', () => {
    const log = Array.from({ length: MEMO_SESSIONS }, (_, k) =>
      session('fai-rima', T0 + k * HOUR, SIX, k < 3 ? ['mela'] : []),
    ).flat();
    // 21 of 24 right: 87.5%.
    expect(memorisedGame(splitSessions(log), 'fai-rima', T0 + DAY)).toBeUndefined();
  });

  it('rule: needs 4 sessions within 2 weeks', () => {
    const three = Array.from({ length: 3 }, (_, k) =>
      session('fai-rima', T0 + k * HOUR, SIX),
    ).flat();
    expect(memorisedGame(splitSessions(three), 'fai-rima', T0 + DAY)).toBeUndefined();
    const old = [...three, ...session('fai-rima', T0 + 4 * HOUR, SIX)];
    expect(memorisedGame(splitSessions(old), 'fai-rima', T0 + 15 * DAY)).toBeUndefined();
  });

  it('rule: lists only the memorised games, never the Verifica', () => {
    const log = Array.from({ length: MEMO_SESSIONS }, (_, k) => [
      ...session('fai-rima', T0 + k * 2 * HOUR, SIX),
      ...session('verifica', T0 + k * 2 * HOUR + HOUR, SIX),
    ]).flat();
    const ids = memorisedGames(splitSessions(log), ['verifica', 'fai-rima', 'dettato'], T0 + DAY);
    expect(ids.map((m) => m.gameId)).toEqual(['fai-rima']);
  });
});

describe('right in games, missed in the test (S26d)', () => {
  it('rule: right first try twice in games before the Verifica, then missed in it', () => {
    const games = [
      ...session('dettato', T0, ['naso', 'pelo', 'mela']),
      ...session('costruisci-parola', T0 + HOUR, ['naso', 'pelo'], ['pelo']),
    ];
    const test = session('verifica', T0 + DAY, ['naso', 'pelo', 'mela'], ['naso', 'pelo']);
    const last = scoreVerifica(test);
    // naso: right twice in games, missed in the test. pelo: right only once.
    expect(rightInGamesMissedInTest([...games, ...test], last)).toEqual(['naso']);
    expect(rightInGamesMissedInTest(games, undefined)).toEqual([]);
  });
});

describe('variety (S26d)', () => {
  it("rule: the last 2 sessions' items are drawn 5 times less", () => {
    const log = [
      ...session('fai-rima', T0, ['mela']),
      ...session('dettato', T0 + HOUR, ['naso']),
      ...session('fai-rima', T0 + 2 * HOUR, ['luna']),
      ...session('fai-rima', T0 + 3 * HOUR, ['duna']),
    ];
    const recent = recentItems(splitSessions(log), 'fai-rima');
    expect([...recent].sort()).toEqual(['duna', 'luna']);
    expect(varietyFactor(recent, 'luna')).toBe(VARIETY_FACTOR);
    expect(varietyFactor(recent, 'mela')).toBe(1);
    expect(varietyFactor(undefined, 'luna')).toBe(1);
  });
});

describe('her turn for every game (S26d)', () => {
  const open: GameId[] = ['fai-rima', 'dettato', 'robot-parla'];
  const yesterday = T0 - DAY;
  const played: PlayedSession[] = splitSessions([
    ...session('fai-rima', yesterday, SIX),
    ...session('fai-rima', yesterday + HOUR, SIX),
    ...session('dettato', yesterday + 2 * HOUR, SIX),
    ...session('robot-parla', yesterday - 3 * DAY, SIX),
  ]);

  it('counts sessions per game over the last 7 days', () => {
    expect(sessionsPerGame(played, open, T0)).toEqual(
      new Map([
        ['fai-rima', 2],
        ['dettato', 1],
        ['robot-parla', 1],
      ]),
    );
  });

  it('rule: the first session of the day is the game played least (tie: longest ago)', () => {
    expect(gameTurn(played, open, T0, 'UTC')).toBe('robot-parla');
  });

  it('rule: a game never played comes first', () => {
    expect(gameTurn(played, [...open, 'separa-parole'], T0, 'UTC')).toBe('separa-parole');
  });

  it('rule: once she has played today, she chooses', () => {
    const today = [...played, ...splitSessions(session('dettato', T0, SIX))];
    expect(gameTurn(today, open, T0 + HOUR, 'UTC')).toBeUndefined();
  });

  it('rule: a Verifica today does not count as her first session', () => {
    const today = [...played, ...splitSessions(session('verifica', T0, SIX))];
    expect(gameTurn(today, open, T0 + HOUR, 'UTC')).toBe('robot-parla');
  });

  it('rule: no turn with fewer than 2 open games', () => {
    expect(gameTurn(played, ['fai-rima'], T0, 'UTC')).toBeUndefined();
  });
});

describe('the Verifica steers her practice (S26d)', () => {
  const test = session('verifica', T0, ['naso', 'pelo', 'mela'], ['naso', 'pelo']);

  it('rule: what she missed in her last Verifica is hard until the next one', () => {
    const first = verificaResults(test);
    expect([...verificaHard(first)].sort()).toEqual(['naso', 'pelo']);
    const again = verificaResults([
      ...test,
      ...session('verifica', T0 + 3 * DAY, ['naso', 'pelo'], ['pelo']),
    ]);
    expect([...verificaHard(again)]).toEqual(['pelo']);
    expect(verificaHard([]).size).toBe(0);
  });

  it('rule: the next Verifica asks the misses first, then memorised items, then the rest', () => {
    const pool = ['a', 'b', 'c', 'naso', 'mela', 'luna', 'pelo'];
    expect(verificaOrder(pool, ['pelo', 'naso', 'gone'], ['mela', 'naso'])).toEqual([
      'pelo',
      'naso',
      'mela',
      'a',
      'b',
      'c',
      'luna',
    ]);
  });

  it('rule: at most 4 re-tests and 4 memorised items', () => {
    const pool = Array.from({ length: 20 }, (_, i) => `w${i}`);
    const order = verificaOrder(pool, pool.slice(10), pool.slice(2, 10));
    expect(order.slice(0, VERIFICA_RETEST)).toEqual(pool.slice(10, 10 + VERIFICA_RETEST));
    expect(order.slice(VERIFICA_RETEST, VERIFICA_RETEST + VERIFICA_MEMO_ITEMS)).toEqual(
      pool.slice(2, 2 + VERIFICA_MEMO_ITEMS),
    );
    expect(new Set(order).size).toBe(pool.length);
  });
});
