/** The attempts log: append-only, and every write keeps the progress snapshot in step. */
import {
  type Attempt,
  applyAttempt,
  computeProgress,
  PROGRESS_SHAPE,
  type Progress,
} from '@parole/core';
import { getDb, type ParoleDb, type ProgressSnapshot, type StoredAttempt } from './db';

type DbSource = () => ParoleDb;

/**
 * The snapshot if it matches the log and the current `Progress` shape, otherwise undefined.
 * Call inside a transaction.
 */
export async function freshSnapshot(db: ParoleDb): Promise<ProgressSnapshot | undefined> {
  const [snap, count] = await Promise.all([db.progress.get('snapshot'), db.attempts.count()]);
  return snap && snap.progress.shape === PROGRESS_SHAPE && snap.progress.attempts === count
    ? snap
    : undefined;
}

/** Folds the whole log into a new snapshot and stores it. Call inside a rw transaction. */
export async function rebuildSnapshot(db: ParoleDb): Promise<ProgressSnapshot> {
  const rows = await db.attempts.toArray();
  const progress = computeProgress(rows);
  const snap: ProgressSnapshot = { key: 'snapshot', progress, lastAttemptTs: progress.lastTs };
  await db.progress.put(snap);
  return snap;
}

export interface AttemptsRepoOptions {
  /** Test seam: how one attempt is folded into the snapshot. */
  apply?: (progress: Progress, attempt: Attempt) => Progress;
}

export function createAttemptsRepo(source: DbSource, options: AttemptsRepoOptions = {}) {
  const apply = options.apply ?? applyAttempt;
  return {
    /**
     * Writes the attempt and the updated snapshot in one transaction; resolves once it has
     * committed, so a resolved attempt survives the app being killed. Rejects on a duplicate id.
     */
    async add(attempt: Attempt): Promise<Progress> {
      const db = source();
      return db.transaction('rw', db.attempts, db.progress, async () => {
        const snap = await freshSnapshot(db);
        await db.attempts.add({ ...attempt, synced: 0 });
        if (!snap || attempt.ts < snap.lastAttemptTs) {
          // Missing, stale or out of order (the clock went back): fold the whole log.
          return (await rebuildSnapshot(db)).progress;
        }
        const progress = apply(snap.progress, attempt);
        await db.progress.put({ key: 'snapshot', progress, lastAttemptTs: attempt.ts });
        return progress;
      });
    },

    /** Every attempt, in log order. */
    async all(): Promise<StoredAttempt[]> {
      return source().attempts.orderBy('ts').toArray();
    },

    /** Attempts at or after `ts`, in log order (e.g. this week's, for time played). */
    async since(ts: number): Promise<StoredAttempt[]> {
      return source().attempts.where('ts').aboveOrEqual(ts).sortBy('ts');
    },

    async count(): Promise<number> {
      return source().attempts.count();
    },

    /**
     * Deletes every attempt and the progress snapshot: a parent's explicit "clear practice
     * history" (e.g. after testing the games themselves). Nothing else calls this.
     */
    async clearAll(): Promise<void> {
      const db = source();
      await db.transaction('rw', db.attempts, db.progress, async () => {
        await db.attempts.clear();
        await db.progress.clear();
      });
    },
  };
}

export type AttemptsRepo = ReturnType<typeof createAttemptsRepo>;

export const attemptsRepo: AttemptsRepo = createAttemptsRepo(getDb);
