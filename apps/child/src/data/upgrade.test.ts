import type { DexieOptions } from 'dexie';
import { Dexie } from 'dexie';
import { describe, expect, it } from 'vitest';
import { createAttemptsRepo } from './attempts';
import { ParoleDb, SCHEMA_V1, SCHEMA_V2 } from './db';
import { createProgressRepo } from './progress';
import { attempt, fakeIdb } from './testing';

/** A dummy version 3, for this test only: adds an index and a field to every attempt. */
class ParoleDbV3 extends ParoleDb {
  constructor(name: string, options: DexieOptions) {
    super(name, options);
    this.version(3)
      .stores({ ...SCHEMA_V2, attempts: '&id, ts, synced, itemId, gameId' })
      .upgrade((tx) =>
        tx
          .table('attempts')
          .toCollection()
          .modify((row: Record<string, unknown>) => {
            row.migrated = true;
          }),
      );
  }
}

describe('schema upgrade', () => {
  it('keeps attempts, the snapshot and settings', async () => {
    const idb = fakeIdb();
    const v1 = new ParoleDb('parole-upgrade', idb);
    const rows = [attempt(), attempt({ itemId: 'nave', correctFirstTry: false })];
    const repo = createAttemptsRepo(() => v1);
    let progress = await repo.add(rows[0] ?? attempt());
    progress = await repo.add(rows[1] ?? attempt());
    await v1.settings.put({ key: 'deviceId', value: 'dev-1' });
    v1.close();

    const v2 = new ParoleDbV3('parole-upgrade', idb);
    await v2.open();
    expect(v2.verno).toBe(3);
    const migrated = await v2.table('attempts').where('gameId').equals('quale-parola').toArray();
    expect(migrated).toHaveLength(2);
    expect(migrated.every((r) => r.migrated === true && r.synced === 0)).toBe(true);
    expect((await v2.table('settings').get('deviceId'))?.value).toBe('dev-1');
    v2.close();

    // The upgraded data still reads back as the same progress, and new writes still work.
    const again = new ParoleDbV3('parole-upgrade', idb);
    expect(await createProgressRepo(() => again).get()).toEqual(progress);
    await expect(createAttemptsRepo(() => again).add(attempt())).resolves.toMatchObject({
      attempts: 3,
    });
  });

  it('v1 → v2 (S19c) keeps every v1 row and adds the event log and reports', async () => {
    const idb = fakeIdb();
    const v1 = new Dexie('parole-v1', idb);
    v1.version(1).stores(SCHEMA_V1);
    await v1.table('attempts').put({ ...attempt(), synced: 0 });
    await v1.table('settings').put({ key: 'deviceId', value: 'dev-1' });
    v1.close();

    const db = new ParoleDb('parole-v1', idb);
    await db.open();
    expect(db.verno).toBe(2);
    expect(await db.attempts.count()).toBe(1);
    expect((await db.settings.get('deviceId'))?.value).toBe('dev-1');
    await db.events.add({ ts: 1, kind: 'app-start' });
    expect(await db.events.count()).toBe(1);
    expect(await db.reports.count()).toBe(0);
    db.close();
  });
});
