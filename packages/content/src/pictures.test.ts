/**
 * Pictures must show the word itself, not a neighbour a child would name differently
 * (parents, 2026-12-16: "olio" showed an olive). A word with no fitting emoji has none,
 * so it stays out of the picture games. These pairs were wrong once; never again.
 */
import { describe, expect, it } from 'vitest';
import { loadLanguage } from './load';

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
