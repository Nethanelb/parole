import { bankSample, loadLanguage, type Word } from '@parole/content';
import { buildSession, type CurriculumPosition, createRng, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import type { NotebookWord } from './db';
import { createLocalWordsRepo } from './localWords';
import {
  classPosition,
  getActivePack,
  getClassSchool,
  getHardWords,
  getMyStep,
  getSchool,
  mergeWords,
  stepOfUnits,
  unitsAfterPass,
  unitsSetBack,
  unitsUpTo,
} from './pack';

const DAY = 86_400_000;

import { createSettingsRepo } from './settings';
import { dbOnce, testDb } from './testing';

function word(id: string, over: Partial<NotebookWord> = {}): NotebookWord {
  return {
    id,
    text: id,
    syllables: [id],
    emoji: '📓',
    tags: [],
    stage: 'm-p-l',
    source: 'notebook',
    reviewed: true,
    wrote: '',
    ...over,
  };
}

describe('getActivePack', () => {
  // Tests run in Vite's test mode: the base pack holds a sample of the word bank (S22b).
  const baseWords = () => bankSample(loadLanguage('it').words);

  it('is the base pack when there are no notebook words', async () => {
    const pack = await getActivePack(dbOnce());
    expect(pack.words).toEqual(baseWords());
  });

  it('adds notebook words and lets them override base words', async () => {
    const db = testDb();
    const base = loadLanguage('it');
    const existing = base.words[0];
    if (!existing) throw new Error('empty base pack');
    await db.localWords.bulkAdd([
      word(existing.id, { syllables: ['x', 'y'] }),
      word('quaderno', { stage: null }),
    ]);
    const pack = await getActivePack(() => db);
    expect(pack.words).toHaveLength(baseWords().length + 1);
    expect(pack.words.find((w) => w.id === existing.id)).toMatchObject({
      source: 'notebook',
      syllables: ['x', 'y'],
    });
    expect(pack.words.at(-1)?.id).toBe('quaderno');
    expect(pack.words.at(-1)).not.toHaveProperty('wrote');
  });

  it('marks notebook words she misspelled as hard', async () => {
    const source = dbOnce();
    const repo = createLocalWordsRepo(source);
    await repo.put(word('pipa', { wrote: 'bipa' }));
    await repo.put(word('topo'));
    expect([...(await getHardWords(source))]).toEqual(['pipa']);
    await repo.remove('pipa');
    expect((await repo.all()).map((w) => w.id)).toEqual(['topo']);
    expect((await getHardWords(source)).size).toBe(0);
  });

  it('can be passed straight to buildSession', async () => {
    const db = testDb();
    await db.localWords.add(word('pipa'));
    const pack = await getActivePack(() => db);
    const position: CurriculumPosition = { stageId: 'm-p-l', setBy: 'parent', ts: 0 };
    const session = buildSession({
      pack,
      position,
      progress: emptyProgress(),
      rng: createRng(1),
      lastSessionStruggled: false,
    });
    expect(session.length).toBeGreaterThan(0);
  });
});

describe('mergeWords', () => {
  it('keeps base order', () => {
    const plain = (id: string, over: Partial<Word> = {}): Word => ({ ...word(id), ...over });
    const merged = mergeWords([plain('a'), plain('b')], [plain('b', { emoji: '!' }), plain('c')]);
    expect(merged.map((w) => [w.id, w.emoji])).toEqual([
      ['a', '📓'],
      ['b', '!'],
      ['c', '📓'],
    ]);
  });

  it('a notebook word with no emoji keeps the base pictogram; one with an emoji drops it (S22c)', () => {
    const plain = (id: string, over: Partial<Word> = {}): Word => ({ ...word(id), ...over });
    const merged = mergeWords(
      [plain('mora', { emoji: '', pictogram: 8360 }), plain('oro', { emoji: '', pictogram: 6161 })],
      [plain('mora', { emoji: '' }), plain('oro', { emoji: '🥇' })],
    );
    expect(merged.map((w) => [w.id, w.emoji, w.pictogram])).toEqual([
      ['mora', '', 8360],
      ['oro', '🥇', undefined],
    ]);
  });
});

describe('her class units (S20)', () => {
  it('migrates the old class stage: its units, the newest being that stage', async () => {
    const source = dbOnce();
    const settings = createSettingsRepo(source);
    await settings.set('position', { stageId: 's-t-n', setBy: 'parent', ts: 5 });
    expect(await getSchool(settings)).toEqual({
      taught: ['vowels', 'm', 'p', 'l', 's', 't', 'n'],
      newest: ['s', 't', 'n'],
      setBy: 'parent',
      ts: 5,
    });
    // `now` right after the update: no units are assumed yet (S22 drift).
    const pack = await getActivePack(source, undefined, 5);
    expect(pack.curriculum).toEqual(loadLanguage('it').curriculum);
    expect(classPosition(pack, await getSchool(settings)).stageId).toBe('s-t-n');
  });

  it('a new phone starts at the vowels', async () => {
    expect(await getSchool(createSettingsRepo(dbOnce()))).toMatchObject({
      taught: ['vowels'],
      newest: ['vowels'],
    });
  });

  it('ticked units win over the old stage and restage the words', async () => {
    const source = dbOnce();
    const settings = createSettingsRepo(source);
    await settings.set('position', { stageId: 'clusters', setBy: 'parent', ts: 0 });
    await settings.set('schoolUnits', {
      taught: ['n', 'l', 'p', 'r'],
      newest: ['r'],
      setBy: 'parent',
      ts: 9,
    });
    const school = await getSchool(settings);
    expect(school.taught).toEqual(['vowels', 'p', 'l', 'n', 'r']);
    const pack = await getActivePack(source, undefined, 9);
    expect(pack.curriculum.map((s) => s.id).slice(0, 5)).toEqual(['vowels', 'p+l', 'n', 'r', 'm']);
    expect(classPosition(pack, school).stageId).toBe('r');
    expect(pack.words.find((w) => w.id === 'rana')?.stage).toBe('r');
    expect(pack.words.find((w) => w.id === 'mela')?.stage).toBe('m');
  });

  it('S22: two weeks without an update, the next unit is assumed (and kept apart)', async () => {
    const source = dbOnce();
    const settings = createSettingsRepo(source);
    const ts = Date.UTC(2026, 11, 1);
    await settings.set('schoolUnits', { taught: ['m'], newest: ['m'], setBy: 'parent', ts });
    const soon = await getClassSchool(settings, ts + 13 * DAY);
    expect(soon.assumed).toEqual([]);
    const later = await getClassSchool(settings, ts + 14 * DAY);
    expect(later.assumed).toEqual(['p']);
    expect(later.record.taught).toEqual(['vowels', 'm']);
    expect(later.school).toMatchObject({ taught: ['vowels', 'm', 'p'], newest: ['p'] });
    const pack = await getActivePack(source, settings, ts + 14 * DAY);
    expect(classPosition(pack, later.school).stageId).toBe('p');
  });
});

describe('her own step (S22g)', () => {
  const base = loadLanguage('it');
  const mine = (units: string[]) => stepOfUnits(base, units);

  it('is the furthest step whose units (and every earlier one) she has shown', () => {
    expect(mine([])).toBe('vowels');
    expect(mine(unitsUpTo(base, 'vowels'))).toBe('vowels');
    expect(mine(unitsUpTo(base, 'm-p-l'))).toBe('m-p-l');
    // A later unit alone doesn't skip a step she hasn't shown.
    expect(mine([...unitsUpTo(base, 'vowels'), 's'])).toBe('vowels');
  });

  it('a pass adds the next step; a set back goes one step back; none past the last', () => {
    const vowels = unitsUpTo(base, 'vowels');
    const after = unitsAfterPass(base, vowels);
    expect(after && mine(after)).toBe('m-p-l');
    expect(mine(unitsSetBack(base, after ?? []))).toBe('vowels');
    expect(mine(unitsSetBack(base, vowels))).toBe('vowels');
    const last = base.curriculum.slice().sort((a, b) => b.order - a.order)[0]?.id ?? '';
    expect(unitsAfterPass(base, unitsUpTo(base, last))).toBeUndefined();
  });

  it('starts where she played, then the class ticks no longer move it', async () => {
    const source = dbOnce();
    const settings = createSettingsRepo(source);
    const pack = await getActivePack(source, settings);
    const classPos = { stageId: 'm-p-l', setBy: 'parent' as const, ts: 1 };
    const first = await getMyStep(pack, classPos, settings, 5);
    expect(stepOfUnits(pack, first.units)).toBe('m-p-l');
    expect(first).toMatchObject({ since: 5, setBy: 'start' });
    // The class moves on: her own step stays.
    const later = await getMyStep(pack, { ...classPos, stageId: 's-t-n' }, settings, 9);
    expect(later).toEqual(first);
  });
});
