import type { VerificaResult } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { paceLine, stepsApart } from './pace';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 19, 9);
const steps = [
  { id: 'vowels', order: 1, label: 'A E I O U' },
  { id: 'm-p-l', order: 2, label: 'M P L' },
  { id: 's-t-n', order: 3, label: 'S T N' },
];
const at = (stageId: string) => ({ stageId, setBy: 'parent' as const, ts: 0 });
const pass = (ts: number): VerificaResult => ({
  ts,
  right: 9,
  total: 10,
  nextRight: 0,
  nextTotal: 2,
  missed: [],
  passed: true,
});

describe('pace line (S22g)', () => {
  it('counts steps between the class and her', () => {
    expect(stepsApart(steps, at('s-t-n'), at('vowels'))).toBe(2);
    expect(stepsApart(steps, at('vowels'), at('m-p-l'))).toBe(-1);
  });

  it('same step; no estimate before 2 passes; weeks from her passes', () => {
    expect(paceLine(steps, at('m-p-l'), at('m-p-l'), [], T0)).toContain("class's step");
    expect(paceLine(steps, at('s-t-n'), at('vowels'), [pass(T0)], T0)).toContain(
      'Not enough Verifiche',
    );
    // 2 passes in 4 weeks = 0.5 steps a week: 2 steps apart = about 4 weeks.
    const line = paceLine(
      steps,
      at('s-t-n'),
      at('vowels'),
      [pass(T0 - 20 * DAY), pass(T0 - 6 * DAY)],
      T0,
    );
    expect(line).toContain('School is at S T N, she is at A E I O U.');
    expect(line).toContain('About 4 weeks apart');
  });

  it('says when she is ahead', () => {
    const line = paceLine(
      steps,
      at('vowels'),
      at('m-p-l'),
      [pass(T0 - 9 * DAY), pass(T0 - 2 * DAY)],
      T0,
    );
    expect(line).toContain('ahead of the class');
  });
});
