import { loadLanguage } from '@parole/content';
import { type CurriculumPosition, computeProgress, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { attempt } from '../data/testing';
import { suonoLetteraGame } from '../games/suono-lettera';
import { barValue, homeBars, levelInfo } from './levelProgress';

const pack = loadLanguage('it');
const at = (stageId: string): CurriculumPosition => ({ stageId, setBy: 'parent', ts: 0 });

/** Two right answers an hour apart for each item: mastered (core's `isMastered`). */
function masteredItems(ids: string[]) {
  return computeProgress(
    ids.flatMap((itemId, i) =>
      [0, 1].map((k) =>
        attempt({
          id: `${itemId}-${k}`,
          itemId,
          gameId: 'suono-lettera',
          skill: 'letter-sound',
          correctFirstTry: true,
          ts: 1_000_000 + (i * 2 + k) * 3_600_000,
        }),
      ),
    ),
  );
}

describe('levelInfo', () => {
  it('at the vowels: Il suono della lettera has a Sfida bar, and M P L opens new games', () => {
    const info = levelInfo(pack, emptyProgress(), at('vowels'), {});
    expect(info.games.map((g) => g.game.id)).toEqual(['suono-lettera']);
    expect(info.games[0]?.step).toMatchObject({ mastered: 0, total: 5, needed: 4 });
    expect(info.next?.id).toBe('m-p-l');
    expect(info.next?.newGames.length).toBeGreaterThan(3);
    expect(info.next?.newGames.map((g) => g.id)).not.toContain('suono-lettera');
  });

  it('counts mastered vowels and marks a game waiting after a missed Sfida', () => {
    const progress = masteredItems(['sound:a', 'sound:e', 'sound:i', 'sound:o']);
    const info = levelInfo(pack, progress, at('vowels'), { 'suono-lettera': 'vowels' }, [
      suonoLetteraGame,
    ]);
    expect(info.games[0]).toMatchObject({ step: { mastered: 4, ready: true }, waiting: true });
  });

  it('has no next stage at the last one', () => {
    expect(levelInfo(pack, emptyProgress(), at('sentences'), {}).next).toBeUndefined();
  });
});

describe('homeBars (her bar never moves backwards)', () => {
  const step = (mastered: number) => ({ mastered, total: 5, needed: 4, ready: mastered >= 4 });
  const info = (mastered: number, stageId = 'vowels') => ({
    stageId,
    games: [{ game: suonoLetteraGame, step: step(mastered), waiting: false }],
  });

  it('fills up to the Sfida and stops there', () => {
    expect(barValue(step(2))).toBe(0.5);
    expect(barValue(step(5))).toBe(1);
  });

  it('keeps the best value at the same step after a mistake', () => {
    const first = homeBars(info(3), {});
    expect(first.bars['suono-lettera']?.value).toBe(0.75);
    const after = homeBars(info(2), first.best);
    expect(after.bars['suono-lettera']?.value).toBe(0.75);
    expect(after.best).toBe(first.best);
  });

  it('starts again at a new step', () => {
    const first = homeBars(info(3), {});
    expect(homeBars(info(1, 'm-p-l'), first.best).bars['suono-lettera']?.value).toBe(0.25);
  });
});
