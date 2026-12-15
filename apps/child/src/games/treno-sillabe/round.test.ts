import { loadLanguage } from '@parole/content';
import { buildSession, createRng, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { trenoSillabeGame } from '.';
import {
  buildRound,
  carriages,
  eligible,
  findItem,
  itemsFor,
  meetCard,
  syllablesFor,
  type TrenoItem,
} from './round';

const pack = loadLanguage('it');
const item = (id: string): TrenoItem => {
  const i = findItem(id, pack);
  if (!i) throw new Error(`no item ${id}`);
  return i;
};
const order = (stage: string) => pack.curriculum.find((s) => s.id === stage)?.order ?? 99;
const stageOf = (syl: string) => syllablesFor(pack).find((s) => s.text === syl)?.stage ?? '';

describe('treno-sillabe items', () => {
  it('has every open syllable twice (build and read), at the stage that teaches it', () => {
    const syl = syllablesFor(pack).map((s) => s.text);
    expect(syl.slice(0, 5)).toEqual(['ma', 'me', 'mi', 'mo', 'mu']);
    for (const s of ['ma', 'mu', 'pa', 'ze', 'ce', 'gi', 'go']) expect(syl).toContain(s);
    // q is always "qu"; h has no sound.
    expect(syl.some((s) => s.startsWith('q') || s.startsWith('h'))).toBe(false);
    expect(stageOf('ma')).toBe('m-p-l');
    expect(stageOf('ca')).toBe('c-g-hard');
    expect(stageOf('ce')).toBe('c-g-soft');
    expect(stageOf('zu')).toBe('z-q');
    expect(itemsFor(pack)).toHaveLength(syl.length * 2);
    expect(eligible([], pack)).toEqual(itemsFor(pack));
    expect(item('read:ma').kind).toBe('read');
    expect(findItem('mano', pack)).toBeUndefined();
  });

  it('every syllable has a clip in the required list', async () => {
    const { requiredClips } = await import('@parole/core');
    const ids = new Set(requiredClips(pack));
    for (const s of syllablesFor(pack)) expect(ids.has(`it/syllable/${s.text}`)).toBe(true);
  });
});

describe('treno-sillabe build rounds', () => {
  it('says the syllable and offers one carriage per taught vowel, the right one among them', () => {
    const round = buildRound(item('build:mo'), { pack, rng: createRng(1) });
    expect(round.clipIds.prompt).toBe('it/syllable/mo');
    expect(round.autoPlay).toBeUndefined();
    expect(round.correctId).toBe('mo');
    expect(round.consonant).toBe('m');
    expect(round.choices.map((c) => c.vowel).sort()).toEqual(['a', 'e', 'i', 'o', 'u']);
    expect(round.winClipIds).toEqual(['it/syllable/mo']);
  });

  it('only hooks carriages whose syllable is taught by then (no soft C at hard C)', () => {
    expect(carriages(item('build:ca'), pack).map((c) => c.id)).toEqual(['ca', 'co', 'cu']);
    expect(carriages(item('build:ce'), pack).map((c) => c.id)).toEqual([
      'ca',
      'ce',
      'ci',
      'co',
      'cu',
    ]);
  });
});

describe('treno-sillabe read rounds', () => {
  it('offers 3 distinct sounds with the right one, all taught by the syllable stage', () => {
    for (const i of itemsFor(pack).filter((x) => x.kind === 'read')) {
      for (let seed = 1; seed < 8; seed++) {
        const round = buildRound(i, { pack, rng: createRng(seed) });
        const ids = round.choices.map((c) => c.id);
        expect(ids).toHaveLength(3);
        expect(new Set(ids).size).toBe(3);
        expect(ids).toContain(i.text);
        for (const c of ids) expect(order(stageOf(c))).toBeLessThanOrEqual(order(i.stage));
      }
    }
  });

  it('never says the answer by itself: Ascolta plays the numbered sounds in order', () => {
    const round = buildRound(item('read:na'), { pack, rng: createRng(3) });
    expect(round.autoPlay).toBe(false);
    expect(round.clipIds.prompt).toEqual({
      ids: round.choices.map((c) => c.clipId),
      gapMs: 700,
    });
    expect(round.hintClipIds).toEqual(['it/ui/riprova']);
  });

  it('uses the confusable partner when taught, and records the pair', () => {
    for (let seed = 1; seed < 10; seed++) {
      const na = buildRound(item('read:na'), { pack, rng: createRng(seed) });
      expect(na.choices.map((c) => c.id)).toContain('ma');
      expect(na.pair).toBe('M/N');
    }
    // At m-p-l there is no n yet.
    expect(buildRound(item('read:ma'), { pack, rng: createRng(1) }).pair).toBeUndefined();
  });

  it('is pure', () => {
    const one = buildRound(item('read:te'), { pack, rng: createRng(9) });
    expect(buildRound(item('read:te'), { pack, rng: createRng(9) })).toEqual(one);
  });
});

describe('treno-sillabe sessions', () => {
  it('meets a new syllable with its family', () => {
    const card = meetCard(item('build:sa'), pack, (s) => `<${s}>`);
    expect(card.text).toBe('sa');
    expect(card.clips.normal).toBe('it/syllable/sa');
    expect(card.parts.map((p) => p.text)).toEqual(['sa', 'se', 'si', 'so', 'su']);
    expect(card.parts[0]?.clipId).toBe('it/syllable/sa');
    expect(trenoSillabeGame.meetCard?.(item('read:sa'), pack).label).toBe('Ascolta sa');
  });

  it('at m-p-l plays m p l syllables, alternating kinds, and may preview s t n after a meet', () => {
    let previews = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const plan = buildSession({
        pack,
        progress: emptyProgress(),
        position: { stageId: 'm-p-l', setBy: 'auto', ts: 0 },
        game: trenoSillabeGame,
        rng: createRng(seed),
        lastSessionStruggled: false,
      });
      const scored = plan.filter((r) => r.role !== 'meet');
      expect(scored).toHaveLength(6);
      for (const r of plan) {
        const i = item(r.itemId);
        if (r.role === 'preview' || r.role === 'meet') expect(i.stage).toBe('s-t-n');
        else expect(i.stage).toBe('m-p-l');
      }
      if (plan.some((r) => r.role === 'preview')) {
        previews += 1;
        expect(plan.some((r) => r.role === 'meet')).toBe(true);
      }
    }
    expect(previews).toBeGreaterThan(0);
  });
});
