import { loadLanguage } from '@parole/content';
import { buildSession, createRng, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { bdpqGame } from '.';
import { buildRound, eligible, findItem, itemsFor } from './round';

const pack = loadLanguage('it');
const item = (id: string) => {
  const i = findItem(id, pack);
  if (!i) throw new Error(`${id} is not an item`);
  return i;
};

describe('bdpq', () => {
  it('has one see and one hear item per mirror letter, whatever the words', () => {
    expect(itemsFor(pack).map((i) => i.id)).toEqual([
      'see:b',
      'hear:b',
      'see:d',
      'hear:d',
      'see:p',
      'hear:p',
      'see:q',
      'hear:q',
    ]);
    expect(eligible([], pack)).toEqual(itemsFor(pack));
    expect(findItem('mano', pack)).toBeUndefined();
  });

  it('offers b d p q once each, with the letter as the answer', () => {
    for (const i of itemsFor(pack)) {
      for (let seed = 1; seed < 10; seed++) {
        const round = buildRound(i, { pack, rng: createRng(seed) });
        expect([...round.choices].sort()).toEqual(['b', 'd', 'p', 'q']);
        expect(round.correctId).toBe(i.letter);
        expect(round.clipIds.prompt).toBe(`it/letter/${i.letter}/name`);
      }
    }
  });

  it('see rounds stay silent at the start; hear rounds say the letter', () => {
    expect(buildRound(item('see:b'), { pack, rng: createRng(1) }).autoPlay).toBe(false);
    expect(buildRound(item('hear:b'), { pack, rng: createRng(1) }).autoPlay).toBe(true);
  });

  it('hints and reveals the shape', () => {
    const round = buildRound(item('see:d'), { pack, rng: createRng(1) });
    expect(round.hintKey).toBe('games.bdpq.hint');
    expect(round.hintParams).toEqual({ hint: 'd: pancia a sinistra, asta a destra' });
    expect(round.revealNote).toBe('d: pancia a sinistra, asta a destra');
    expect(round.revealText).toBe('d');
  });

  it('is pure', () => {
    const one = buildRound(item('hear:q'), { pack, rng: createRng(4) });
    expect(buildRound(item('hear:q'), { pack, rng: createRng(4) })).toEqual(one);
  });

  it('the session builder plays 8 alternating letter rounds', () => {
    const plan = buildSession({
      pack,
      progress: emptyProgress(),
      position: { stageId: 'r-d-f-v-b', setBy: 'parent', ts: 0 },
      game: bdpqGame,
      rng: createRng(2),
      lastSessionStruggled: false,
    });
    expect(plan).toHaveLength(8);
    const kinds = plan.map((r) => item(r.itemId).kind);
    for (let i = 1; i < kinds.length; i++) expect(kinds[i]).not.toBe(kinds[i - 1]);
  });
});
