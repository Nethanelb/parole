import { loadLanguage, type Word } from '@parole/content';
import { buildSession, type CurriculumPosition, createRng, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import type { NotebookWord } from './db';
import { createLocalWordsRepo } from './localWords';
import { classPosition, getActivePack, getHardWords, getSchool, mergeWords } from './pack';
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
  it('is the base pack when there are no notebook words', async () => {
    const pack = await getActivePack(dbOnce());
    expect(pack.words).toEqual(loadLanguage('it').words);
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
    expect(pack.words).toHaveLength(base.words.length + 1);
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
    const pack = await getActivePack(source);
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
    const pack = await getActivePack(source);
    expect(pack.curriculum.map((s) => s.id).slice(0, 5)).toEqual(['vowels', 'p+l', 'n', 'r', 'm']);
    expect(classPosition(pack, school).stageId).toBe('r');
    expect(pack.words.find((w) => w.id === 'rana')?.stage).toBe('r');
    expect(pack.words.find((w) => w.id === 'mela')?.stage).toBe('m');
  });
});
