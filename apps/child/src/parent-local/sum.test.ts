import { describe, expect, it } from 'vitest';
import { isRightAnswer, randomSum } from './sum';

describe('gate sum', () => {
  it('uses numbers from 2 to 9', () => {
    expect(randomSum(() => 0)).toEqual({ a: 2, b: 2 });
    expect(randomSum(() => 0.999)).toEqual({ a: 9, b: 9 });
  });

  it('checks the answer', () => {
    expect(isRightAnswer({ a: 7, b: 5 }, ' 12 ')).toBe(true);
    expect(isRightAnswer({ a: 7, b: 5 }, '11')).toBe(false);
    expect(isRightAnswer({ a: 7, b: 5 }, '')).toBe(false);
  });
});
