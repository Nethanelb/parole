/**
 * The report inbox (S23b): two edge functions on Supabase, written here as plain functions over
 * `Request` and `Response` so Vitest can test them and esbuild can bundle them for Deno.
 *
 * - `report-submit` (public): the phone posts one sealed report. Checked for shape and size,
 *   stored once per `uid`, and the whole inbox takes at most `MAX_PER_HOUR` reports an hour.
 * - `reports-read` (reader token): lists reports unsealed with the private key, which only this
 *   function holds; `POST {done: [ids]}` marks them read.
 */
import { SEAL_PREFIX, unseal } from '@parole/sealed';

/** Longest sealed report taken (the table allows 200,000 characters). */
export const MAX_SEALED = 150_000;
/** Reports taken per hour, from every phone together: a family sends a few a week. */
export const MAX_PER_HOUR = 30;
export const READER_HEADER = 'x-parole-reader-key';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEALED = /^PAROLE1\.[A-Za-z0-9_-]+$/;

export interface StoredReport {
  id: number;
  uid: string;
  kind: 'problem' | 'week';
  saved_at: string;
  received_at: string;
  app_version: string;
  sealed: string;
  read_at: string | null;
}

export type NewReport = Pick<StoredReport, 'uid' | 'kind' | 'saved_at' | 'app_version' | 'sealed'>;

/** Where reports are kept: the Supabase table in production, an array in tests. */
export interface ReportStore {
  /** How many reports arrived since `iso`. */
  countSince(iso: string): Promise<number>;
  /** Stores a report; one with the same `uid` already there is left as it is. */
  insert(report: NewReport): Promise<void>;
  /** Oldest first; only unread ones unless `all`. */
  list(all: boolean): Promise<StoredReport[]>;
  markRead(ids: readonly number[], iso: string): Promise<void>;
}

export interface SubmitDeps {
  store: ReportStore;
  /** Origins allowed to post from a browser (the live app, local dev). */
  origins: readonly string[];
  now?: () => number;
}

export interface ReadDeps {
  store: ReportStore;
  /** The reader token (`PAROLE_READER_TOKEN`); reading is closed when it is empty. */
  readerToken: string;
  /** The report private key (`PAROLE_REPORT_KEY`, a JWK). */
  privateKey: JsonWebKey | undefined;
  now?: () => number;
}

function cors(origin: string | null, origins: readonly string[]): Record<string, string> {
  if (!origin || !origins.includes(origin)) return { Vary: 'Origin' };
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

/** Checks a posted report; returns what is wrong, or the report to store. */
export function parseReport(body: unknown): NewReport | string {
  if (!body || typeof body !== 'object') return 'expected a JSON object';
  const b = body as Record<string, unknown>;
  const keys = Object.keys(b);
  const known = ['uid', 'kind', 'ts', 'version', 'sealed'];
  const extra = keys.find((k) => !known.includes(k));
  if (extra) return `unknown field ${extra}`;
  if (typeof b.uid !== 'string' || !UUID.test(b.uid)) return 'uid must be a UUID';
  if (b.kind !== 'problem' && b.kind !== 'week') return 'kind must be problem or week';
  if (typeof b.ts !== 'number' || !Number.isFinite(b.ts) || b.ts < 0) return 'ts must be a time';
  if (b.version !== undefined && (typeof b.version !== 'string' || b.version.length > 40)) {
    return 'version must be a short text';
  }
  if (typeof b.sealed !== 'string' || !SEALED.test(b.sealed)) return 'sealed must be sealed';
  if (b.sealed.length > MAX_SEALED) return 'sealed report too long';
  return {
    uid: b.uid.toLowerCase(),
    kind: b.kind,
    saved_at: new Date(b.ts).toISOString(),
    app_version: (b.version as string | undefined) ?? '',
    sealed: b.sealed,
  };
}

export async function handleSubmit(req: Request, deps: SubmitDeps): Promise<Response> {
  const headers = cors(req.headers.get('origin'), deps.origins);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return json(405, { error: 'POST only' }, headers);
  const length = Number(req.headers.get('content-length') ?? 0);
  if (length > MAX_SEALED + 1000) return json(413, { error: 'too large' }, headers);
  const raw = await req.text();
  if (raw.length > MAX_SEALED + 1000) return json(413, { error: 'too large' }, headers);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: 'expected JSON' }, headers);
  }
  const report = parseReport(body);
  if (typeof report === 'string') return json(400, { error: report }, headers);
  const now = deps.now?.() ?? Date.now();
  const recent = await deps.store.countSince(new Date(now - 60 * 60_000).toISOString());
  if (recent >= MAX_PER_HOUR) return json(429, { error: 'too many reports, try later' }, headers);
  await deps.store.insert(report);
  return json(200, { ok: true }, headers);
}

/** Compares two texts in time that doesn't depend on where they differ. */
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export interface OpenedReport {
  id: number;
  kind: StoredReport['kind'];
  savedAt: string;
  receivedAt: string;
  version: string;
  read: boolean;
  text: string;
}

export async function handleRead(req: Request, deps: ReadDeps): Promise<Response> {
  const token = req.headers.get(READER_HEADER) ?? '';
  if (!deps.readerToken || !sameText(token, deps.readerToken)) {
    return json(401, { error: 'reader token missing or wrong' });
  }
  if (req.method === 'POST') {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: 'expected JSON' });
    }
    const done = (body as { done?: unknown } | null)?.done;
    if (!Array.isArray(done) || !done.every((n) => Number.isInteger(n) && n > 0)) {
      return json(400, { error: 'done must be a list of report ids' });
    }
    await deps.store.markRead(done as number[], new Date(deps.now?.() ?? Date.now()).toISOString());
    return json(200, { ok: true, marked: done.length });
  }
  if (req.method !== 'GET') return json(405, { error: 'GET or POST only' });
  if (!deps.privateKey) return json(500, { error: 'PAROLE_REPORT_KEY is not set' });
  const all = new URL(req.url).searchParams.get('all') === '1';
  const key = deps.privateKey;
  const rows = await deps.store.list(all);
  const reports: OpenedReport[] = await Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      kind: r.kind,
      savedAt: r.saved_at,
      receivedAt: r.received_at,
      version: r.app_version,
      read: r.read_at !== null,
      text: r.sealed.startsWith(SEAL_PREFIX)
        ? await unseal(r.sealed, key).catch(
            (e: unknown) => `(could not unseal: ${(e as Error).message})`,
          )
        : '(not a sealed report)',
    })),
  );
  return json(200, { reports }, { 'cache-control': 'no-store' });
}

/** An in-memory store, for tests and local runs. */
export function memoryStore(now: () => number = Date.now): ReportStore & { rows: StoredReport[] } {
  const rows: StoredReport[] = [];
  return {
    rows,
    async countSince(iso) {
      return rows.filter((r) => r.received_at >= iso).length;
    },
    async insert(report) {
      if (rows.some((r) => r.uid === report.uid)) return;
      rows.push({
        ...report,
        id: rows.length + 1,
        received_at: new Date(now()).toISOString(),
        read_at: null,
      });
    },
    async list(all) {
      return rows.filter((r) => all || r.read_at === null);
    },
    async markRead(ids, iso) {
      for (const r of rows) if (ids.includes(r.id)) r.read_at ??= iso;
    },
  };
}
