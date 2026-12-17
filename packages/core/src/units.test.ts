import { describe, expect, it } from 'vitest';
import {
  checkGraph,
  classStepId,
  classSteps,
  defaultStages,
  nextUnits,
  normaliseSchool,
  readableWith,
  stageOpen,
  taughtFromStage,
  type UnitDef,
  unitsReached,
  withoutDependants,
  withPrerequisites,
} from './units';

/** A small graph shaped like the Italian one: vowels, 2 consonant stages, hard C, CHI. */
let order = 0;
const unit = (id: string, stage: string, requires: string[] = []): UnitDef => ({
  id,
  stage,
  requires,
  defaultOrder: ++order,
});
const UNITS: UnitDef[] = [
  unit('vowels', 'vowels'),
  unit('m', 'm-p-l', ['vowels']),
  unit('p', 'm-p-l', ['vowels']),
  unit('l', 'm-p-l', ['vowels']),
  unit('s', 's-t-n', ['vowels']),
  unit('t', 's-t-n', ['vowels']),
  unit('n', 's-t-n', ['vowels']),
  unit('c-g-hard', 'c-g-hard', ['m', 'p', 'l', 's', 't', 'n']),
  unit('che-chi', 'ch-gh', ['c-g-hard']),
];
const STAGES = ['vowels', 'm-p-l', 's-t-n', 'c-g-hard', 'ch-gh'];

describe('checkGraph', () => {
  it('accepts a valid graph', () => expect(checkGraph(UNITS)).toEqual([]));

  it('finds unknown, self and later prerequisites, and cycles', () => {
    const bad: UnitDef[] = [
      { id: 'a', stage: 'x', requires: ['b'], defaultOrder: 1 },
      { id: 'b', stage: 'x', requires: ['a'], defaultOrder: 2 },
      { id: 'c', stage: 'x', requires: ['c', 'nope'], defaultOrder: 3 },
    ];
    const errors = checkGraph(bad).join('\n');
    expect(errors).toMatch(/"a" requires "b", which comes later/);
    expect(errors).toMatch(/cycle: a → b → a/);
    expect(errors).toMatch(/"c" requires itself/);
    expect(errors).toMatch(/unknown unit "nope"/);
  });
});

describe('rule: ticking a unit ticks what it needs; unticking unticks what needs it', () => {
  it('adds prerequisites recursively, in default order', () => {
    expect(withPrerequisites(UNITS, ['che-chi'])).toEqual([
      'vowels',
      'm',
      'p',
      'l',
      's',
      't',
      'n',
      'c-g-hard',
      'che-chi',
    ]);
  });

  it('removes dependants recursively', () => {
    const all = UNITS.map((u) => u.id);
    expect(withoutDependants(UNITS, all, 'n')).toEqual(['vowels', 'm', 'p', 'l', 's', 't']);
  });

  it('keeps the vowels and a newest unit', () => {
    expect(normaliseSchool(UNITS, { taught: ['n', 'l'], newest: [] })).toEqual({
      taught: ['vowels', 'l', 'n'],
      newest: ['n'],
    });
    expect(normaliseSchool(UNITS, { taught: ['n'], newest: ['m', 'n', 'zz'] }).newest).toEqual([
      'n',
    ]);
  });
});

describe('rule: the default order gives back the old stages', () => {
  it('groups units by default stage', () => {
    expect(defaultStages(UNITS).map((s) => s.id)).toEqual(STAGES);
  });

  it.each(STAGES)('stage %s: same steps, same ids, same class step', (stage) => {
    const school = taughtFromStage(UNITS, stage);
    const steps = classSteps(UNITS, school);
    expect(steps.map((s) => s.id)).toEqual(STAGES);
    expect(steps.map((s) => s.order)).toEqual([1, 2, 3, 4, 5]);
    expect(classStepId(steps, school)).toBe(stage);
  });

  it('an unknown stage is the first stage', () => {
    expect(taughtFromStage(UNITS, 'nope')).toEqual({ taught: ['vowels'], newest: ['vowels'] });
  });
});

describe("rule: her class's order (N L P R first)", () => {
  const school = { taught: ['vowels', 'n', 'l', 'p'], newest: ['n'] };
  const steps = classSteps(UNITS, school);

  it('taught units by default stage, then the newest, then the rest in default order', () => {
    expect(steps.map((s) => s.units)).toEqual([
      ['vowels'],
      ['p', 'l'],
      ['n'],
      ['m'],
      ['s', 't'],
      ['c-g-hard'],
      ['che-chi'],
    ]);
    expect(steps.map((s) => s.id)).toEqual(['vowels', 'p+l', 'n', 'm', 's+t', 'c-g-hard', 'ch-gh']);
    expect(classStepId(steps, school)).toBe('n');
  });

  it('she has reached the units of the steps up to hers', () => {
    expect([...unitsReached(steps, 'n')]).toEqual(['vowels', 'p', 'l', 'n']);
  });
});

describe('rule: readable when every unit it needs is taught', () => {
  it('needs all of them', () => {
    expect(readableWith(['n', 'vowels'], new Set(['vowels', 'n']))).toBe(true);
    expect(readableWith(['m', 'vowels'], new Set(['vowels', 'n']))).toBe(false);
  });
});

describe('rule: next units follow the default order and prerequisites', () => {
  it('skips taught units and waits for prerequisites', () => {
    expect(nextUnits(UNITS, ['vowels', 'n', 'l'], 3)).toEqual(['m', 'p', 's']);
    expect(nextUnits(UNITS, ['vowels', 'm', 'p', 'l', 's', 't'], 3)).toEqual([
      'n',
      'c-g-hard', // its prerequisites are taught or earlier in the list
      'che-chi',
    ]);
  });
});

describe('rule: a game opens when its stage has begun and everything before it is done', () => {
  it('on the default order: her stage at or after the game stage', () => {
    for (const [i, stage] of STAGES.entries()) {
      const reached = unitsReached(classSteps(UNITS, taughtFromStage(UNITS, stage)), stage);
      STAGES.forEach((min, j) => {
        expect(stageOpen(UNITS, min, reached), `${min} at ${stage}`).toBe(j <= i);
      });
    }
  });

  it('on N L P (no M): the M P L stage has begun, S T N waits for M', () => {
    const reached = new Set(['vowels', 'n', 'l', 'p']);
    expect(stageOpen(UNITS, 'm-p-l', reached)).toBe(true);
    expect(stageOpen(UNITS, 's-t-n', reached)).toBe(false);
    expect(stageOpen(UNITS, 'nope', reached)).toBe(false);
  });
});
