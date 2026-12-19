import { describe, expect, it } from 'vitest';
import {
  lowAccuracy,
  newItemsMissed,
  type PlayedSession,
  SESSION_GAP_MS,
  sessionAccuracy,
  sessionPace,
  slowerOnKnown,
  splitSessions,
  steadyAndSure,
} from './pace';
import { applyAttempt, emptyProgress, type Progress } from './progress';
import { attempt, masteredLog } from './testing';
import type { Attempt } from './types';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 20, 15);

/** One session: `results` answers of `gameId`, a minute apart, starting on day `day`. */
function session(
  day: number,
  results: readonly boolean[],
  over: Partial<Attempt> = {},
  items: readonly string[] = results.map((_, i) => `w${day}-${i}`),
): Attempt[] {
  return results.map((ok, i) =>
    attempt({
      ts: T0 + day * DAY + i * 60_000,
      correctFirstTry: ok,
      itemId: items[i] as string,
      ...over,
    }),
  );
}

const fold = (log: readonly Attempt[]): Progress =>
  log.reduce((p, a) => applyAttempt(p, a, { timeZone: 'Europe/Rome' }), emptyProgress());
const sessions = (log: readonly Attempt[]): PlayedSession[] => splitSessions(log);
const right = (n: number) => Array.from({ length: n }, () => true);

describe('sessions from the log', () => {
  it('a pause of 10 minutes or a change of game starts a new session; meets join their session', () => {
    const log = [
      attempt({ ts: T0, gameId: 'meet', role: 'meet', skill: 'meet' }),
      attempt({ ts: T0 + 60_000 }),
      attempt({ ts: T0 + 120_000 }),
      attempt({ ts: T0 + 180_000, gameId: 'dettato' }),
      attempt({ ts: T0 + 180_000 + SESSION_GAP_MS, gameId: 'dettato' }),
    ];
    const out = splitSessions(log);
    expect(out.map((s) => [s.gameId, s.attempts.length])).toEqual([
      ['quale-parola', 3],
      ['dettato', 1],
      ['dettato', 1],
    ]);
  });

  it('accuracy counts scored first tries only, and needs 3 of them', () => {
    const [s] = sessions([
      attempt({ ts: T0, role: 'meet', gameId: 'meet', correctFirstTry: true }),
      ...session(0, [true, false, true, true]),
    ]);
    expect(sessionAccuracy(s as PlayedSession)).toBe(0.75);
    expect(sessionAccuracy(sessions(session(0, [true, true]))[0] as PlayedSession)).toBeUndefined();
  });
});

describe('slow down', () => {
  it('when each of her last 2 sessions is below 80%', () => {
    const bad = [true, true, true, false, false];
    expect(lowAccuracy(sessions([...session(0, bad), ...session(1, bad)]))).toBe(true);
    // One bad session, or a good one last, is not enough.
    expect(lowAccuracy(sessions(session(0, bad)))).toBe(false);
    expect(lowAccuracy(sessions([...session(0, bad), ...session(1, right(5))]))).toBe(false);
  });

  it('when items she met in one session are missed at their next session', () => {
    const first = session(0, right(3), {}, ['a', 'b', 'c']);
    const missed = session(1, [false, false, true], {}, ['a', 'b', 'c']);
    const log = [...first, ...missed];
    expect(newItemsMissed(sessions(log), fold(log))).toBe(true);
    const kept = [...first, ...session(1, [true, true, false], {}, ['a', 'b', 'c'])];
    expect(newItemsMissed(sessions(kept), fold(kept))).toBe(false);
    // One item alone is too little to tell.
    const one = [
      ...session(0, right(3), {}, ['a', 'x', 'y']),
      ...session(1, [false, true, true], {}, ['a', 'p', 'q']),
    ];
    expect(newItemsMissed(sessions(one), fold(one))).toBe(false);
  });

  it('when she is slower than before on items she has mastered', () => {
    const known = ['m1', 'm2', 'm3', 'm4', 'm5'];
    const mastery = known.flatMap((id) => masteredLog(id, T0 - 20 * DAY));
    const before = session(0, right(5), { responseMs: 1000 }, known);
    const slow = (day: number) => session(day, right(5), { responseMs: 1600 }, known);
    const log = [...mastery, ...before, ...slow(1), ...slow(2)];
    expect(slowerOnKnown(sessions(log), fold(log))).toBe(true);
    const same = [...mastery, ...before, ...session(1, right(5), { responseMs: 1100 }, known)];
    expect(
      slowerOnKnown(
        sessions([...same, ...session(2, right(5), { responseMs: 1100 }, known)]),
        fold(same),
      ),
    ).toBe(false);
  });

  it('not because of answers over a minute (she was called away, S22e)', () => {
    const known = ['m1', 'm2', 'm3', 'm4', 'm5'];
    const mastery = known.flatMap((id) => masteredLog(id, T0 - 20 * DAY));
    const before = session(0, right(5), { responseMs: 1000 }, known);
    const away = (day: number) => session(day, right(5), { responseMs: 90_000 }, known);
    const log = [...mastery, ...before, ...away(1), ...away(2)];
    expect(slowerOnKnown(sessions(log), fold(log))).toBe(false);
  });
});

describe('speed up', () => {
  it('after 4 sessions at 95% or more with review holding', () => {
    const good = (day: number) =>
      session(day, right(6), {}).map((a, i) => (i < 2 ? { ...a, role: 'review' as const } : a));
    const log = [0, 1, 2, 3].flatMap(good);
    expect(steadyAndSure(sessions(log))).toBe(true);
    expect(steadyAndSure(sessions(log.slice(6)))).toBe(false);
    // Review slipping: retention isn't holding.
    const slipping = log.map((a, i) => (i === 0 || i === 6 ? { ...a, correctFirstTry: false } : a));
    expect(steadyAndSure(sessions(slipping))).toBe(false);
  });

  it('slow wins over fast, and reasons are named', () => {
    const bad = [true, true, true, false, false];
    const log = [...session(0, bad), ...session(1, bad)];
    expect(sessionPace(log, fold(log))).toEqual({ pace: 'slow', reasons: ['low-accuracy'] });
    expect(sessionPace([], emptyProgress())).toEqual({ pace: 'normal', reasons: [] });
  });
});
