import { loadLanguage } from '@parole/content';
import { buildSession, createRng, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { SYLLABLE_SOUND_GAP_MS } from '../shared';
import { suonoLetteraGame } from '.';
import { buildRound, eligible, exampleWord, findItem, itemsFor, meetCard } from './round';

const pack = loadLanguage('it');
const item = (letter: string) => {
  const i = findItem(`sound:${letter}`, pack);
  if (!i) throw new Error(`${letter} has no item`);
  return i;
};
const stageOrder = (id: string) => pack.curriculum.find((s) => s.id === id)?.order ?? 0;

describe('suono-lettera', () => {
  it('has one item per taught letter with a sound, at its stage, vowels first', () => {
    const items = itemsFor(pack);
    expect(items.map((i) => i.letter).join('')).toBe('aeioulmpnstbdfrvcgqz');
    expect(item('a').stage).toBe('vowels');
    expect(item('m').stage).toBe('m-p-l');
    expect(item('c').stage).toBe('c-g-hard');
    // h is silent: no item.
    expect(findItem('sound:h', pack)).toBeUndefined();
    expect(eligible([], pack)).toEqual(items);
    expect(findItem('mano', pack)).toBeUndefined();
  });

  it('plays the sound (never the name) and has the letter among 3 distinct choices', () => {
    for (const i of itemsFor(pack)) {
      for (let seed = 1; seed < 15; seed++) {
        const round = buildRound(i, { pack, rng: createRng(seed) });
        expect(round.clipIds.prompt).toEqual(
          i.bySyllables
            ? { ids: i.bySyllables.map((s) => `it/syllable/${s}`), gapMs: SYLLABLE_SOUND_GAP_MS }
            : `it/letter/${i.letter}/sound`,
        );
        expect(round.correctId).toBe(i.letter);
        expect(round.choices).toHaveLength(3);
        expect(new Set(round.choices).size).toBe(3);
        expect(round.choices).toContain(i.letter);
      }
    }
  });

  it('says every consonant by its syllables, vowels alone (the voice adds vowels to lone consonants)', () => {
    const by = itemsFor(pack)
      .filter((i) => i.bySyllables)
      .map((i) => i.letter)
      .sort();
    expect(by.join('')).toBe('bcdfglmnpqrstvz');
    // C and G keep their hard sound: never ce ci ge gi.
    expect(item('c').bySyllables).toEqual(['ca', 'co', 'cu']);
    // G keeps its hard sound: ga go gu, never ge gi.
    expect(item('g').bySyllables).toEqual(['ga', 'go', 'gu']);
    const r = buildRound(item('l'), { pack, rng: createRng(1) });
    expect(r.clipIds.prompt).toEqual({
      ids: ['it/syllable/la', 'it/syllable/le', 'it/syllable/li'],
      gapMs: SYLLABLE_SOUND_GAP_MS,
    });
    // The hint plays the syllables again, then the example word.
    expect(r.hintClipIds?.[0]).toEqual(r.clipIds.prompt);
    // A vowel keeps its own sound.
    expect(buildRound(item('a'), { pack, rng: createRng(1) }).clipIds.prompt).toBe(
      'it/letter/a/sound',
    );
  });

  it('meets a syllable letter with "la", then its syllables and an example word to tap', () => {
    const card = meetCard(item('l'), pack, (_k, v) => v, 0);
    expect(card.clips.normal).toBe('it/syllable/la');
    expect(card.parts.slice(0, 3).map((p) => p.clipId)).toEqual([
      'it/syllable/la',
      'it/syllable/le',
      'it/syllable/li',
    ]);
    expect(card.parts.at(-1)?.text.startsWith('l')).toBe(true);
    expect(card.clips.after).toBe(card.parts.at(-1)?.clipId);
    expect(meetCard(item('o'), pack, (_k, v) => v, 0).clips.normal).toBe('it/letter/o/sound');
  });

  it('only offers letters taught by the target letter stage, and never two with one sound', () => {
    for (const i of itemsFor(pack)) {
      for (let seed = 1; seed < 15; seed++) {
        const round = buildRound(i, { pack, rng: createRng(seed) });
        for (const c of round.choices)
          expect(stageOrder(item(c).stage)).toBeLessThanOrEqual(stageOrder(i.stage));
        const ipas = round.choices.map((c) => item(c).ipa);
        expect(new Set(ipas).size).toBe(3);
      }
    }
  });

  it('includes the confusable partner when it is taught, and records the pair', () => {
    for (let seed = 1; seed < 15; seed++) {
      const n = buildRound(item('n'), { pack, rng: createRng(seed) });
      expect(n.choices).toContain('m');
      expect(n.pair).toBe('M/N');
      // m comes before n: no partner yet, so no pair.
      expect(buildRound(item('m'), { pack, rng: createRng(seed) }).pair).toBeUndefined();
    }
    expect(buildRound(item('v'), { pack, rng: createRng(1) }).choices).toContain('f');
  });

  it('hints with how the mouth makes the sound when the language says', () => {
    const m = buildRound(item('m'), { pack, rng: createRng(1) });
    expect(m.hintKey).toBe('games.suono-lettera.hintWordMouth');
    expect(m.hintParams?.hint).toMatch(/labbra/);
    expect(m.revealNote).toMatch(/labbra/);
    expect(buildRound(item('a'), { pack, rng: createRng(1) }).hintKey).toBe(
      'games.suono-lettera.hintWord',
    );
  });

  it('is pure', () => {
    const one = buildRound(item('s'), { pack, rng: createRng(4) });
    expect(buildRound(item('s'), { pack, rng: createRng(4) })).toEqual(one);
  });

  it('meets a new letter with its sound and an easy example word', () => {
    expect(exampleWord('m', pack)?.text.startsWith('m')).toBe(true);
    const card = meetCard(item('m'), pack, (k, v) => `${k}:${v}`);
    expect(card.text).toBe('m');
    expect(card.clips.normal).toBe('it/syllable/ma');
    // "ma … mano": the example word plays right after the first syllable.
    expect(card.clips.after).toBe(`it/word/${exampleWord('m', pack)?.id}/normal`);
    // ma, me, mi, then the example word.
    expect(card.parts).toHaveLength(4);
    // A vowel meets with its own sound.
    expect(meetCard(item('a'), pack, (_k, v) => v).clips.normal).toBe('it/letter/a/sound');
    expect(card.emoji).toBeTruthy();
    expect(suonoLetteraGame.meetCard?.(item('m'), pack).label).toBe('Ascolta il suono della m');
  });

  it('at the vowels stage, plays vowels and may preview m p l through a meet', () => {
    let previews = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const plan = buildSession({
        pack,
        progress: emptyProgress(),
        position: { stageId: 'vowels', setBy: 'auto', ts: 0 },
        game: suonoLetteraGame,
        rng: createRng(seed),
        lastSessionStruggled: false,
      });
      expect(plan.filter((r) => r.role !== 'meet')).toHaveLength(6);
      for (const r of plan) {
        const letter = r.itemId.slice('sound:'.length);
        if (r.role === 'preview' || r.role === 'meet') {
          expect(['m-p-l', 's-t-n']).toContain(item(letter).stage);
        } else expect(item(letter).stage).toBe('vowels');
      }
      if (plan.some((r) => r.role === 'preview')) {
        previews += 1;
        expect(plan.some((r) => r.role === 'meet')).toBe(true);
      }
    }
    expect(previews).toBeGreaterThan(0);
  });
});

describe('levels (S18b)', () => {
  it('level 3 offers 4 letters once she knows enough letters, levels 1-2 offer 3', () => {
    for (let seed = 1; seed <= 20; seed++) {
      expect(buildRound(item('l'), { pack, rng: createRng(seed) }).choices).toHaveLength(3);
      expect(buildRound(item('l'), { pack, rng: createRng(seed), level: 2 }).choices).toHaveLength(
        3,
      );
      const hard = buildRound(item('l'), { pack, rng: createRng(seed), level: 3 });
      expect(hard.choices).toHaveLength(4);
      expect(hard.choices).toContain('l');
      expect(new Set(hard.choices).size).toBe(4);
    }
  });
});

describe('suono-lettera against memorising (S18c)', () => {
  it('rotates the example word on each meet (L: not always "lama")', () => {
    const label = (_k: string, v: string) => v;
    const texts = [0, 1, 2].map((v) => meetCard(item('l'), pack, label, v).parts.at(-1)?.text);
    expect(new Set(texts).size).toBe(3);
    for (const t of texts) expect(t?.startsWith('l')).toBe(true);
    expect(exampleWord('l', pack, 0)?.id).toBe(exampleWord('l', pack)?.id);
  });

  it('takes the look-alike she mixes up most as the distractor', () => {
    // Italian has one look-alike per letter; a language with two (d: b and p) shows the order.
    const two = {
      ...pack,
      language: {
        ...pack.language,
        confusablePairs: [...pack.language.confusablePairs, ['d', 'p'] as [string, string]],
      },
    };
    const pairs = { 'D/P': { ok: 0, ko: 3 }, 'B/D': { ok: 2, ko: 0 } };
    for (let seed = 1; seed <= 20; seed++) {
      const round = buildRound(item('d'), { pack: two, rng: createRng(seed), pairs });
      expect(round.pair).toBe('D/P');
      expect(round.choices).toContain('p');
    }
  });
});

describe('suono-lettera hints (S18c)', () => {
  it('after a miss, plays the sound and a rotating example word', () => {
    const words = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const round = buildRound(item('l'), { pack, rng: createRng(seed) });
      const word = round.hintParams?.word ?? '';
      expect(word.startsWith('l')).toBe(true);
      expect(round.hintClipIds?.[0]).toBe(round.clipIds.prompt);
      words.add(word);
    }
    expect(words.size).toBeGreaterThan(2);
  });
});
