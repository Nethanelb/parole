import type { Word } from '@parole/content';
import { computeProgress, emptyProgress, type WordProgress } from '@parole/core';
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

const wp = (ok: number, ko: number): WordProgress => ({
  ...{ seen: ok + ko + 1, koRecent: 0, okAfterRecentKo: [], firstSeenTs: 0, lastTs: 0 },
  ...{ meets: 1, appearances: ok + ko, previewAppearances: 0, ok, ko },
  ...{ lastKoTs: 0, remembered: 0, recentTries: [], recentMs: [] },
});

describe('stickerState', () => {
  it('is met before any scored round', () => {
    expect(stickerState(wp(0, 0))).toBe('met');
  });

  it('is mastered at 80% first try over 5 or more attempts', () => {
    expect(stickerState(wp(4, 1))).toBe('mastered');
    expect(stickerState(wp(4, 0))).toBe('learning'); // only 4 attempts
    expect(stickerState(wp(7, 3))).toBe('learning'); // 70%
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
