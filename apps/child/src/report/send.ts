/**
 * Sending a report (S19c): seal it with the public key, then open a prefilled GitHub issue.
 * The issue's title carries no data; its body is the sealed text, which only `pnpm reports`
 * on the parents' PC can open. Plain links: no SDK, no token on the phone.
 */
import { seal } from '@parole/sealed';
import publicKey from './publicKey.json';

export const REPORT_REPO = 'https://github.com/Nethanelb/parole';
export const REPORT_LABEL = 'parole-report';
/** GitHub refuses very long "new issue" links; sealed texts are kept under this. */
export const MAX_SEALED = 6000;

export function sealReport(text: string): Promise<string> {
  return seal(text, publicKey);
}

/**
 * The longest version of a report whose sealed text fits a link: `build(n)` makes the text
 * with at most `n` timeline lines, tried from the first size down. (Sealing the same text
 * again gives the same length: only the random bytes differ.)
 */
export async function fitReport(
  build: (lines: number) => string,
  sizes: readonly number[] = [200, 120, 60, 25, 0],
  sealer: (text: string) => Promise<string> = sealReport,
): Promise<string> {
  let text = '';
  for (const n of sizes) {
    text = build(n);
    if ((await sealer(text)).length <= MAX_SEALED) return text;
  }
  return text;
}

export function issueBody(sealed: string): string {
  return [
    '🔒 A sealed Parole report: only the parents can read it (`pnpm reports`).',
    '',
    '```',
    sealed,
    '```',
  ].join('\n');
}

export function issueUrl(kind: 'problem' | 'week', ts: number, sealed: string): string {
  const date = new Date(ts).toISOString().slice(0, 10);
  const params = new URLSearchParams({
    labels: REPORT_LABEL,
    title: `Parole report: ${kind === 'week' ? 'week summary' : 'problem'}, ${date}`,
    body: issueBody(sealed),
  });
  return `${REPORT_REPO}/issues/new?${params}`;
}
