import { describe, expect, it } from 'vitest';
import { createRng, pick, randomInt, shuffle, weightedPick } from './rng';

describe('createRng', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 5 }, () => a.next());
    expect(Array.from({ length: 5 }, () => b.next())).toEqual(seqA);
    const c = createRng(43);
    expect(Array.from({ length: 5 }, () => c.next())).not.toEqual(seqA);
  });
  it('stays in [0, 1)', () => {
    const r = createRng(1);
    for (let i = 0; i < 1000; i++) {
      const x = r.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
  it('randomInt covers the whole range', () => {
    const r = createRng(7);
    const seen = new Set(Array.from({ length: 200 }, () => randomInt(r, 4)));
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });
});

describe('shuffle and pick', () => {
  it('shuffle returns a permutation and leaves the input alone', () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(createRng(3), input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect(out.slice().sort()).toEqual(input);
    expect(shuffle(createRng(3), input)).toEqual(out);
  });
  it('pick throws on an empty list', () => {
    expect(() => pick(createRng(1), [])).toThrow();
    expect(pick(createRng(1), ['x'])).toBe('x');
  });
});

describe('weightedPick', () => {
  it('follows the weights', () => {
    const r = createRng(11);
    const counts = { a: 0, b: 0, c: 0 };
    const weights = { a: 1, b: 3, c: 0 };
    for (let i = 0; i < 4000; i++)
      counts[weightedPick(r, ['a', 'b', 'c'] as const, (k) => weights[k])]++;
    expect(counts.c).toBe(0);
    expect(counts.b / counts.a).toBeGreaterThan(2.5);
    expect(counts.b / counts.a).toBeLessThan(3.5);
  });
  it('falls back to uniform when all weights are 0, and throws when empty', () => {
    expect(['a', 'b']).toContain(weightedPick(createRng(1), ['a', 'b'], () => 0));
    expect(() => weightedPick(createRng(1), [], () => 1)).toThrow();
  });
});
