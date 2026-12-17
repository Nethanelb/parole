/**
 * Ticking units in the parent area (S20): pure rules, so the card stays a view.
 * - Ticking a unit ticks what it needs first (core's `withPrerequisites`).
 * - Unticking a unit unticks what needs it (`withoutDependants`); the vowels stay ticked.
 * - ⭐ marks this week's units; an unticked unit loses its ⭐; with no ⭐ left, the last
 *   ticked unit in the usual order is this week's (`normaliseSchool`).
 */
import {
  normaliseSchool,
  type SchoolUnits,
  type UnitDef,
  withoutDependants,
  withPrerequisites,
} from '@parole/core';

export interface TickResult {
  school: SchoolUnits;
  /** Units ticked or unticked along with the one tapped (for the note under the list). */
  alsoTicked: string[];
  alsoUnticked: string[];
}

/** Ticks or unticks `id`, with its prerequisites or dependants. */
export function toggleTaught(
  units: readonly UnitDef[],
  school: SchoolUnits,
  id: string,
): TickResult {
  const before = new Set(school.taught);
  if (!before.has(id)) {
    const taught = withPrerequisites(units, [...school.taught, id]);
    return {
      school: normaliseSchool(units, { taught, newest: school.newest }),
      alsoTicked: taught.filter((u) => u !== id && !before.has(u)),
      alsoUnticked: [],
    };
  }
  const first = units.slice().sort((a, b) => a.defaultOrder - b.defaultOrder)[0]?.id;
  if (id === first) return { school, alsoTicked: [], alsoUnticked: [] };
  const taught = withoutDependants(units, school.taught, id);
  const kept = new Set(taught);
  return {
    school: normaliseSchool(units, {
      taught,
      newest: school.newest.filter((u) => kept.has(u)),
    }),
    alsoTicked: [],
    alsoUnticked: school.taught.filter((u) => u !== id && !kept.has(u)),
  };
}

/** Adds or removes ⭐ on a ticked unit; ticking it first if needed. */
export function toggleNewest(
  units: readonly UnitDef[],
  school: SchoolUnits,
  id: string,
): TickResult {
  if (!school.taught.includes(id)) {
    const ticked = toggleTaught(units, school, id);
    return {
      ...ticked,
      school: normaliseSchool(units, { ...ticked.school, newest: [...school.newest, id] }),
    };
  }
  const newest = school.newest.includes(id)
    ? school.newest.filter((u) => u !== id)
    : [...school.newest, id];
  return {
    school: normaliseSchool(units, { taught: school.taught, newest }),
    alsoTicked: [],
    alsoUnticked: [],
  };
}
