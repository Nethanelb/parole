import { describe, expect, it } from 'vitest';
import { fullJars, JAR_SIZE, jarFill, prizeOwed, startMark } from './rewards';

describe('her jar (S22e)', () => {
  it('fills with 10 stars, then starts again', () => {
    expect(JAR_SIZE).toBe(10);
    expect([0, 9, 10, 23].map(fullJars)).toEqual([0, 0, 1, 2]);
    expect([0, 9, 10, 23].map(jarFill)).toEqual([0, 9, 0, 3]);
  });

  it('owes a pick once the jar is full, and only one at a time', () => {
    expect(prizeOwed(9, 0)).toBe(false);
    expect(prizeOwed(10, 0)).toBe(true);
    // Picking moves the mark to her full jars: nothing more is owed until the next jar.
    expect(prizeOwed(15, fullJars(15))).toBe(false);
    expect(prizeOwed(20, 1)).toBe(true);
  });

  it('gives one welcome pick to stars from before S22e, not a backlog', () => {
    expect(startMark(134)).toBe(12);
    expect(prizeOwed(134, startMark(134))).toBe(true);
    expect(prizeOwed(134, fullJars(134))).toBe(false);
    expect(prizeOwed(5, startMark(5))).toBe(false);
  });
});
