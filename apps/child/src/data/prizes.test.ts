import { describe, expect, it } from 'vitest';
import { getPrizes, pickPrize } from './prizes';
import { createSettingsRepo } from './settings';
import { dbOnce } from './testing';

describe('her star jar (S22e)', () => {
  it('gives one welcome pick for stars from before S22e, then one per full jar', async () => {
    const settings = createSettingsRepo(dbOnce());
    expect(await getPrizes(134, settings)).toEqual({ fill: 4, owed: true, owned: [] });
    await pickPrize('🦄', 134, settings);
    expect(await getPrizes(139, settings)).toEqual({ fill: 9, owed: false, owned: ['🦄'] });
    expect((await getPrizes(140, settings)).owed).toBe(true);
  });

  it('owes nothing before her first full jar', async () => {
    const settings = createSettingsRepo(dbOnce());
    expect(await getPrizes(3, settings)).toEqual({ fill: 3, owed: false, owned: [] });
    expect((await getPrizes(10, settings)).owed).toBe(true);
  });
});
