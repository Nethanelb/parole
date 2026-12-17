/**
 * Units and their prerequisites (S20): the class's own order.
 *
 * The curriculum is a set of **units** (the vowels, one per consonant, hard C/G, GN…) with
 * prerequisite edges. Parents tick the units her class has done, in any order, and mark the
 * newest ("this week's"). `classSteps` turns that into an ordered list of **steps**, which the
 * rest of core treats as curriculum stages (current = the newest step, review = earlier steps,
 * preview = the next steps), so pools, checks and levels work unchanged.
 *
 * Each unit also belongs to a default stage (the old 12-stage order). A family on the default
 * order gets exactly the old stages back, ids included: see `taughtFromStage`.
 */

export interface UnitDef {
  id: string;
  /** Units that must be taught first; ticking this unit ticks them too. */
  requires: readonly string[];
  /** Position in the default order (lower comes first). */
  defaultOrder: number;
  /** The default stage this unit belongs to (the old curriculum stage id). */
  stage: string;
}

/** What the parents ticked: units her class has done, and the newest of them. */
export interface SchoolUnits {
  taught: readonly string[];
  /** This week's units (a subset of `taught`); empty → the last taught unit in default order. */
  newest: readonly string[];
}

/** One step of her class's order: the units it teaches. */
export interface ClassStep {
  /** The default stage id when the step is a whole stage, else its unit ids joined by `+`. */
  id: string;
  /** 1, 2, 3… */
  order: number;
  units: string[];
  /** The default stage when the step is exactly that stage's units. */
  stage?: string;
}

function byOrder(units: readonly UnitDef[]): UnitDef[] {
  return units.slice().sort((a, b) => a.defaultOrder - b.defaultOrder);
}

function index(units: readonly UnitDef[]): Map<string, UnitDef> {
  return new Map(units.map((u) => [u.id, u]));
}

/** Unit ids in default order (unknown ids are dropped). */
export function inDefaultOrder(units: readonly UnitDef[], ids: Iterable<string>): string[] {
  const want = new Set(ids);
  return byOrder(units)
    .filter((u) => want.has(u.id))
    .map((u) => u.id);
}

/**
 * Problems with the graph: unknown or self prerequisites, cycles, a prerequisite that comes
 * later in the default order, duplicate ids or default orders. Empty = valid.
 */
export function checkGraph(units: readonly UnitDef[]): string[] {
  const errors: string[] = [];
  const byId = new Map<string, UnitDef>();
  const orders = new Set<number>();
  for (const u of units) {
    if (byId.has(u.id)) errors.push(`duplicate unit "${u.id}"`);
    byId.set(u.id, u);
    if (orders.has(u.defaultOrder)) errors.push(`unit "${u.id}": duplicate defaultOrder`);
    orders.add(u.defaultOrder);
  }
  for (const u of units) {
    for (const r of u.requires) {
      const req = byId.get(r);
      if (r === u.id) errors.push(`unit "${u.id}" requires itself`);
      else if (!req) errors.push(`unit "${u.id}" requires unknown unit "${r}"`);
      else if (req.defaultOrder > u.defaultOrder) {
        errors.push(`unit "${u.id}" requires "${r}", which comes later in the default order`);
      }
    }
  }
  // Depth-first search for a cycle (white 0, grey 1, black 2).
  const colour = new Map<string, number>();
  const visit = (id: string, path: string[]): void => {
    const c = colour.get(id) ?? 0;
    if (c === 2) return;
    if (c === 1) {
      errors.push(`cycle: ${[...path.slice(path.indexOf(id)), id].join(' → ')}`);
      return;
    }
    colour.set(id, 1);
    for (const r of byId.get(id)?.requires ?? []) if (byId.has(r)) visit(r, [...path, id]);
    colour.set(id, 2);
  };
  for (const u of units) visit(u.id, []);
  return errors;
}

/** Rule: ticking a unit ticks everything it needs, recursively. Returned in default order. */
export function withPrerequisites(units: readonly UnitDef[], ids: Iterable<string>): string[] {
  const byId = index(units);
  const out = new Set<string>();
  const add = (id: string) => {
    if (out.has(id) || !byId.has(id)) return;
    out.add(id);
    for (const r of byId.get(id)?.requires ?? []) add(r);
  };
  for (const id of ids) add(id);
  return inDefaultOrder(units, out);
}

/** Rule: unticking a unit unticks every unit that needs it, recursively. */
export function withoutDependants(
  units: readonly UnitDef[],
  taught: Iterable<string>,
  removed: string,
): string[] {
  const gone = new Set([removed]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const u of units) {
      if (!gone.has(u.id) && u.requires.some((r) => gone.has(r))) {
        gone.add(u.id);
        grew = true;
      }
    }
  }
  return inDefaultOrder(
    units,
    [...taught].filter((id) => !gone.has(id)),
  );
}

/**
 * Makes a school record consistent: unknown ids dropped, the first unit (the vowels) always
 * taught, prerequisites ticked, `newest` within `taught` (empty → the last taught unit).
 */
export function normaliseSchool(units: readonly UnitDef[], school: SchoolUnits): SchoolUnits {
  const first = byOrder(units)[0]?.id;
  const taught = withPrerequisites(units, [...(first ? [first] : []), ...school.taught]);
  const inTaught = new Set(taught);
  let newest = inDefaultOrder(
    units,
    school.newest.filter((id) => inTaught.has(id)),
  );
  if (newest.length === 0 && taught.length > 0) newest = [taught.at(-1) as string];
  return { taught, newest };
}

/** The default stages in order, each with its units in default order. */
export function defaultStages(units: readonly UnitDef[]): { id: string; units: string[] }[] {
  const out: { id: string; units: string[] }[] = [];
  for (const u of byOrder(units)) {
    const last = out.at(-1);
    if (last?.id === u.stage) last.units.push(u.id);
    else out.push({ id: u.stage, units: [u.id] });
  }
  return out;
}

/**
 * The old position as units: every unit of the stages up to `stageId`, the newest being that
 * stage's own units. An unknown stage gives the first stage.
 */
export function taughtFromStage(units: readonly UnitDef[], stageId: string): SchoolUnits {
  const stages = defaultStages(units);
  const at = Math.max(
    0,
    stages.findIndex((s) => s.id === stageId),
  );
  return {
    taught: stages.slice(0, at + 1).flatMap((s) => s.units),
    newest: stages[at]?.units ?? [],
  };
}

/**
 * Rule: her class's steps. Taught units (except the newest) grouped by default stage, in
 * default order; then the newest units as one step; then the units not taught yet, grouped
 * by default stage, in default order. A step that is a whole default stage keeps its id, so
 * the default order gives exactly the old stages.
 */
export function classSteps(units: readonly UnitDef[], school: SchoolUnits): ClassStep[] {
  const { taught, newest } = normaliseSchool(units, school);
  const isNewest = new Set(newest);
  const isTaught = new Set(taught);
  const stages = defaultStages(units);
  const groups: string[][] = [];
  const grouped = (keep: (id: string) => boolean) => {
    for (const s of stages) {
      const ids = s.units.filter(keep);
      if (ids.length > 0) groups.push(ids);
    }
  };
  grouped((id) => isTaught.has(id) && !isNewest.has(id));
  if (newest.length > 0) groups.push([...newest]);
  grouped((id) => !isTaught.has(id));

  const stageOf = new Map(stages.map((s) => [s.units.join('+'), s.id]));
  return groups.map((ids, i) => {
    const stage = stageOf.get(ids.join('+'));
    return { id: stage ?? ids.join('+'), order: i + 1, units: ids, ...(stage ? { stage } : {}) };
  });
}

/** The step her class is on: the step of the newest units. */
export function classStepId(steps: readonly ClassStep[], school: SchoolUnits): string {
  const newest = new Set(school.newest);
  const step = steps.find((s) => s.units.some((u) => newest.has(u)));
  return step?.id ?? steps[0]?.id ?? '';
}

/** Units of the steps up to and including `stepId` (what she has reached). */
export function unitsReached(steps: readonly ClassStep[], stepId: string): Set<string> {
  const at = steps.find((s) => s.id === stepId)?.order ?? 0;
  return new Set(steps.filter((s) => s.order <= at).flatMap((s) => s.units));
}

/** Rule: an item is readable when every unit it needs has been taught. */
export function readableWith(needs: readonly string[], taught: ReadonlySet<string>): boolean {
  return needs.every((u) => taught.has(u));
}

/**
 * Rule: the next `n` units to teach: untaught units in default order whose prerequisites are
 * taught or come earlier in this list.
 */
export function nextUnits(
  units: readonly UnitDef[],
  taught: Iterable<string>,
  n: number,
): string[] {
  const have = new Set(taught);
  const out: string[] = [];
  for (const u of byOrder(units)) {
    if (out.length >= n) break;
    if (have.has(u.id)) continue;
    if (u.requires.every((r) => have.has(r))) {
      out.push(u.id);
      have.add(u.id);
    }
  }
  return out;
}

/**
 * Rule: a game whose first stage is `minStage` opens once every unit of the earlier default
 * stages is reached and at least one unit of `minStage` is. On the default order this is
 * exactly "her stage is at or after `minStage`". An unknown stage never opens.
 */
export function stageOpen(
  units: readonly UnitDef[],
  minStage: string,
  reached: ReadonlySet<string>,
): boolean {
  const stages = defaultStages(units);
  const at = stages.findIndex((s) => s.id === minStage);
  if (at < 0) return false;
  const before = stages.slice(0, at).flatMap((s) => s.units);
  return (
    before.every((u) => reached.has(u)) && (stages[at]?.units ?? []).some((u) => reached.has(u))
  );
}
