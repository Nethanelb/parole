import { clip, createRng, type Level } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { italianPack } from '../shared';
import {
  buildRound,
  builtAnswer,
  findItem,
  findPart,
  itemsFor,
  kindsFor,
  type LeggoItem,
  tileText,
} from './round';

const item = (id: string): LeggoItem => {
  const it_ = findItem(`lc:${id}`, italianPack);
  if (!it_) throw new Error(`no ${id}`);
  return it_;
};
const ctx = (seed: number, level: Level = 1) => ({
  pack: italianPack,
  rng: createRng(seed),
  level,
});
/** Builds rounds with many seeds until one has this kind. */
function roundOf(id: string, kind: string, level: Level = 3) {
  for (let seed = 1; seed < 200; seed++) {
    const r = buildRound(item(id), ctx(seed, level));
    if (r.kind === kind) return r;
  }
  throw new Error(`no ${kind} round for ${id}`);
}

describe('Leggo e capisco', () => {
  it('plays every sentence with a question, and never shows a picture', () => {
    const items = itemsFor(italianPack);
    expect(items.length).toBe(italianPack.sentences.length);
    for (const i of items) {
      for (const level of [1, 2, 3] as const) {
        const r = buildRound(i, ctx(level, level));
        expect(r.picture ?? false).toBe(false);
        expect(r).not.toHaveProperty('emoji');
      }
    }
  });

  it('opens a kind per level: questions, then sense, then writing', () => {
    const s = item('s024').sentence;
    expect(kindsFor(s, 1)).toEqual(['domanda']);
    expect(kindsFor(s, 2)).toEqual(['domanda', 'senso']);
    expect(kindsFor(s, 3)).toEqual(['domanda', 'senso', 'scrivi']);
    // No nonsense twin: no sense round.
    expect(kindsFor(item('s027').sentence, 3)).toEqual(['domanda', 'scrivi']);
  });

  it('is pure: the same seed gives the same round', () => {
    expect(buildRound(item('s024'), ctx(7, 3))).toEqual(buildRound(item('s024'), ctx(7, 3)));
  });

  it('domanda: the question is spoken, the answer is among 3 written ones', () => {
    const r = roundOf('s024', 'domanda', 1); // Papà ama la mela
    expect(r.question).toMatch(/\?$/);
    expect(r.choices).toHaveLength(3);
    expect(r.choices.map((c) => c.id)).toContain(r.correctId);
    expect(['Papà', 'La mela']).toContain(r.correctId);
    expect(r.autoPlay ?? true).toBe(true);
    expect(String(r.clipIds.prompt)).toMatch(/^it\/sentence\/s024\/q[12]$/);
    // The sentence is heard only after the win.
    expect(r.winClipIds).toEqual([clip.sentence('s024')]);
    expect(r.answerAt).toEqual(r.correctId === 'Papà' ? [0, 0] : [2, 3]);
  });

  it('senso: the sentence and its nonsense twin; the sentence is right', () => {
    const r = roundOf('s024', 'senso', 2);
    expect(r.choices.map((c) => c.text).sort()).toEqual(['La mela ama papà', 'Papà ama la mela']);
    expect(r.correctId).toBe('Papà ama la mela');
    expect(r.clipIds.prompt).toBe(clip.ui('quale-frase'));
  });

  it('scrivi: the sentence plays, its words are shuffled tiles, and it counts as production', () => {
    const r = roundOf('s030', 'scrivi'); // Il topo ama il pane
    expect(r.clipIds.prompt).toBe(clip.sentence('s030'));
    expect(r.production).toBe(true);
    expect(r.tiles.map((t) => t.text).sort()).toEqual(['ama', 'il', 'il', 'pane', 'topo']);
    expect(builtAnswer(r.tiles.map((t) => t.text))).not.toBe(r.correctId);
    const ordered = r.tiles.slice().sort((a, b) => Number(a.id) - Number(b.id));
    expect(builtAnswer(ordered.map((t) => t.text))).toBe(r.correctId);
  });

  it('keeps a name capitalised on its tile, nothing else', () => {
    expect(tileText('Nina', 0)).toBe('nina');
    expect(tileText('Nina', 2)).toBe('Nina');
    expect(tileText('Il', 0)).toBe('il');
  });

  it('finds the answer in the sentence, apostrophes included', () => {
    expect(findPart(['L’aquila', 'vola', 'sul', 'lago'], 'L’aquila')).toEqual([0, 0]);
    expect(findPart(['L’aquila', 'vola', 'sul', 'lago'], 'Sul lago')).toEqual([2, 3]);
    expect(findPart(['Papà', 'ama', 'la', 'mela'], 'Il lupo')).toBeUndefined();
  });

  it('every answer of every sentence is found in it', () => {
    for (const s of italianPack.sentences)
      for (const q of s.questions ?? [])
        expect(findPart(s.text.split(' '), q.answer), `${s.id}: ${q.answer}`).toBeDefined();
  });
});
