/** Reading the parents' sealed reports on the PC (S19c). */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { SEAL_PATTERN, unseal } from '@parole/sealed';

export const ENV_PATH = fileURLToPath(new URL('../.env', import.meta.url));
export const PUBLIC_KEY_PATH = fileURLToPath(
  new URL('../../../apps/child/src/report/publicKey.json', import.meta.url),
);
/** The GitHub label every report issue carries. */
export const REPORT_LABEL = 'parole-report';

export const SERVER_JSON_PATH = fileURLToPath(
  new URL('../../../apps/child/src/report/server.json', import.meta.url),
);
/** The header the inbox reads the reader token from (S23b). */
export const READER_HEADER = 'x-parole-reader-key';

/** A value from `tools/report-reader/.env`, else from the environment. */
export function readEnv(name: string, path = ENV_PATH): string | undefined {
  const fromFile = existsSync(path)
    ? parseEnv(readFileSync(path, 'utf8'))[name]?.trim()
    : undefined;
  return fromFile || process.env[name]?.trim() || undefined;
}

/** The private key from `tools/report-reader/.env`, or undefined. */
export function readPrivateKey(path = ENV_PATH): JsonWebKey | undefined {
  const raw = readEnv('PAROLE_REPORT_KEY', path);
  return raw ? (JSON.parse(raw) as JsonWebKey) : undefined;
}

/** The report inbox's Supabase URL (S23b), or undefined before it exists. */
export function serverUrl(path = SERVER_JSON_PATH): string | undefined {
  return (JSON.parse(readFileSync(path, 'utf8')) as { url: string | null }).url ?? undefined;
}

export interface ServerReport {
  id: number;
  kind: 'problem' | 'week';
  savedAt: string;
  receivedAt: string;
  version: string;
  read: boolean;
  text: string;
}

/** The inbox's reports, opened by the server (unread only unless `all`). */
export async function fetchServerReports(
  url: string,
  token: string,
  all: boolean,
  fetcher: typeof fetch = fetch,
): Promise<ServerReport[]> {
  const res = await fetcher(`${url}/functions/v1/reports-read${all ? '?all=1' : ''}`, {
    headers: { [READER_HEADER]: token },
  });
  if (!res.ok) throw new Error(`reports-read: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { reports: ServerReport[] }).reports;
}

/** Marks reports read in the inbox (what closing an issue was for GitHub reports). */
export async function markServerReports(
  url: string,
  token: string,
  ids: readonly number[],
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const res = await fetcher(`${url}/functions/v1/reports-read`, {
    method: 'POST',
    headers: { [READER_HEADER]: token, 'content-type': 'application/json' },
    body: JSON.stringify({ done: ids }),
  });
  if (!res.ok) throw new Error(`reports-read: ${res.status} ${await res.text()}`);
}

export function renderServerReport(r: ServerReport): string {
  const head = `## Report ${r.id} (${r.kind}, saved ${r.savedAt.slice(0, 16).replace('T', ' ')}${
    r.read ? ', read' : ''
  })`;
  return [head, '', r.text].join('\n');
}

export interface Issue {
  number: number;
  title: string;
  createdAt: string;
  state?: string;
  body: string;
}

/** Every sealed text in `text`, unsealed; one that fails says why instead. */
export async function openAll(text: string, key: JsonWebKey): Promise<string[]> {
  const found = text.match(SEAL_PATTERN) ?? [];
  return Promise.all(
    found.map((s) =>
      unseal(s, key).catch((e: unknown) => `(could not unseal: ${(e as Error).message})`),
    ),
  );
}

/** One issue as Markdown: its number and title, then each unsealed report. */
export async function renderIssue(issue: Issue, key: JsonWebKey): Promise<string> {
  const parts = await openAll(issue.body, key);
  const head = `## #${issue.number} ${issue.title} (${issue.createdAt.slice(0, 10)}${
    issue.state && issue.state !== 'OPEN' ? `, ${issue.state.toLowerCase()}` : ''
  })`;
  return [head, '', ...(parts.length ? parts : ['(no sealed report in this issue)'])].join('\n');
}
