import { loadLanguage } from '@parole/content';
import { type CurriculumPosition, reachedItems } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { demoGame } from './_demo';
import {
  findGame,
  firstOpenStep,
  GAMES,
  gamesForTrack,
  OPENING_ORDER,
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

  it('has 18 real games: listening games at any step, reading games by her letters', () => {
    const real = GAMES.filter((g) => g.id !== 'demo');
    expect(real).toHaveLength(18);
    const ids = (track: (typeof TRACKS)[number], stage: string) =>
      gamesForTrack(track, at(stage), base, real).map((g) => g.id);
    // S22g: listening games never wait for her letters.
    const listening = ['quale-parola', 'fai-rima', 'batti-sillabe', 'robot-parla'];
    expect(ids('ascolto', 'vowels')).toEqual(listening);
    expect(ids('ascolto', 's-t-n')).toEqual(listening);
    // Level 1: Il suono della lettera and La prima vocale (and Batti le sillabe, above).
    // S26: Scrivi col dito from the vowels (A E I O U are letters to write too).
    expect(ids('lettere', 'vowels')).toEqual(['prima-vocale', 'suono-lettera', 'scrivi-dito']);
    expect(ids('lettere', 's-t-n')).toEqual([
      'prima-vocale',
      'suono-lettera',
      'scrivi-dito',
      'che-lettera',
    ]);
    expect(ids('lettere', 'r-d-f-v-b')).toEqual([
      'prima-vocale',
      'suono-lettera',
      'scrivi-dito',
      'che-lettera',
      'bdpq',
    ]);
    expect(ids('sillabe', 'vowels')).toEqual([]);
    expect(ids('sillabe', 'm-p-l')).toEqual(['treno-sillabe', 'costruisci-parola']);
    // S26: Dura o dolce? waits for the soft C and G, not just the hard ones.
    expect(ids('sillabe', 'c-g-hard')).toEqual(['treno-sillabe', 'costruisci-parola']);
    expect(ids('sillabe', 'c-g-soft')).toEqual([
      'treno-sillabe',
      'costruisci-parola',
      'dura-dolce',
    ]);
    // M/N needs N, which comes at s-t-n.
    expect(ids('lettere', 'm-p-l')).toEqual(['prima-vocale', 'suono-lettera', 'scrivi-dito']);
    expect(ids('parole', 'm-p-l')).toEqual(['dettato', 'scatole-suoni']);
    expect(ids('parole', 'doubles')).toEqual(['dettato', 'scatole-suoni', 'una-o-due']);
    // S25: Vero o falso? has 4 sentence pairs at M P L.
    expect(ids('frasi', 'vowels')).toEqual([]);
    expect(ids('frasi', 'm-p-l')).toEqual(['leggo-capisco']);
    expect(ids('frasi', 'r-d-f-v-b')).toEqual(['leggo-capisco']);
    expect(ids('frasi', 'c-g-hard')).toEqual(['leggi-trova', 'leggo-capisco', 'separa-parole']);
  });

  it('the opening order holds every real game once, easy to hard (S22g)', () => {
    const real = GAMES.filter((g) => g.id !== 'demo').map((g) => g.id);
    expect([...OPENING_ORDER].sort()).toEqual([...real].sort());
    // S26: Scrivi col dito right after the letter sounds (parents, 2026-12-21).
    expect(OPENING_ORDER.slice(0, 4)).toEqual([
      'suono-lettera',
      'scrivi-dito',
      'prima-vocale',
      'batti-sillabe',
    ]);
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
