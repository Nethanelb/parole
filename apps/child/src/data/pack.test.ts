import { loadLanguage, type Word } from '@parole/content';
import { buildSession, type CurriculumPosition, createRng, emptyProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { getActivePack, mergeWords } from './pack';
import { dbOnce, testDb } from './testing';

function word(id: string, over: Partial<Word> = {}): Word {
  return {
    id,
    text: id,
    syllables: [id],
    emoji: '📓',
    tags: [],
    stage: 'm-p-l',
    source: 'notebook',
    reviewed: true,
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
    const merged = mergeWords([word('a'), word('b')], [word('b', { emoji: '!' }), word('c')]);
    expect(merged.map((w) => [w.id, w.emoji])).toEqual([
      ['a', '📓'],
      ['b', '!'],
      ['c', '📓'],
    ]);
  });
});
