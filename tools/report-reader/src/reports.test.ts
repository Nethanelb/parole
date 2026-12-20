import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateKeys, seal } from '@parole/sealed';
import { describe, expect, it } from 'vitest';
import {
  fetchServerReports,
  markServerReports,
  openAll,
  READER_HEADER,
  readEnv,
  readPrivateKey,
  renderIssue,
  renderServerReport,
} from './reports';

describe('reports tool', () => {
  it('reads the private key from a .env file', async () => {
    const { privateJwk } = await generateKeys();
    const path = join(mkdtempSync(join(tmpdir(), 'parole-')), '.env');
    writeFileSync(path, `# note\nPAROLE_REPORT_KEY=${JSON.stringify(privateJwk)}\n`);
    expect(readPrivateKey(path)).toEqual(privateJwk);
    expect(readPrivateKey(join(tmpdir(), 'no-such-dir', '.env'))).toBeUndefined();
  });

  it('unseals every report in an issue body', async () => {
    const { publicJwk, privateJwk } = await generateKeys();
    const body = `🔒 sealed\n\n\`\`\`\n${await seal('Primo', publicJwk)}\n\`\`\``;
    const md = await renderIssue(
      { number: 7, title: 'Parole report', createdAt: '2026-12-17T10:00:00Z', body },
      privateJwk,
    );
    expect(md).toBe('## #7 Parole report (2026-12-17)\n\nPrimo');
  });

  it('says why a report could not be unsealed', async () => {
    const a = await generateKeys();
    const b = await generateKeys();
    const parts = await openAll(await seal('x', a.publicJwk), b.privateJwk);
    expect(parts[0]).toMatch(/could not unseal/);
  });

  it('reads the inbox with the reader token and marks reports read', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetcher = (async (url: string | URL | Request, init: RequestInit = {}) => {
      calls.push({ url: String(url), init });
      const report = {
        id: 3,
        kind: 'problem',
        savedAt: '2026-12-20T09:15:00.000Z',
        receivedAt: '',
        version: '',
        read: false,
        text: 'note',
      };
      return new Response(JSON.stringify({ reports: [report], ok: true }));
    }) as typeof fetch;
    const [r] = await fetchServerReports('https://ref.supabase.co', 'tok', false, fetcher);
    expect(calls[0]?.url).toBe('https://ref.supabase.co/functions/v1/reports-read');
    expect((calls[0]?.init.headers as Record<string, string> | undefined)?.[READER_HEADER]).toBe(
      'tok',
    );
    expect(r && renderServerReport(r)).toBe(
      '## Report 3 (problem, saved 2026-12-20 09:15)\n\nnote',
    );
    await markServerReports('https://ref.supabase.co', 'tok', [3], fetcher);
    expect(calls[1]?.init.body).toBe('{"done":[3]}');
  });

  it('takes a value from .env first, then the environment', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'parole-')), '.env');
    writeFileSync(path, 'PAROLE_READER_TOKEN=from-file\n');
    process.env.PAROLE_TEST_ONLY = 'from-env';
    expect(readEnv('PAROLE_READER_TOKEN', path)).toBe('from-file');
    expect(readEnv('PAROLE_TEST_ONLY', path)).toBe('from-env');
    delete process.env.PAROLE_TEST_ONLY;
  });
});
