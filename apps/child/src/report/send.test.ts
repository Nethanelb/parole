import { generateKeys, SEAL_PATTERN, seal, unseal } from '@parole/sealed';
import { describe, expect, it } from 'vitest';
import publicKey from './publicKey.json';
import { fitReport, issueUrl, MAX_SEALED, REPORT_LABEL } from './send';

describe('sending reports', () => {
  it('ships a public P-256 key only (no private part)', () => {
    expect(publicKey).toMatchObject({ kty: 'EC', crv: 'P-256' });
    expect('d' in publicKey).toBe(false);
  });

  it('the issue link has no data in the title and a sealed body', async () => {
    const keys = await generateKeys();
    const sealed = await seal('pane → bane', keys.publicJwk);
    const url = new URL(issueUrl('problem', Date.UTC(2026, 11, 17), sealed));
    expect(url.pathname).toBe('/Nethanelb/parole/issues/new');
    expect(url.searchParams.get('labels')).toBe(REPORT_LABEL);
    expect(url.searchParams.get('title')).toBe('Parole report: problem, 2026-12-17');
    const body = url.searchParams.get('body') ?? '';
    expect(body).not.toContain('pane');
    const found = body.match(SEAL_PATTERN)?.[0] ?? '';
    expect(await unseal(found, keys.privateJwk)).toBe('pane → bane');
  });

  it('drops timeline lines until the sealed report fits a link', async () => {
    const tried: number[] = [];
    const text = await fitReport(
      (n) => {
        tried.push(n);
        return 'x'.repeat(n * 100);
      },
      [200, 80, 10],
      async (t) => 'y'.repeat(t.length),
    );
    expect(tried).toEqual([200, 80, 10]);
    expect(text.length).toBeLessThanOrEqual(MAX_SEALED);
  });
});
