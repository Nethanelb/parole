import { describe, expect, it } from 'vitest';
import { createAttemptsRepo } from './attempts';
import { ParoleDb } from './db';
import { createEventsRepo } from './events';
import { createReportsRepo } from './reports';
import { attempt, fakeIdb } from './testing';

const fresh = () => new ParoleDb(`parole-events-${Math.random()}`, fakeIdb());

describe('event log', () => {
  it('keeps only the newest events and never touches attempts', async () => {
    const db = fresh();
    const attempts = createAttemptsRepo(() => db);
    await attempts.add(attempt());
    const events = createEventsRepo(() => db, 50);
    for (let i = 0; i < 200; i += 1) await events.add({ ts: i, kind: 'screen' });
    expect(await db.events.count()).toBe(50);
    expect((await events.latest(1))[0]?.ts).toBe(199);
    expect((await events.latest(50))[0]?.ts).toBe(150);
    expect(await db.attempts.count()).toBe(1);
  });

  it('reads events since a time, oldest first', async () => {
    const db = fresh();
    const events = createEventsRepo(() => db);
    await events.add({ ts: 30, kind: 'b' });
    await events.add({ ts: 10, kind: 'a' });
    await events.add({ ts: 50, kind: 'c', data: { clip: 'it/w/pane' } });
    expect((await events.since(20)).map((e) => e.kind)).toEqual(['b', 'c']);
  });
});

describe('reports', () => {
  it('lists newest first, marks sent and removes', async () => {
    const db = fresh();
    const reports = createReportsRepo(() => db);
    const a = await reports.add({ ts: 1, kind: 'problem', text: 'uno', summary: 'u' });
    await reports.add({ ts: 2, kind: 'week', text: 'due', summary: 'd' });
    expect((await reports.all()).map((r) => r.text)).toEqual(['due', 'uno']);
    await reports.markSent(a, 99);
    expect((await reports.all())[1]?.sentTs).toBe(99);
    await reports.remove(a);
    expect(await reports.all()).toHaveLength(1);
  });
});
