/** Test helper: builds attempts with sensible defaults. Not exported from the package. */
import type { CurriculumPosition, PackWord, SessionPack } from './curriculum';
import type { Attempt } from './types';

let counter = 0;

export function attempt(over: Partial<Attempt> = {}): Attempt {
  counter += 1;
  return {
    id: `a${String(counter).padStart(5, '0')}`,
    deviceId: 'd1',
    childId: 'c1',
    // An hour apart: further than `REMEMBER_WINDOW_MS`, so a hit after a miss counts.
    ts: Date.UTC(2026, 11, 14, 10) + counter * 3_600_000,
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

/** A small fake pack: 6 stages ("s1"…"s6"), 8 base words each ("s1w0"…), plus 3 notebook words. */
export function testPack(): SessionPack {
  const curriculum = Array.from({ length: 6 }, (_, i) => ({ id: `s${i + 1}`, order: i + 1 }));
  const words: PackWord[] = curriculum.flatMap((s) =>
    Array.from({ length: 8 }, (_, j) => ({
      id: `${s.id}w${j}`,
      stage: s.id,
      source: 'base' as const,
    })),
  );
  words.push(
    { id: 'nb0', stage: 's2', source: 'notebook' },
    { id: 'nb1', stage: 's5', source: 'notebook' },
    { id: 'nb2', stage: null, source: 'notebook' },
  );
  return { words, curriculum };
}

export function position(stageId: string): CurriculumPosition {
  return { stageId, setBy: 'parent', ts: Date.UTC(2026, 11, 14) };
}
