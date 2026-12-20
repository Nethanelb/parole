/**
 * Sending reports to the inbox (S23b): every saved report goes to the parents' Supabase inbox
 * by itself as soon as the phone is online: after saving, at start-up and when the connection
 * comes back. The text is sealed with the report public key before it leaves the phone; a
 * report stays on the phone, marked sent, until a parent deletes it.
 */
import type { ReportRow, ReportsRepo } from '../data';
import { sealReport } from './send';
import server from './server.json';

/**
 * The inbox's address, or null before it exists (then reports wait, with Copy as before).
 * Test builds post to a made-up address that the e2e tests answer, never to the real inbox.
 */
export const TEST_SERVER_URL = 'https://inbox.parole.test';
export const SERVER_URL: string | null =
  import.meta.env.MODE === 'test' ? TEST_SERVER_URL : server.url;

export interface UploadDeps {
  repo: Pick<ReportsRepo, 'pending' | 'setUid' | 'markUploaded'>;
  url: string | null;
  version: string;
  fetcher?: typeof fetch;
  online?: () => boolean;
  seal?: (text: string) => Promise<string>;
  now?: () => number;
}

export type UploadResult =
  | { status: 'sent'; sent: number }
  | { status: 'offline' }
  | { status: 'no-server' }
  | { status: 'failed'; sent: number; error: string };

async function send(row: ReportRow, uid: string, deps: UploadDeps): Promise<void> {
  const sealed = await (deps.seal ?? sealReport)(row.text);
  const res = await (deps.fetcher ?? fetch)(`${deps.url}/functions/v1/report-submit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ uid, kind: row.kind, ts: row.ts, version: deps.version, sealed }),
  });
  if (!res.ok) throw new Error(`the inbox answered ${res.status}`);
}

/** Sends every report the inbox hasn't confirmed, oldest first; stops at the first failure. */
export async function uploadPending(deps: UploadDeps): Promise<UploadResult> {
  if (!deps.url) return { status: 'no-server' };
  if (!(deps.online ?? (() => navigator.onLine))()) return { status: 'offline' };
  let sent = 0;
  for (const row of await deps.repo.pending()) {
    if (row.id === undefined) continue;
    let uid = row.uid;
    if (!uid) {
      uid = crypto.randomUUID();
      // Saved before sending, so a retry reuses it and the inbox keeps one copy.
      await deps.repo.setUid(row.id, uid);
    }
    try {
      await send(row, uid, deps);
    } catch (error) {
      return { status: 'failed', sent, error: (error as Error).message };
    }
    await deps.repo.markUploaded(row.id, deps.now?.() ?? Date.now());
    sent += 1;
  }
  return { status: 'sent', sent };
}

/** One upload at a time: a second call while one runs waits for it, then runs again. */
let running: Promise<UploadResult> | undefined;
export function uploadSoon(deps: UploadDeps): Promise<UploadResult> {
  const next = (running ?? Promise.resolve(undefined)).then(() => uploadPending(deps));
  running = next.catch(() => ({ status: 'failed', sent: 0, error: 'crashed' }) as UploadResult);
  return next;
}

/**
 * Once at start-up: sends what waits now and whenever the phone comes back online. Never
 * throws: a failed send is logged and retried at the next chance.
 */
export function installReportUpload(deps: UploadDeps): () => void {
  const run = () => {
    void uploadSoon(deps)
      .then((r) => {
        if (r.status === 'failed') console.warn('[parole] could not send reports:', r.error);
      })
      .catch((error: unknown) => console.warn('[parole] could not send reports', error));
  };
  run();
  window.addEventListener('online', run);
  return () => window.removeEventListener('online', run);
}
