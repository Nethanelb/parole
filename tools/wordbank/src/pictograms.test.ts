/** S22c: which ARASAAC hits are offered, and the parents' picks file. */
import { describe, expect, it } from 'vitest';
import {
  type ArasaacHit,
  candidates,
  formatDecisions,
  MAX_CANDIDATES,
  mergePicks,
  parseDecisions,
  parsePickLine,
  pictogramMap,
  reviewPage,
} from './pictograms';

const hit = (id: number, keyword: string, more: Partial<ArasaacHit> = {}): ArasaacHit => ({
  _id: id,
  keywords: [{ keyword }],
  ...more,
});

describe('candidates', () => {
  it('keeps hits whose keyword (or its plural) is exactly the word, best first, each once', () => {
    const hits = [
      hit(1, 'cane'),
      hit(2, 'amare'),
      { _id: 3, keywords: [{ keyword: 'gatto', plural: 'cani' }, { keyword: 'Cane' }] },
      hit(1, 'cane'),
    ];
    expect(candidates('cane', hits)).toEqual([1, 3]);
    expect(candidates('cani', hits)).toEqual([3]);
    expect(candidates('ama', hits)).toEqual([]);
  });

  it('drops violence and sex flags, and stops at the maximum', () => {
    const hits = [hit(1, 'x', { violence: true }), hit(2, 'x', { sex: true })];
    for (let i = 10; i < 20; i++) hits.push(hit(i, 'x'));
    expect(candidates('x', hits)).toEqual([10, 11, 12, 13]);
    expect(candidates('x', hits)).toHaveLength(MAX_CANDIDATES);
  });
});

describe('decisions file', () => {
  it('round-trips picks and "none", sorted, with comments ignored', () => {
    const d = parseDecisions('# head\nsera -\nmora 8360 # a blackberry\n');
    expect([...d]).toEqual([
      ['sera', null],
      ['mora', 8360],
    ]);
    const text = formatDecisions(d);
    expect(text.indexOf('mora 8360')).toBeLessThan(text.indexOf('sera -'));
    expect([...parseDecisions(text)]).toEqual([
      ['mora', 8360],
      ['sera', null],
    ]);
    expect(() => parseDecisions('mora maybe')).toThrow(/bad line/);
  });

  it('the content map keeps picks only', () => {
    expect(
      pictogramMap(
        new Map([
          ['sera', null],
          ['mora', 8360],
        ]),
      ),
    ).toEqual({ mora: 8360 });
  });
});

describe('the copied line', () => {
  it('parses words with an id or "-"; anything else throws', () => {
    expect([...parsePickLine('pictograms: mora=8360 sera=- città=12')]).toEqual([
      ['mora', 8360],
      ['sera', null],
      ['città', 12],
    ]);
    expect(() => parsePickLine('pictograms: mora=abc')).toThrow(/bad pick/);
  });

  it('accepts only offered ids; related forms may share one', () => {
    const offered = new Map([
      ['mora', [1, 2]],
      ['more', [2, 3]],
    ]);
    const merged = mergePicks(new Map([['sera', null]]), new Map([['mora', 2]]), offered);
    expect(merged.get('mora')).toBe(2);
    expect(merged.get('sera')).toBe(null);
    expect(() => mergePicks(new Map(), new Map([['mora', 9]]), offered)).toThrow(/not one of/);
    expect(mergePicks(merged, new Map([['more', 2]]), offered).get('more')).toBe(2);
  });
});

describe('reviewPage', () => {
  it('lists each word with its candidates and "nessuna", escaping text, with the credit', () => {
    const html = reviewPage([{ word: 'm<a', unit: 'M', options: [5, 6] }], '2026-12-18', [
      'img-1.json',
    ]);
    expect(html).toContain('data-word="m&lt;a"');
    expect(html).toContain('value="5"');
    expect(html).toContain('value="-"');
    expect(html).toContain('Sergio Palao');
    expect(html).toContain('["img-1.json"]');
  });
});
