import { loadLanguage, type Word } from '@parole/content';
import { createRng } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { buildRound, eligible } from './round';

const pack = loadLanguage('it');
const word = (id: string): Word => {
  const w = pack.words.find((x) => x.id === id);
  if (!w) throw new Error(`${id} is missing from the pack`);
  return w;
};

describe('una-o-due', () => {
  it('plays every doubles word of the pack, and only those', () => {
    const ids = (eligible(pack.words) as Word[]).map((w) => w.id).sort();
    expect(ids).toEqual(pack.relations.doubles.map((d) => d.correct).sort());
  });

  it('offers the right spelling and its misspelling, once each', () => {
    for (const d of pack.relations.doubles) {
      for (let seed = 1; seed < 6; seed++) {
        const round = buildRound(word(d.correct), { pack, rng: createRng(seed) });
        expect(round.correctId).toBe(word(d.correct).text);
        expect([...round.choices].sort()).toEqual([d.wrong, word(d.correct).text].sort());
      }
    }
  });

  it('shuffles the two spellings by seed', () => {
    const firsts = new Set(
      Array.from(
        { length: 12 },
        (_, s) => buildRound(word('palla'), { pack, rng: createRng(s) }).choices[0],
      ),
    );
    expect(firsts).toEqual(new Set(['palla', 'pala']));
  });

  it('stays playable for a word without a doubles entry', () => {
    const round = buildRound(word('mano'), { pack, rng: createRng(1) });
    expect([...round.choices].sort()).toEqual(['man', 'mano']);
  });

  it('is pure: the same seed gives the same round', () => {
    const one = buildRound(word('gatto'), { pack, rng: createRng(3) });
    expect(buildRound(word('gatto'), { pack, rng: createRng(3) })).toEqual(one);
  });
});
