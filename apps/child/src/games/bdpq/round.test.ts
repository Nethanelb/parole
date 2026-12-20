import { loadLanguage } from '@parole/content';
import { buildSession, createRng, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { bdpqGame } from '.';
import { buildRound, eligible, findItem, itemsFor, mirrored } from './round';

const pack = loadLanguage('it');
const item = (id: string) => {
  const i = findItem(id, pack);
  if (!i) throw new Error(`${id} is not an item`);
  return i;
};

describe('bdpq', () => {
  it('has one word and one hear item per mirror letter, whatever the words', () => {
    expect(itemsFor(pack).map((i) => i.id)).toEqual([
      'word:b',
      'hear:b',
      'word:d',
      'hear:d',
      'word:p',
      'hear:p',
      'word:q',
      'hear:q',
    ]);
    expect(eligible([], pack)).toEqual(itemsFor(pack));
    expect(findItem('mano', pack)).toBeUndefined();
  });

  it('offers b d p q once each, with the letter as the answer; never says a letter name', () => {
    for (const i of itemsFor(pack)) {
      for (let seed = 1; seed < 10; seed++) {
        const round = buildRound(i, { pack, rng: createRng(seed) });
        expect([...round.choices].sort()).toEqual(['b', 'd', 'p', 'q']);
        expect(round.correctId).toBe(i.letter);
        expect(JSON.stringify(round.clipIds)).not.toMatch(/\/name/);
        // The revealed word starts with the letter.
        expect(round.revealText.startsWith(i.letter)).toBe(true);
      }
    }
  });

  it('word rounds show a picture and say its word; hear rounds say "ba … banana" (S19b)', () => {
    const w = buildRound(item('word:b'), { pack, rng: createRng(1) });
    expect(w.emoji).toBeTruthy();
    expect(w.clipIds.prompt).toMatch(/^it\/word\/b.*\/normal$/);
    const h = buildRound(item('hear:b'), { pack, rng: createRng(1) });
    expect(h.emoji).toBeUndefined();
    const ids = (h.clipIds.prompt as { ids: readonly string[] }).ids;
    expect(ids[0]).toMatch(/^it\/syllable\/b/);
    expect(ids[1]).toMatch(/^it\/word\/b/);
  });

  it('hints with the picture, never the spelling (it would show the answer)', () => {
    const round = buildRound(item('word:d'), { pack, rng: createRng(1) });
    expect(round.hintShow?.text).toBeUndefined();
    expect(round.hintShow?.emoji).toBe(round.emoji);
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

describe('bdpq mirror letters (S23)', () => {
  it('each letter keeps one anchor word (b banana, d dado, p pera, q quadro)', () => {
    for (const [letter, anchor] of Object.entries(pack.language.shapeAnchors))
      for (let seed = 1; seed <= 10; seed++) {
        const round = buildRound(item(`word:${letter}`), { pack, rng: createRng(seed) });
        expect(round.clipIds.prompt).toBe(`it/word/${anchor}/normal`);
      }
  });

  it('records the mirror pair it tests', () => {
    expect(buildRound(item('word:b'), { pack, rng: createRng(1) }).pair).toBe('B/D');
    expect(buildRound(item('hear:q'), { pack, rng: createRng(1) }).pair).toBe('P/Q');
  });

  it('never puts b and d (or p and q) in back-to-back rounds', () => {
    expect(mirrored('word:b', 'hear:d')).toBe(true);
    expect(mirrored('word:b', 'word:p')).toBe(false);
    for (let seed = 1; seed <= 50; seed++) {
      const plan = buildSession({
        pack,
        progress: emptyProgress(),
        position: { stageId: 'r-d-f-v-b', setBy: 'parent', ts: 0 },
        rng: createRng(seed),
        lastSessionStruggled: false,
        game: bdpqGame,
      });
      for (let i = 1; i < plan.length; i++)
        expect(mirrored(plan[i - 1]?.itemId ?? '', plan[i]?.itemId ?? '')).toBe(false);
    }
  });
});
