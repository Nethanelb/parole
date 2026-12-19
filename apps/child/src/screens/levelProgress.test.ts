import { loadLanguage } from '@parole/content';
import {
  type Attempt,
  type CurriculumPosition,
  computeProgress,
  emptyProgress,
  type Ladder,
  splitSessions,
} from '@parole/core';
import { describe, expect, it } from 'vitest';
import { attempt } from '../data/testing';
import { suonoLetteraGame } from '../games/suono-lettera';
import { barValue, type GameLevel, homeBars, levelInfo, sameStep } from './levelProgress';

const pack = loadLanguage('it');
const at = (stageId: string): CurriculumPosition => ({ stageId, setBy: 'parent', ts: 0 });
const VOWELS = ['sound:a', 'sound:e', 'sound:i', 'sound:o', 'sound:u'];
const T0 = Date.UTC(2026, 11, 1, 10);

/** `n` sessions of Il suono della lettera on the vowels, an hour apart, `right` of 5 right each. */
function sessions(n: number, right = 5): Attempt[] {
  return Array.from({ length: n }, (_, s) =>
    VOWELS.map((itemId, i) =>
      attempt({
        itemId,
        gameId: 'suono-lettera',
        skill: 'letter-sound',
        correctFirstTry: i < right,
        ts: T0 + s * 3_600_000 + i * 20_000,
      }),
    ),
  ).flat();
}

function info(log: Attempt[], checkWait: Partial<Record<string, string>> = {}) {
  return levelInfo(
    pack,
    computeProgress(log),
    sameStep(at('vowels')),
    checkWait,
    splitSessions(log),
    [suonoLetteraGame],
  );
}

describe('levelInfo (S22d: each game its own ladder)', () => {
  it('at the vowels: Il suono della lettera and the listening games have bars; next is M P L', () => {
    const all = levelInfo(pack, emptyProgress(), sameStep(at('vowels')), {});
    // S22g: listening games don't wait for her letters (their own step: the first words).
    expect(all.games.map((g) => g.game.id)).toContain('suono-lettera');
    expect(all.games.map((g) => g.game.id)).toContain('batti-sillabe');
    expect(all.games.map((g) => g.game.id)).not.toContain('dettato');
    const suono = all.games.find((g) => g.game.id === 'suono-lettera');
    expect(suono?.step).toMatchObject({ good: 0, needed: 5, total: 5, bar: 0 });
    expect(suono?.level).toBe(1);
    expect(all.next?.id).toBe('m-p-l');
  });

  it('the bar moves on her first day: one part per good session', () => {
    expect(info(sessions(1, 4)).games[0]?.step.bar).toBeCloseTo(0.2);
    expect(info(sessions(2, 4)).games[0]?.step.bar).toBeCloseTo(0.4);
  });

  it('4 great sessions are enough for the Sfida', () => {
    const row = info(sessions(4)).games[0];
    expect(row?.step).toMatchObject({ good: 4, needed: 4, sessionsOk: true, ready: true, bar: 1 });
  });

  it('a session under 80% does not count; 2 under 60% pause the game', () => {
    expect(info([...sessions(3), ...sessions(1, 3)]).games[0]?.step.good).toBe(3);
    const paused = info(sessions(2, 2)).games[0]?.step;
    expect(paused).toMatchObject({ paused: true, ready: false });
  });

  it('marks a game waiting after a missed Sfida at its level', () => {
    expect(info(sessions(4), { 'suono-lettera': 'vowels@1' }).games[0]?.waiting).toBe(true);
    expect(info(sessions(4), { 'suono-lettera': 'vowels@2' }).games[0]?.waiting).toBe(false);
  });

  it('a Sfida moves the game a level up; at level 3 there is no more Sfida (S22g)', () => {
    const log = sessions(4);
    const at2 = { ...sameStep(at('vowels')), level: () => 2 as const };
    const row = levelInfo(pack, computeProgress(log), at2, {}, splitSessions(log), [
      suonoLetteraGame,
    ]).games[0];
    expect(row).toMatchObject({ level: 2, key: 'vowels@2' });
    const at3 = { ...sameStep(at('vowels')), level: () => 3 as const };
    expect(
      levelInfo(pack, computeProgress(log), at3, {}, splitSessions(log), [suonoLetteraGame]).games,
    ).toEqual([]);
  });

  it('has no next stage at the last one', () => {
    expect(levelInfo(pack, emptyProgress(), sameStep(at('sentences')), {}).next).toBeUndefined();
  });
});

describe('homeBars (her bar never moves backwards)', () => {
  const step = (bar: number): Ladder => ({
    good: 0,
    needed: 5,
    secure: 0,
    secureNeeded: 4,
    total: 5,
    paused: false,
    sessionsOk: bar >= 1,
    ready: bar >= 1,
    bar,
  });
  const row = (bar: number, stageId = 'vowels'): { stageId: string; games: GameLevel[] } => ({
    stageId,
    games: [
      {
        game: suonoLetteraGame,
        stageId,
        level: 1,
        key: `${stageId}@1`,
        step: step(bar),
        waiting: false,
      },
    ],
  });

  it('shows the ladder bar', () => {
    expect(barValue(step(0.4))).toBe(0.4);
  });

  it('keeps the best value at the same step after a weak session', () => {
    const first = homeBars(row(0.6), {});
    expect(first.bars['suono-lettera']?.value).toBe(0.6);
    const after = homeBars(row(0.4), first.best);
    expect(after.bars['suono-lettera']?.value).toBe(0.6);
    expect(after.best).toBe(first.best);
  });

  it('starts again at the game’s new step', () => {
    const first = homeBars(row(0.6), {});
    expect(homeBars(row(0.2, 'm-p-l'), first.best).bars['suono-lettera']?.value).toBe(0.2);
  });
});
