import { describe, expect, it } from 'vitest';
import { generateKeys, SEAL_PATTERN, SEAL_PREFIX, seal, unseal } from './index';

describe('sealed reports', () => {
  it('round-trips text, including accents and emoji', async () => {
    const { publicJwk, privateJwk } = await generateKeys();
    const text = 'Che lettera: "più" non suona 🔇\n'.repeat(40);
    const sealed = await seal(text, publicJwk);
    expect(sealed.startsWith(SEAL_PREFIX)).toBe(true);
    expect(sealed).not.toContain('lettera');
    expect(await unseal(sealed, privateJwk)).toBe(text);
  });

  it('compresses: a long repetitive report stays short enough for a URL', async () => {
    const { publicJwk } = await generateKeys();
    const sealed = await seal('12:01 round che-lettera item=pane ok\n'.repeat(200), publicJwk);
    expect(sealed.length).toBeLessThan(1000);
  });

  it('seals the same text differently each time', async () => {
    const { publicJwk } = await generateKeys();
    expect(await seal('ciao', publicJwk)).not.toBe(await seal('ciao', publicJwk));
  });

  it('refuses a changed text or another key', async () => {
    const a = await generateKeys();
    const b = await generateKeys();
    const sealed = await seal('ciao', a.publicJwk);
    await expect(unseal(sealed, b.privateJwk)).rejects.toThrow();
    const last = sealed.at(-1) === 'A' ? 'B' : 'A';
    await expect(unseal(sealed.slice(0, -1) + last, a.privateJwk)).rejects.toThrow();
    await expect(unseal('hello', a.privateJwk)).rejects.toThrow(/not a sealed/);
  });

  it('is found inside an issue body', async () => {
    const { publicJwk } = await generateKeys();
    const sealed = await seal('ciao', publicJwk);
    expect(`intro\n\n\`\`\`\n${sealed}\n\`\`\`\n`.match(SEAL_PATTERN)).toEqual([sealed]);
  });
});
