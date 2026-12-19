/**
 * The item the demo plays (S22f): one the game can play that isn't in her session (the demo
 * mustn't give an answer away), preferably one she knows, from the earliest step.
 */
import type { LessonPack } from '@parole/content';
import { isMastered, type PlannedRound, type Progress } from '@parole/core';
import type { AnyGame } from '../types';

export function demoItemId(
  game: AnyGame,
  pack: LessonPack,
  progress: Progress,
  plan: readonly PlannedRound[],
): string | undefined {
  const items = game.eligible(pack.words, pack);
  const inPlan = new Set(plan.map((r) => r.itemId));
  const free = items.filter((w) => !inPlan.has(w.id));
  const order = new Map(pack.curriculum.map((s) => [s.id, s.order]));
  const rank = (w: (typeof items)[number]) =>
    (isMastered(progress, w.id) ? 0 : 1000) + (order.get(w.stage ?? '') ?? 999);
  return (free.length > 0 ? free : items)
    .slice()
    .sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0]?.id;
}

/** The demo's item, as the game's `buildRound` takes it. */
export function demoItem(
  game: AnyGame,
  pack: LessonPack,
  progress: Progress,
  plan: readonly PlannedRound[],
): unknown {
  const id = demoItemId(game, pack, progress, plan);
  if (id === undefined) return undefined;
  return game.findItem ? game.findItem(id, pack) : pack.words.find((w) => w.id === id);
}
