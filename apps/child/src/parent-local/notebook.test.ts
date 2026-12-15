import { loadLanguage } from '@parole/content';
import { describe, expect, it } from 'vitest';
import { toNotebookWord } from './notebook';

const curriculum = loadLanguage('it').curriculum;

describe('toNotebookWord', () => {
  it('makes a notebook word with its stage', () => {
    const r = toNotebookWord(
      { word: ' Pipa ', syllables: 'pi-pa', emoji: '🙂', wrote: ' Bipa' },
      curriculum,
    );
    expect(r).toEqual({
      ok: true,
      word: {
        id: 'pipa',
        text: 'pipa',
        syllables: ['pi', 'pa'],
        emoji: '🙂',
        tags: ['notebook'],
        stage: 'm-p-l',
        source: 'notebook',
        reviewed: true,
        wrote: 'bipa',
      },
    });
  });

  it('refuses words that are not letters, and syllables that do not spell the word', () => {
    expect(toNotebookWord({ word: 'a1', syllables: '', emoji: '', wrote: '' }, curriculum)).toEqual(
      { ok: false, error: 'badWord' },
    );
    expect(
      toNotebookWord({ word: 'pipa', syllables: 'pi-po', emoji: '', wrote: '' }, curriculum),
    ).toEqual({ ok: false, error: 'badSyllables' });
  });
});
