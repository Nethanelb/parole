/**
 * The Supabase table behind the inbox (S23b), over PostgREST with plain `fetch`: no SDK. Edge
 * functions get `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from Supabase itself.
 */
import type { NewReport, ReportStore, StoredReport } from './inbox';

export function postgrestStore(
  baseUrl: string,
  serviceKey: string,
  fetcher: typeof fetch = fetch,
): ReportStore {
  const table = `${baseUrl.replace(/\/$/, '')}/rest/v1/reports`;
  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  const call = async (url: string, init: RequestInit = {}) => {
    const res = await fetcher(url, { ...init, headers: { ...headers, ...init.headers } });
    if (!res.ok) throw new Error(`reports table: ${res.status} ${await res.text()}`);
    return res;
  };
  return {
    async countSince(iso) {
      const res = await call(
        `${table}?select=id&received_at=gte.${encodeURIComponent(iso)}&limit=1`,
        { method: 'HEAD', headers: { Prefer: 'count=exact' } },
      );
      const range = res.headers.get('content-range') ?? '*/0';
      return Number(range.split('/')[1] ?? 0) || 0;
    },
    async insert(report: NewReport) {
      await call(`${table}?on_conflict=uid`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Prefer: 'resolution=ignore-duplicates,return=minimal',
        },
        body: JSON.stringify(report),
      });
    },
    async list(all) {
      const filter = all ? '' : '&read_at=is.null';
      const res = await call(`${table}?select=*&order=id.asc&limit=200${filter}`);
      return (await res.json()) as StoredReport[];
    },
    async markRead(ids, iso) {
      if (ids.length === 0) return;
      await call(`${table}?id=in.(${ids.join(',')})&read_at=is.null`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ read_at: iso }),
      });
    },
  };
}
