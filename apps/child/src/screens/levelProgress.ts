/**
 * How close each game is to its next level (S22d, S22g): every game has its own ladder (core's
 * `gameLadder`) at the step it plays: good sessions fill the bar, secure items let the Sfida
 * come, weak sessions pause the game. A passed Sfida makes the game harder (its level, up to
 * 3); her Verifica moves her letters. Her home screen shows the bars, never moving backwards
 * (`homeBars`); the parent area shows the numbers.
 */
import type { LessonPack } from '@parole/content';
import {
  type CurriculumPosition,
  gameLadder,
  type Ladder,
  type Level,
  MAX_GAME_LEVEL,
  nextStageId,
  type PlayedSession,
  type Progress,
  stepItems,
} from '@parole/core';
import type { GameKind } from '../data';
import { GAMES, gameReady, stepForGame } from '../games/registry';
import type { AnyGame } from '../games/types';
import { checkKey } from '../session/checkKey';

export interface GameLevel {
  game: AnyGame;
  /** The step this game plays at. */
  stageId: string;
  /** The game's level (1–3): a passed Sfida moves it up. */
  level: Level;
  /** Step and level: a bar or a failed Sfida belongs to one of them. */
  key: string;
  step: Ladder;
  /** She tried this level's Sfida in this game and didn't pass: one normal session first. */
  waiting: boolean;
}

export interface LevelInfo {
  /** Her own step. */
  stageId: string;
  /** Her next step (what a passed Verifica opens); undefined at the last stage. */
  next?: { id: string; label: string };
  /** Games she can play now that have a Sfida at their level. */
  games: GameLevel[];
}

/** Where each game is (data's `Positions`). */
export interface LevelSource {
  classPos: CurriculumPosition;
  play: CurriculumPosition;
  game: (game: GameKind) => CurriculumPosition;
  since: (game: GameKind) => number;
  level: (gameId: string) => Level;
}

/** Every game at one step and level 1 (tests, and before anything is stored). */
export function sameStep(position: CurriculumPosition): LevelSource {
  return {
    classPos: position,
    play: position,
    game: () => position,
    since: () => position.ts,
    level: () => 1,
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
    if (!gameReady(game, position, pack)) continue;
    const level = source.level(game.id);
    if (level >= MAX_GAME_LEVEL) continue;
    const pos = stepForGame(game, source.game(game), pack);
    const items = stepItems(game.eligible(pack.words, pack), pos.stageId);
    const ladder = gameLadder(sessions, game.id, source.since(game), items, progress);
    if (!ladder) continue;
    const key = checkKey(pos.stageId, level);
    rows.push({
      game,
      stageId: pos.stageId,
      level,
      key,
      step: ladder,
      waiting: checkWait[game.id] === key,
    });
  }
  return {
    stageId: position.stageId,
    next: nextId && nextStage ? { id: nextId, label: nextStage.label } : undefined,
    games: rows,
  };
}

/** Her bar for one game: 0..1 of the way to the Sfida (core's `Ladder.bar`). */
export function barValue(step: Pick<Ladder, 'bar'>): number {
  return step.bar;
}

/** The best bar she has reached per game at a step and level (setting `homeBars`, `key`). */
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
  for (const { game, step, key } of info.games) {
    const before = best[game.id];
    const kept = before?.stageId === key ? before.value : 0;
    const value = Math.max(kept, barValue(step));
    bars[game.id] = { value, ready: step.ready };
    if (value > kept) {
      if (next === best) next = { ...best };
      next[game.id] = { stageId: key, value };
    }
  }
  return { bars, best: next };
}
