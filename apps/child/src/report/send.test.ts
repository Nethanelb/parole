import { generateKeys, SEAL_PATTERN, seal, unseal } from '@parole/sealed';
import { describe, expect, it } from 'vitest';
import publicKey from './publicKey.json';
import { fitReport, issueBody, MAX_SEALED } from './send';

describe('sending reports', () => {
  it('ships a public P-256 key only (no private part)', () => {
    expect(publicKey).toMatchObject({ kty: 'EC', crv: 'P-256' });
    expect('d' in publicKey).toBe(false);
  });

  it('Copy gives a sealed body with nothing readable', async () => {
    const keys = await generateKeys();
    const body = issueBody(await seal('pane → bane', keys.publicJwk));
    expect(body).not.toContain('pane');
    const found = body.match(SEAL_PATTERN)?.[0] ?? '';
    expect(await unseal(found, keys.privateJwk)).toBe('pane → bane');
  });

  it('drops timeline lines until the sealed report fits', async () => {
    const tried: number[] = [];
    const text = await fitReport(
      (n) => {
        tried.push(n);
        return 'x'.repeat(n * 1000);
      },
      [200, 80, 10],
      async (t) => 'y'.repeat(t.length),
    );
    expect(tried).toEqual([200, 80, 10]);
    expect(text.length).toBeLessThanOrEqual(MAX_SEALED);
  });
});
