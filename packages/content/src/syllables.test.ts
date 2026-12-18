import { describe, expect, it } from 'vitest';
import words from '../data/it/words.json' with { type: 'json' };
import { syllabify } from './syllables';

const split = (w: string) => syllabify(w).syllables.join('-');

describe('syllabify: consonants', () => {
  it.each([
    ['mano', 'ma-no'],
    ['palla', 'pal-la'],
    ['acqua', 'ac-qua'],
    ['pasta', 'pa-sta'],
    ['finestra', 'fi-ne-stra'],
    ['maschera', 'ma-sche-ra'],
    ['biscotto', 'bi-scot-to'],
    ['libro', 'li-bro'],
    ['sempre', 'sem-pre'],
    ['inglese', 'in-gle-se'],
    ['atleta', 'at-le-ta'],
    ['albero', 'al-be-ro'],
    ['dente', 'den-te'],
    ['instabile', 'in-sta-bi-le'],
    ['bagno', 'ba-gno'],
    ['foglia', 'fo-glia'],
    ['occhio', 'oc-chio'],
    ['pesce', 'pe-sce'],
    ['mangiare', 'man-gia-re'],
    ['perché', 'per-ché'],
    ['il', 'il'],
    ['hanno', 'han-no'],
  ])('%s → %s', (word, want) => {
    expect(split(word)).toBe(want);
    expect(syllabify(word).certain).toBe(true);
  });
});

describe('syllabify: vowel groups', () => {
  it.each([
    ['fiore', 'fio-re'],
    ['cuore', 'cuo-re'],
    ['zaino', 'zai-no'],
    ['leone', 'le-o-ne'],
    ['maiale', 'ma-ia-le'],
    ['aiuola', 'a-iuo-la'],
    ['buio', 'bu-io'],
    ['gioia', 'gio-ia'],
    ['miei', 'miei'],
    ['buoi', 'buoi'],
    ['cielo', 'cie-lo'],
    ['ciliegia', 'ci-lie-gia'],
    ['camicia', 'ca-mi-cia'],
    ['aquila', 'a-qui-la'],
    ['guanto', 'guan-to'],
    ['pinguino', 'pin-gui-no'],
    ['auto', 'au-to'],
    ['giù', 'giù'],
    ['più', 'più'],
    ['papà', 'pa-pà'],
  ])('%s → %s (sure)', (word, want) => {
    expect(split(word)).toBe(want);
    expect(syllabify(word).certain).toBe(true);
  });

  // Unwritten stress decides these: the rule says it isn't sure, so a person settles them.
  it.each([
    ['mio', 'an end "io" (mi-o)'],
    ['zio', 'zi-o'],
    ['sedia', 'se-dia'],
    ['paura', 'pa-u-ra'],
    ['pausa', 'pau-sa'],
    ['triangolo', 'tri-an-go-lo'],
    ['lui', 'one syllable'],
    ['ahi', 'a lone H'],
  ])('%s is not sure (%s)', (word) => {
    const r = syllabify(word);
    expect(r.certain).toBe(false);
    expect(r.why).toBeTruthy();
  });
});

describe('syllabify agrees with the hand-made words', () => {
  // ciao is one syllable at school though A + O usually split; it stays a hand-made word.
  const KNOWN = new Set(['ciao']);
  it('every sure split equals the stored one', () => {
    const wrong = words
      .filter((w) => !KNOWN.has(w.text))
      .filter((w) => syllabify(w.text).certain)
      .filter((w) => split(w.text) !== w.syllables.join('-'))
      .map((w) => `${w.text}: ${w.syllables.join('-')} ≠ ${split(w.text)}`);
    expect(wrong).toEqual([]);
  });
});
