import { describe, expect, it } from 'vitest';
import {
  BAR_WAIT,
  furthestPosition,
  gameLadder,
  gamePaused,
  gamePosition,
  stepSince,
} from './ladder';
import { splitSessions } from './pace';
import { computeProgress } from './progress';
import { roundLevel, stepsBehind } from './progression';
import { position, testPack } from './testing';
import type { Attempt } from './types';

const pack = testPack();
const T0 = Date.UTC(2026, 11, 1, 10);
const ITEMS = pack.words.filter((w) => w.stage === 's2').slice(0, 5);

let n = 0;
/** One session of `game` an hour after the last: `right` of 5 items right on the first try. */
function session(right: number, opts: { game?: Attempt['gameId']; role?: Attempt['role'] } = {}) {
  const start = T0 + n * 3_600_000;
  n += 1;
  return ITEMS.map(
    (w, i): Attempt => ({
      id: `l${n}-${i}`,
      deviceId: 'd1',
      childId: 'c1',
      ts: start + i * 20_000,
      gameId: opts.game ?? 'quale-parola',
      skill: 'minimal-pairs',
      itemId: w.id,
      role: opts.role ?? 'current',
      correctFirstTry: i < right,
      responseMs: 1500,
      packVersion: 2,
    }),
  );
}

function ladder(log: Attempt[], since = 0) {
  return gameLadder(splitSessions(log), 'quale-parola', since, ITEMS, computeProgress(log));
}

describe('gameLadder (S22d)', () => {
  it('fills one part per good session (≥ 80%), from the first day', () => {
    expect(ladder(session(4))?.bar).toBeCloseTo(0.2);
    expect(ladder([...session(4), ...session(4)])?.bar).toBeCloseTo(0.4);
  });

  it('a session under 80% does not count', () => {
    expect(ladder([...session(4), ...session(3)])?.good).toBe(1);
  });

  it('5 good sessions make the Sfida ready', () => {
    const log = [4, 4, 4, 4, 4].flatMap((r) => session(r));
    expect(ladder(log.slice(0, 20))?.ready).toBe(false);
    expect(ladder(log)).toMatchObject({ good: 5, sessionsOk: true, ready: true, bar: 1 });
  });

  it('4 great sessions (≥ 95%) in a row are enough', () => {
    const log = [5, 5, 5, 5].flatMap((r) => session(r));
    expect(ladder(log)).toMatchObject({ needed: 4, ready: true });
  });

  it('waits below full until most items are secure', () => {
    // 5 good sessions (4 of 5 each), but the last one misses a second item: 3 of 5 secure.
    const log = [4, 4, 4, 4, 4].flatMap((r) => session(r));
    const last = ITEMS[0]?.id;
    const shaky = log.map((a, i) =>
      i >= 20 && a.itemId === last ? { ...a, correctFirstTry: false } : a,
    );
    const fixed = shaky.map((a, i) =>
      i >= 20 && a.itemId === ITEMS[4]?.id ? { ...a, correctFirstTry: true } : a,
    );
    expect(ladder(fixed)).toMatchObject({
      sessionsOk: true,
      secure: 3,
      ready: false,
      bar: BAR_WAIT,
    });
  });

  it('only counts sessions since the game’s step began, and never Sfida sessions', () => {
    const before = [4, 4, 4].flatMap((r) => session(r));
    const check = session(5, { role: 'check' });
    const after = session(4);
    const since = after[0]?.ts ?? 0;
    expect(ladder([...before, ...check, ...after], since)?.good).toBe(1);
    expect(ladder([...before, ...check])?.good).toBe(3);
  });

  it('other games’ sessions do not count', () => {
    expect(ladder(session(5, { game: 'dettato' }))?.good).toBe(0);
  });

  it('2 sessions in a row under 60% pause the game, a better one ends the pause', () => {
    const weak = [...session(2), ...session(2)];
    expect(gamePaused(splitSessions(weak), 'quale-parola')).toBe(true);
    const great = [5, 5, 5, 5].flatMap((r) => session(r));
    const later = [...session(2), ...session(2)];
    expect(ladder([...great, ...later])).toMatchObject({ paused: true, ready: false });
    expect(gamePaused(splitSessions([...weak, ...session(3)]), 'quale-parola')).toBe(false);
  });

  it('is undefined with fewer than 3 items', () => {
    expect(
      gameLadder([], 'quale-parola', 0, ITEMS.slice(0, 2), computeProgress([])),
    ).toBeUndefined();
  });
});

describe('each game its own step (S22d)', () => {
  const cls = position('s2');

  it('a game plays at its own step, at most one past the class', () => {
    const steps = { 'quale-parola': { stageId: 's4', since: 5 } };
    expect(gamePosition(pack, cls, undefined, steps, 'quale-parola', 1).stageId).toBe('s3');
    expect(gamePosition(pack, cls, undefined, steps, 'dettato', 1).stageId).toBe('s2');
  });

  it('the old shared step still counts for every game', () => {
    expect(gamePosition(pack, cls, 's3', {}, 'dettato', 1).stageId).toBe('s3');
  });

  it('its step began when its Sfida was passed, else when the class was set', () => {
    const steps = { 'quale-parola': { stageId: 's3', since: 42 } };
    expect(stepSince(steps, 'quale-parola', position('s3'))).toBe(42);
    expect(stepSince(steps, 'dettato', cls)).toBe(cls.ts);
  });

  it('the furthest step of any game opens games', () => {
    expect(furthestPosition(pack, [position('s3'), position('s1')], cls).stageId).toBe('s3');
    expect(furthestPosition(pack, [], cls).stageId).toBe('s2');
  });
});

describe('roundLevel: earlier steps come back harder (S22d)', () => {
  const right = (itemId: string, k: number, ok = true): Attempt[] =>
    Array.from({ length: k }, (_, i) => ({
      id: `${itemId}-${i}-${ok}`,
      deviceId: 'd1',
      childId: 'c1',
      ts: T0 + i * 3_600_000 + (ok ? 0 : 100 * 3_600_000),
      gameId: 'quale-parola',
      skill: 'minimal-pairs',
      itemId,
      role: 'current',
      correctFirstTry: ok,
      responseMs: 1500,
      packVersion: 2,
    }));

  it('counts steps behind her step', () => {
    expect(stepsBehind(pack, 's1', position('s3'))).toBe(2);
    expect(stepsBehind(pack, 's3', position('s3'))).toBe(0);
    expect(stepsBehind(pack, 's5', position('s3'))).toBe(0);
    expect(stepsBehind(pack, null, position('s3'))).toBe(0);
  });

  it('a review round plays one level up per step behind, up to 3', () => {
    const p = computeProgress(right('s1w0', 2)); // level 2
    expect(roundLevel(p, 's1w0', { role: 'review', behind: 0 })).toBe(2);
    expect(roundLevel(p, 's1w0', { role: 'review', behind: 1 })).toBe(3);
    expect(roundLevel(p, 's1w0', { role: 'current', behind: 2 })).toBe(3);
  });

  it('sure wins keep her level; a recent miss gets no bump; easier takes one off', () => {
    const p = computeProgress(right('s1w0', 2));
    expect(roundLevel(p, 's1w0', { role: 'surewin', behind: 2 })).toBe(2);
    expect(roundLevel(p, 's1w0', { role: 'review', behind: 2, easier: true })).toBe(2);
    const missed = computeProgress([...right('s1w0', 2), ...right('s1w0', 1, false)]);
    expect(roundLevel(missed, 's1w0', { role: 'review', behind: 2 })).toBe(1);
  });
});
