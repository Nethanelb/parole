/**
 * Sealing a report (S19c): locked with the public key before it leaves the phone, by the inbox
 * upload (S23b, `upload.ts`) or by Copy. Only the holder of the private key can open it.
 */
import { seal } from '@parole/sealed';
import publicKey from './publicKey.json';

/** Sealed texts are kept under this (the inbox takes up to 150,000 characters). */
export const MAX_SEALED = 60_000;

export function sealReport(text: string): Promise<string> {
  return seal(text, publicKey);
}

/**
 * The longest version of a report whose sealed text fits `MAX_SEALED`: `build(n)` makes the text
 * with at most `n` timeline lines, tried from the first size down. (Sealing the same text
 * again gives the same length: only the random bytes differ.)
 */
export async function fitReport(
  build: (lines: number) => string,
  sizes: readonly number[] = [600, 200, 120, 60, 25, 0],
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
    '🔒 A sealed Parole report: only the parents can read it (`pnpm reports --paste`).',
    '',
    '```',
    sealed,
    '```',
  ].join('\n');
}
