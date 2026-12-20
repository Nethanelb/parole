import { describe, expect, it } from 'vitest';
import { postgrestStore } from './store';

function recorder(response: () => Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = (async (url: string | URL | Request, init: RequestInit = {}) => {
    calls.push({ url: String(url), init });
    return response();
  }) as typeof fetch;
  return { calls, fetcher };
}

describe('the reports table over PostgREST', () => {
  it('inserts once per uid with the service key', async () => {
    const { calls, fetcher } = recorder(() => new Response(null, { status: 201 }));
    const store = postgrestStore('https://ref.supabase.co/', 'svc', fetcher);
    await store.insert({ uid: 'u', kind: 'week', saved_at: 's', app_version: '', sealed: 'P' });
    expect(calls[0]?.url).toBe('https://ref.supabase.co/rest/v1/reports?on_conflict=uid');
    const headers = calls[0]?.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer svc');
    expect(headers.Prefer).toContain('ignore-duplicates');
  });

  it('counts from the content-range header', async () => {
    const { fetcher } = recorder(
      () => new Response(null, { status: 200, headers: { 'content-range': '0-0/12' } }),
    );
    expect(await postgrestStore('https://r', 'k', fetcher).countSince('2026')).toBe(12);
  });

  it('marks only unread rows, and throws on an error', async () => {
    const { calls, fetcher } = recorder(() => new Response('nope', { status: 500 }));
    const store = postgrestStore('https://r', 'k', fetcher);
    await expect(store.markRead([1, 2], 'now')).rejects.toThrow(/500 nope/);
    expect(calls[0]?.url).toBe('https://r/rest/v1/reports?id=in.(1,2)&read_at=is.null');
  });
});
