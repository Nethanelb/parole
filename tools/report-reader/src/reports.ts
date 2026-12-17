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

/** The private key from `tools/report-reader/.env`, or undefined. */
export function readPrivateKey(path = ENV_PATH): JsonWebKey | undefined {
  if (!existsSync(path)) return undefined;
  const raw = parseEnv(readFileSync(path, 'utf8')).PAROLE_REPORT_KEY?.trim();
  return raw ? (JSON.parse(raw) as JsonWebKey) : undefined;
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
