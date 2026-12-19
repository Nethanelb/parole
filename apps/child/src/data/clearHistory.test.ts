import { describe, expect, it } from 'vitest';
import { createAttemptsRepo } from './attempts';
import { CLEAR_BACKUP_KEY, createClearHistory } from './clearHistory';
import { createProgressRepo } from './progress';
import { createSettingsRepo } from './settings';
import { attempt, testDb } from './testing';

async function setup(times: number[]) {
  const db = testDb();
  const source = () => db;
  const attempts = createAttemptsRepo(source);
  for (const ts of times) await attempts.add(attempt({ ts, itemId: `w${ts}` }));
  const settings = createSettingsRepo(source);
  await settings.set('album', ['w1']);
  await settings.set('unlocked', 'm-p-l');
  await settings.set('homeBars', { 'quale-parola': { stageId: 'vowels', value: 0.5 } });
  return {
    db,
    attempts,
    settings,
    progress: createProgressRepo(source),
    clear: createClearHistory(source),
  };
}

describe('clearHistory (parents: clear practice history, S19b)', () => {
  it('clears only answers since a time and keeps her album and unlocked step', async () => {
    const { attempts, settings, progress, clear } = await setup([10, 20, 30, 40]);
    expect(await clear.clearSince(30, 99)).toBe(2);
    expect((await attempts.all()).map((a) => a.ts)).toEqual([10, 20]);
    expect((await progress.get()).attempts).toBe(2);
    expect(await settings.get('album')).toEqual(['w1']);
    expect(await settings.get('unlocked')).toBe('m-p-l');
    expect(await settings.get('homeBars')).toEqual({});
    expect(await clear.last()).toEqual({ ts: 99, count: 2 });
  });

  it('everything (since 0) also resets her album and unlocked step', async () => {
    const { attempts, settings, progress, clear } = await setup([10, 20]);
    expect(await clear.clearSince(0)).toBe(2);
    expect(await attempts.count()).toBe(0);
    expect((await progress.get()).stars).toBe(0);
    expect(await settings.get('album')).toEqual([]);
    expect(await settings.get('unlocked')).toBeUndefined();
  });

  it('undo puts back the answers and settings, keeping answers played since', async () => {
    const { attempts, settings, progress, clear } = await setup([10, 20]);
    const before = await progress.get();
    await clear.clearSince(0);
    await attempts.add(attempt({ ts: 50 }));
    expect(await clear.undo()).toBe(2);
    expect((await attempts.all()).map((a) => a.ts)).toEqual([10, 20, 50]);
    expect((await progress.get()).attempts).toBe(before.attempts + 1);
    expect(await settings.get('album')).toEqual(['w1']);
    expect(await settings.get('unlocked')).toBe('m-p-l');
    expect(await settings.get('homeBars')).toEqual({
      'quale-parola': { stageId: 'vowels', value: 0.5 },
    });
    expect(await clear.last()).toBeUndefined();
    expect(await clear.undo()).toBe(0);
  });

  it('undo brings a setting that had no stored row back to its default', async () => {
    const { db, settings, clear } = await setup([10]);
    await db.settings.delete('checkWait');
    await clear.clearSince(0);
    await clear.undo();
    expect(await db.settings.get('checkWait')).toBeUndefined();
    expect(await settings.get('checkWait')).toEqual({});
  });

  it('nothing to clear: no backup is made, the previous one stays', async () => {
    const { db, clear } = await setup([10, 20]);
    await clear.clearSince(20, 5);
    expect(await clear.clearSince(1000, 6)).toBe(0);
    expect(await clear.last()).toEqual({ ts: 5, count: 1 });
    expect(await db.settings.get(CLEAR_BACKUP_KEY)).toBeDefined();
  });

  it('keeps her prizes and counts her jars from the stars left (S22e)', async () => {
    const times = Array.from({ length: 25 }, (_, i) => i + 1);
    const { settings, clear } = await setup(times);
    await settings.set('prizes', ['🦄', '🐬']);
    await settings.set('jarMark', 2);
    await clear.clearSince(13);
    expect(await settings.get('prizes')).toEqual(['🦄', '🐬']);
    // 12 stars left: 1 full jar, already counted, so no free pick.
    expect(await settings.get('jarMark')).toBe(1);
    await clear.undo();
    expect(await settings.get('jarMark')).toBe(2);
  });
});
