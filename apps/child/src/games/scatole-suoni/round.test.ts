import { loadLanguage, type Word } from '@parole/content';
import { buildSession, createRng, emptyProgress, requiredClips } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { scatoleSuoniGame } from '.';
import { buildRound, eligible, lettersOf, spellWith, taughtLetters } from './round';

const pack = loadLanguage('it');
const word = (id: string): Word => {
  const w = pack.words.find((x) => x.id === id);
  if (!w) throw new Error(`${id} is missing`);
  return w;
};
const words = eligible(pack.words, pack) as Word[];
const vowels = new Set(pack.language.vowels);

describe('scatole-suoni', () => {
  it('takes simply decodable picture words of 2 to 6 letters', () => {
    const ids = words.map((w) => w.id);
    expect(ids).toContain('luna');
    expect(ids).toContain('mela');
    for (const w of words) {
      expect(lettersOf(w).length).toBeGreaterThanOrEqual(2);
      expect(lettersOf(w).length).toBeLessThanOrEqual(6);
      expect(w.text).not.toMatch(/c[ei]|g[ei]|h|gn|gl|sc|qu|z|(.)\1/);
    }
    expect(ids).not.toContain('gatto');
    expect(words.filter((w) => w.stage === 'm-p-l').length).toBeGreaterThanOrEqual(4);
  });

  it('is the same round for the same seed, one box per letter grouped by syllable', () => {
    const a = buildRound(word('luna'), { pack, rng: createRng(4) });
    expect(buildRound(word('luna'), { pack, rng: createRng(4) })).toEqual(a);
    expect(a.correctId).toBe('luna');
    expect(a.boxes.map((b) => [b.letter, b.syllable])).toEqual([
      ['l', 0],
      ['u', 0],
      ['n', 1],
      ['a', 1],
    ]);
    expect(a.syllables).toEqual(['lu', 'na']);
    expect(a.syllableClips).toEqual(['it/syllable/lu', 'it/syllable/na']);
  });

  it('level 1: 2 tiles per box, the letter and one of its own kind that is not a look-alike', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = buildRound(word('mano'), { pack, rng: createRng(seed) });
      expect(r.production).toBe(false);
      for (const b of r.boxes) {
        expect(b.tiles).toHaveLength(2);
        expect(b.tiles.map((t) => t.letter)).toContain(b.letter);
        const other = b.tiles.find((t) => t.letter !== b.letter)?.letter ?? '';
        expect(vowels.has(other), `${b.letter}/${other}`).toBe(vowels.has(b.letter));
        if (b.letter === 'm') expect(other).not.toBe('n');
      }
    }
  });

  it('level 2: 3 tiles, with the look-alike, and the round counts as production', () => {
    const r = buildRound(word('mano'), { pack, rng: createRng(2), level: 2 });
    expect(r.production).toBe(true);
    for (const b of r.boxes) expect(b.tiles).toHaveLength(3);
    expect(r.boxes[0]?.tiles.map((t) => t.letter)).toContain('n');
  });

  it('tiles only show letters taught by the word, except a look-alike at level 2', () => {
    const taught = taughtLetters(word('mela'), pack);
    expect([...taught].sort().join('')).toBe('aeilmopu');
    for (let seed = 1; seed <= 20; seed++) {
      const r = buildRound(word('mela'), { pack, rng: createRng(seed) });
      for (const b of r.boxes) for (const t of b.tiles) expect(taught.has(t.letter)).toBe(true);
    }
  });

  it('a wrong tile reports the word with that letter in its box, a full answer the word', () => {
    expect(spellWith(['m', 'a', 'n', 'o'], 0, 'n')).toBe('nano');
  });

  it('hints say the word syllable by syllable; every clip it plays exists', () => {
    const clips = new Set(requiredClips(pack));
    for (const w of words) {
      const r = buildRound(w, { pack, rng: createRng(1) });
      expect(r.hintClipIds).toEqual([`it/word/${w.id}/syl`]);
      for (const id of [...r.syllableClips, ...(r.hintClipIds as string[])])
        expect(clips.has(id), `${w.id}: ${id}`).toBe(true);
    }
  });

  it('a session at S T N plays only its words', () => {
    const plan = buildSession({
      pack,
      progress: emptyProgress(),
      position: { stageId: 's-t-n', setBy: 'parent', ts: 0 },
      game: scatoleSuoniGame,
      rng: createRng(3),
      lastSessionStruggled: false,
    });
    const ok = new Set(words.map((w) => w.id));
    expect(plan.length).toBeGreaterThan(0);
    for (const r of plan) if (r.role !== 'meet') expect(ok.has(r.itemId), r.itemId).toBe(true);
  });
});
