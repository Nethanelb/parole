import { loadLanguage } from '@parole/content';
import { buildSession, createRng, emptyProgress, requiredClips } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { veroFalsoGame } from '.';
import { buildRound, FALSE_ID, findItem, itemsFor, TRUE_ID } from './round';

const pack = loadLanguage('it');
const items = itemsFor(pack);
const item = (sid: string) => {
  const i = findItem(`vf:${sid}`, pack);
  if (!i) throw new Error(`${sid} is missing`);
  return i;
};

describe('vero-falso', () => {
  it('plays every sentence with a picture and a false variant, with its own ids', () => {
    expect(items.length).toBe(pack.sentences.length);
    expect(items.every((i) => i.id.startsWith('vf:'))).toBe(true);
    expect(items.filter((i) => i.stage === 'm-p-l').length).toBeGreaterThanOrEqual(4);
  });

  it('is the same round for the same seed; true and false both come up', () => {
    const a = buildRound(item('s028'), { pack, rng: createRng(5) });
    expect(buildRound(item('s028'), { pack, rng: createRng(5) })).toEqual(a);
    const answers = new Set(
      Array.from(
        { length: 30 },
        (_, s) => buildRound(item('s028'), { pack, rng: createRng(s) }).correctId,
      ),
    );
    expect([...answers].sort()).toEqual([FALSE_ID, TRUE_ID].sort());
  });

  it('a false round shows the false sentence and, after the win, the true one with the word boxed', () => {
    const rounds = Array.from({ length: 30 }, (_, s) =>
      buildRound(item('s028'), { pack, rng: createRng(s) }),
    );
    const f = rounds.find((r) => r.correctId === FALSE_ID);
    const t = rounds.find((r) => r.correctId === TRUE_ID);
    expect(f?.words.join(' ')).toBe('Il lupo è sul pino');
    expect(f?.clipIds.prompt).toBe('it/sentence/s028/falso');
    expect(f?.truth).toEqual({ words: ['Il', 'topo', 'è', 'sul', 'pino'], changed: 1 });
    expect(t?.words.join(' ')).toBe('Il topo è sul pino');
    expect(t?.clipIds.prompt).toBe('it/sentence/s028/normal');
    expect(t?.truth).toBeUndefined();
    for (const r of [f, t]) {
      expect(r?.autoPlay).toBe(false);
      expect(r?.winClipIds).toEqual(['it/sentence/s028/normal']);
      // A miss never reads the sentence out: the picture's word appears instead.
      expect(r?.hintClipIds).toEqual(['it/ui/riprova']);
      expect(r?.hintShow).toEqual({ emoji: '🐭', text: 'topo' });
    }
  });

  it("strips an article from the picture's word (L’aquila → aquila)", () => {
    expect(buildRound(item('s020'), { pack, rng: createRng(1) }).pictureWord).toBe('aquila');
  });

  it('every clip it plays exists', () => {
    const clips = new Set(requiredClips(pack));
    for (const i of items)
      for (let s = 0; s < 6; s++) {
        const r = buildRound(i, { pack, rng: createRng(s) });
        expect(clips.has(r.clipIds.prompt as string), `${i.id} ${r.correctId}`).toBe(true);
      }
  });

  it('a session at M P L plays only sentences she can read there', () => {
    const plan = buildSession({
      pack,
      progress: emptyProgress(),
      position: { stageId: 'm-p-l', setBy: 'parent', ts: 0 },
      game: veroFalsoGame,
      rng: createRng(3),
      lastSessionStruggled: false,
    });
    expect(plan.length).toBeGreaterThan(0);
    for (const r of plan) expect(findItem(r.itemId, pack)?.stage, r.itemId).toBe('m-p-l');
  });
});
