import { loadLanguage } from '@parole/content';
import type { CurriculumPosition } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { demoGame } from './_demo';
import { findGame, GAMES, gamesForTrack, stageReached } from './registry';
import type { AnyGame } from './types';

const curriculum = loadLanguage('it').curriculum;
const at = (stageId: string): CurriculumPosition => ({ stageId, setBy: 'parent', ts: 0 });
const late: AnyGame = { ...demoGame, id: 'dettato', track: 'parole', minStage: 'doubles' };

describe('registry', () => {
  it('registers the demo game in test builds', () => {
    expect(findGame('demo')).toBe(demoGame);
    expect(findGame('nope')).toBeUndefined();
    expect(GAMES.every((g) => curriculum.some((s) => s.id === g.minStage))).toBe(true);
  });

  it('hides games whose first stage is later than hers', () => {
    const games = [demoGame, late];
    expect(gamesForTrack('ascolto', at('vowels'), curriculum, games)).toEqual([]);
    expect(gamesForTrack('ascolto', at('m-p-l'), curriculum, games)).toEqual([demoGame]);
    expect(gamesForTrack('parole', at('s-t-n'), curriculum, games)).toEqual([]);
    expect(gamesForTrack('parole', at('doubles'), curriculum, games)).toEqual([late]);
    expect(gamesForTrack('frasi', at('doubles'), curriculum, games)).toEqual([]);
  });

  it('treats unknown stages as not reached', () => {
    expect(stageReached('m-p-l', at('nowhere'), curriculum)).toBe(false);
    expect(stageReached('nowhere', at('m-p-l'), curriculum)).toBe(false);
  });
});
