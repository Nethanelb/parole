import { describe, expect, it } from 'vitest';
import { GAMES } from '../games/registry';
import { GAME_PRAISE, praiseFor } from './praise';

describe('praise for effort (S24)', () => {
  it('a round won after a miss: she tried again', () => {
    expect(praiseFor('dettato', [true, false, true])).toBe('lode-riprovato');
  });

  it('otherwise what the game asked of her', () => {
    expect(praiseFor('quale-parola', [true, true])).toBe('lode-ascoltato');
    expect(praiseFor('bdpq', [true])).toBe('lode-guardato');
    expect(praiseFor('leggi-trova', [true])).toBe('lode-letto');
    expect(praiseFor('dettato', [true])).toBe('lode-scritto');
    expect(praiseFor('costruisci-parola', [true])).toBe('lode-costruito');
  });

  it('none after a rest (she was guessing) or an empty session', () => {
    expect(praiseFor('quale-parola', [true, false], { rested: true })).toBeUndefined();
    expect(praiseFor('quale-parola', [])).toBeUndefined();
  });

  it('every game has its praise', () => {
    for (const g of GAMES.filter((x) => x.id !== 'demo')) expect(GAME_PRAISE[g.id]).toBeDefined();
  });
});
