import { describe, expect, it } from 'vitest';
import {
  gameLevel,
  gameToOpen,
  initialOpen,
  levelAfterSfida,
  OPEN_AFTER_GOOD,
  roundLevel,
  splitSessions,
} from './index';
import { applyAttempt, emptyProgress, type Progress } from './progress';
import { createRng } from './rng';
import type { Attempt } from './types';
import {
  buildVerifica,
  learned,
  scoreVerifica,
  stepsPerWeek,
  VERIFICA_LEARNED,
  verificaDue,
  verificaPassed,
  verificaPool,
  verificaResults,
  weeksApart,
} from './verifica';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 19, 9);
let n = 0;

function attempt(over: Partial<Attempt>): Attempt {
  n += 1;
  return {
    id: `a${n}`,
    deviceId: 'd1',
    childId: 'c1',
    ts: T0,
    gameId: 'verifica',
    skill: 'dictation',
    itemId: 'w',
    role: 'verifica',
    correctFirstTry: true,
    responseMs: 1500,
    packVersion: 2,
    ...over,
  };
}

/** A Verifica at `start`: `right` of 10 learned rounds right, then 2 next-step rounds missed. */
function verifica(start: number, right: number): Attempt[] {
  return [
    ...Array.from({ length: 10 }, (_, i) =>
      attempt({ ts: start + i * 10_000, itemId: `w${i}`, correctFirstTry: i < right }),
    ),
    ...[0, 1].map((i) =>
      attempt({
        ts: start + 100_000 + i,
        itemId: `x${i}`,
        role: 'preview',
        correctFirstTry: false,
      }),
    ),
  ];
}

function played(ids: readonly string[]): Progress {
  return ids.reduce(
    (p, itemId, i) =>
      applyAttempt(p, attempt({ gameId: 'dettato', role: 'current', itemId, ts: T0 + i })),
    emptyProgress(),
  );
}

describe('Verifica rounds (S22g)', () => {
  const stage = (id: string, s: string | null) => ({ id, stage: s, source: 'base' as const });
  const order = (s: string) => ({ vowels: 1, mpl: 2, stn: 3 })[s];

  it('rule: learned = answered at least once; her step first, never a later step', () => {
    const progress = played(['a', 'e', 'ma', 'pa', 'sa']);
    expect(learned(progress, 'a')).toBe(true);
    expect(learned(progress, 'o')).toBe(false);
    const items = [stage('a', 'vowels'), stage('o', 'vowels'), stage('ma', 'mpl')];
    items.push(stage('pa', 'mpl'), stage('sa', 'stn'), stage('e', 'vowels'));
    const pool = verificaPool(items, progress, 2, order).map((w) => w.id);
    expect(pool.slice(0, 2).sort()).toEqual(['ma', 'pa']);
    expect(pool.slice(2).sort()).toEqual(['a', 'e']);
  });

  it('rule: 10 learned rounds, repeats when fewer, never the same twice in a row', () => {
    const rounds = buildVerifica(['a', 'e', 'i'], [], createRng(1));
    expect(rounds).toHaveLength(VERIFICA_LEARNED);
    rounds.forEach((r, i) => {
      expect(r.itemId).not.toBe(rounds[i - 1]?.itemId);
    });
    expect(new Set(rounds.map((r) => r.itemId))).toEqual(new Set(['a', 'e', 'i']));
  });

  it('rule: 2 next-step items, spread out: never first or last, never in a row', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `w${i}`);
    for (let seed = 0; seed < 30; seed++) {
      const rounds = buildVerifica(ids, ['m', 'p', 'l'], createRng(seed));
      expect(rounds).toHaveLength(12);
      expect(new Set(rounds.filter((r) => !r.next).map((r) => r.itemId)).size).toBe(10);
      expect(rounds[0]?.next).toBe(false);
      expect(rounds.at(-1)?.next).toBe(false);
      rounds.forEach((r, i) => {
        expect(r.next && rounds[i - 1]?.next).toBeFalsy();
      });
      expect(rounds.filter((r) => r.next)).toHaveLength(2);
    }
  });

  it('rule: nothing learned yet → no Verifica', () => {
    expect(buildVerifica([], ['m'], createRng(1))).toEqual([]);
  });
});

describe('Verifica score (S22g)', () => {
  it('rule: pass = 8 of 10 learned rounds; next-step rounds never count against her', () => {
    expect(verificaPassed(8, 10)).toBe(true);
    expect(verificaPassed(7, 10)).toBe(false);
    // Left early: not all 10 answered.
    expect(verificaPassed(8, 8)).toBe(false);
    const r = scoreVerifica(verifica(T0, 8));
    expect(r).toMatchObject({ right: 8, total: 10, nextRight: 0, nextTotal: 2, passed: true });
    expect(r.missed).toEqual(['w8', 'w9']);
  });

  it('her Verifiche from the log, other games left out', () => {
    const log = [
      ...verifica(T0, 9),
      attempt({ gameId: 'dettato', role: 'current', ts: T0 + DAY }),
      ...verifica(T0 + 7 * DAY, 5),
    ];
    expect(verificaResults(log).map((r) => r.passed)).toEqual([true, false]);
  });

  it('rule: due when never done, or 3+ days after the last', () => {
    expect(verificaDue(undefined, T0)).toBe(true);
    expect(verificaDue(T0, T0 + 2 * DAY)).toBe(false);
    expect(verificaDue(T0, T0 + 3 * DAY)).toBe(true);
  });

  it('rule: due a day after the last while a game is being memorised (S26d)', () => {
    expect(verificaDue(T0, T0 + DAY - 1, true)).toBe(false);
    expect(verificaDue(T0, T0 + DAY, true)).toBe(true);
  });

  it('rule: the first one comes 3 days after her first answer (S26d)', () => {
    expect(verificaDue(undefined, T0 + 2 * DAY, false, T0)).toBe(false);
    expect(verificaDue(undefined, T0 + 3 * DAY, false, T0)).toBe(true);
    expect(verificaDue(undefined, T0 + DAY, true, T0)).toBe(true);
  });

  it('rule: steps per week from passes in the last 4 weeks, after 2 passes', () => {
    expect(stepsPerWeek([T0], T0)).toBeUndefined();
    expect(stepsPerWeek([T0 - 20 * DAY, T0 - 6 * DAY], T0)).toBe(0.5);
    expect(stepsPerWeek([T0 - 60 * DAY, T0 - 40 * DAY], T0)).toBe(0);
  });

  it('rule: weeks apart at her pace', () => {
    expect(weeksApart(0, undefined)).toBe(0);
    expect(weeksApart(2, undefined)).toBeUndefined();
    expect(weeksApart(2, 0)).toBeUndefined();
    expect(weeksApart(2, 0.5)).toBe(4);
    // She is ahead: the same estimate, the parent card says which way.
    expect(weeksApart(-1, 0.5)).toBe(2);
  });
});

describe('games open one at a time (S22g)', () => {
  const ORDER = ['suono', 'prima', 'batti', 'bdpq', 'robot'];
  /** `good` good sessions of `game`, a day apart. */
  const sessionsOf = (game: Attempt['gameId'], good: number, start = T0) =>
    Array.from({ length: good }, (_, s) =>
      Array.from({ length: 5 }, (_, i) =>
        attempt({
          gameId: game,
          role: 'current',
          ts: start + s * DAY + i * 10_000,
          // 4 of 5 right: a good session.
          correctFirstTry: i < 4,
        }),
      ),
    ).flat();

  it('rule: the first ready game opens first', () => {
    expect(gameToOpen(ORDER, [], [], () => true)).toBe('suono');
  });

  it(`rule: the next opens after ${OPEN_AFTER_GOOD} good sessions of the newest`, () => {
    const one = splitSessions(sessionsOf('suono-lettera', 1));
    const two = splitSessions(sessionsOf('suono-lettera', 2));
    const order = ['suono-lettera', 'prima-vocale', 'batti-sillabe'];
    expect(gameToOpen(order, ['suono-lettera'], one, () => true)).toBeUndefined();
    expect(gameToOpen(order, ['suono-lettera'], two, () => true)).toBe('prima-vocale');
  });

  it('rule: a game with nothing she can do yet is skipped, and opens later', () => {
    const order = ['suono-lettera', 'bdpq', 'batti-sillabe'];
    const two = splitSessions(sessionsOf('suono-lettera', 2));
    const notBdpq = (id: string) => id !== 'bdpq';
    expect(gameToOpen(order, ['suono-lettera'], two, notBdpq)).toBe('batti-sillabe');
    const batti = splitSessions([
      ...sessionsOf('suono-lettera', 2),
      ...sessionsOf('batti-sillabe', 2, T0 + 10 * DAY),
    ]);
    expect(gameToOpen(order, ['suono-lettera', 'batti-sillabe'], batti, () => true)).toBe('bdpq');
  });

  it('rule: when it comes in, only games with a good session stay open', () => {
    const log = splitSessions([
      ...sessionsOf('dettato', 1),
      // A weak session of Treno: it closes and comes back in turn.
      ...Array.from({ length: 5 }, (_, i) =>
        attempt({
          gameId: 'treno-sillabe',
          role: 'current',
          ts: T0 + 5 * DAY + i,
          correctFirstTry: false,
        }),
      ),
    ]);
    expect(initialOpen(['suono-lettera', 'treno-sillabe', 'dettato'], log)).toEqual(['dettato']);
  });
});

describe('a Sfida makes a game harder (S22g)', () => {
  it('rule: one level up per Sfida, at most 3; before S22g a moved game counts as level 2', () => {
    expect(levelAfterSfida(1)).toBe(2);
    expect(levelAfterSfida(3)).toBe(3);
    expect(gameLevel({}, 'dettato')).toBe(1);
    expect(gameLevel({}, 'dettato', true)).toBe(2);
    expect(gameLevel({ dettato: { level: 3, since: T0 } }, 'dettato', true)).toBe(3);
  });

  it('rule: rounds play at least at the game level, but meets and previews keep hers', () => {
    const p = emptyProgress();
    expect(roundLevel(p, 'x', { role: 'current', floor: 2 })).toBe(2);
    expect(roundLevel(p, 'x', { role: 'check', floor: 3 })).toBe(3);
    expect(roundLevel(p, 'x', { role: 'preview', floor: 3 })).toBe(1);
    expect(roundLevel(p, 'x', { role: 'meet', floor: 3 })).toBe(1);
    // Slow pace still takes one off.
    expect(roundLevel(p, 'x', { role: 'current', floor: 2, easier: true })).toBe(1);
  });
});
