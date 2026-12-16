import { loadLanguage } from '@parole/content';
import { buildSession, createRng, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { suonoLetteraGame } from '.';
import {
  buildRound,
  EXAMPLE_GAP_MS,
  eligible,
  exampleWord,
  exampleWords,
  findItem,
  itemsFor,
  meetCard,
  soundExamples,
} from './round';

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

  it('plays a sound of the letter (never the name), then a word starting with it, and has the letter among 3 choices', () => {
    for (const i of itemsFor(pack)) {
      for (let seed = 1; seed < 15; seed++) {
        const round = buildRound(i, { pack, rng: createRng(seed) });
        const prompt = round.clipIds.prompt as { ids: readonly string[]; gapMs: number };
        const [sound, word] = prompt.ids;
        if (i.bySyllables) {
          expect(i.bySyllables.map((s) => `it/syllable/${s}`)).toContain(sound);
        } else expect(sound).toBe(`it/letter/${i.letter}/sound`);
        expect(word).toMatch(new RegExp(`^it/word/${i.letter}`));
        expect(prompt.gapMs).toBe(EXAMPLE_GAP_MS);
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
    // A vowel keeps its own sound.
    const a = buildRound(item('a'), { pack, rng: createRng(1) }).clipIds.prompt;
    expect((a as { ids: readonly string[] }).ids[0]).toBe('it/letter/a/sound');
  });

  it('every letter has a word for what she hears (S19b: "pe … pera", never a sound alone)', () => {
    for (const i of itemsFor(pack)) {
      const ex = soundExamples(i, pack);
      expect(ex.length, i.letter).toBeGreaterThan(0);
      for (const e of ex) {
        const text = e.word.text.toLowerCase().normalize('NFD');
        expect(text.startsWith(e.syllable ?? i.letter), `${e.syllable} ${e.word.text}`).toBe(true);
      }
    }
    // "pi" is not the start of "piuma" (a glide), and the hint shows "pe · pera"-style text.
    expect(soundExamples(item('p'), pack).map((e) => e.word.id)).not.toContain('piuma');
    const r = buildRound(item('p'), { pack, rng: createRng(2) });
    expect(r.hintShow?.text).toMatch(/^p[aeiou] · p/);
    expect(r.hintShow?.emoji).toBeTruthy();
    // The hint says the same thing, the word slowly.
    const hint = r.hintClipIds?.[0] as { ids: readonly string[] };
    expect(hint.ids[1]).toMatch(/\/slow$/);
  });

  it('meets a consonant with a row per syllable: syllable, picture and word (S19b)', () => {
    const card = meetCard(item('p'), pack, (_k, v) => v, 0);
    expect(card.text).toBe('p');
    // Tapping the letter says all its syllables.
    // O and U came in after the parents picked their takes (S19b); TO had none right.
    expect(card.clips.sequence).toEqual(
      ['pa', 'pe', 'pi', 'po', 'pu'].map((s) => `it/syllable/${s}`),
    );
    expect(item('t').bySyllables).toEqual(['ta', 'te', 'ti', 'tu']);
    // A row for each syllable that has a picture word starting with it.
    expect(card.parts.map((p) => p.text)).toEqual(expect.arrayContaining(['pa', 'pe', 'pi', 'po']));
    for (const part of card.parts) {
      expect(part.word?.startsWith(part.text)).toBe(true);
      expect(part.emoji).toBeTruthy();
      expect(part.thenClipId).toMatch(/^it\/word\/p/);
    }
    // A vowel: its sound, then its word ("o … oca").
    const o = meetCard(item('o'), pack, (_k, v) => v, 0);
    expect(o.clips.normal).toBe('it/letter/o/sound');
    expect(o.clips.after).toMatch(/^it\/word\/o/);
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

  it('meets a new letter with each of its syllables and a word', () => {
    expect(exampleWord('m', pack)?.text.startsWith('m')).toBe(true);
    const card = meetCard(item('m'), pack, (k, v) => `${k}:${v}`);
    expect(card.text).toBe('m');
    expect(card.clips.sequence?.[0]).toBe('it/syllable/ma');
    expect(card.parts.length).toBeGreaterThan(0);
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
  it('rotates the example words on each meet (L: not always "lama")', () => {
    const label = (_k: string, v: string) => v;
    const rows = [0, 1, 2].map((v) =>
      meetCard(item('l'), pack, label, v)
        .parts.map((p) => p.word)
        .join(),
    );
    expect(new Set(rows).size).toBeGreaterThan(1);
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
  it('after a miss, says the same syllable and word slowly; the word rotates between rounds', () => {
    const words = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const round = buildRound(item('l'), { pack, rng: createRng(seed) });
      const word = round.hintParams?.word ?? '';
      expect(word.startsWith('l')).toBe(true);
      expect(round.clipIds.slow).toEqual(round.hintClipIds?.[0]);
      words.add(word);
    }
    expect(words.size).toBeGreaterThan(2);
  });

  it('never uses a word whose first letter makes another sound (S19b: "uovo" for U)', () => {
    const ids = (l: string) => exampleWords(l, pack).map((w) => w.id);
    expect(ids('u')).not.toContain('uovo');
    expect(ids('u')).toContain('uva');
    expect(ids('g')).not.toContain('gelato');
    expect(ids('g')).not.toContain('giraffa');
    expect(ids('c')).not.toContain('ciliegia');
    expect(ids('c')).not.toContain('cigno');
    expect(ids('s')).not.toContain('scivolo');
    expect(ids('s')).not.toContain('sci');
  });
});
