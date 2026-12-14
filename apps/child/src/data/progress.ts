/** Progress for the app: the cached snapshot, rebuilt from the attempts log when needed. */
import type { Progress } from '@parole/core';
import { freshSnapshot, rebuildSnapshot } from './attempts';
import { getDb, type ParoleDb } from './db';

export function createProgressRepo(source: () => ParoleDb) {
  return {
    /** The snapshot; rebuilt from the attempts log if it is missing or behind it. */
    async get(): Promise<Progress> {
      const db = source();
      const snap = await db.transaction('r', db.attempts, db.progress, () => freshSnapshot(db));
      if (snap) return snap.progress;
      return db.transaction('rw', db.attempts, db.progress, async () => {
        // Re-check: another tab may have rebuilt it meanwhile.
        const again = await freshSnapshot(db);
        return (again ?? (await rebuildSnapshot(db))).progress;
      });
    },

    /** Drops the cache; the next `get` rebuilds it. Never touches the attempts log. */
    async clear(): Promise<void> {
      await source().progress.delete('snapshot');
    },
  };
}

export type ProgressRepo = ReturnType<typeof createProgressRepo>;

export const progressRepo: ProgressRepo = createProgressRepo(getDb);
