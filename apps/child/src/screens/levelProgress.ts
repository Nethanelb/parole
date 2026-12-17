/**
 * `canCheck` (S22): whether a Sfida may move her on now (core's `canMoveOn`).
 *
 * How close she is to the next level, per game: the share of the game's items at her step that
 * are mastered, against what its check ("Sfida") needs (core's `stepProgress`). Her home screen
 * shows it as a bar that never moves backwards (`homeBars`); the parent area shows the numbers.
 */
import type { LessonPack } from '@parole/content';
import {
  type CurriculumPosition,
  nextStageId,
  type Progress,
  type StepProgress,
  stepItems,
  stepProgress,
} from '@parole/core';
import { GAMES, stageReached } from '../games/registry';
import type { AnyGame } from '../games/types';

export interface GameLevel {
  game: AnyGame;
  step: StepProgress;
  /** She tried this step's Sfida in this game and didn't pass: one normal session first. */
  waiting: boolean;
}

export interface LevelInfo {
  stageId: string;
  /** The next stage and the games that open there; undefined at the last stage. */
  next?: { id: string; label: string; newGames: AnyGame[] };
  /** Games she can play now that have a Sfida at her step. */
  games: GameLevel[];
}

export function levelInfo(
  pack: LessonPack,
  progress: Progress,
  position: CurriculumPosition,
  checkWait: Partial<Record<string, string>>,
  games: readonly AnyGame[] = GAMES,
  canCheck = true,
): LevelInfo {
  const nextId = nextStageId(pack, position.stageId);
  const nextStage = pack.curriculum.find((s) => s.id === nextId);
  const rows: GameLevel[] = [];
  for (const game of games) {
    if (!stageReached(game.minStage, position, pack)) continue;
    const step = stepProgress(
      progress,
      stepItems(game.eligible(pack.words, pack), position.stageId),
    );
    // S22: no "Sfida!" while the plan doesn't allow moving on (gap, or already a step ahead).
    if (step)
      rows.push({
        game,
        step: canCheck ? step : { ...step, ready: false },
        waiting: checkWait[game.id] === position.stageId,
      });
  }
  return {
    stageId: position.stageId,
    next:
      nextId && nextStage
        ? {
            id: nextId,
            label: nextStage.label,
            newGames: games.filter(
              (g) =>
                !stageReached(g.minStage, position, pack) &&
                stageReached(g.minStage, { ...position, stageId: nextId }, pack),
            ),
          }
        : undefined,
    games: rows,
  };
}

/** Her bar for one game: 0..1 of the way to the Sfida. */
export function barValue(step: StepProgress): number {
  return step.needed > 0 ? Math.min(1, step.mastered / step.needed) : 0;
}

/** The best bar she has reached per game at a step (setting `homeBars`). */
export type BarBest = Partial<Record<string, { stageId: string; value: number }>>;

/**
 * Her home bars: never lower than the best she reached at this step, so a mistake never moves a
 * bar backwards on her screen (the parent area shows the real numbers). Returns the bars and the
 * updated best (the same object when nothing went up, so callers can skip saving).
 */
export function homeBars(
  info: LevelInfo,
  best: BarBest,
): { bars: Record<string, { value: number; ready: boolean }>; best: BarBest } {
  const bars: Record<string, { value: number; ready: boolean }> = {};
  let next = best;
  for (const { game, step } of info.games) {
    const before = best[game.id];
    const kept = before?.stageId === info.stageId ? before.value : 0;
    const value = Math.max(kept, barValue(step));
    bars[game.id] = { value, ready: step.ready };
    if (value > kept) {
      if (next === best) next = { ...best };
      next[game.id] = { stageId: info.stageId, value };
    }
  }
  return { bars, best: next };
}
