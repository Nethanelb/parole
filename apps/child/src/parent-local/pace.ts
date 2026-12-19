/**
 * The parents' pace line (S22g): "School is at X, she is at Y. About N weeks apart at this pace."
 * Her pace is steps per week from passed Verifiche (core's `stepsPerWeek`, `weeksApart`).
 */
import {
  type CurriculumPosition,
  stepsPerWeek,
  type VerificaResult,
  weeksApart,
} from '@parole/core';
import { tp } from '../i18n';

/** Steps the class is ahead of her (negative: she is ahead). */
export function stepsApart(
  curriculum: readonly { id: string; order: number }[],
  classPos: CurriculumPosition,
  mine: CurriculumPosition,
): number {
  const sorted = curriculum.slice().sort((a, b) => a.order - b.order);
  const at = (id: string) => sorted.findIndex((s) => s.id === id);
  return at(classPos.stageId) - at(mine.stageId);
}

export function paceLine(
  curriculum: readonly { id: string; order: number; label: string }[],
  classPos: CurriculumPosition,
  mine: CurriculumPosition,
  results: readonly VerificaResult[],
  now: number,
): string {
  const label = (id: string) => curriculum.find((s) => s.id === id)?.label ?? id;
  const where = tp('units.pace', { school: label(classPos.stageId), her: label(mine.stageId) });
  const apart = stepsApart(curriculum, classPos, mine);
  if (apart === 0) return `${where} ${tp('units.paceSame')}`;
  const perWeek = stepsPerWeek(
    results.filter((r) => r.passed).map((r) => r.ts),
    now,
  );
  const weeks = weeksApart(apart, perWeek);
  const ahead = apart < 0 ? ` ${tp('units.paceAhead')}` : '';
  if (weeks === undefined) return `${where}${ahead} ${tp('units.paceUnknown')}`;
  return `${where}${ahead} ${weeks === 1 ? tp('units.paceWeek') : tp('units.paceWeeks', { n: weeks })}`;
}
