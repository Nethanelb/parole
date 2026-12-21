import { loadLanguage } from '@parole/content';
import { createRng, reachedItems, requiredClips } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { duraDolceGame } from '.';
import { buildRound, cgStart, eligible, findItem, itemsFor, otherSpelling } from './round';

const pack = loadLanguage('it');
const item = (id: string) => {
  const i = findItem(id, pack);
  if (!i) throw new Error(`${id} is missing`);
  return i;
};
const at = (stageId: string) => ({ stageId, setBy: 'parent' as const, ts: 0 });

describe('dura-dolce (S26)', () => {
  it('reads the C/G rule from the first syllable', () => {
    expect(cgStart('casa')).toEqual({ start: 'ca', hardness: 'dura' });
    expect(cgStart('gufo')).toEqual({ start: 'gu', hardness: 'dura' });
    expect(cgStart('chiave')).toEqual({ start: 'chi', hardness: 'dura' });
    expect(cgStart('ghiro')).toEqual({ start: 'ghi', hardness: 'dura' });
    expect(cgStart('cena')).toEqual({ start: 'ce', hardness: 'dolce' });
    expect(cgStart('gelato')).toEqual({ start: 'ge', hardness: 'dolce' });
    expect(cgStart('cigno')).toEqual({ start: 'ci', hardness: 'dolce' });
    // Left out: CIA/GIA (silent i), other letters, C/G before a consonant.
    for (const w of ['ciao', 'giù', 'cielo', 'giallo', 'mano', 'gnomo', 'gli', 'crema', 'chalet'])
      expect(cgStart(w), w).toBeUndefined();
  });

  it('pairs each start before E or I with its other spelling', () => {
    expect(otherSpelling('ce')).toBe('che');
    expect(otherSpelling('chi')).toBe('ci');
    expect(otherSpelling('ghe')).toBe('ge');
    expect(otherSpelling('gi')).toBe('ghi');
    expect(otherSpelling('ca')).toBeUndefined();
  });

  it('plays only once hard and soft C/G are taught; CHE CHI items wait for their unit', () => {
    const items = eligible(pack.words, pack);
    expect(items.every((i) => i.id.startsWith('leggi:') || i.id.startsWith('scrivi:'))).toBe(true);
    const reached = (stage: string) => reachedItems(items, pack, at(stage));
    const soft = reached('c-g-soft');
    const kinds = new Set(soft.map((i) => (i as { kind: string }).kind));
    expect(kinds).toEqual(new Set(['leggi-dura', 'leggi-dolce']));
    expect(
      soft.filter((i) => i.id.startsWith('leggi:') && /dolce/.test((i as { kind: string }).kind))
        .length,
    ).toBeGreaterThanOrEqual(4);
    // CHE CHI is taught with H: then the spelling rounds come in.
    const later = new Set(reached('ch-gh').map((i) => (i as { kind: string }).kind));
    expect(later.has('scrivi')).toBe(true);
    expect(duraDolceGame.minStage).toBe('c-g-soft');
  });

  it('a leggi round: the word written, its start boxed, 🪨 / 🍬 said in turn, no picture first', () => {
    const r = buildRound(item('leggi:cena'), { pack, rng: createRng(1) });
    expect(buildRound(item('leggi:cena'), { pack, rng: createRng(1) })).toEqual(r);
    expect(r.correctId).toBe('dolce');
    expect(r.answers).toEqual(['dura', 'dolce']);
    expect(r.text).toBe('cena');
    expect(r.start).toBe('ce');
    expect(r.picture).toBeUndefined();
    expect(r.clipIds.prompt).toEqual({
      ids: ['it/ui/dura', 'it/ui/dolce'],
      gapMs: 300,
      follow: true,
    });
    // After the answer: the word. The hint: the start, then the word ("ce … cena").
    expect(r.winClipIds).toEqual(['it/word/cena/normal']);
    expect(r.hintShow).toEqual({ text: 'ce' });
    expect(r.hintClipIds).toEqual([{ ids: ['it/syllable/ce', 'it/word/cena/slow'], gapMs: 400 }]);
    expect(buildRound(item('leggi:casa'), { pack, rng: createRng(1) }).correctId).toBe('dura');
  });

  it('a scrivi round: the picture and the word said, two spellings of the start', () => {
    const id = itemsFor(pack).find((i) => i.kind === 'scrivi' && i.wordId === 'chiave')?.id;
    expect(id).toBe('scrivi:chiave');
    const r = buildRound(item(id as string), { pack, rng: createRng(2) });
    expect(r.correctId).toBe('chi');
    expect([...(r.choices ?? [])].sort()).toEqual(['chi', 'ci']);
    expect(r.clipIds.prompt).toBe('it/word/chiave/normal');
    expect(r.picture).toBe(true);
    // The answer moves (S18c).
    const places = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8].map((s) =>
        buildRound(item('scrivi:chiave'), { pack, rng: createRng(s) }).choices?.indexOf('chi'),
      ),
    );
    expect(places.size).toBe(2);
  });

  it('every clip it plays ships with the pack', () => {
    const clips = new Set(requiredClips(pack));
    const ids = (ref: unknown): string[] =>
      typeof ref === 'string' ? [ref] : ((ref as { ids: string[] }).ids ?? []);
    for (const i of eligible(pack.words, pack)) {
      const r = buildRound(i, { pack, rng: createRng(7) });
      for (const ref of [r.clipIds.prompt, ...(r.winClipIds ?? []), ...(r.hintClipIds ?? [])])
        for (const c of ids(ref)) expect(clips.has(c), `${i.id}: ${c}`).toBe(true);
    }
  });
});
