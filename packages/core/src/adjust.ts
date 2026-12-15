/** Easing off during a session, when she misses several answers in a row. */
import type { Progress } from './progress';
import { isMastered, type PlannedRound } from './session';

/** At this many misses in a row, the next round becomes an easy known word. */
export const EASE_AFTER_MISSES = 2;
/** At this many misses in a row, the calm corner is offered. */
export const CALM_AFTER_MISSES = 3;

export interface AdjustResult {
  plan: PlannedRound[];
  offerCalm: boolean;
}

/**
 * Easy known words, easiest first: mastered words, then words with more first-try correct
 * answers than errors and no recent error; ties by id.
 */
export function knownEasyWords(progress: Progress): string[] {
  const score = (id: string) => {
    const w = progress.words[id];
    return w ? (isMastered(progress, id) ? 1000 : 0) + w.ok - w.ko : 0;
  };
  return Object.entries(progress.words)
    .filter(([, w]) => w.ok > w.ko && w.koRecent === 0)
    .map(([id]) => id)
    .sort((a, b) => score(b) - score(a) || (a < b ? -1 : 1));
}

/**
 * Called after a miss on round `index`; `missStreak` counts misses in a row, this one included.
 * From 2 misses, the next round becomes a `surewin` on an easy known word not already in the plan,
 * played in the game of the missed round. If that round was a `meet`, its word's later `preview`
 * round goes too. The input plan is not changed.
 * `candidates` limits the easy word to items the game can play (progress holds every game's
 * items, e.g. letter items of b d p q, which a word game can't play, and the other way round).
 */
export function adjustAfterMiss(
  plan: readonly PlannedRound[],
  index: number,
  missStreak: number,
  progress: Progress,
  candidates?: ReadonlySet<string>,
): AdjustResult {
  const offerCalm = missStreak >= CALM_AFTER_MISSES;
  const next = plan[index + 1];
  if (missStreak < EASE_AFTER_MISSES || !next || next.role === 'surewin') {
    return { plan: plan.slice(), offerCalm };
  }
  const inPlan = new Set(plan.map((r) => r.itemId));
  const easy = knownEasyWords(progress).find(
    (id) => !inPlan.has(id) && (!candidates || candidates.has(id)),
  );
  if (!easy) return { plan: plan.slice(), offerCalm };

  const missedGame = plan[index]?.gameId;
  const gameId = next.role === 'meet' ? missedGame : (next.gameId ?? missedGame);
  const replacement: PlannedRound = { itemId: easy, role: 'surewin' };
  if (gameId && gameId !== 'meet') replacement.gameId = gameId;

  const out = plan.slice();
  out[index + 1] = replacement;
  if (next.role === 'meet') {
    const follow = out.findIndex(
      (r, i) => i > index + 1 && r.role === 'preview' && r.itemId === next.itemId,
    );
    if (follow >= 0) out.splice(follow, 1);
  }
  return { plan: out, offerCalm };
}

/** Below this share of first-try correct answers, a session went badly. */
export const STRUGGLE_FIRST_TRY_SHARE = 0.5;

/**
 * Rule: a session "went badly" (so the next one has fewer preview words, see `effectiveMix`) if
 * it had `CALM_AFTER_MISSES` misses in a row, or fewer than half its scored rounds right on the
 * first try. `firstTries` holds the first-try result of each scored round, in order (no meets).
 */
export function sessionWentBadly(firstTries: readonly boolean[]): boolean {
  if (firstTries.length === 0) return false;
  let streak = 0;
  for (const ok of firstTries) {
    streak = ok ? 0 : streak + 1;
    if (streak >= CALM_AFTER_MISSES) return true;
  }
  const share = firstTries.filter(Boolean).length / firstTries.length;
  return share < STRUGGLE_FIRST_TRY_SHARE;
}
