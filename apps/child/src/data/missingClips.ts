/** Audio clips that were missing at play time, so the parents (and we) can see the gaps. */
import { getDb, type MissingClip, type ParoleDb } from './db';

export function createMissingClipsRepo(source: () => ParoleDb) {
  return {
    /** Counts one more miss for the clip. */
    async record(clipId: string, ts = Date.now()): Promise<void> {
      const db = source();
      await db.transaction('rw', db.missingClips, async () => {
        const row = await db.missingClips.get(clipId);
        await db.missingClips.put({ clipId, count: (row?.count ?? 0) + 1, lastTs: ts });
      });
    },

    /** Most-missed first. */
    async all(): Promise<MissingClip[]> {
      return await source().missingClips.orderBy('count').reverse().toArray();
    },
  };
}

export type MissingClipsRepo = ReturnType<typeof createMissingClipsRepo>;

export const missingClipsRepo: MissingClipsRepo = createMissingClipsRepo(getDb);
