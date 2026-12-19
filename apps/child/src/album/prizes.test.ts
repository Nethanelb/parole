import { describe, expect, it } from 'vitest';
import { PRIZE_STICKERS, prizeChoices } from './prizes';

const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length] ?? 0;
};

describe('prize stickers (S22e)', () => {
  it('offers 3 different stickers she does not have yet', () => {
    const owned = PRIZE_STICKERS.slice(0, 30);
    const choices = prizeChoices(owned, seq(0, 0.5, 0.9));
    expect(choices).toHaveLength(3);
    expect(new Set(choices).size).toBe(3);
    for (const c of choices) expect(owned).not.toContain(c);
  });

  it('offers any 3 once she has (nearly) all of them', () => {
    const owned = PRIZE_STICKERS.slice(0, PRIZE_STICKERS.length - 1);
    const choices = prizeChoices(owned, seq(0.1, 0.2, 0.3));
    expect(choices).toHaveLength(3);
    expect(new Set(choices).size).toBe(3);
  });

  it('has no star among them and no repeats', () => {
    expect(PRIZE_STICKERS).not.toContain('⭐');
    expect(new Set(PRIZE_STICKERS).size).toBe(PRIZE_STICKERS.length);
  });
});
