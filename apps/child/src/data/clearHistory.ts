/**
 * The parents' "clear practice history", made safe (S19b): clear only the last hour or today
 * (their own test play) or everything, and undo the last clear. The cleared answers and the
 * settings the clear reset are kept in one backup row until the next clear or an undo.
 */
import { fullJars } from '@parole/core';
import { rebuildSnapshot } from './attempts';
import { getDb, type ParoleDb, type StoredAttempt } from './db';
import type { Settings } from './settings';

/** Settings a clear resets, because they follow from her answers. */
const ALWAYS_RESET = [
  'lastSessionStruggled',
  'checkWait',
  'homeBars',
  'wideGapSince',
  'jarMark',
] as const;
/**
 * Reset only when everything is cleared (a partial clear keeps her album, her own step, her
 * games' levels and the games open).
 */
const FULL_RESET = ['album', 'unlocked', 'gameSteps', 'myStep', 'gameLevels', 'openGames'] as const;
type ResetKey = (typeof ALWAYS_RESET)[number] | (typeof FULL_RESET)[number];

const RESET_VALUES: { [K in ResetKey]: Settings[K] } = {
  lastSessionStruggled: false,
  checkWait: {},
  homeBars: {},
  wideGapSince: undefined,
  // Replaced by the jars left once the snapshot is rebuilt (S22e: no pick lost or gained).
  jarMark: undefined,
  album: [],
  unlocked: undefined,
  gameSteps: {},
  // S22g: she starts again at her class's step, with the first game open.
  myStep: undefined,
  gameLevels: {},
  openGames: undefined,
};

/** Settings-table key of the backup (not a `Settings` key: only this module reads it). */
export const CLEAR_BACKUP_KEY = 'clearBackup';

export interface ClearBackup {
  /** When the clear happened. */
  ts: number;
  attempts: StoredAttempt[];
  /** The settings this clear reset. */
  reset: ResetKey[];
  /** Their values before it; a reset key missing here had no stored row (its default). */
  settings: Partial<Record<ResetKey, unknown>>;
}

export interface LastClear {
  ts: number;
  count: number;
}

export function createClearHistory(source: () => ParoleDb) {
  return {
    /**
     * Deletes every answer at or after `since` (0 = everything), keeping them in the backup
     * (which replaces the previous one), resets the settings that follow from her answers and
     * rebuilds the progress snapshot from what is left. Returns how many answers it deleted.
     */
    async clearSince(since: number, now = Date.now()): Promise<number> {
      const db = source();
      return db.transaction('rw', db.attempts, db.progress, db.settings, async () => {
        const rows = await db.attempts.where('ts').aboveOrEqual(since).toArray();
        if (rows.length === 0) return 0;
        const keys: ResetKey[] = since <= 0 ? [...ALWAYS_RESET, ...FULL_RESET] : [...ALWAYS_RESET];
        const settings: ClearBackup['settings'] = {};
        for (const key of keys) {
          const row = await db.settings.get(key);
          if (row) settings[key] = row.value;
        }
        const backup: ClearBackup = { ts: now, attempts: rows, reset: keys, settings };
        await db.settings.put({ key: CLEAR_BACKUP_KEY, value: backup });
        await db.attempts.bulkDelete(rows.map((r) => r.id));
        for (const key of keys) await db.settings.put({ key, value: RESET_VALUES[key] });
        const snap = await rebuildSnapshot(db);
        await db.settings.put({ key: 'jarMark', value: fullJars(snap.progress.stars) });
        return rows.length;
      });
    },

    /** The clear that can be undone, if any. */
    async last(): Promise<LastClear | undefined> {
      const row = await source().settings.get(CLEAR_BACKUP_KEY);
      const backup = row?.value as ClearBackup | undefined;
      return backup ? { ts: backup.ts, count: backup.attempts.length } : undefined;
    },

    /**
     * Puts the last cleared answers and settings back (answers played since stay) and drops
     * the backup. Returns how many answers came back.
     */
    async undo(): Promise<number> {
      const db = source();
      return db.transaction('rw', db.attempts, db.progress, db.settings, async () => {
        const row = await db.settings.get(CLEAR_BACKUP_KEY);
        const backup = row?.value as ClearBackup | undefined;
        if (!backup) return 0;
        await db.attempts.bulkPut(backup.attempts);
        for (const key of backup.reset) {
          if (key in backup.settings) await db.settings.put({ key, value: backup.settings[key] });
          else await db.settings.delete(key); // No row before the clear: back to its default.
        }
        await db.settings.delete(CLEAR_BACKUP_KEY);
        await rebuildSnapshot(db);
        return backup.attempts.length;
      });
    },
  };
}

export type ClearHistory = ReturnType<typeof createClearHistory>;

export const clearHistory: ClearHistory = createClearHistory(getDb);
