import { loadLanguage } from '@parole/content';
import { buildSession, createRng, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { leggiTrovaGame } from '.';
import { buildRound, DISTRACTORS, eligible, findItem, itemsFor, pictureLabel } from './round';

const pack = loadLanguage('it');
const item = (i: number) => {
  const it = itemsFor(pack)[i];
  if (!it) throw new Error(`no sentence ${i}`);
  return it;
};
const order = (stage: string | null) => pack.curriculum.find((s) => s.id === stage)?.order ?? 99;

describe('leggi-trova', () => {
  it('plays every sentence of the pack, with its stage', () => {
    const items = eligible(pack.words);
    expect(items).toHaveLength(pack.sentences.length);
    expect(items.every((i) => i.stage === i.sentence.stage)).toBe(true);
    expect(findItem('s001', pack)?.sentence.text).toBe('La rana salta');
    expect(findItem('nope', pack)).toBeUndefined();
  });

  it('offers its picture and 2 others, all different', () => {
    for (const item of itemsFor(pack)) {
      for (let seed = 1; seed < 6; seed++) {
        const round = buildRound(item, { pack, rng: createRng(seed) });
        expect(round.correctId).toBe(item.id);
        expect(round.choices).toHaveLength(1 + DISTRACTORS);
        expect(round.choices.filter((c) => c.id === item.id)).toHaveLength(1);
        expect(new Set(round.choices.map((c) => c.emoji)).size).toBe(round.choices.length);
      }
    }
  });

  it('never plays the sentence by itself, nor reads it after a first miss', () => {
    const round = buildRound(item(0), { pack, rng: createRng(1) });
    expect(round.autoPlay).toBe(false);
    expect(round.clipIds.prompt).toBe('it/sentence/s001/normal');
    expect(round.hintClipIds).toEqual(['it/ui/riprova']);
    expect(round.words).toEqual(['La', 'rana', 'salta']);
  });

  it('labels a picture with the word it shows', () => {
    const mela = pack.sentences.find((s) => s.text === 'Mamma ha una mela');
    expect(mela && pictureLabel(mela, pack)).toBe('mela');
  });

  it('only plays sentences she can read at her stage', () => {
    for (const stageId of ['c-g-hard', 'z-q', 'doubles']) {
      for (let seed = 1; seed <= 20; seed++) {
        const plan = buildSession({
          pack,
          progress: emptyProgress(),
          position: { stageId, setBy: 'parent', ts: 0 },
          rng: createRng(seed),
          lastSessionStruggled: false,
          game: leggiTrovaGame,
        });
        expect(plan).toHaveLength(6);
        for (const r of plan) {
          const s = pack.sentences.find((x) => x.id === r.itemId);
          expect(order(s?.stage ?? null)).toBeLessThanOrEqual(order(stageId));
          // Every word of the sentence is readable too.
          for (const id of s?.wordIds ?? []) {
            const w = pack.words.find((x) => x.id === id);
            expect(order(w?.stage ?? null)).toBeLessThanOrEqual(order(stageId));
          }
        }
      }
    }
  });

  it('is pure: the same seed gives the same round', () => {
    const one = item(3);
    expect(buildRound(one, { pack, rng: createRng(5) })).toEqual(
      buildRound(one, { pack, rng: createRng(5) }),
    );
  });
});
