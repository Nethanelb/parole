import { loadLanguage } from '@parole/content';
import type { CurriculumPosition } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { demoGame } from './_demo';
import { findGame, GAMES, gamesForTrack, stageReached, type TRACKS } from './registry';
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

  it('has 6 real games, shown by stage', () => {
    const real = GAMES.filter((g) => g.id !== 'demo');
    expect(real).toHaveLength(6);
    const ids = (track: (typeof TRACKS)[number], stage: string) =>
      gamesForTrack(track, at(stage), curriculum, real).map((g) => g.id);
    expect(ids('ascolto', 'm-p-l')).toEqual(['quale-parola', 'batti-sillabe']);
    expect(ids('ascolto', 's-t-n')).toEqual(['quale-parola', 'fai-rima', 'batti-sillabe']);
    expect(ids('lettere', 's-t-n')).toEqual(['che-lettera']);
    expect(ids('lettere', 'r-d-f-v-b')).toEqual(['che-lettera', 'bdpq']);
    expect(ids('sillabe', 's-t-n')).toEqual(['costruisci-parola']);
    // M/N needs N, which comes at s-t-n.
    expect(ids('lettere', 'm-p-l')).toEqual([]);
  });

  it('every game has a session at its first stage', () => {
    // Custom-item games ignore the words; word games need eligible words.
    for (const g of GAMES) {
      const words = loadLanguage('it').words.filter(
        (w) =>
          (curriculum.find((s) => s.id === w.stage)?.order ?? 99) <=
          (curriculum.find((s) => s.id === g.minStage)?.order ?? -1),
      );
      expect(g.eligible(words).length, g.id).toBeGreaterThanOrEqual(2);
    }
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
