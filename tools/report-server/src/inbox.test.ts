import { generateKeys, seal } from '@parole/sealed';
import { describe, expect, it } from 'vitest';
import {
  handleRead,
  handleSubmit,
  MAX_PER_HOUR,
  MAX_SEALED,
  memoryStore,
  parseReport,
  READER_HEADER,
} from './inbox';

const ORIGIN = 'https://nethanelb.github.io';
const UID = '6f1c2b8e-3a4d-4e5f-9a0b-1c2d3e4f5a6b';

function post(body: unknown, origin = ORIGIN): Request {
  return new Request('https://x.supabase.co/functions/v1/report-submit', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const report = (sealed: string, uid = UID) => ({
  uid,
  kind: 'problem',
  ts: Date.UTC(2026, 11, 20),
  version: '0.1.0',
  sealed,
});

describe('report-submit', () => {
  it('stores a sealed report once, however often the phone sends it', async () => {
    const store = memoryStore();
    const deps = { store, origins: [ORIGIN] };
    const res = await handleSubmit(post(report('PAROLE1.abc')), deps);
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    await handleSubmit(post(report('PAROLE1.abc')), deps);
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]).toMatchObject({
      uid: UID,
      kind: 'problem',
      saved_at: '2026-12-20T00:00:00.000Z',
      app_version: '0.1.0',
    });
  });

  it('answers the browser preflight for the app only', async () => {
    const pre = (origin: string) =>
      new Request('https://x/f', { method: 'OPTIONS', headers: { origin } });
    const deps = { store: memoryStore(), origins: [ORIGIN] };
    const ok = await handleSubmit(pre(ORIGIN), deps);
    expect(ok.status).toBe(204);
    expect(ok.headers.get('access-control-allow-methods')).toContain('POST');
    const other = await handleSubmit(pre('https://evil.example'), deps);
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('refuses anything that is not a sealed report', () => {
    expect(parseReport(report('the word sounded wrong'))).toBe('sealed must be sealed');
    expect(parseReport({ ...report('PAROLE1.a'), name: 'x' })).toBe('unknown field name');
    expect(parseReport({ ...report('PAROLE1.a'), uid: '1' })).toBe('uid must be a UUID');
    expect(parseReport({ ...report('PAROLE1.a'), kind: 'x' })).toMatch(/kind/);
    expect(parseReport(`PAROLE1.${'a'.repeat(MAX_SEALED)}`)).toBe('expected a JSON object');
    expect(parseReport(report(`PAROLE1.${'a'.repeat(MAX_SEALED)}`))).toBe('sealed report too long');
  });

  it('answers 400 to bad JSON and 405 to GET', async () => {
    const deps = { store: memoryStore(), origins: [ORIGIN] };
    expect((await handleSubmit(post('{oops'), deps)).status).toBe(400);
    expect((await handleSubmit(post(report('plain')), deps)).status).toBe(400);
    expect((await handleSubmit(new Request('https://x/f'), deps)).status).toBe(405);
    expect(deps.store.rows).toHaveLength(0);
  });

  it(`takes at most ${MAX_PER_HOUR} reports an hour`, async () => {
    let now = Date.UTC(2026, 11, 20, 10);
    const store = memoryStore(() => now);
    const deps = { store, origins: [ORIGIN], now: () => now };
    for (let i = 0; i < MAX_PER_HOUR; i++) {
      const uid = `6f1c2b8e-3a4d-4e5f-9a0b-${String(i).padStart(12, '0')}`;
      expect((await handleSubmit(post(report('PAROLE1.a', uid)), deps)).status).toBe(200);
    }
    const late = report('PAROLE1.a', '6f1c2b8e-3a4d-4e5f-9a0b-999999999999');
    expect((await handleSubmit(post(late), deps)).status).toBe(429);
    now += 61 * 60_000;
    expect((await handleSubmit(post(late), deps)).status).toBe(200);
  });
});

describe('reports-read', () => {
  const read = (token?: string, init: RequestInit = {}, query = '') =>
    new Request(`https://x.supabase.co/functions/v1/reports-read${query}`, {
      ...init,
      headers: { ...(token ? { [READER_HEADER]: token } : {}), ...init.headers },
    });

  it('needs the reader token', async () => {
    const deps = { store: memoryStore(), readerToken: 'secret-token', privateKey: undefined };
    expect((await handleRead(read(), deps)).status).toBe(401);
    expect((await handleRead(read('wrong-token!'), deps)).status).toBe(401);
    const closed = { ...deps, readerToken: '' };
    expect((await handleRead(read(''), closed)).status).toBe(401);
  });

  it('opens the reports and marks them read', async () => {
    const keys = await generateKeys();
    const store = memoryStore();
    await handleSubmit(post(report(await seal('pane → bane', keys.publicJwk))), {
      store,
      origins: [],
    });
    const deps = { store, readerToken: 'secret-token', privateKey: keys.privateJwk };
    const res = await handleRead(read('secret-token'), deps);
    expect(res.status).toBe(200);
    const { reports } = (await res.json()) as { reports: { id: number; text: string }[] };
    expect(reports).toEqual([expect.objectContaining({ id: 1, text: 'pane → bane', read: false })]);

    const done = await handleRead(
      read('secret-token', { method: 'POST', body: JSON.stringify({ done: [1] }) }),
      deps,
    );
    expect(done.status).toBe(200);
    const after = (await (await handleRead(read('secret-token'), deps)).json()) as {
      reports: unknown[];
    };
    expect(after.reports).toHaveLength(0);
    const all = (await (await handleRead(read('secret-token', {}, '?all=1'), deps)).json()) as {
      reports: { read: boolean }[];
    };
    expect(all.reports).toEqual([expect.objectContaining({ read: true })]);
  });

  it('says so when a report was sealed for another key', async () => {
    const [mine, other] = await Promise.all([generateKeys(), generateKeys()]);
    const store = memoryStore();
    await store.insert({
      uid: UID,
      kind: 'week',
      saved_at: '2026-12-20T00:00:00.000Z',
      app_version: '',
      sealed: await seal('x', other.publicJwk),
    });
    const res = await handleRead(read('t'), {
      store,
      readerToken: 't',
      privateKey: mine.privateJwk,
    });
    const { reports } = (await res.json()) as { reports: { text: string }[] };
    expect(reports[0]?.text).toMatch(/^\(could not unseal/);
  });
});
