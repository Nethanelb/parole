import { DEFAULT_MIX } from '@parole/core';
import { describe, expect, it } from 'vitest';
import {
  MIX_KEYS,
  MIX_PRESETS,
  type MixPercent,
  presetOf,
  setShare,
  toMix,
  toPercent,
} from './mix';

const sum = (p: Record<string, number>) => Object.values(p).reduce((a, b) => a + b, 0);

describe('mix sliders', () => {
  it('reads the default mix as Bilanciato', () => {
    expect(toPercent(DEFAULT_MIX)).toEqual(MIX_PRESETS.bilanciato);
    expect(presetOf(toPercent(DEFAULT_MIX))).toBe('bilanciato');
    expect(toMix(MIX_PRESETS.bilanciato)).toEqual(DEFAULT_MIX);
  });

  it('always adds up to 100', () => {
    let p: MixPercent = { ...MIX_PRESETS.avanti };
    for (const [key, value] of [
      ['current', 73],
      ['review', 100],
      ['preview', 0],
      ['current', 0],
      ['review', 33],
      ['preview', -20],
      ['current', 150],
    ] as const) {
      p = setShare(p, key, value);
      expect(sum(p)).toBe(100);
      for (const k of MIX_KEYS) expect(p[k]).toBeGreaterThanOrEqual(0);
    }
  });

  it('shares what is left in proportion, or equally from zero', () => {
    expect(setShare(MIX_PRESETS.bilanciato, 'current', 0)).toEqual({
      current: 0,
      review: 60,
      preview: 40,
    });
    expect(setShare({ current: 100, review: 0, preview: 0 }, 'current', 40)).toEqual({
      current: 40,
      review: 30,
      preview: 30,
    });
  });

  it('normalises a mix that does not add up to 1', () => {
    expect(sum(toPercent({ current: 1, review: 1, preview: 1 }))).toBe(100);
    expect(toPercent({ current: 0, review: 0, preview: 0 })).toEqual(MIX_PRESETS.bilanciato);
  });
});
