import { describe, expect, it } from 'vitest';

describe('audio-assets smoke test', () => {
  it('loads the module', async () => {
    await expect(import('./index')).resolves.toBeDefined();
  });
});
