import { describe, expect, it } from 'vitest';
import type { PaceResult } from './pace';
import {
  DRIFT_MAX_UNITS,
  driftSchool,
  frontiers,
  GAP_WIDE,
  learningPlan,
  NEW_ITEMS,
  STALE_DAYS,
  schoolStale,
  trackWideGap,
  WIDE_GAP_NOTE_DAYS,
  wideGapNote,
} from './plan';
import { applyAttempt, emptyProgress, type Progress } from './progress';
import { masteredLog } from './testing';
import type { UnitDef } from './units';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 1, 10);

const u = (id: string, defaultOrder: number, requires: string[] = ['v']): UnitDef => ({
  id,
  requires,
  defaultOrder,
  stage: id,
});
/** A small graph: vowels, 5 consonants, hard C/G after them, digrammi after hard C/G, doppie last. */
const UNITS: UnitDef[] = [
  u('v', 1, []),
  u('m', 2),
  u('p', 3),
  u('l', 4),
  u('s', 5),
  u('t', 6),
  u('cg', 7, ['m', 'p', 'l', 's', 't']),
  u('chi', 8, ['cg']),
  u('dd', 9, ['chi']),
];
/** Each unit has 3 items: `<unit>1`…`<unit>3`; `few` has only 2. */
const ITEMS = new Map(UNITS.map((x) => [x.id, [1, 2, 3].map((n) => `${x.id}${n}`)]));
const itemUnits = (id: string): string[] => {
  const unit = [...ITEMS].find(([, ids]) => ids.includes(id))?.[0];
  return unit ? (unit === 'v' ? ['v'] : ['v', unit]) : [];
};

/** Progress where every item of `units` is strictly mastered. */
function mastered(...units: string[]): Progress {
  return units
    .flatMap((x) => ITEMS.get(x) ?? [])
    .flatMap((id) => masteredLog(id, T0))
    .reduce((p, a) => applyAttempt(p, a, { timeZone: 'Europe/Rome' }), emptyProgress());
}

const NORMAL: PaceResult = { pace: 'normal', reasons: [] };
function plan(taught: string[], progress: Progress, pace = NORMAL, assumed: string[] = []) {
  const f = frontiers({ taught: [...taught, ...assumed], assumed }, ITEMS, progress);
  return {
    f,
    plan: learningPlan({ units: UNITS, frontiers: f, pace, unitItems: ITEMS, itemUnits }),
  };
}

describe('two frontiers and the gap', () => {
  it('the gap is the ticked units she has not mastered, oldest first', () => {
    const { f } = plan(['v', 'm', 'p', 'l'], mastered('v', 'm'));
    expect(f.hers).toEqual(['v', 'm']);
    expect(f.gap).toEqual(['p', 'l']);
  });

  it('units with too few items to tell never count in the gap', () => {
    const items = new Map([...ITEMS, ['m', ['m1', 'm2']]]);
    const f = frontiers({ taught: ['v', 'm'] }, items, mastered('v'));
    expect(f.gap).toEqual([]);
    expect(f.unmeasured).toEqual(['m']);
  });

  it('assumed units never count in the gap', () => {
    const { f } = plan(['v', 'm'], mastered('v', 'm'), NORMAL, ['p', 'l']);
    expect(f.taught).toEqual(['v', 'm']);
    expect(f.assumed).toEqual(['p', 'l']);
    expect(f.gap).toEqual([]);
  });
});

describe('the plan follows the gap', () => {
  it('gap ≤ 1: grow, preview only from the next 2 units after the school frontier', () => {
    const { plan: p } = plan(['v', 'm', 'p'], mastered('v', 'm'));
    expect(p.mode).toBe('grow');
    expect(p.previewUnits).toEqual(['l', 's']);
    expect(p.session.previewOk('l1')).toBe(true);
    expect(p.session.previewOk('s2')).toBe(true);
    // Never more than 2 units past the school frontier.
    expect(p.session.previewOk('t1')).toBe(false);
    expect(p.session.focus).toBeUndefined();
  });

  it('gap 2–3: consolidate the oldest unmastered unit, no preview', () => {
    const { plan: p } = plan(['v', 'm', 'p', 'l'], mastered('v', 'm'));
    expect(p.mode).toBe('consolidate');
    expect(p.focus).toBe('p');
    expect(p.previewUnits).toEqual([]);
    expect(p.session.previewOk('s1')).toBe(false);
    expect([...(p.session.focus ?? [])]).toEqual(['p1', 'p2', 'p3']);
  });

  it('gap > 3: the same plan', () => {
    const { f, plan: p } = plan(['v', 'm', 'p', 'l', 's', 't'], mastered('v'));
    expect(f.gap.length).toBeGreaterThan(GAP_WIDE);
    expect(p.mode).toBe('consolidate');
    expect(p.focus).toBe('m');
  });

  it('no digrammi preview before hard C/G is taught, no doppie before them', () => {
    const { plan: p } = plan(
      ['v', 'm', 'p', 'l', 's', 't'],
      mastered('v', 'm', 'p', 'l', 's', 't'),
    );
    expect(p.previewUnits).toEqual(['cg', 'chi']);
    expect(p.session.previewOk('dd1')).toBe(false);
    const early = plan(['v', 'm', 'p', 'l', 's'], mastered('v', 'm', 'p', 'l', 's')).plan;
    expect(early.previewUnits).toEqual(['t', 'cg']);
  });

  it('the Sfida is offered only at gap 0', () => {
    expect(plan(['v', 'm'], mastered('v', 'm')).plan.sfida).toBe(true);
    expect(plan(['v', 'm'], mastered('v')).plan.sfida).toBe(false);
  });
});

describe('pace decides how many new items', () => {
  it('normal 2, slow 1 (and easier, preview halved), fast 3', () => {
    const p = (pace: PaceResult) => plan(['v', 'm'], mastered('v'), pace).plan;
    expect(p(NORMAL).newItems).toBe(NEW_ITEMS.normal);
    const slow = p({ pace: 'slow', reasons: ['low-accuracy'] });
    expect([slow.newItems, slow.easier, slow.session.slow]).toEqual([1, true, true]);
    expect(slow.reasons).toEqual(['low-accuracy']);
    expect(p({ pace: 'fast', reasons: [] }).newItems).toBe(3);
  });
});

describe('the school frontier when the parents have not updated it', () => {
  const school = { taught: ['v', 'm'], newest: ['m'], setBy: 'parent' as const, ts: T0 };

  it('asks after 14 days without an update, or when a parent never set it', () => {
    expect(schoolStale(school, T0 + (STALE_DAYS - 1) * DAY)).toBe(false);
    expect(schoolStale(school, T0 + STALE_DAYS * DAY)).toBe(true);
    expect(schoolStale({ ...school, setBy: 'auto' }, T0)).toBe(true);
  });

  it('assumes one more unit per 14 days, at most 2, along the default order', () => {
    expect(driftSchool(UNITS, school, T0 + 13 * DAY).assumed).toEqual([]);
    const one = driftSchool(UNITS, school, T0 + 14 * DAY);
    expect(one).toEqual({ school: { taught: ['v', 'm', 'p'], newest: ['p'] }, assumed: ['p'] });
    expect(driftSchool(UNITS, school, T0 + 100 * DAY).assumed).toHaveLength(DRIFT_MAX_UNITS);
  });

  it('never drifts a class no parent has set', () => {
    expect(driftSchool(UNITS, { ...school, setBy: 'auto' }, T0 + 100 * DAY).assumed).toEqual([]);
  });

  it('drift respects prerequisites (no digrammi before hard C/G)', () => {
    const late = { ...school, taught: ['v', 'm', 'p', 'l', 's'], newest: ['s'] };
    expect(driftSchool(UNITS, late, T0 + 100 * DAY).assumed).toEqual(['t', 'cg']);
  });
});

describe('a wide gap for 2 weeks', () => {
  it('starts counting when the gap goes past 3 and stops when it narrows', () => {
    expect(trackWideGap(undefined, GAP_WIDE, T0)).toBeUndefined();
    expect(trackWideGap(undefined, GAP_WIDE + 1, T0)).toBe(T0);
    expect(trackWideGap(T0, GAP_WIDE + 2, T0 + DAY)).toBe(T0);
    expect(trackWideGap(T0, 2, T0 + DAY)).toBeUndefined();
  });

  it('shows the parents the note after 14 days', () => {
    expect(wideGapNote(undefined, T0)).toBe(false);
    expect(wideGapNote(T0, T0 + (WIDE_GAP_NOTE_DAYS - 1) * DAY)).toBe(false);
    expect(wideGapNote(T0, T0 + WIDE_GAP_NOTE_DAYS * DAY)).toBe(true);
  });
});
