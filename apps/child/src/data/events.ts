/**
 * The event log (S19c): what happened around her answers (screens, sessions, calm corner,
 * sound failures, errors), so a parent's problem report can say what led up to it. Only the
 * newest `MAX_EVENTS` are kept. Pruning touches the `events` store only, never attempts.
 */
import { getDb, type LogEvent, type ParoleDb } from './db';

export const MAX_EVENTS = 3000;
/** Pruning runs every this many writes, not on each one. */
const PRUNE_EVERY = 100;

export function createEventsRepo(source: () => ParoleDb, max = MAX_EVENTS) {
  let writes = 0;
  return {
    async add(event: LogEvent): Promise<void> {
      const db = source();
      await db.events.add(event);
      writes += 1;
      if (writes % PRUNE_EVERY === 0) await this.prune();
    },

    /** Deletes the oldest events beyond `max`. */
    async prune(): Promise<void> {
      const db = source();
      const extra = (await db.events.count()) - max;
      if (extra > 0) await db.events.orderBy('ts').limit(extra).delete();
    },

    /** Events at or after `from`, oldest first. */
    async since(from: number): Promise<LogEvent[]> {
      return await source().events.where('ts').aboveOrEqual(from).toArray();
    },

    /** The newest `n` events, oldest first. */
    async latest(n: number): Promise<LogEvent[]> {
      return (await source().events.orderBy('ts').reverse().limit(n).toArray()).reverse();
    },
  };
}

export type EventsRepo = ReturnType<typeof createEventsRepo>;

export const eventsRepo: EventsRepo = createEventsRepo(getDb);
