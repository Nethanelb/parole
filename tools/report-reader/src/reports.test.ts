import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateKeys, seal } from '@parole/sealed';
import { describe, expect, it } from 'vitest';
import { openAll, readPrivateKey, renderIssue } from './reports';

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
});
