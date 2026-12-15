import { loadLanguage, type Sentence } from '@parole/content';
import { buildSession, createRng, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { separaParoleGame } from '.';
import {
  answerOf,
  buildRound,
  eligible,
  findItem,
  gapsOf,
  hintGap,
  isPlayable,
  itemsFor,
  lettersOf,
  splitAt,
  toggleGap,
} from './round';

const pack = loadLanguage('it');
const sentence = (text: string): Sentence => ({
  id: 'x',
  text,
  emoji: '',
  wordIds: [],
  stage: null,
});

describe('separa-parole gaps', () => {
  const words = ['Il', 'cane', 'corre'];
  const letters = lettersOf(words);

  it('runs the letters together and knows where the spaces go', () => {
    expect(letters.join('')).toBe('Ilcanecorre');
    expect(gapsOf(words)).toEqual([2, 6]);
    expect(lettersOf(['è', 'sul'])).toEqual(['è', 's', 'u', 'l']);
    expect(gapsOf(['Il', 'gufo', 'è', 'sul', 'ramo'])).toEqual([2, 6, 7, 10]);
  });

  it('puts a space in and takes it out, keeping gaps sorted', () => {
    let g = toggleGap([], 6, letters.length);
    g = toggleGap(g, 2, letters.length);
    expect(g).toEqual([2, 6]);
    expect(toggleGap(g, 6, letters.length)).toEqual([2]);
    // Outside the letters: ignored.
    for (const bad of [0, -1, letters.length, 1.5])
      expect(toggleGap(g, bad, letters.length)).toEqual(g);
  });

  it('splits and checks', () => {
    expect(splitAt(letters, [2, 6])).toEqual(words);
    expect(splitAt(letters, [])).toEqual(['Ilcanecorre']);
    expect(answerOf(letters, [6, 2])).toBe('Il cane corre');
    expect(answerOf(letters, [2])).toBe('Il canecorre');
    expect(answerOf(letters, [2, 4, 6])).toBe('Il ca ne corre');
  });

  it('hints the first missing gap, else the first extra one', () => {
    expect(hintGap([], [2, 6])).toBe(2);
    expect(hintGap([2], [2, 6])).toBe(6);
    expect(hintGap([2, 4, 6], [2, 6])).toBe(4);
    expect(hintGap([2, 6], [2, 6])).toBeUndefined();
  });
});

describe('separa-parole items and rounds', () => {
  it('only takes sentences of 2-5 words with no apostrophes', () => {
    expect(isPlayable(sentence('Il cane corre'))).toBe(true);
    expect(isPlayable(sentence('Ciao'))).toBe(false);
    expect(isPlayable(sentence('Il gatto nero dorme sul letto'))).toBe(false);
    expect(isPlayable(sentence('L’aquila vola sul lago'))).toBe(false);
    expect(isPlayable(sentence("L'amico corre"))).toBe(false);
    const items = eligible(pack.words);
    expect(items.length).toBeGreaterThan(15);
    expect(items.some((i) => i.id === 's020')).toBe(false);
    expect(findItem('s006', pack)?.words).toEqual(['Il', 'cane', 'corre']);
  });

  it('builds a round whose right answer is the sentence with single spaces', () => {
    for (const item of itemsFor(pack)) {
      const round = buildRound(item, { pack, rng: createRng(1) });
      expect(round.correctId).toBe(item.sentence.text);
      expect(answerOf(round.letters, round.gaps)).toBe(round.correctId);
      expect(round.autoPlay).toBe(false);
      expect(round.winClipIds).toEqual([`it/sentence/${item.id}/normal`]);
    }
  });

  it('only plays sentences she can read', () => {
    const order = (s: string | null) => pack.curriculum.find((c) => c.id === s)?.order ?? 99;
    for (const stageId of ['c-g-hard', 'z-q']) {
      for (let seed = 1; seed <= 10; seed++) {
        const plan = buildSession({
          pack,
          progress: emptyProgress(),
          position: { stageId, setBy: 'parent', ts: 0 },
          rng: createRng(seed),
          lastSessionStruggled: false,
          game: separaParoleGame,
        });
        expect(plan).toHaveLength(6);
        for (const r of plan)
          expect(order(findItem(r.itemId, pack)?.stage ?? null)).toBeLessThanOrEqual(
            order(stageId),
          );
      }
    }
  });
});
