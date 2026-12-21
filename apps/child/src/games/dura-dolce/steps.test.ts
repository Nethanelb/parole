import { loadLanguage } from '@parole/content';
import { clip } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { cgStart } from './round';
import { cardClips, type LessonCard, lessonSteps, summaryClips, teachesH } from './steps';

const pack = loadLanguage('it');
const order = (withH: boolean) =>
  lessonSteps(pack, withH).map((s) => (s.kind === 'card' ? s.start : `summary:${s.letter}`));

describe('the Dura o dolce? lesson', () => {
  it('teaches every combination, C then G, hard first, each letter ending on a summary', () => {
    expect(order(true)).toEqual([
      'ca',
      'co',
      'cu',
      'che',
      'chi',
      'ce',
      'ci',
      'summary:c',
      'ga',
      'go',
      'gu',
      'ghe',
      'ghi',
      'ge',
      'gi',
      'summary:g',
    ]);
  });

  it('leaves CHE CHI / GHE GHI out until that unit is reached', () => {
    expect(order(false)).toEqual([
      'ca',
      'co',
      'cu',
      'ce',
      'ci',
      'summary:c',
      'ga',
      'go',
      'gu',
      'ge',
      'gi',
      'summary:g',
    ]);
    expect(teachesH(new Set(['c-g-hard', 'c-g-soft']))).toBe(false);
    expect(teachesH(new Set(['c-g-hard', 'c-g-soft', 'che-chi']))).toBe(true);
    expect(teachesH(undefined)).toBe(true);
  });

  it('gives each start a picture word that really starts that way', () => {
    const cards = lessonSteps(pack, true).filter((s): s is LessonCard => s.kind === 'card');
    const missing = cards.filter((c) => !c.example).map((c) => c.start);
    // The Italian pack has no picture word starting CHE or GHE: those cards show the start and
    // 🪨 only.
    expect(missing).toEqual(['che', 'ghe']);
    for (const c of cards.filter((x) => x.example)) {
      expect(cgStart(c.example?.text ?? '')?.start).toBe(c.start);
      expect(c.example?.emoji).not.toBe('');
    }
  });

  it('says exactly what is shown: the start, its word, then dura or dolce', () => {
    const ca = lessonSteps(pack, true)[0] as LessonCard;
    expect(cardClips(ca)).toEqual([
      'it/syllable/ca',
      clip.word(ca.example?.wordId ?? ''),
      'it/ui/dura',
    ]);
    const summary = lessonSteps(pack, false)[5];
    if (summary?.kind !== 'summary') throw new Error('expected the C summary');
    expect(summaryClips(summary)).toEqual([
      'it/ui/dura',
      'it/syllable/ca',
      'it/syllable/co',
      'it/syllable/cu',
      'it/ui/dolce',
      'it/syllable/ce',
      'it/syllable/ci',
    ]);
  });
});
