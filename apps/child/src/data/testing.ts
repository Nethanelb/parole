/** Test helpers for the data layer (copied from core's testing.ts, which isn't exported). */
import type { Attempt } from '@parole/core';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { ParoleDb } from './db';

let counter = 0;

export function attempt(over: Partial<Attempt> = {}): Attempt {
  counter += 1;
  return {
    id: `a${String(counter).padStart(6, '0')}`,
    deviceId: 'd1',
    childId: 'c1',
    ts: Date.UTC(2026, 11, 14, 10) + counter * 1000,
    gameId: 'quale-parola',
    skill: 'minimal-pairs',
    itemId: 'mano',
    role: 'current',
    correctFirstTry: true,
    responseMs: 1500,
    packVersion: 2,
    ...over,
  };
}

/** A fresh in-memory IndexedDB, so tests never share state. */
export function fakeIdb(): { indexedDB: IDBFactory; IDBKeyRange: typeof IDBKeyRange } {
  return { indexedDB: new IDBFactory(), IDBKeyRange };
}

export function testDb(): ParoleDb {
  return new ParoleDb('parole-test', fakeIdb());
}

/** A source that always returns the same fresh test database. */
export function dbOnce(): () => ParoleDb {
  const db = testDb();
  return () => db;
}
