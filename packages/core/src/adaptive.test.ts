import { describe, expect, it } from 'vitest';
import { wordWeight } from './adaptive';
import { computeProgress, emptyProgress } from './progress';
import { attempt } from './testing';

describe('wordWeight', () => {
  it('ports the prototype: 1 + hard*3 + errors*2', () => {
    const p = computeProgress([
      attempt({ itemId: 'nave', correctFirstTry: false }),
      attempt({ itemId: 'nave', correctFirstTry: false }),
    ]);
    expect(wordWeight({ id: 'mano' }, emptyProgress())).toBe(1);
    expect(wordWeight({ id: 'mano', hard: true }, emptyProgress())).toBe(4);
    expect(wordWeight({ id: 'nave' }, p)).toBe(5);
    expect(wordWeight({ id: 'nave', hard: true }, p)).toBe(8);
  });

  it('an error counts less once she has got the word right 3 times since', () => {
    const miss = attempt({ itemId: 'nave', correctFirstTry: false });
    const hits = Array.from({ length: 3 }, () => attempt({ itemId: 'nave' }));
    expect(wordWeight({ id: 'nave' }, computeProgress([miss, ...hits.slice(0, 2)]))).toBe(3);
    expect(wordWeight({ id: 'nave' }, computeProgress([miss, ...hits]))).toBe(1.5);
  });

  it('orders words sensibly', () => {
    const p = computeProgress([
      attempt({ itemId: 'sole', correctFirstTry: false }),
      attempt({ itemId: 'sole', correctFirstTry: false }),
      attempt({ itemId: 'luna', correctFirstTry: false }),
      attempt({ itemId: 'luna' }),
      attempt({ itemId: 'luna' }),
      attempt({ itemId: 'luna' }),
      attempt({ itemId: 'mano' }),
    ]);
    const words = [
      { id: 'mano' },
      { id: 'luna' },
      { id: 'sole' },
      { id: 'gatto', hard: true },
      { id: 'nuovo' },
    ];
    const order = words
      .slice()
      .sort((a, b) => wordWeight(b, p) - wordWeight(a, p) || a.id.localeCompare(b.id))
      .map((w) => w.id);
    // two recent errors > hard notebook word > an old, fixed error > never wrong
    expect(order).toEqual(['sole', 'gatto', 'luna', 'mano', 'nuovo']);
  });
});
