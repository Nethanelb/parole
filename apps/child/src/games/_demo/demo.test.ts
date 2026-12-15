import { loadLanguage } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { buildDemoRound, demoGame } from './index';

const pack = loadLanguage('it');
const mano = pack.words.find((w) => w.id === 'mano');

describe('demo game', () => {
  it('builds a round with the word and one other picture', () => {
    if (!mano) throw new Error('mano is missing from the pack');
    const round = buildDemoRound(mano, { pack, rng: createRng(1) });
    expect(round.correctId).toBe('mano');
    expect(round.clipIds).toEqual({ prompt: 'it/word/mano/normal', slow: 'it/word/mano/slow' });
    expect(round.choices).toHaveLength(2);
    expect(round.choices.map((c) => c.id)).toContain('mano');
    const [a, b] = round.choices;
    expect(a?.emoji).not.toBe(b?.emoji);
  });

  it('is pure: the same seed gives the same round', () => {
    if (!mano) throw new Error('mano is missing from the pack');
    const one = demoGame.buildRound(mano, { pack, rng: createRng(7) });
    const two = demoGame.buildRound(mano, { pack, rng: createRng(7) });
    expect(one).toEqual(two);
  });
});
