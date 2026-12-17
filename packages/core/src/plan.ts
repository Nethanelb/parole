/**
 * Two frontiers and the gap (S22, research rules 4, 8, 12, 13, 17, 18): position from school,
 * pace from her. Rules agreed with the parents (2026-12-17); numbers are starting values.
 *
 * - **School frontier**: the units her class has taught (the parents' ticks), plus up to
 *   `DRIFT_MAX_UNITS` **assumed** units when the ticks are old (`driftSchool`).
 * - **Her frontier**: the units she has mastered (`masteredUnits`, strict mastery).
 * - **Gap**: units the parents ticked that she hasn't mastered. Units with too few items to
 *   measure and assumed units never count, so a stale record can't push her into consolidation.
 * - Gap ≤ `GAP_GROW_MAX`: **grow**: the usual mix; preview only from the next `PREVIEW_UNITS`
 *   units after the school frontier (the graph keeps digrammi after hard C/G, doppie last).
 * - Gap above that: **consolidate**: no preview; the current share is the oldest unmastered
 *   taught unit (plus notebook words); custom games draw its items `FOCUS_BOOST` times as often.
 *   Gap > `GAP_WIDE` for `WIDE_GAP_NOTE_DAYS`: a neutral note for the parents.
 * - New (never met) items per session: by pace (`NEW_ITEMS`); slow also halves the preview share
 *   and plays rounds one level easier.
 * - The Sfida is offered only at gap 0, and moves her at most `MAX_STEPS_AHEAD` step past the class.
 */
import { masteredUnits, UNIT_MIN_ITEMS } from './mastery';
import type { Pace, PaceReason, PaceResult } from './pace';
import type { Progress } from './progress';
import type { SessionFocus } from './session';
import { nextUnits, type SchoolUnits, type UnitDef } from './units';

export const GAP_GROW_MAX = 1;
export const GAP_WIDE = 3;
export const WIDE_GAP_NOTE_DAYS = 14;
export const PREVIEW_UNITS = 2;
export const NEW_ITEMS: Readonly<Record<Pace, number>> = { slow: 1, normal: 2, fast: 3 };
/** Steps past the class a passed Sfida can take her. */
export const MAX_STEPS_AHEAD = 1;
/** Days without a school update before the parents are asked and the frontier drifts. */
export const STALE_DAYS = 14;
/** One assumed unit per `STALE_DAYS` without an update, at most this many. */
export const DRIFT_MAX_UNITS = 2;

const DAY_MS = 86_400_000;

/** When the parents last set the class, and whether they ever did. */
export interface SchoolStamp {
  setBy: 'parent' | 'notebook' | 'auto';
  ts: number;
}

/** Rule: no update for `STALE_DAYS` (or never set by a parent): ask "Which letter this week?". */
export function schoolStale(stamp: SchoolStamp, now: number): boolean {
  return stamp.setBy === 'auto' || now - stamp.ts >= STALE_DAYS * DAY_MS;
}

/**
 * Rule: without an update the class is assumed to move on, one unit (the next in default order
 * whose prerequisites are taught) per `STALE_DAYS`, at most `DRIFT_MAX_UNITS`. Only after a
 * parent (or the notebook) has set the class once. The newest assumed unit becomes "this week's".
 */
export function driftSchool(
  units: readonly UnitDef[],
  school: SchoolUnits & SchoolStamp,
  now: number,
): { school: SchoolUnits; assumed: string[] } {
  const steps = Math.floor((now - school.ts) / (STALE_DAYS * DAY_MS));
  const n = school.setBy === 'auto' ? 0 : Math.max(0, Math.min(DRIFT_MAX_UNITS, steps));
  const assumed = nextUnits(units, school.taught, n);
  const last = assumed.at(-1);
  if (!last) return { school: { taught: school.taught, newest: school.newest }, assumed };
  return { school: { taught: [...school.taught, ...assumed], newest: [last] }, assumed };
}

export interface Frontiers {
  /** Units the parents ticked, in her class's order. */
  taught: string[];
  /** Units assumed taught because the ticks are old (`driftSchool`). */
  assumed: string[];
  /** Units she has mastered, in her class's order. */
  hers: string[];
  /** Ticked units she hasn't mastered (with enough items to tell), oldest first. */
  gap: string[];
  /** Ticked units with too few items to tell (never in the gap). */
  unmeasured: string[];
}

/**
 * Both frontiers and the gap. `unitItems` maps each unit to its items in her class's order
 * (content's `unitItems(pack, words, order)`).
 */
export function frontiers(
  school: { taught: readonly string[]; assumed?: readonly string[] },
  unitItems: ReadonlyMap<string, readonly string[]>,
  progress: Progress,
  minItems = UNIT_MIN_ITEMS,
): Frontiers {
  const assumed = new Set(school.assumed ?? []);
  const ticked = new Set(school.taught.filter((u) => !assumed.has(u)));
  const order = [...unitItems.keys()];
  const taught = order.filter((u) => ticked.has(u));
  const hers = masteredUnits(progress, unitItems, minItems);
  const mastered = new Set(hers);
  const measurable = (u: string) => new Set(unitItems.get(u) ?? []).size >= minItems;
  return {
    taught,
    assumed: order.filter((u) => assumed.has(u)),
    hers,
    gap: taught.filter((u) => measurable(u) && !mastered.has(u)),
    unmeasured: taught.filter((u) => !measurable(u)),
  };
}

/** Rule: when the gap became wide (> `GAP_WIDE`); cleared as soon as it narrows. */
export function trackWideGap(
  since: number | undefined,
  gap: number,
  now: number,
): number | undefined {
  if (gap <= GAP_WIDE) return undefined;
  return since ?? now;
}

/** Rule: the gap has been wide for `WIDE_GAP_NOTE_DAYS`: show the parents the neutral note. */
export function wideGapNote(since: number | undefined, now: number): boolean {
  return since !== undefined && now - since >= WIDE_GAP_NOTE_DAYS * DAY_MS;
}

export type PlanMode = 'grow' | 'consolidate';

export interface LearningPlan {
  mode: PlanMode;
  /** The unit consolidated (the oldest unmastered ticked unit). */
  focus?: string;
  /** Units preview may come from (empty when consolidating). */
  previewUnits: string[];
  pace: Pace;
  reasons: PaceReason[];
  /** New (never met) items allowed in one session. */
  newItems: number;
  /** Rounds play one level easier. */
  easier: boolean;
  /** A Sfida may be offered (gap 0). */
  sfida: boolean;
  /** What `buildSession` takes. */
  session: SessionFocus;
}

export interface PlanInput {
  units: readonly UnitDef[];
  frontiers: Frontiers;
  pace: PaceResult;
  unitItems: ReadonlyMap<string, readonly string[]>;
  /** The units an item needs (content's `itemUnits`); undefined or empty for unknown items. */
  itemUnits: (itemId: string) => readonly string[] | undefined;
}

/** The plan for her next sessions, from the gap and her pace. */
export function learningPlan(input: PlanInput): LearningPlan {
  const { frontiers: f, pace } = input;
  const consolidate = f.gap.length > GAP_GROW_MAX;
  const focus = consolidate ? f.gap[0] : undefined;
  const school = [...f.taught, ...f.assumed];
  const previewUnits = consolidate ? [] : nextUnits(input.units, school, PREVIEW_UNITS);
  const allowed = new Set([...school, ...previewUnits]);
  const newItems = NEW_ITEMS[pace.pace];
  const slow = pace.pace === 'slow';
  const previewOk = (id: string): boolean => {
    if (consolidate) return false;
    const needs = input.itemUnits(id);
    return !!needs && needs.length > 0 && needs.every((u) => allowed.has(u));
  };
  return {
    mode: consolidate ? 'consolidate' : 'grow',
    ...(focus ? { focus } : {}),
    previewUnits,
    pace: pace.pace,
    reasons: pace.reasons,
    newItems,
    easier: slow,
    sfida: f.gap.length === 0,
    session: {
      ...(focus ? { focus: new Set(input.unitItems.get(focus) ?? []) } : {}),
      previewOk,
      newItems,
      slow,
    },
  };
}
