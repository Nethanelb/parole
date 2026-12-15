import { DEFAULT_MIX } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { requestPersistence } from './persist';
import { createSettingsRepo } from './settings';
import { dbOnce, testDb } from './testing';

describe('settingsRepo', () => {
  it('returns defaults', async () => {
    const repo = createSettingsRepo(dbOnce());
    expect(await repo.get('mix')).toEqual(DEFAULT_MIX);
    expect(await repo.get('album')).toEqual([]);
    expect(await repo.get('position')).toMatchObject({ stageId: 'vowels', setBy: 'auto' });
    expect(await repo.get('testMode')).toBe(false);
    expect(await repo.get('letterCase')).toBe('upper');
  });

  it('stores values', async () => {
    const repo = createSettingsRepo(dbOnce());
    const position = { stageId: 'm-p-l', setBy: 'parent' as const, ts: 1 };
    await repo.set('position', position);
    await repo.set('mix', { current: 0.6, review: 0.3, preview: 0.1 });
    expect(await repo.get('position')).toEqual(position);
    expect((await repo.get('mix')).current).toBe(0.6);
  });

  it('does not share the default mix object', async () => {
    const repo = createSettingsRepo(dbOnce());
    (await repo.get('mix')).current = 1;
    expect(DEFAULT_MIX.current).toBe(0.5);
  });

  it('creates the device and child ids once', async () => {
    const db = testDb();
    const repo = createSettingsRepo(() => db);
    const [a, b] = await Promise.all([repo.ids(), repo.ids()]);
    expect(a.deviceId).toMatch(/^[0-9a-f-]{36}$/);
    expect(a.childId).not.toBe(a.deviceId);
    expect(b).toEqual(a);
    expect(await createSettingsRepo(() => db).get('deviceId')).toBe(a.deviceId);
  });
});

describe('requestPersistence', () => {
  it('asks once and remembers the answer', async () => {
    const repo = createSettingsRepo(dbOnce());
    let calls = 0;
    const storage = {
      persist: async () => {
        calls += 1;
        return true;
      },
    };
    expect(await requestPersistence(storage, repo)).toBe(true);
    expect(await requestPersistence(storage, repo)).toBe(true);
    expect(calls).toBe(1);
    expect(await repo.get('storagePersisted')).toBe(true);
  });

  it('stores null when the browser cannot persist', async () => {
    const repo = createSettingsRepo(dbOnce());
    expect(await requestPersistence({}, repo)).toBeNull();
    expect(await repo.get('storagePersisted')).toBeNull();
  });
});
