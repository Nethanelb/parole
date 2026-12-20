/**
 * The child app's IndexedDB database. Only modules in `src/data/` import this file:
 * the rest of the app goes through the repositories.
 */
import type { Word } from '@parole/content';
import type { Attempt, Progress } from '@parole/core';
import { Dexie, type DexieOptions, type EntityTable } from 'dexie';

export const DB_NAME = 'parole';

/** An attempts-log row: the core `Attempt` plus whether it has reached the server. */
export interface StoredAttempt extends Attempt {
  synced: 0 | 1;
}

/** Cache of `computeProgress` over the whole log; always rebuildable from `attempts`. */
export interface ProgressSnapshot {
  key: 'snapshot';
  progress: Progress;
  /** Newest `ts` folded in; an older attempt arriving later forces a rebuild. */
  lastAttemptTs: number;
}

export interface SettingRow {
  key: string;
  value: unknown;
}

/** A word the parents typed from her notebook, plus what she wrote if she got it wrong. */
export interface NotebookWord extends Word {
  source: 'notebook';
  /** Her misspelling, or '' if she wrote it right. A filled-in value marks the word as hard. */
  wrote: string;
}

export interface MissingClip {
  clipId: string;
  count: number;
  lastTs: number;
}

/** One line of the event log (S19c): what happened around her answers, for problem reports. */
export interface LogEvent {
  id?: number;
  ts: number;
  /** e.g. `app-start`, `screen`, `session-start`, `calm`, `audio-fail`, `error`. */
  kind: string;
  /** Small flat details: ids, counts, short messages. Never her name. */
  data?: Record<string, string | number | boolean>;
}

/** A problem report or week summary a parent saved, waiting to be sent (S19c). */
export interface ReportRow {
  id?: number;
  ts: number;
  kind: 'problem' | 'week';
  /** The report as plain text, built when it was saved (the event log moves on). */
  text: string;
  /** One line for the list on the phone (the parent's note, or "Week summary"). */
  summary: string;
  /** When a parent last tapped Copy (or, before S23b, Send: which never proved it arrived). */
  sentTs?: number;
  /** The report's id on the inbox (S23b): sending it again never stores it twice. */
  uid?: string;
  /** When the inbox confirmed it has the report (S23b). */
  uploadedTs?: number;
}

/** Version 1 stores. A new version repeats every store it keeps (see Dexie's versioning docs). */
export const SCHEMA_V1 = {
  attempts: '&id, ts, synced, itemId',
  progress: '&key',
  settings: '&key',
  localWords: '&id',
  missingClips: '&clipId, count, lastTs',
} as const;

/** Version 2 (S19c) adds the event log and the parents' reports; every v1 store is kept. */
export const SCHEMA_V2 = {
  ...SCHEMA_V1,
  events: '++id, ts',
  reports: '++id, ts',
} as const;

export class ParoleDb extends Dexie {
  attempts!: EntityTable<StoredAttempt, 'id'>;
  progress!: EntityTable<ProgressSnapshot, 'key'>;
  settings!: EntityTable<SettingRow, 'key'>;
  /** Notebook words typed by the parents in the local parent view. */
  localWords!: EntityTable<NotebookWord, 'id'>;
  missingClips!: EntityTable<MissingClip, 'clipId'>;
  events!: EntityTable<LogEvent, 'id'>;
  reports!: EntityTable<ReportRow, 'id'>;

  constructor(name = DB_NAME, options?: DexieOptions) {
    super(name, options);
    this.version(1).stores(SCHEMA_V1);
    this.version(2).stores(SCHEMA_V2);
  }
}

let shared: ParoleDb | undefined;

/** The app-wide database, created on first use. */
export function getDb(): ParoleDb {
  shared ??= new ParoleDb();
  return shared;
}
