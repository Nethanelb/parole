import { loadLanguage } from '@parole/content';
import { type CurriculumPosition, reachedItems } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { demoGame } from './_demo';
import {
  findGame,
  firstOpenStep,
  GAMES,
  gamesForTrack,
  stageReached,
  type TRACKS,
} from './registry';
import type { AnyGame } from './types';

const base = loadLanguage('it');
const { curriculum } = base;
const at = (stageId: string): CurriculumPosition => ({ stageId, setBy: 'parent', ts: 0 });
const late: AnyGame = { ...demoGame, id: 'dettato', track: 'parole', minStage: 'doubles' };

describe('registry', () => {
  it('registers the demo game in test builds', () => {
    expect(findGame('demo')).toBe(demoGame);
    expect(findGame('nope')).toBeUndefined();
    expect(GAMES.every((g) => curriculum.some((s) => s.id === g.minStage))).toBe(true);
  });

  it('has 13 real games, shown by stage', () => {
    const real = GAMES.filter((g) => g.id !== 'demo');
    expect(real).toHaveLength(13);
    const ids = (track: (typeof TRACKS)[number], stage: string) =>
      gamesForTrack(track, at(stage), base, real).map((g) => g.id);
    expect(ids('ascolto', 'm-p-l')).toEqual(['quale-parola', 'batti-sillabe', 'robot-parla']);
    expect(ids('ascolto', 's-t-n')).toEqual([
      'quale-parola',
      'fai-rima',
      'batti-sillabe',
      'robot-parla',
    ]);
    // Il suono della lettera covers the vowels: there is no separate vowel game.
    expect(ids('lettere', 'vowels')).toEqual(['suono-lettera']);
    expect(ids('lettere', 's-t-n')).toEqual(['suono-lettera', 'che-lettera']);
    expect(ids('lettere', 'r-d-f-v-b')).toEqual(['suono-lettera', 'che-lettera', 'bdpq']);
    expect(ids('sillabe', 'm-p-l')).toEqual(['treno-sillabe', 'costruisci-parola']);
    // M/N needs N, which comes at s-t-n.
    expect(ids('lettere', 'm-p-l')).toEqual(['suono-lettera']);
    expect(ids('parole', 'm-p-l')).toEqual(['dettato']);
    expect(ids('parole', 'doubles')).toEqual(['dettato', 'una-o-due']);
    expect(ids('frasi', 'r-d-f-v-b')).toEqual([]);
    expect(ids('frasi', 'c-g-hard')).toEqual(['leggi-trova', 'separa-parole']);
  });

  it('every game has a session at its first stage', () => {
    // Word games need eligible words; custom items must be reached (sentences have a stage).
    const pack = loadLanguage('it');
    for (const g of GAMES) {
      const words = pack.words.filter(
        (w) =>
          (curriculum.find((s) => s.id === w.stage)?.order ?? 99) <=
          (curriculum.find((s) => s.id === g.minStage)?.order ?? -1),
      );
      const items = reachedItems(g.eligible(words, pack), pack, at(g.minStage));
      expect(items.length, g.id).toBeGreaterThanOrEqual(g.itemsFrom === 'custom' ? 4 : 2);
    }
  });

  it('custom games that allow preview have a meet card', () => {
    for (const g of GAMES) {
      if (g.itemsFrom === 'custom' && g.allowsPreview) expect(g.meetCard, g.id).toBeDefined();
    }
  });

  it('hides games whose first stage is later than hers', () => {
    const games = [demoGame, late];
    expect(gamesForTrack('ascolto', at('vowels'), base, games)).toEqual([]);
    expect(gamesForTrack('ascolto', at('m-p-l'), base, games)).toEqual([demoGame]);
    expect(gamesForTrack('parole', at('s-t-n'), base, games)).toEqual([]);
    expect(gamesForTrack('parole', at('doubles'), base, games)).toEqual([late]);
    expect(gamesForTrack('frasi', at('doubles'), base, games)).toEqual([]);
  });

  it('treats unknown stages as not reached', () => {
    expect(stageReached('m-p-l', at('nowhere'), base)).toBe(false);
    expect(stageReached('nowhere', at('m-p-l'), base)).toBe(false);
  });

  it("opens games by units on her class's order (N L P R, no M)", async () => {
    const { classPack } = await import('@parole/content');
    const pack = classPack(base, { taught: ['vowels', 'n', 'l', 'p', 'r'], newest: ['r'] });
    const real = GAMES.filter((g) => g.id !== 'demo');
    const open = real.filter((g) => stageReached(g.minStage, at('r'), pack)).map((g) => g.id);
    // Word games need any consonant; Che lettera (M/N) and Fai rima wait for M S T.
    expect(open).toEqual(
      expect.arrayContaining(['quale-parola', 'treno-sillabe', 'suono-lettera', 'dettato']),
    );
    expect(open).not.toContain('che-lettera');
    expect(open).not.toContain('fai-rima');
    // In test mode Che lettera plays at the first step where it opens: once M is reached.
    expect(firstOpenStep('s-t-n', pack)).toBe('m');
  });
});
