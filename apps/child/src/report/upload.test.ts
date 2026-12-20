import { describe, expect, it } from 'vitest';
import type { ReportRow } from '../data';
import { type UploadDeps, uploadPending } from './upload';

function fakeRepo(rows: ReportRow[]) {
  return {
    rows,
    async pending() {
      return rows.filter((r) => !r.uploadedTs);
    },
    async setUid(id: number, uid: string) {
      const row = rows.find((r) => r.id === id);
      if (row) row.uid = uid;
    },
    async markUploaded(id: number, ts = 1) {
      const row = rows.find((r) => r.id === id);
      if (row) row.uploadedTs = ts;
    },
  };
}

const row = (id: number, extra: Partial<ReportRow> = {}): ReportRow => ({
  id,
  ts: 1_000 * id,
  kind: 'problem',
  text: `report ${id} about pane`,
  summary: 's',
  ...extra,
});

function deps(rows: ReportRow[], answer: (n: number) => number = () => 200) {
  const bodies: Record<string, unknown>[] = [];
  const urls: string[] = [];
  const repo = fakeRepo(rows);
  const d: UploadDeps = {
    repo,
    url: 'https://ref.supabase.co',
    version: '0.1.0',
    online: () => true,
    seal: async (text) => `PAROLE1.${text.length}`,
    now: () => 99,
    fetcher: (async (url: string | URL | Request, init: RequestInit = {}) => {
      urls.push(String(url));
      bodies.push(JSON.parse(String(init.body)));
      return new Response('{}', { status: answer(bodies.length) });
    }) as typeof fetch,
  };
  return { d, bodies, urls, repo };
}

describe('sending reports to the inbox', () => {
  it('sends every waiting report sealed, including ones an old Send only marked', async () => {
    // Before S23b, Send marked a report sent when it only opened GitHub: those go again.
    const { d, bodies, urls, repo } = deps([row(1, { sentTs: 5 }), row(2, { uploadedTs: 3 })]);
    expect(await uploadPending(d)).toEqual({ status: 'sent', sent: 1 });
    expect(urls).toEqual(['https://ref.supabase.co/functions/v1/report-submit']);
    expect(bodies[0]).toMatchObject({ kind: 'problem', ts: 1000, version: '0.1.0' });
    expect(bodies[0]?.sealed).toMatch(/^PAROLE1\./);
    expect(JSON.stringify(bodies)).not.toContain('pane');
    expect(repo.rows[0]?.uploadedTs).toBe(99);
  });

  it('keeps a report waiting when the send fails, and reuses its id next time', async () => {
    const { d, bodies, repo } = deps([row(1), row(2)], (n) => (n === 1 ? 503 : 200));
    const first = await uploadPending(d);
    expect(first).toMatchObject({ status: 'failed', sent: 0 });
    expect(repo.rows.every((r) => !r.uploadedTs)).toBe(true);
    const uid = repo.rows[0]?.uid;
    expect(uid).toMatch(/^[0-9a-f-]{36}$/);
    expect(await uploadPending(d)).toEqual({ status: 'sent', sent: 2 });
    expect(bodies[1]?.uid).toBe(uid);
  });

  it('a network error leaves everything waiting', async () => {
    const { d, repo } = deps([row(1)]);
    d.fetcher = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    expect(await uploadPending(d)).toMatchObject({ status: 'failed', error: 'Failed to fetch' });
    expect(repo.rows[0]?.uploadedTs).toBeUndefined();
  });

  it('waits while offline or before the inbox exists', async () => {
    const offline = deps([row(1)]);
    offline.d.online = () => false;
    expect(await uploadPending(offline.d)).toEqual({ status: 'offline' });
    const none = deps([row(1)]);
    none.d.url = null;
    expect(await uploadPending(none.d)).toEqual({ status: 'no-server' });
    expect(offline.bodies).toHaveLength(0);
    expect(none.bodies).toHaveLength(0);
  });
});
