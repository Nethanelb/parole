import { describe, expect, it } from 'vitest';
import { adjustAfterMiss, knownEasyWords, sessionWentBadly } from './adjust';
import { computeProgress, emptyProgress } from './progress';
import type { PlannedRound } from './session';
import { attempt } from './testing';

const progress = computeProgress([
  attempt({ itemId: 'sole' }),
  attempt({ itemId: 'sole' }),
  attempt({ itemId: 'luna' }),
  attempt({ itemId: 'nave', correctFirstTry: false }),
  attempt({ itemId: 'nave' }),
]);

const plan: PlannedRound[] = [
  { itemId: 'mano', role: 'surewin', gameId: 'dettato' },
  { itemId: 'pane', role: 'current', gameId: 'dettato' },
  { itemId: 'rana', role: 'current', gameId: 'dettato' },
  { itemId: 'topo', role: 'review', gameId: 'dettato' },
  { itemId: 'mela', role: 'surewin', gameId: 'dettato' },
];

describe('knownEasyWords', () => {
  it('lists mastered words first, then words with more hits than misses', () => {
    expect(knownEasyWords(progress)).toEqual(['sole', 'luna']);
    expect(knownEasyWords(emptyProgress())).toEqual([]);
  });
});

describe('adjustAfterMiss', () => {
  it('does nothing after 1 miss', () => {
    expect(adjustAfterMiss(plan, 1, 1, progress)).toEqual({ plan, offerCalm: false });
  });

  it('at 2 misses in a row, the next round becomes an easy known word', () => {
    const r = adjustAfterMiss(plan, 2, 2, progress);
    expect(r.offerCalm).toBe(false);
    expect(r.plan[3]).toEqual({ itemId: 'sole', role: 'surewin', gameId: 'dettato' });
    expect(r.plan).toHaveLength(5);
    expect(plan[3]?.itemId).toBe('topo'); // input untouched
  });

  it('at 3 misses it offers the calm corner', () => {
    const r = adjustAfterMiss(plan, 2, 3, progress);
    expect(r.offerCalm).toBe(true);
    expect(r.plan[3]?.role).toBe('surewin');
  });

  it('skips words already in the plan', () => {
    const withSole = plan.map((r, i) => (i === 0 ? { ...r, itemId: 'sole' } : r));
    expect(adjustAfterMiss(withSole, 1, 2, progress).plan[2]?.itemId).toBe('luna');
  });

  it('only picks an easy item the game can play (candidates)', () => {
    expect(adjustAfterMiss(plan, 2, 2, progress, new Set(['luna'])).plan[3]?.itemId).toBe('luna');
    expect(adjustAfterMiss(plan, 2, 2, progress, new Set(['see:b'])).plan).toEqual(plan);
  });

  it('leaves a sure win in place, and the plan alone if no easy word is known', () => {
    expect(adjustAfterMiss(plan, 3, 2, progress).plan).toEqual(plan);
    expect(adjustAfterMiss(plan, 1, 2, emptyProgress()).plan).toEqual(plan);
    expect(adjustAfterMiss(plan, 4, 3, progress)).toEqual({ plan, offerCalm: true });
  });

  it('replacing a meet round also drops that word’s later preview round', () => {
    const withMeet: PlannedRound[] = [
      { itemId: 'mano', role: 'surewin', gameId: 'quale-parola' },
      { itemId: 'pane', role: 'current', gameId: 'quale-parola' },
      { itemId: 'gnomo', role: 'meet', gameId: 'meet' },
      { itemId: 'rana', role: 'current', gameId: 'quale-parola' },
      { itemId: 'gnomo', role: 'preview', gameId: 'quale-parola' },
      { itemId: 'mela', role: 'surewin', gameId: 'quale-parola' },
    ];
    const r = adjustAfterMiss(withMeet, 1, 2, progress);
    expect(r.plan.map((x) => x.itemId)).toEqual(['mano', 'pane', 'sole', 'rana', 'mela']);
    expect(r.plan[2]).toEqual({ itemId: 'sole', role: 'surewin', gameId: 'quale-parola' });
  });
});

describe('sessionWentBadly', () => {
  it('is false for an empty or good session', () => {
    expect(sessionWentBadly([])).toBe(false);
    expect(sessionWentBadly([true, false, true, true, false, true])).toBe(false);
  });

  it('is true after 3 misses in a row, even if the rest went well', () => {
    expect(sessionWentBadly([true, true, false, false, false, true, true, true, true])).toBe(true);
  });

  it('is true below half right on the first try', () => {
    expect(sessionWentBadly([true, false, true, false, false, true, false])).toBe(true);
    expect(sessionWentBadly([true, false, true, false])).toBe(false);
  });
});
