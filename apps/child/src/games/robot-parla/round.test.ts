import { loadLanguage, type Word } from '@parole/content';
import { buildSession, createRng, emptyProgress, requiredClips } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { robotParlaGame } from '.';
import { buildRound, eligible, soundLetters } from './round';

const pack = loadLanguage('it');
const word = (id: string): Word => {
  const w = pack.words.find((x) => x.id === id);
  if (!w) throw new Error(`${id} is missing`);
  return w;
};
const robotWords = eligible(pack.words, pack) as Word[];

describe('robot-parla', () => {
  it('only takes short words whose letters each make one sound', () => {
    expect(robotWords.length).toBeGreaterThan(20);
    const ids = robotWords.map((w) => w.id);
    expect(ids).toContain('mano');
    for (const w of robotWords) {
      expect(w.text.length).toBeGreaterThanOrEqual(2);
      expect(w.text.length).toBeLessThanOrEqual(5);
      expect(w.text).not.toMatch(/c[ei]|g[ei]|h|gn|gl|sc|qu|z|(.)\1/);
    }
    for (const id of ['palla', 'gatto']) {
      if (pack.words.some((w) => w.id === id)) expect(ids).not.toContain(id);
    }
  });

  it('has words to play from the first stage with words', () => {
    const early = robotWords.filter((w) => w.stage === 'm-p-l');
    expect(early.length).toBeGreaterThanOrEqual(2);
  });

  it('says the word syllable by syllable in one clip (one voice), then the slow word in the hint', () => {
    const round = buildRound(word('mano'), { pack, rng: createRng(1) });
    expect(round.clipIds.prompt).toBe('it/word/mano/syl');
    expect(round.clipIds.slow).toBe('it/word/mano/syl');
    expect(round.hintClipIds).toEqual(['it/word/mano/syl', 'it/word/mano/slow']);
    expect(round.winClipIds).toEqual(['it/word/mano/normal']);
    // Every robot word's syllable clip exists in the pack.
    const clips = new Set(requiredClips(pack));
    for (const w of robotWords) expect(clips.has(`it/word/${w.id}/syl`), w.id).toBe(true);
  });

  it('every letter of every robot word has a sound clip in the pack', () => {
    const withSound = new Set(pack.letters.filter((l) => l.kind === 'sound').map((l) => l.letter));
    for (const w of robotWords)
      for (const l of soundLetters(w.text)) expect(withSound.has(l), `${w.id}: ${l}`).toBe(true);
    expect(soundLetters('però')).toEqual(['p', 'e', 'r', 'o']);
  });

  it('offers 3 distinct pictures with the word among them', () => {
    for (const w of robotWords) {
      for (let seed = 1; seed < 5; seed++) {
        const round = buildRound(w, { pack, rng: createRng(seed) });
        expect(round.choices).toHaveLength(3);
        expect(round.choices.map((c) => c.id)).toContain(w.id);
        expect(new Set(round.choices.map((c) => c.emoji)).size).toBe(3);
        expect(new Set(round.choices.map((c) => c.id)).size).toBe(3);
      }
    }
  });

  it('is pure', () => {
    const one = buildRound(word('mano'), { pack, rng: createRng(7) });
    expect(buildRound(word('mano'), { pack, rng: createRng(7) })).toEqual(one);
  });

  it('allows preview words (with their meet round)', () => {
    expect(robotParlaGame.allowsPreview).toBe(true);
    const plan = buildSession({
      pack,
      progress: emptyProgress(),
      position: { stageId: 's-t-n', setBy: 'parent', ts: 0 },
      game: robotParlaGame,
      rng: createRng(3),
      lastSessionStruggled: false,
    });
    const ok = new Set(robotWords.map((w) => w.id));
    for (const r of plan) expect(ok.has(r.itemId), r.itemId).toBe(true);
  });
});

describe('levels (S18b)', () => {
  it('level 3 shows 4 pictures, all different', () => {
    const w = robotWords[0] as Word;
    for (let seed = 1; seed <= 20; seed++) {
      expect(buildRound(w, { pack, rng: createRng(seed) }).choices).toHaveLength(3);
      const hard = buildRound(w, { pack, rng: createRng(seed), level: 3 });
      expect(hard.choices).toHaveLength(4);
      expect(new Set(hard.choices.map((c) => c.emoji)).size).toBe(4);
    }
  });
});
