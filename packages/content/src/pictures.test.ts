/**
 * Pictures must show the word itself, not a neighbour a child would name differently
 * (parents, 2026-12-16: "olio" showed an olive). A word with no fitting emoji has none,
 * so it stays out of the picture games. These pairs were wrong once; never again.
 */
import { describe, expect, it } from 'vitest';
import { FUNCTION_WORDS, loadLanguage } from './load';

/** emoji → what a child calls it, for emojis that were on the wrong word. */
const MISLEADING: Record<string, string> = {
  '🫒': 'oliva',
  '🫐': 'mirtillo',
  '🌰': 'castagna',
  '🔩': 'bullone',
  '🐿️': 'scoiattolo',
  '📏': 'righello',
  '👸': 'principessa',
  '👕': 'maglietta',
  '🥐': 'cornetto',
  '🧸': 'orsacchiotto',
  '📚': 'libri',
  '💧': 'goccia',
  '💡': 'lampadina',
  '🥇': 'medaglia',
  '🍽️': 'piatto',
  '🌆': 'città',
  '🧔': 'barba',
};

const pack = loadLanguage('it');

describe('pictures', () => {
  it('no word shows a picture a child would call something else', () => {
    const wrong = pack.words
      .filter((w) => w.emoji in MISLEADING && MISLEADING[w.emoji] !== w.text)
      .map((w) => `${w.text} ${w.emoji} (${MISLEADING[w.emoji]})`);
    expect(wrong).toEqual([]);
  });

  it('no sentence shows one either', () => {
    const wrong = pack.sentences.filter((s) => s.emoji in MISLEADING).map((s) => s.text);
    expect(wrong).toEqual([]);
  });
});

describe('function words (S22e, parents: "mio, miei, mie… the pictures are very hard")', () => {
  const pack = loadLanguage('it');

  it('never have a picture, so picture games leave them out', () => {
    const pictured = pack.words
      .filter((w) => FUNCTION_WORDS.it.has(w.text))
      .filter((w) => w.emoji !== '' || w.pictogram !== undefined)
      .map((w) => w.text);
    expect(pictured).toEqual([]);
  });

  it('cover the possessives, articles and prepositions in the bank', () => {
    for (const w of ['mio', 'miei', 'mie', 'tuo', 'la', 'gli', 'un', 'di', 'in', 'noi', 'non'])
      expect(FUNCTION_WORDS.it.has(w)).toBe(true);
    // Numbers keep their pictures.
    expect(FUNCTION_WORDS.it.has('uno')).toBe(false);
    expect(FUNCTION_WORDS.it.has('sei')).toBe(false);
  });

  it('are still in the pack for reading and spelling games', () => {
    expect(pack.words.some((w) => w.text === 'mio')).toBe(true);
  });
});
