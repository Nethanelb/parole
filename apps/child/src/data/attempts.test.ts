import { computeProgress } from '@parole/core';
import { describe, expect, it } from 'vitest';
import { createAttemptsRepo } from './attempts';
import { createProgressRepo } from './progress';
import { attempt, dbOnce, testDb } from './testing';

describe('attemptsRepo', () => {
  it('lists attempts since a time, in log order', async () => {
    const repo = createAttemptsRepo(dbOnce());
    const [a, b, c] = [attempt({ ts: 30 }), attempt({ ts: 10 }), attempt({ ts: 20 })];
    for (const x of [b, c, a]) await repo.add(x);
    expect((await repo.since(20)).map((x) => x.ts)).toEqual([20, 30]);
  });

  it('clearAll deletes every attempt and the snapshot (parent "clear practice history")', async () => {
    const db = testDb();
    const repo = createAttemptsRepo(() => db);
    for (const ts of [1, 2, 3]) await repo.add(attempt({ ts }));
    await repo.clearAll();
    expect(await repo.count()).toBe(0);
    expect(await db.progress.get('snapshot')).toBeUndefined();
    expect((await createProgressRepo(() => db).get()).stars).toBe(0);
  });

  it('writes the attempt and the snapshot together', async () => {
    const db = testDb();
    const repo = createAttemptsRepo(() => db);
    const a = attempt();
    const progress = await repo.add(a);

    expect(await db.attempts.get(a.id)).toEqual({ ...a, synced: 0 });
    const snap = await db.progress.get('snapshot');
    expect(snap?.progress).toEqual(progress);
    expect(snap?.progress.attempts).toBe(1);
    expect(snap?.lastAttemptTs).toBe(a.ts);
  });

  it('writes neither when the snapshot update fails', async () => {
    const db = testDb();
    await createAttemptsRepo(() => db).add(attempt());
    const failing = createAttemptsRepo(() => db, {
      apply: () => {
        throw new Error('boom');
      },
    });

    await expect(failing.add(attempt({ id: 'lost' }))).rejects.toThrow('boom');
    expect(await db.attempts.get('lost')).toBeUndefined();
    expect(await db.attempts.count()).toBe(1);
    expect((await db.progress.get('snapshot'))?.progress.attempts).toBe(1);
  });

  it('rejects a duplicate id and leaves the snapshot alone', async () => {
    const db = testDb();
    const repo = createAttemptsRepo(() => db);
    const a = attempt();
    await repo.add(a);
    await expect(repo.add(a)).rejects.toThrow();
    expect((await db.progress.get('snapshot'))?.progress.attempts).toBe(1);
  });

  it('matches a full fold after many adds, even out of order', async () => {
    const db = testDb();
    const repo = createAttemptsRepo(() => db);
    const rows = Array.from({ length: 30 }, (_, i) =>
      attempt({ itemId: `w${i % 4}`, correctFirstTry: i % 3 !== 0 }),
    );
    const late = attempt({ ts: rows[5]?.ts ?? 0, id: 'a-late', itemId: 'w1' });
    for (const a of rows) await repo.add(a);
    const progress = await repo.add(late);
    expect(progress).toEqual(computeProgress([...rows, late]));
  });

  it('marks new rows unsynced', async () => {
    const db = testDb();
    await createAttemptsRepo(() => db).add(attempt());
    expect(await db.attempts.where('synced').equals(0).count()).toBe(1);
  });
});

describe('progressRepo', () => {
  it('rebuilds the snapshot after it is deleted', async () => {
    const db = testDb();
    const attempts = createAttemptsRepo(() => db);
    const progressRepo = createProgressRepo(() => db);
    const rows = [attempt(), attempt({ correctFirstTry: false }), attempt({ itemId: 'nave' })];
    let last = await attempts.add(rows[0] ?? attempt());
    for (const a of rows.slice(1)) last = await attempts.add(a);

    await progressRepo.clear();
    expect(await db.progress.get('snapshot')).toBeUndefined();
    expect(await progressRepo.get()).toEqual(last);
    expect((await db.progress.get('snapshot'))?.progress).toEqual(last);
  });

  it('rebuilds when the snapshot is behind the log', async () => {
    const db = testDb();
    const attempts = createAttemptsRepo(() => db);
    await attempts.add(attempt());
    const extra = attempt({ itemId: 'luna' });
    await db.attempts.add({ ...extra, synced: 0 }); // written without the snapshot
    const progress = await createProgressRepo(() => db).get();
    expect(progress.attempts).toBe(2);
    expect(progress.words.luna?.seen).toBe(1);
  });

  it('returns empty progress for an empty log', async () => {
    const progress = await createProgressRepo(dbOnce()).get();
    expect(progress.attempts).toBe(0);
  });

  it('loads 1,000 attempts quickly', async () => {
    const db = testDb();
    const rows = Array.from({ length: 1000 }, (_, i) => ({
      ...attempt({ itemId: `w${i % 50}`, correctFirstTry: i % 4 !== 0 }),
      synced: 0 as const,
    }));
    await db.attempts.bulkAdd(rows);
    const repo = createProgressRepo(() => db);

    let start = performance.now();
    const rebuilt = await repo.get();
    const rebuildMs = performance.now() - start;
    expect(rebuilt.attempts).toBe(1000);

    start = performance.now();
    const cached = await repo.get();
    const cachedMs = performance.now() - start;
    expect(cached).toEqual(rebuilt);
    // Generous bounds: fake-indexeddb is far slower than a real browser.
    expect(rebuildMs).toBeLessThan(2000);
    expect(cachedMs).toBeLessThan(500);
  });
});
