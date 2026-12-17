import type { Word } from '@parole/content';
import { type Attempt, computeProgress, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { attempt } from '../data/testing';
import { albumStickers, stickerState } from './stickers';

const word = (id: string): Word => ({
  id,
  text: id,
  syllables: [id],
  emoji: '🙂',
  tags: [],
  stage: 'm-p-l',
  source: 'base',
  reviewed: true,
});

const DAY = 86_400_000;
const D0 = Date.UTC(2026, 11, 1, 10);
const on = (d: number, over: Partial<Attempt> = {}) =>
  attempt({ itemId: 'mano', role: 'current', ts: D0 + d * DAY, correctFirstTry: true, ...over });
const state = (log: Attempt[]) => {
  const w = computeProgress(log, { timeZone: 'Europe/Rome' }).words.mano;
  if (!w) throw new Error('no progress');
  return stickerState(w);
};
const spelled = { gameId: 'dettato', skill: 'dictation' } as const;

describe('stickerState (gold = strict mastery: spelled or built on 3 days, one after a gap)', () => {
  it('is met before any scored round', () => {
    expect(state([on(0, { role: 'meet', gameId: 'meet', skill: 'meet' })])).toBe('met');
  });

  it('a whole day of right answers is not gold', () => {
    expect(
      state([0, 0, 0, 0, 0].map((d, i) => on(d, { ...spelled, ts: D0 + i * 3_600_000 }))),
    ).toBe('learning');
  });

  it('spelled right on days 0, 1 and 3 is gold; recognising it is not', () => {
    expect(state([0, 1, 3].map((d) => on(d, spelled)))).toBe('mastered');
    expect(state([0, 1, 3].map((d) => on(d, { gameId: 'quale-parola' })))).toBe('learning');
  });
});

describe('albumStickers', () => {
  it('shows only pack words, oldest first, and marks new ones', () => {
    const progress = computeProgress([
      attempt({ itemId: 'pipa', ts: 30 }),
      attempt({ itemId: 'mano', ts: 10, role: 'meet' }),
      attempt({ itemId: 'see:b', ts: 11 }),
      attempt({ itemId: 'build:ma', ts: 12 }),
      attempt({ itemId: 's001', ts: 13 }),
      attempt({ itemId: 'sound:m', ts: 14 }),
    ]);
    const stickers = albumStickers(progress, [word('pipa'), word('mano'), word('lupo')], ['mano']);
    expect(stickers.map((s) => [s.word.id, s.state, s.isNew])).toEqual([
      ['mano', 'met', false],
      ['pipa', 'learning', true],
    ]);
  });

  it('is empty before she has played', () => {
    expect(albumStickers(emptyProgress(), [word('mano')], [])).toEqual([]);
  });
});
