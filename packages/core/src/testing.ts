/** Test helper: builds attempts with sensible defaults. Not exported from the package. */
import type { Attempt } from './types';

let counter = 0;

export function attempt(over: Partial<Attempt> = {}): Attempt {
  counter += 1;
  return {
    id: `a${String(counter).padStart(5, '0')}`,
    deviceId: 'd1',
    childId: 'c1',
    ts: Date.UTC(2026, 11, 14, 10) + counter * 1000,
    gameId: 'quale-parola',
    skill: 'minimal-pairs',
    itemId: 'mano',
    role: 'current',
    correctFirstTry: true,
    responseMs: 1500,
    packVersion: 2,
    ...over,
  };
}
