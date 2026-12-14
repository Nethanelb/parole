import type { DexieOptions } from 'dexie';
import { describe, expect, it } from 'vitest';
import { createAttemptsRepo } from './attempts';
import { ParoleDb, SCHEMA_V1 } from './db';
import { createProgressRepo } from './progress';
import { attempt, fakeIdb } from './testing';

/** A dummy version 2, for this test only: adds an index and a field to every attempt. */
class ParoleDbV2 extends ParoleDb {
  constructor(name: string, options: DexieOptions) {
    super(name, options);
    this.version(2)
      .stores({ ...SCHEMA_V1, attempts: '&id, ts, synced, itemId, gameId' })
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

    const v2 = new ParoleDbV2('parole-upgrade', idb);
    await v2.open();
    expect(v2.verno).toBe(2);
    const migrated = await v2.table('attempts').where('gameId').equals('quale-parola').toArray();
    expect(migrated).toHaveLength(2);
    expect(migrated.every((r) => r.migrated === true && r.synced === 0)).toBe(true);
    expect((await v2.table('settings').get('deviceId'))?.value).toBe('dev-1');
    v2.close();

    // The upgraded data still reads back as the same progress, and new writes still work.
    const again = new ParoleDbV2('parole-upgrade', idb);
    expect(await createProgressRepo(() => again).get()).toEqual(progress);
    await expect(createAttemptsRepo(() => again).add(attempt())).resolves.toMatchObject({
      attempts: 3,
    });
  });
});
