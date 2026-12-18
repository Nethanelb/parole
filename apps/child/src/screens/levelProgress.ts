/**
 * How close each game is to its next level (S22d): every game has its own step and its own
 * ladder (core's `gameLadder`): good sessions fill the bar, secure items let the Sfida come,
 * weak sessions pause the game. Her home screen shows the bars, never moving backwards
 * (`homeBars`); the parent area shows the numbers.
 */
import type { LessonPack } from '@parole/content';
import {
  type CurriculumPosition,
  canMoveOn,
  gameLadder,
  type Ladder,
  MAX_STEPS_AHEAD,
  nextStageId,
  type PlayedSession,
  type Progress,
  stepItems,
} from '@parole/core';
import { GAMES, stageReached, stepForGame } from '../games/registry';
import type { AnyGame } from '../games/types';

export interface GameLevel {
  game: AnyGame;
  /** The step this game plays at. */
  stageId: string;
  step: Ladder;
  /** She tried this step's Sfida in this game and didn't pass: one normal session first. */
  waiting: boolean;
  /** Ready by her play, but already a step past her class: it waits for the class. */
  aheadOfClass: boolean;
}

export interface LevelInfo {
  /** The furthest step any game has reached. */
  stageId: string;
  /** The next stage and the games that open there; undefined at the last stage. */
  next?: { id: string; label: string; newGames: AnyGame[] };
  /** Games she can play now that have a Sfida at their step. */
  games: GameLevel[];
}

/** Where each game is (data's `Positions`). */
export interface LevelSource {
  classPos: CurriculumPosition;
  play: CurriculumPosition;
  game: (gameId: string) => CurriculumPosition;
  since: (gameId: string) => number;
}

/** Every game at one step (tests, and before anything is stored). */
export function sameStep(position: CurriculumPosition): LevelSource {
  return {
    classPos: position,
    play: position,
    game: () => position,
    since: () => position.ts,
  };
}

export function levelInfo(
  pack: LessonPack,
  progress: Progress,
  source: LevelSource,
  checkWait: Partial<Record<string, string>>,
  sessions: readonly PlayedSession[] = [],
  games: readonly AnyGame[] = GAMES,
): LevelInfo {
  const position = source.play;
  const nextId = nextStageId(pack, position.stageId);
  const nextStage = pack.curriculum.find((s) => s.id === nextId);
  const rows: GameLevel[] = [];
  for (const game of games) {
    if (!stageReached(game.minStage, position, pack)) continue;
    const pos = stepForGame(game, source.game(game.id), pack);
    const items = stepItems(game.eligible(pack.words, pack), pos.stageId);
    const ladder = gameLadder(sessions, game.id, source.since(game.id), items, progress);
    if (!ladder) continue;
    const next = nextStageId(pack, pos.stageId);
    const canMove = canMoveOn(pack, source.classPos, next, true, MAX_STEPS_AHEAD);
    rows.push({
      game,
      stageId: pos.stageId,
      step: canMove ? ladder : { ...ladder, ready: false },
      waiting: checkWait[game.id] === pos.stageId,
      aheadOfClass: ladder.ready && !canMove && next !== undefined,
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

/** Her bar for one game: 0..1 of the way to the Sfida (core's `Ladder.bar`). */
export function barValue(step: Pick<Ladder, 'bar'>): number {
  return step.bar;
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
  for (const { game, step, stageId } of info.games) {
    const before = best[game.id];
    const kept = before?.stageId === stageId ? before.value : 0;
    const value = Math.max(kept, barValue(step));
    bars[game.id] = { value, ready: step.ready };
    if (value > kept) {
      if (next === best) next = { ...best };
      next[game.id] = { stageId, value };
    }
  }
  return { bars, best: next };
}
