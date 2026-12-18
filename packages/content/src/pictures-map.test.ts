/** S22c: the parents' pictogram picks reach the pack, on words with no emoji, each once. */
import { describe, expect, it } from 'vitest';
import map from '../data/it/pictograms.json' with { type: 'json' };
import { loadLanguage } from './load';
import { hasPicture, pictureLabel } from './pictures';

const pack = loadLanguage('it');

describe('pictograms.json', () => {
  it('names only words of the pack, and loadLanguage gives each its pictogram', () => {
    const byId = new Map(pack.words.map((w) => [w.id, w]));
    for (const [id, pictogram] of Object.entries(map as Record<string, number>)) {
      expect(byId.get(id)?.pictogram, id).toBe(pictogram);
      expect(byId.get(id)?.emoji, id).toBe('');
    }
    expect(pack.words.filter((w) => w.pictogram !== undefined).length).toBe(
      Object.keys(map).length,
    );
  });
});

describe('hasPicture and pictureLabel', () => {
  it('an emoji or a pictogram is a picture; the emoji wins in labels', () => {
    expect(hasPicture({ emoji: '', pictogram: undefined })).toBe(false);
    expect(hasPicture({ emoji: '🐶' })).toBe(true);
    expect(hasPicture({ emoji: '', pictogram: 2517 })).toBe(true);
    expect(pictureLabel({ emoji: '', pictogram: 2517 })).toBe('ARASAAC 2517');
    expect(pictureLabel({ emoji: '🐶' })).toBe('🐶');
    expect(pictureLabel({ emoji: '' })).toBe('');
  });
});
